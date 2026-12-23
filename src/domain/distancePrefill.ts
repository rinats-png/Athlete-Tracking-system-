import type { StoredResult } from '@/lib/store/localStore'
import { CONDITION_FIELDS } from './protocolMatch'
import { variantKeyOf } from './testVariantEntry'

/**
 * Die Strecke der jüngsten Messung derselben Variante als Vorbelegung, nur bei
 * den Tests mit Last über eine Strecke (Betreiberentscheidung 23). Sonst null. Eigene Datei, weil
 * nur die nachgeladenen Erfassungsbildschirme sie brauchen.
 */
export function lastDistance(results: readonly Pick<StoredResult, 'testSlug' | 'values' | 'performedAt'>[], testSlug: string, chosen: Record<string, number | null | undefined> = {}): number | null {
  const keys = CONDITION_FIELDS[testSlug]
  if (!keys?.includes('loadKg') || !keys.includes('distanceM')) return null
  const variant = variantKeyOf({ testSlug, values: chosen as Record<string, number> })
  const stated = results.filter((r) => r.testSlug === testSlug && r.values.distanceM != null && variantKeyOf(r) === variant)
  return stated.reduce<(typeof stated)[number] | null>((a, r) => (a == null || r.performedAt > a.performedAt ? r : a), null)?.values.distanceM ?? null
}
