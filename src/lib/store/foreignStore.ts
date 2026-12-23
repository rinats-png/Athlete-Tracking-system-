import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { AppMode } from './AppDataProvider'
import type { StoredData } from './localStore'
import { DEMO_ATHLETE } from './placeholder'
import { CURRENT_SCHEMA_VERSION, emptyAthlete, parseStoredData } from './schema'
import { isWriteLocked, readRaw, saveData, type StoredAthlete } from './localStore'
import { readEntering, writeEntering, type Entering } from './unsent'
import { foreignHere, onSyncStateChange, openTabFor, printOf, readSyncOwner, readSyncState } from '@/lib/supabase/syncState'
import { storedUser } from '@/lib/supabase/session'
import { stripHealth } from '@/lib/supabase/series'
import { athleteWithoutSensitive } from '@/domain/sensitiveData'
import { applyRestore, defaultSelection, planRestore, type RestoreItem } from '@/domain/restore'
import { mergeConsents, withoutWithdrawn } from '@/domain/healthConsent'
import { LIST_AREAS, entriesOf, fieldsOf, hashOf, isFieldArea, listOf, markKey, newerMark, valueOf, withList, type DeletionMark, type Entry } from '@/domain/syncRecords'

/**
 * Der Bestand auf diesem Gerät gehört nicht dem Konto, das hier arbeitet:
 * ansehen ja, schreiben nein.
 *
 * DER FEHLER, DEN DAS BEHEBT: meldete sich am selben Gerät ein zweites Konto
 * an, wurde der Bestand des ersten zwar nicht abgeglichen, aber jede Messung
 * landete darin — und ging still in das erste Konto, sobald es sich wieder
 * anmeldete. Beim zweiten fehlte sie.
 *
 * `store`: der Bestand gehört einem anderen Konto. `window`: dieser Reiter wurde
 * unter einem anderen Konto geöffnet; was darin noch steht, gehört jenem.
 *
 * Gesperrt wird nur der Bestand, nicht die Eingabe: was jemand trotzdem
 * einträgt, liegt danach als Sicherung für das Konto da, unter dem dieser
 * Reiter geöffnet wurde (`foreignKeep.ts`) — auch ohne Netz und mitten am Testtag.
 */
export type Foreign = null | 'store' | 'window'
/**
 * Was vor einem fremden Bestand zu sehen ist: Messwerte und Pläne, aber keine
 * Gesundheitsangaben und nichts Gesundheitsnahes (dieselbe Liste wie beim
 * Abgleich ohne Einwilligung, `domain/sensitiveData.ts`). Meldete sich ein
 * anderes Konto an, standen Laborwerte, Körperbilder und Schmerzmeldungen des
 * ersten offen da. Nur die Ansicht: der Bestand selbst bleibt, wie er ist.
 *
 * Das Fenster, das noch das frühere Konto zeigt (`window`), wird stattdessen ganz
 * verdeckt (`features/shared/WindowCover.tsx`): dort steht vielleicht gerade eine
 * Eingabe offen, die mit dem Bereich verschwände.
 *
 * Zwei Dinge gehen hier zusätzlich, die der Abgleich als Trainingsdaten führt:
 * die Einschränkungen in eigenen Worten («Kreuzband links») und der Puls samt den
 * Zonen, die aus ihm entstehen. Wer nicht gemeint ist, soll beides nicht lesen.
 */
export const withoutPrivate = (data: StoredData): StoredData => ({
  ...data,
  athletes: data.athletes.map((athlete) => {
    const a = stripHealth(athleteWithoutSensitive(athlete))
    return { ...a, profile: { ...a.profile, constraints: '', maxHr: null }, activities: a.activities.map((x) => ({ ...x, avgHr: null, maxHr: null })) }
  }),
})

/** Zuletzt angelegt oder geändert; '' = der Eintrag sagt es nicht. Beide Reiter lesen dieselbe Uhr. */
const touched = (e: Entry): string => [e.updatedAt, e.createdAt].reduce<string>((m, v) => (typeof v === 'string' && v > m ? v : m), '')

/** Die Marken beider Reiter. Steht der Eintrag trotz Löschmarke noch da, sagt die Marke danach dasselbe. */
function joinedMarks(mine: DeletionMark[], theirs: DeletionMark[], alive: (m: DeletionMark) => boolean): DeletionMark[] {
  const marks = new Map(mine.map((m) => [markKey(m), m]))
  for (const m of theirs) marks.set(markKey(m), newerMark(marks.get(markKey(m)), m)!)
  return [...marks.values()].map((m) => (m.gone && alive(m) ? { ...m, n: m.n + 1, gone: false } : m))
}

