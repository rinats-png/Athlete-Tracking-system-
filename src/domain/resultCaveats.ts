import { SERIES_MAX_FLIGHT_S } from '@/domain/entryHints'
import { hasTransitions, incomparableReason, notAborted } from '@/domain/protocolMatch'
import { isOutdatedProtocol } from '@/domain/protocolRevision'
import type { StoredResult } from '@/lib/store/localStore'

/** Vorbehalte zu einem gespeicherten Ergebnis als Textschlüssel; sie ändern weder Wert noch Status. */
export function resultCaveats(result: StoredResult): string[] {
  const v = result.values
  const out: string[] = []
  if (result.metrics.vo2max_ift_ml_kg_min != null) out.push('caveat.vo2maxIft')
  if (result.metrics.pmax_w_per_kg_fv != null) out.push('caveat.pmax')
  if (result.testSlug === 'ruffier_dickson_test' && v.hrEnd < v.hrRest) out.push('caveat.ruffierOrder')
  if (result.testSlug === 'drop_jump_rsi' && v.flightTimeMs != null && v.reboundHeightCm != null) out.push('caveat.dropHeight')
  if (result.testSlug === 'bosco_jump_60s' && v.jumpCount > 0 && v.totalFlightTimeS / v.jumpCount >= SERIES_MAX_FLIGHT_S) out.push('caveat.boscoFlight')
  if (result.testSlug === 'hyrox_simulation' && !hasTransitions(result)) out.push('caveat.noTransitions')
  return out
}

/**
 * Kurzvermerk, der überall neben dem Wert steht, wo er gezeigt wird: abgebrochen, nach
 * früherer Anleitung gemessen oder mit nichts vergleichbar (`incomparableReason`).
 * Der ausführliche Grund steht am Ergebnis.
 */
export function resultMark(result: Pick<StoredResult, 'testSlug' | 'protocol' | 'values'>): 'protocol.abortedShort' | 'protocol.outdatedShort' | 'protocol.notComparableShort' | null {
  if (!notAborted(result)) return 'protocol.abortedShort'
  if (isOutdatedProtocol(result)) return 'protocol.outdatedShort'
  return incomparableReason(result) ? 'protocol.notComparableShort' : null
}
