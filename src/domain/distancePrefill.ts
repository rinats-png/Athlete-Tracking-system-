import type { StoredResult } from '@/lib/store/localStore'
import { CONDITION_FIELDS } from './protocolMatch'

/**
 * Die Strecke der jüngsten Messung als Vorbelegung, nur bei den Tests mit Last
 * über eine Strecke (Betreiberentscheidung 23). Sonst null. Eigene Datei, weil
 * nur die nachgeladenen Erfassungsbildschirme sie brauchen.
 */
export function lastDistance(results: readonly Pick<StoredResult, 'testSlug' | 'values' | 'performedAt'>[], testSlug: string): number | null {
  const keys = CONDITION_FIELDS[testSlug]
  if (!keys?.includes('loadKg') || !keys.includes('distanceM')) return null
  const stated = results.filter((r) => r.testSlug === testSlug && r.values.distanceM != null)
  return stated.reduce<(typeof stated)[number] | null>((a, r) => (a == null || r.performedAt > a.performedAt ? r : a), null)?.values.distanceM ?? null
}
