import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppMode } from './AppDataProvider'
import type { StoredData } from './localStore'
import { onSyncStateChange, readSyncOwner, storeIsForeign } from '@/lib/supabase/syncState'
import { storedUser } from '@/lib/supabase/session'
import { workoutsFor } from '@/lib/activeWorkout'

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
/** Was aus der letzten abgewiesenen Eingabe wurde: gesichert, nicht gesichert, oder es gab nichts zu sichern. */
export type Refused = null | 'kept' | 'lost' | 'blocked'

export function useForeignStore(mode: AppMode) {
  // Abmelden lädt die App neu: das Konto dieses Reiters steht beim Start fest.
  const [openedBy] = useState(() => {
    const user = storedUser()?.id ?? readSyncOwner()
    workoutsFor(user)
    return user
  })

  const foreignNow = useCallback((): Foreign => {
    if (mode === 'demo') return null
    const user = storedUser()?.id
    if (user && openedBy && user !== openedBy) return 'window'
    return storeIsForeign() ? 'store' : null
  }, [mode, openedBy])

  const [foreign, setForeign] = useState<Foreign>(foreignNow)
  const [refused, setRefused] = useState<Refused>(null)
  useEffect(() => {
    const check = () => {
      const now = foreignNow()
      setForeign(now)
      if (!now) setRefused(null)
    }
    check()
    // Anmelden und Abmelden geschehen auch in anderen Reitern.
    window.addEventListener('storage', check)
    const off = onSyncStateChange(check)
    return () => {
      window.removeEventListener('storage', check)
      off()
    }
  }, [foreignNow])
  // Vorab laden: gebraucht wird es vielleicht erst ohne Netz.
  useEffect(() => {
    if (foreign) void import('./foreignKeep').catch(() => undefined)
  }, [foreign])

  const running = useRef<Promise<void>>(Promise.resolve())
  const refuse = useCallback(
    (before: StoredData, next: StoredData) => {
      setForeign(foreignNow())
      const owner = readSyncOwner()
      // Nacheinander: jede Eingabe baut auf der Sicherung der vorigen auf.
      running.current = running.current
        .then(() => import('./foreignKeep'))
        .then((m) => m.keepEntered(openedBy, owner, before, next))
        .catch(() => 'lost' as const)
        .then(setRefused)
    },
    [foreignNow, openedBy],
  )

  return { foreign, foreignNow, refused, refuse, refusing: running }
}
