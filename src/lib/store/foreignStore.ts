import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { StoredData } from './localStore'
import type { AppMode } from './AppDataProvider'
import { CURRENT_SCHEMA_VERSION, emptyAthlete, parseStoredData } from './schema'
import { isWriteLocked, newId, readRaw, saveData, type StoredAthlete } from './localStore'
import { readEntering, readUnsent, writeEntering, type Entering } from './unsent'
import { foreignHere, onSyncStateChange, openTabFor, printOf, readSyncOwner, readSyncState } from '@/lib/supabase/syncState'
import { storedUser } from '@/lib/supabase/session'
import { applyRestore, byPerson, defaultSelection, planRestore, type RestoreItem } from '@/domain/restore'
import { mergeConsents, withoutWithdrawn } from '@/domain/healthConsent'
import { LIST_AREAS, entriesOf, fieldsOf, hashOf, isFieldArea, listOf, markKey, newerMark, valueOf, withList, type DeletionMark, type Entry } from '@/domain/syncRecords'

/**
 * Der Bestand auf diesem Gerät gehört nicht dem Konto, das hier arbeitet:
 * weder ansehen noch schreiben.
 *
 * DER FEHLER, DEN DAS BEHEBT: meldete sich am selben Gerät ein zweites Konto
 * an, wurde der Bestand des ersten zwar nicht abgeglichen, aber jede Messung
 * landete darin — und ging still in das erste Konto, sobald es sich wieder
 * anmeldete. Beim zweiten fehlte sie.
 *
 * `window`: dieser Reiter wurde unter einem anderen Konto geöffnet, oder das
 * hat sich in einem anderen Reiter abgemeldet; was darin noch steht, gehört
 * jenem. Er wird ganz verdeckt (`features/shared/WindowCover.tsx`): dort steht
 * vielleicht gerade eine Eingabe offen, die mit dem Bereich verschwände.
 *
 * `store`: sonst wechselt mit dem Konto auch der Bestand (`place.ts`). Ging das
 * nicht, etwa ohne IndexedDB, liegt der des anderen noch da. Dann zeigt die App
 * einen leeren, nichts von jenem.
 *
 * Gesperrt wird nur der Bestand, nicht die Eingabe: was jemand trotzdem
 * einträgt, liegt danach als Sicherung für das Konto da, unter dem dieser
 * Reiter geöffnet wurde (`foreignKeep.ts`) — auch ohne Netz und mitten am Testtag.
 */
export type Foreign = null | 'store' | 'window'

/** Zuletzt angelegt oder geändert; '' = der Eintrag sagt es nicht. Beide Reiter lesen dieselbe Uhr. */
const touched = (e: Entry): string => [e.updatedAt, e.createdAt].reduce<string>((m, v) => (typeof v === 'string' && v > m ? v : m), '')

/** Die Marken beider Reiter. Steht der Eintrag trotz Löschmarke noch da, sagt die Marke danach dasselbe. */
function joinedMarks(mine: DeletionMark[], theirs: DeletionMark[], alive: (m: DeletionMark) => boolean): DeletionMark[] {
  const marks = new Map(mine.map((m) => [markKey(m), m]))
  for (const m of theirs) marks.set(markKey(m), newerMark(marks.get(markKey(m)), m)!)
  return [...marks.values()].map((m) => (m.gone && alive(m) ? { ...m, n: m.n + 1, gone: false } : m))
}

/** Jeder neue Eintrag bekommt hier eine neue Kennung, und niemand ändert ihn später. */
const ONCE = new Set(['person', 'results', 'assessments', 'observations'])
/**
 * Wurde der Eintrag angefasst, nachdem er andernorts gelöscht war?
 *
 * DER FEHLER, DEN DAS BEHEBT: Ging auf einem anderen Gerät die Uhr nach, lag die
 * Löschung vor dem Anlegen, und die Messung kam auf allen Geräten zurück. Vor dem
 * Anlegen löscht niemand; so eine Marke gilt trotzdem. Nur bei {@link ONCE}:
 * Eine importierte Einheit trägt nach dem zweiten Import dieselbe Kennung.
 */
function editedSince(at: string, area: string, entry: Entry): boolean {
  if (ONCE.has(area) && typeof entry.createdAt === 'string' && entry.createdAt > at) return false
  return touched(entry) !== '' && touched(entry) >= at
}

/** Wann der andere Reiter das gelöscht hat; `undefined`: gar nicht, oder hier weiss man es schon. */
function goneBy(theirs: DeletionMark[], mine: DeletionMark[]): (area: string, id: string) => string | undefined {
  const own = new Map(mine.map((m) => [markKey(m), m.n]))
  const gone = new Map(theirs.filter((m) => m.gone && m.n > (own.get(markKey(m)) ?? 0)).map((m) => [markKey(m), m.at]))
  return (area, id) => gone.get(`${area}/${id}`)
}

