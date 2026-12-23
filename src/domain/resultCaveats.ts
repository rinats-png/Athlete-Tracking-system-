import { distanceNotStated, incomparableReason } from '@/domain/protocolMatch'
import { isOutdatedProtocol } from '@/domain/protocolRevision'
import type { StoredResult } from '@/lib/store/localStore'

/** Ab dieser mittleren Flugzeit je Sprung (rund 1,2 m Höhe) stimmt die Eingabe nicht. Festlegung von KYDON. */
const BOSCO_MAX_FLIGHT_S = 1

/** Vorbehalte zu einem gespeicherten Ergebnis als Textschlüssel; sie ändern weder Wert noch Status. */
export function resultCaveats(result: StoredResult): string[] {
  const v = result.values
  const out: string[] = []
  if (result.metrics.vo2max_ift_ml_kg_min != null) out.push('caveat.vo2maxIft')
  if (result.metrics.pmax_w_per_kg_fv != null) out.push('caveat.pmax')
  if (result.testSlug === 'ruffier_dickson_test' && v.hrEnd < v.hrRest) out.push('caveat.ruffierOrder')
  if (result.testSlug === 'drop_jump_rsi' && v.flightTimeMs != null && v.reboundHeightCm != null) out.push('caveat.dropHeight')
  if (result.testSlug === 'bosco_jump_60s' && v.jumpCount > 0 && v.totalFlightTimeS / v.jumpCount >= BOSCO_MAX_FLIGHT_S) out.push('caveat.boscoFlight')
  if (distanceNotStated(result)) out.push('caveat.noDistance')
  return out
}

/**
 * Kurzvermerk, der überall neben dem Wert steht, wo er gezeigt wird: nach
 * früherer Anleitung gemessen oder mit nichts vergleichbar (`incomparableReason`).
 * Der ausführliche Grund steht am Ergebnis.
 */
export function resultMark(result: Pick<StoredResult, 'testSlug' | 'protocol' | 'values'>): 'protocol.outdatedShort' | 'protocol.incompleteShort' | 'protocol.notComparableShort' | null {
  if (isOutdatedProtocol(result)) return 'protocol.outdatedShort'
  const reason = incomparableReason(result)
  // Wie die Datenqualität: fehlt eine Pflichtangabe, ist es «unvollständig».
  if (reason === 'quality.missingCondition' || reason === 'quality.unverifiable') return 'protocol.incompleteShort'
  return reason ? 'protocol.notComparableShort' : null
}
