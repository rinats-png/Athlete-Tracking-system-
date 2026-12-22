/**
 * Widersprüche zwischen Angaben derselben Messung, die einen Vergleich
 * ausschliessen: Die gewählte Durchführung sagt etwas anderes als die
 * eingetragenen Zahlen. Gespeichert wird trotzdem, was eingetragen ist;
 * erraten oder umgerechnet wird nichts.
 */

type Values = Record<string, number | null | undefined>
export type EntryConflict = 'carryMismatch' | 'rsiMismatch'

/** Tragetest der Feuerwehr: 2 × 18 kg über 4 × 22,86 m. Das Gewicht ist je Hand oder zusammen eingetragen. */
const CARRY_LOADS_KG = [18, 36]
const CARRY_LOAD_TOLERANCE_KG = 1
const CARRY_DISTANCE_M = 91.44
const CARRY_DISTANCE_TOLERANCE_M = 1.5

/**
 * Der Index ist ein Mittel über einzelne Sprünge und trifft den Quotienten der
 * Mittelwerte nicht genau. Flugzeit durch Kontaktzeit, die andere übliche
 * Rechnung, liegt bei Sprüngen bis 60 cm immer mindestens 16 % höher.
 */
const RSI_TOLERANCE = 0.15

export function entryConflict(testSlug: string, values: Values | undefined): EntryConflict | null {
  if (!values) return null
  if (testSlug === 'farmers_carry' && values.carryForm === 1) {
    const { loadKg, distanceM } = values
    const loadFits = loadKg == null || CARRY_LOADS_KG.some((kg) => Math.abs(loadKg - kg) <= CARRY_LOAD_TOLERANCE_KG)
    const distanceFits = distanceM == null || Math.abs(distanceM - CARRY_DISTANCE_M) <= CARRY_DISTANCE_TOLERANCE_M
    return loadFits && distanceFits ? null : 'carryMismatch'
  }
  if (testSlug === 'multiple_jump_test' && values.rsi != null && values.meanJumpHeightCm && values.meanContactTimeMs) {
    const expected = (values.meanJumpHeightCm * 10) / values.meanContactTimeMs
    return Math.abs(values.rsi / expected - 1) <= RSI_TOLERANCE ? null : 'rsiMismatch'
  }
  return null
}