/** Hat der andere Reiter das gelöscht, nachdem es hier zuletzt angefasst wurde? */
function goneBy(theirs: DeletionMark[], mine: DeletionMark[]): (area: string, id: string, entry: Entry) => boolean {
  const own = new Map(mine.map((m) => [markKey(m), m.n]))
  const gone = new Map(theirs.filter((m) => m.gone && m.n > (own.get(markKey(m)) ?? 0)).map((m) => [markKey(m), m.at]))
  return (area, id, entry) => (gone.get(`${area}/${id}`) ?? '') > touched(entry)
}

/**
 * Den Stand eines Reiters mit älterer Fassung (`theirs`) in den hiesigen einarbeiten.
 *
 * DER FEHLER, DEN DAS BEHEBT: der ältere Reiter kennt nicht, was hier eingetragen
 * wurde, und schreibt seinen Arbeitsstand darüber. Dieser hier übernahm ihn, und
 * die Messung war weg.
 *
 * Was nur er hat, kommt dazu; was er gelöscht hat, geht; was hier gelöscht oder
 * widerrufen ist, bleibt es. Steht derselbe Eintrag in zwei Fassungen da, bleibt
 * die hiesige, und seine kommt in `other` (`null`: gibt es nicht).
 */
export function joinOlder(mine: StoredData, theirs: StoredData, at: string): { data: StoredData; other: StoredData | null } {
  const there = new Map(theirs.athletes.map((a) => [a.id, a]))
  const left = goneBy(theirs.deletions, mine.deletions)
  const staying = mine.athletes.filter((a) => !left('person', a.id, { createdAt: a.createdAt }))
  const consents = new Map(mine.athletes.map((a) => [a.id, mergeConsents(a.health.consents, there.get(a.id)?.health.consents ?? [])]))
  const clean = (a: StoredAthlete): StoredAthlete => (consents.has(a.id) ? { ...a, health: withoutWithdrawn({ ...a.health, consents: consents.get(a.id)! }) } : a)
  const base: StoredData = {
    ...mine,
    testDays: mine.testDays.filter((d) => !left('testDays', d.id, d as unknown as Entry)),
    athletes: (staying.length > 0 ? staying : theirs.athletes).map((athlete) => {
      const goneThere = goneBy(there.get(athlete.id)?.deletions ?? [], athlete.deletions)
      return LIST_AREAS.reduce((a, area) => {
        const kept = [...entriesOf(a, area)].filter(([id, e]) => !goneThere(area, id, e)).map(([, e]) => e)
        return kept.length < listOf(a, area).length ? withList(a, area, kept) : a
      }, clean(athlete))
    }),
  }
  const theirsNow = { ...theirs, athletes: theirs.athletes.map(clean) }
  const plan = planRestore(base, theirsNow, { createdAt: null })

  /** Beide haben den Eintrag, und nichts belegt, dass der hiesige der jüngere ist. */
  const differing = plan.items.filter((i) => i.state === 'changed' && !(touched(i.backup) !== '' && touched(i.mine!) > touched(i.backup)))
  /** Tage, Körperwerte, Pläne und Profil: Angabe für Angabe. Was nur dort steht, kommt dazu; bei zwei verschiedenen bleibt die hiesige. */
  const filled = (i: RestoreItem): RestoreItem => {
    if (!isFieldArea(i.area as never)) return { ...i, result: i.mine! }
    const area = i.area as Parameters<typeof fieldsOf>[0]
    return { ...i, result: valueOf(area, new Map([...fieldsOf(area, i.backup), ...fieldsOf(area, i.mine!)]), i.mine!) }
  }
  const pending = new Map(differing.map((i) => [i.key, filled(i)]))
  const selected = new Set([...defaultSelection(plan), ...pending.keys()])
  const merged = applyRestore(base, theirsNow, { items: plan.items.map((i) => pending.get(i.key) ?? i), fresh: false }, selected, at).data
  const has = new Set(merged.athletes.map((a) => a.id))
  const days = new Set(merged.testDays.map((d) => d.id))
  const data: StoredData = {
    ...merged,
    deletions: joinedMarks(mine.deletions, theirs.deletions, (m) => (String(m.area) === 'testDays' ? days.has(m.id) : has.has(m.id))),
    athletes: merged.athletes.map((a) => {
      const marks = there.get(a.id)?.deletions
      return marks ? { ...a, deletions: joinedMarks(a.deletions, marks, (m) => LIST_AREAS.some((area) => area === m.area && entriesOf(a, area).has(m.id))) } : a
    }),
  }

  // In die Sicherung kommt nur, was im Bestand nicht ohnehin steht.
  const lost = differing.filter((i) => {
    if (!isFieldArea(i.area as never)) return true
    const area = i.area as Parameters<typeof fieldsOf>[0]
    const now = fieldsOf(area, pending.get(i.key)!.result)
    const known = area === 'athlete' || area === 'profile' ? new Set(['consent', 'isSelf', 'onboardingCompletedAt', 'onboardingStep', 'locale']) : new Set<string>()
    return [...fieldsOf(area, i.backup)].some(([k, v]) => !known.has(k) && hashOf(v) !== hashOf(now.get(k)))
  })
  if (lost.length === 0) return { data, other: null }
  const people = new Map<string, StoredAthlete>()
  for (const i of lost.filter((x) => x.area !== 'testDays')) {
    const from = there.get(i.athleteId)!
    const a = people.get(from.id) ?? { ...emptyAthlete(from.id), name: from.name, isSelf: from.isSelf, createdAt: from.createdAt, health: { ...emptyAthlete(from.id).health, consents: consents.get(from.id) ?? from.health.consents } }
    const area = LIST_AREAS.find((x) => x === i.area)
    people.set(from.id, area ? withList(a, area, [...listOf(a, area), i.backup]) : i.area === 'profile' ? { ...a, profile: from.profile } : { ...a, notes: from.notes, cockpit: from.cockpit, nutrition: from.nutrition, coachMaxAge: from.coachMaxAge, diaryFields: from.diaryFields, archived: from.archived })
  }
  const athletes = people.size > 0 ? [...people.values()] : [emptyAthlete()]
  return { data, other: { ...theirs, athletes, deletions: [], testDays: lost.filter((i) => i.area === 'testDays').map((i) => i.backup as unknown as StoredData['testDays'][number]), activeAthleteId: athletes[0].id } }
}