/** Was in eine Sicherung kommt: ein Eintrag und die Person, bei der er stand. `null`: ein Testtag. */
interface Kept {
  from: StoredAthlete | null
  area: string
  entry: Entry
}
/** Name, Notiz, Profil und Einstellungen einer Person, ohne was sich von selbst setzt. */
const ownOf = (a: StoredAthlete): Map<string, string> =>
  new Map([...fieldsOf('athlete', a as unknown as Entry), ...fieldsOf('profile', a.profile as unknown as Entry)].filter(([k]) => !BY_ITSELF.has(k)).map(([k, v]) => [k, hashOf(v)]))
const BY_ITSELF = new Set(['consent', 'isSelf', 'onboardingCompletedAt', 'onboardingStep', 'locale'])
/**
 * Was an einer gelöschten Person nach ihrer Löschung noch eingetragen wurde.
 *
 * Name, Notiz und Profil tragen keine Zeit, und ging die Uhr beim Löschen nach,
 * sagt auch die der Einträge nichts. Dann zählt, was dieser Reiter von der Person
 * schon gesehen hat (`seen`): Steht es dort gleich, ist es nicht neu. Hat er sie
 * nie gesehen, bleibt im Zweifel alles in der Sicherung.
 */
function keptOf(from: StoredAthlete, at: string, seen: StoredData[]): Kept[] {
  const before = seen.flatMap((d) => d.athletes.filter((a) => a.id === from.id))
  const late = at < from.createdAt
  const kept: Kept[] = LIST_AREAS.flatMap((area) => {
    const known = new Set(before.flatMap((a) => listOf(a, area).map(hashOf)))
    return listOf(from, area).filter((e) => (late || touched(e) > at) && !known.has(hashOf(e))).map((entry) => ({ from, area, entry }))
  })
  const own = ownOf(from)
  const same = (a: StoredAthlete) => hashOf([...own]) === hashOf([...ownOf(a)])
  const blank = ownOf(emptyAthlete(from.id))
  const added = before.length > 0 ? !before.some(same) : [...own].some(([k, v]) => k !== 'name' && v !== blank.get(k))
  return added ? [...kept, { from, area: 'person', entry: {} as Entry }] : kept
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
 * die hiesige, und seine kommt in `other` (`null`: gibt es nicht). Dorthin kommt
 * auch, was einer der beiden nach der Löschung durch den anderen noch eingetragen hat;
 * `seen` sind Stände, die dieser Reiter schon kennt ({@link keptOf}).
 */
export function joinOlder(mine: StoredData, older: StoredData, at: string, seen: StoredData[] = []): { data: StoredData; other: StoredData | null } {
  const theirs = byPerson(mine, older, true)
  const there = new Map(theirs.athletes.map((a) => [a.id, a]))
  const left = goneBy(theirs.deletions, mine.deletions)
  const consents = new Map(mine.athletes.map((a) => [a.id, mergeConsents(a.health.consents, there.get(a.id)?.health.consents ?? [])]))
  const clean = (a: StoredAthlete): StoredAthlete => (consents.has(a.id) ? { ...a, health: withoutWithdrawn({ ...a.health, consents: consents.get(a.id)! }) } : a)
  const kept: Kept[] = []
  /** Geht der hiesige Eintrag mit der Löschung dort? */
  const goes = (at: string | undefined, area: string, entry: Entry): boolean => at !== undefined && !editedSince(at, area, entry)
  const staying = mine.athletes.filter((a) => {
    const at = left('person', a.id)
    if (at === undefined || !goes(at, 'person', { createdAt: a.createdAt })) return true
    kept.push(...keptOf(clean(a), at, seen))
    return false
  })
  // Hat jedes Fenster eine andere der beiden Personen gelöscht, bleibt niemand: ein leerer Anfang mit neuer Kennung, sonst höbe er eine Löschung auf.
  const goneHere = new Set(mine.deletions.filter((m) => m.gone && String(m.area) === 'person').map((m) => m.id))
  const people0 = [staying, theirs.athletes.filter((a) => !goneHere.has(a.id)), [{ ...emptyAthlete(), id: newId() }]].find((l) => l.length > 0)!
  const base: StoredData = {
    ...mine,
    testDays: mine.testDays.filter((d) => !goes(left('testDays', d.id), 'testDays', d as unknown as Entry)),
    athletes: people0.map((athlete) => {
      const goneThere = goneBy(there.get(athlete.id)?.deletions ?? [], athlete.deletions)
      return LIST_AREAS.reduce((a, area) => {
        const stays = [...entriesOf(a, area)].filter(([id, e]) => !goes(goneThere(area, id), area, e)).map(([, e]) => e)
        return stays.length < listOf(a, area).length ? withList(a, area, stays) : a
      }, clean(athlete))
    }),
  }
  const theirsNow = { ...theirs, athletes: theirs.athletes.map(clean) }
  const plan = planRestore(base, theirsNow, { createdAt: null, sameStore: true })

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
    const known = area === 'athlete' || area === 'profile' ? BY_ITSELF : new Set<string>()
    return [...fieldsOf(area, i.backup)].some(([k, v]) => !known.has(k) && hashOf(v) !== hashOf(now.get(k)))
  })
  kept.push(...lost.map((i) => ({ from: i.area === 'testDays' ? null : there.get(i.athleteId)!, area: i.area, entry: i.backup })))
  // Hier gelöscht und dort danach noch eingetragen: Gelöscht bleibt es, verloren geht es nicht.
  const at0 = new Map([...mine.deletions, ...mine.athletes.flatMap((a) => a.deletions.map((m) => ({ ...m, id: `${a.id}/${m.id}` })))].filter((m) => m.gone).map((m) => [`${m.area}/${m.id}`, m.at]))
  for (const i of plan.items.filter((x) => x.state === 'deleted')) {
    const from = theirsNow.athletes.find((a) => a.id === i.athleteId) ?? null
    const at = at0.get(i.area === 'person' || i.area === 'testDays' ? `${i.area}/${i.id}` : `${i.area}/${i.athleteId}/${i.id}`)
    if (at === undefined) continue
    if (i.area === 'person') kept.push(...keptOf(from!, at, seen))
    else if (editedSince(at, i.area, i.backup)) kept.push({ from, area: i.area, entry: i.backup })
  }
  if (kept.length === 0) return { data, other: null }
  const people = new Map<string, StoredAthlete>()
  for (const { from, area: name, entry } of kept) {
    if (!from) continue
    const a = people.get(from.id) ?? { ...emptyAthlete(from.id), name: from.name, isSelf: from.isSelf, createdAt: from.createdAt, ...(from.origins ? { origins: from.origins } : {}), ...(from.uid ? { uid: from.uid } : {}), health: { ...emptyAthlete(from.id).health, consents: consents.get(from.id) ?? from.health.consents } }
    const area = LIST_AREAS.find((x) => x === name)
    const b = name === 'profile' || name === 'person' ? { ...a, profile: from.profile } : a
    people.set(from.id, area ? withList(a, area, [...listOf(a, area), entry]) : name === 'profile' ? b : { ...b, notes: from.notes, cockpit: from.cockpit, nutrition: from.nutrition, coachMaxAge: from.coachMaxAge, diaryFields: from.diaryFields, archived: from.archived })
  }
  const athletes = people.size > 0 ? [...people.values()] : [emptyAthlete()]
  return { data, other: { ...theirs, athletes, deletions: [], testDays: kept.filter((k) => !k.from).map((k) => k.entry as unknown as StoredData['testDays'][number]), activeAthleteId: athletes[0].id } }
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

