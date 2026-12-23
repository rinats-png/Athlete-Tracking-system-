import type { TFunction } from 'i18next'
import { leftReport, viewedPain } from '@/domain/pendingReport'
import { sessionName } from '@/features/plan/planText'
import { addPendingReport } from '@/lib/pendingReports'
import { newId, type StoredAthlete } from '@/lib/store/localStore'

type Draft = { finish: { pain: boolean; minutes?: number | null; feedback?: number | null } }

/**
 * Angekreuzte Beschwerden verlassener Einheiten (`data.units`) merken, bevor die
 * laufende Einheit verschwindet. `path`: die gezeigte Einheit, ihr Entwurf zählt
 * nicht. Liefert je Meldung, ob nachgefragt wird oder sie ohne Einheit blieb.
 */
export function keepLeftPain(data: unknown, path: string, athlete: StoredAthlete, owner: string | null, day: string, t: TFunction): ('ask' | 'loose')[] {
  const units = Object.entries((data as { units?: Record<string, Draft> } | null)?.units ?? {}).filter(([, u]) => u?.finish)
  const query = new URLSearchParams(path.split('?')[1] ?? '')
  const shown = `${query.get('s')}|${query.get('d')}`
  const rest = units.filter(([key]) => key !== query.get('s'))
  return viewedPain(rest, shown).map((key) => {
    const r = leftReport(newId(), athlete, owner, day, key, new Map(rest).get(key)!.finish, (s) => sessionName(s, t))
    addPendingReport(r)
    return r.ask ? 'ask' : 'loose'
  })
}
