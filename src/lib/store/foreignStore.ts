import { useCallback, useEffect, useRef, useState } from 'react'
import type { StoredData } from './localStore'
import { readEntering } from './unsent'
import { foreignHere, onSyncStateChange, openTabFor, readSyncOwner } from '@/lib/supabase/syncState'
import { storedUser } from '@/lib/supabase/session'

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

/** Was aus der letzten abgewiesenen Eingabe wurde: gesichert, nicht gesichert, oder es gab nichts zu sichern. */
export type Refused = null | 'kept' | 'lost' | 'blocked'

/** Nachgeladen, sobald es gebraucht werden könnte; danach geht das Festhalten ohne zu warten. */
let keep: typeof import('./foreignKeep') | null = null
export const loadKeep = () => import('./foreignKeep').then((m) => (keep = m))

/** Warum eine Eingabe abgewiesen wurde: fremder Bestand, oder die gemeinte Person gibt es hier nicht mehr (`domain/goneAthletes.ts`). */
export type RefusedFor = 'foreign' | 'gone'

export function useForeignStore() {
  // Abmelden lädt die App neu: das Konto dieses Reiters steht beim Start fest.
  const [openedBy] = useState(() => {
    const user = storedUser()?.id ?? readSyncOwner()
    openTabFor(user)
    return user
  })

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

  const running = useRef<Promise<Refused>>(Promise.resolve(null))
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

  return { foreign, refused, refusedGone, setRefusedGone, refuse, refusing: running }
}