/** Welche fremden Fassungen dieser Reiter schon gesichert hat: der ältere schreibt sie mit jedem Speichern wieder. */
const setAsideOnce = new Set<string>()

/** Der Stand eines Reiters mit älterer Fassung, falls das der Text im Speicher ist und er sich ganz lesen lässt. */
function olderStand(raw: string): StoredData | null {
  try {
    const parsed = JSON.parse(raw) as { version?: unknown }
    if (typeof parsed.version !== 'number' || parsed.version >= CURRENT_SCHEMA_VERSION) return null
    const { data, report } = parseStoredData(parsed)
    // Nicht ganz lesbar: der gewöhnliche Weg legt das Abgewiesene beiseite.
    return report.quarantine.length > 0 ? null : data
  } catch {
    return null
  }
}

/** Für eine Sicherung vormerken, sofort und im Gerätespeicher: `finishEntered` bringt sie an ihren Platz. */
function noteCopy(more: StoredData): Entering {
  const at = new Date().toISOString()
  const user = readSyncOwner() ?? storedUser()?.id ?? ''
  const entry: Entering = { id: `${at}/${Math.random()}`, copy: { at, user, owner: user && printOf(readSyncState().pool ?? user) }, more, tab: '', since: 0 }
  if (user) writeEntering([...readEntering(), entry])
  return entry
}

/** Was aus der letzten abgewiesenen Eingabe wurde: gesichert, nicht gesichert, oder es gab nichts zu sichern. */
export type Refused = null | 'kept' | 'lost' | 'blocked'

/** Nachgeladen, sobald es gebraucht werden könnte; danach geht das Festhalten ohne zu warten. */
let keep: typeof import('./foreignKeep') | null = null
export const loadKeep = () => import('./foreignKeep').then((m) => (keep = m))

/** Warum eine Eingabe abgewiesen wurde: fremder Bestand, oder die gemeinte Person gibt es hier nicht mehr (`domain/goneAthletes.ts`). */
export type RefusedFor = 'foreign' | 'gone'