/** Die Sicherung, in die dieser Reiter legt, was er aus älteren Fassungen beiseitenimmt — auch nach dem Neuladen dieselbe. */
const JOINED_KEY = 'kydon.unsent.joined'

/**
 * Für eine Sicherung vormerken, sofort und im Gerätespeicher: `finishEntered` bringt sie an ihren Platz.
 * `grow`: in dieselbe wie beim letzten Mal, solange es sie noch gibt. Sonst läge für jedes Speichern des älteren Reiters eine eigene da.
 */
function noteCopy(more: StoredData, grow = false): Entering {
  const user = readSyncOwner() ?? storedUser()?.id ?? ''
  let at = new Date().toISOString()
  try {
    const last = grow ? sessionStorage.getItem(JOINED_KEY) : null
    if (last && [...readUnsent(user), ...readEntering().map((e) => e.copy)].some((c) => c.at === last && c.user === user && !c.kind)) at = last
    if (grow) sessionStorage.setItem(JOINED_KEY, at)
  } catch {
    /* Ohne Sitzungsspeicher: je Mal eine eigene. */
  }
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

  const running = useRef<Promise<Refused>>(Promise.resolve(null))
  const [foreign, setForeign] = useState<Foreign>(foreignHere)
  const [refused, setRefused] = useState<Refused>(null)
  const [refusedGone, setRefusedGone] = useState<Refused>(null)
  useEffect(() => {
    const check = () => {
      const now = foreignHere()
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
  }, [])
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
      setForeign(foreignHere())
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
    [openedBy],
  )

  /** Der Stand beim Öffnen und der letzte des älteren Reiters. */
  const seen = useRef<StoredData[]>([store.current])
  /** Den Stand einer älteren Fassung in den hiesigen einarbeiten ({@link joinOlder}) und speichern. `null`: kein Platz. */
  const join = useCallback((mine: StoredData, theirs: StoredData, known = seen.current): StoredData | null => {
    const { data, other } = joinOlder(mine, theirs, new Date().toISOString(), known)
    seen.current = [seen.current[0], theirs]
    const print = other && hashOf(other.athletes.map((a) => ({ ...a, createdAt: '' }))) + hashOf(other.testDays)
    if (print && !setAsideOnce.has(print)) {
      setAsideOnce.add(print)
      const entry = noteCopy(other!, true)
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
    if (raw == null || mode === 'demo' || foreignHere() != null || isWriteLocked()) return raw
    const now = readRaw()
    const theirs = now == null ? null : olderStand(now)
    if (!theirs) return raw
    return join(store.current, theirs) ? readRaw() : raw
  }, [mode, store, join])

  return { foreign, join, joinedRaw, refused, refusedGone, setRefusedGone, refuse, refusing: running }
}
