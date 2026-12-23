import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { AppMode } from './AppDataProvider'
import type { StoredData } from './localStore'
import { DEMO_ATHLETE } from './placeholder'
import { readEntering } from './unsent'
import { foreignHere, onSyncStateChange, openTabFor, readSyncOwner } from '@/lib/supabase/syncState'
import { storedUser } from '@/lib/supabase/session'
import { stripHealth } from '@/lib/supabase/series'
import { nachladen } from '@/lib/nachladen'
import { athleteWithoutSensitive } from '@/domain/sensitiveData'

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

/** Was aus der letzten abgewiesenen Eingabe wurde: gesichert, nicht gesichert, oder es gab nichts zu sichern. */
export type Refused = null | 'kept' | 'lost' | 'blocked'

/** Nachgeladen, sobald es gebraucht werden könnte; danach geht das Festhalten ohne zu warten. */
let keep: typeof import('./foreignKeep') | null = null
const holeKeep = () => import('./foreignKeep').then((m) => (keep = m))
/** Kommt es nicht an, erfährt es der Aufrufer sofort; im Hintergrund folgt der nächste Versuch. */
export const loadKeep = () =>
  holeKeep().catch((e: unknown) => {
    void nachladen(holeKeep)
    throw e
  })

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

  const running = useRef<Promise<Refused>>(Promise.resolve(null))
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

  return { foreign, foreignNow, refused, refusedGone, setRefusedGone, refuse, refusing: running }
}
