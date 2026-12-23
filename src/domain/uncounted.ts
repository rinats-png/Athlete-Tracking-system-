import { axisById } from '@/data/profileAxes'
import { getTest } from '@/data/testCatalog'
import { incomparableReason } from '@/domain/protocolMatch'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Frühere Messungen desselben Tests, die nicht wegen anderer Bedingungen
 * fehlen, sondern weil sie keinen vergleichbaren Wert haben: entfallen oder
 * ohne Pflichtangabe. `ranked` sind jene davon, die noch einen Wert tragen.
 */
export function uncountedBefore(results: StoredResult[], result: StoredResult): { total: number; ranked: number } {
  const without = results.filter(
    (r) => r.testSlug === result.testSlug && r.id !== result.id && r.performedAt < result.performedAt && (r.score == null || incomparableReason(r) != null),
  )
  return { total: without.length, ranked: without.filter((r) => r.score != null).length }
}

/**
 * Für diese Achse ist gemessen, aber keine Messung trägt einen verwertbaren
 * Wert. Dann heisst es «ohne Wert», nicht «nicht gemessen».
 */
export function unvaluedAxis(results: StoredResult[], axisId: string): boolean {
  const source = axisById(axisId)?.source
  if (!source) return false
  const mine = results.filter((r) =>
    source.kind === 'dimension' ? source.dimension in (getTest(r.testSlug)?.dimensionMetrics ?? {}) : source.metricKey in r.metrics,
  )
  return mine.length > 0 && !mine.some((r) => r.score != null && incomparableReason(r) == null)
}