export function useForeignStore(mode: AppMode, store: RefObject<StoredData>) {
  // Abmelden lädt die App neu: das Konto dieses Reiters steht beim Start fest.
  const [openedBy] = useState(() => {
    const user = storedUser()?.id ?? readSyncOwner()
    openTabFor(user)
    return user
  })

  const foreignNow = useCallback((): Foreign => {
    // Beispieldaten gehören niemandem. In der Demo kann aber auch ein echter
    // Bestand liegen: sie ersetzt keinen, in dem schon etwas steht.
    if (mode === 'demo' && store.current.athletes.some((a) => a.id === DEMO_ATHLETE)) return null
    return foreignHere()
  }, [mode, store])

  const running = useRef<Promise<Refused>>(Promise.resolve(null))
  const [foreign, setForeign] = useState<Foreign>(foreignNow)
  const [refused, setRefused] = useState<Refused>(null)
  const [refusedGone, setRefusedGone] = useState<Refused>(null)
  useEffect(() => {
    const check = () => {
      const now = foreignNow()
      setForeign(now)
      if (!now) setRefused(null)
    }
    check()
    // Anmelden und Abmelden geschehen auch in anderen Reitern.
    // Und in ein ruhendes Fenster kommt jemand zurück, bevor es davon erfährt.
    const events = ['storage', 'focus', 'pageshow'] as const
    for (const e of events) window.addEventListener(e, check)
    document.addEventListener('visibilitychange', check)
    const off = onSyncStateChange(check)
    return () => {
      for (const e of events) window.removeEventListener(e, check)
      document.removeEventListener('visibilitychange', check)
      off()
    }
  }, [foreignNow])
  // Vorab laden: gebraucht wird es vielleicht erst ohne Netz.
  useEffect(() => {
    if (foreign) void loadKeep().catch(() => undefined)
  }, [foreign])

  // Neu geladen, bevor die letzte Eingabe in ihrer Sicherung lag: jetzt.
  useEffect(() => {
    if (readEntering().length > 0) running.current = running.current.then(loadKeep).then((m) => m.finishEntered()).then(() => null, () => null)
  }, [])
  const refuse = useCallback(
    (before: StoredData, next: StoredData, reason: RefusedFor = 'foreign') => {
      setForeign(foreignNow())
      const owner = readSyncOwner()
      const say = reason === 'gone' ? setRefusedGone : setRefused
      // Jede Abweisung ist eine neue Antwort, auch wenn sie gleich ausfällt.
      say(null)
      // Sofort festhalten, dann nacheinander sichern: jede Eingabe baut auf der Sicherung der vorigen auf.
      const noted = keep?.noteEntered(openedBy, owner, before, next, reason)
      running.current = running.current
        .then(loadKeep)
        .then((m) => m.keepEntered(noted === undefined ? m.noteEntered(openedBy, owner, before, next, reason) : noted))
        .catch(() => 'lost' as const)
        .then((outcome) => {
          say(outcome)
          return outcome
        })
    },
    [foreignNow, openedBy],
  )

  /** Den Stand einer älteren Fassung in den hiesigen einarbeiten ({@link joinOlder}) und speichern. `null`: kein Platz. */
  const join = useCallback((mine: StoredData, theirs: StoredData): StoredData | null => {
    const { data, other } = joinOlder(mine, theirs, new Date().toISOString())
    const print = other && hashOf(other.athletes.map((a) => ({ ...a, createdAt: '' }))) + hashOf(other.testDays)
    if (print && !setAsideOnce.has(print)) {
      setAsideOnce.add(print)
      const entry = noteCopy(other!)
      running.current = running.current.then(loadKeep).then((m) => m.keepEntered(entry)).then(() => null, () => null)
    }
    if (saveData(data)) return data
    // Kein Platz: Dann gilt der andere Stand, und was nur hier stand, wird eine Sicherung.
    running.current = running.current
      .then(() => Promise.all([loadKeep(), import('@/domain/unsent')]))
      .then(([m, { entered }]) => {
        const more = entered(theirs, mine, true)
        return more ? m.keepEntered(noteCopy(more)) : null
      })
      .then(() => null, () => null)
    return null
  }, [])
  /**
   * Vor jedem Übernehmen: Hat ein Reiter mit älterer Fassung geschrieben, steht
   * danach der zusammengeführte Stand im Speicher ({@link joinOlder}) — sofort:
   * schliesst jemand den Reiter gleich danach, fehlt nichts. Gibt den Text
   * zurück, der jetzt dasteht.
   */
  const joinedRaw = useCallback((raw: string | null): string | null => {
    // Beispieldaten gehören niemandem; vor einem fremden Bestand schreibt dieser Reiter nichts.
    if (raw == null || mode === 'demo' || foreignNow() != null || isWriteLocked()) return raw
    const now = readRaw()
    const theirs = now == null ? null : olderStand(now)
    if (!theirs) return raw
    return join(store.current, theirs) ? readRaw() : raw
  }, [mode, store, foreignNow, join])

  return { foreign, foreignNow, join, joinedRaw, refused, refusedGone, setRefusedGone, refuse, refusing: running }
}
