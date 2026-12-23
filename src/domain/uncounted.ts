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
