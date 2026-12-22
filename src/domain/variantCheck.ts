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
 * Mittelwerte nicht genau; stammt er aus den fünf besten, liegt er etwas höher.
 * Nach oben gilt deshalb die geometrische Mitte zu Flugzeit durch Kontaktzeit,
 * der anderen üblichen Rechnung. Bis 60 cm liegt diese mindestens 16 % höher
 * und wird immer erkannt.
 */
const RSI_TOLERANCE = 0.15
const GRAVITY = 9.81

function rsiFits(rsi: number, heightCm: number, contactMs: number): boolean {
  const height = heightCm / 100
  const byHeight = height / (contactMs / 1000)
  const flightOverHeight = Math.sqrt((8 * height) / GRAVITY) / height
  const upper = Math.max(1 + RSI_TOLERANCE, Math.sqrt(flightOverHeight))
  return rsi >= byHeight * (1 - RSI_TOLERANCE) && rsi <= byHeight * upper
}

export function entryConflict(testSlug: string, values: Values | undefined): EntryConflict | null {
  if (!values) return null
  if (testSlug === 'farmers_carry' && values.carryForm === 1) {
    const { loadKg, distanceM } = values
    const loadFits = loadKg == null || CARRY_LOADS_KG.some((kg) => Math.abs(loadKg - kg) <= CARRY_LOAD_TOLERANCE_KG)
    const distanceFits = distanceM == null || Math.abs(distanceM - CARRY_DISTANCE_M) <= CARRY_DISTANCE_TOLERANCE_M
    return loadFits && distanceFits ? null : 'carryMismatch'
  }
  if (testSlug === 'multiple_jump_test' && values.rsi != null && values.meanJumpHeightCm && values.meanContactTimeMs) {
    return rsiFits(values.rsi, values.meanJumpHeightCm, values.meanContactTimeMs) ? null : 'rsiMismatch'
  }
  return null
}
