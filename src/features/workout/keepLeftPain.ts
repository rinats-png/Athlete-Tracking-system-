import type { TFunction } from 'i18next'
import { leftPain, leftReport } from '@/domain/pendingReport'
import { sessionName } from '@/features/plan/planText'
import { addPendingReport } from '@/lib/pendingReports'
import { newId, type StoredAthlete } from '@/lib/store/localStore'

/**
 * Angekreuzte Beschwerden verlassener Einheiten (`data.units`) merken, bevor die
 * laufende Einheit verschwindet (`path`: die gezeigte Einheit). Liefert je Meldung, ob nachgefragt wird oder sie ohne Einheit blieb.
 */
export function keepLeftPain(data: unknown, path: string, athlete: StoredAthlete, owner: string | null, day: string, t: TFunction): ('ask' | 'loose')[] {
  return leftPain(data, path).map(([key, finish]) => {
    const r = leftReport(newId(), athlete, owner, day, key, finish, (s) => sessionName(s, t))
    addPendingReport(r)
    return r.ask ? 'ask' : 'loose'
  })
}
