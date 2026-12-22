import type { TestField } from './testCatalog'

/**
 * Untersuchte Varianten eines Tests: Angaben zur Durchführung, die den Wert
 * verschieben und deshalb zur Messung gehören (Körperhaltung, Haltezeit,
 * Schlagart, Körperseite, Griff).
 *
 * WO SIE STEHEN: als Kennzahl in `values`, wie Ballgewicht oder Fallhöhe.
 * Damit trennen Verlauf, Bestwert, Vergleich und Referenzauswahl sie über
 * dieselben Regeln wie jede andere Vorgabe (`protocolKey`, `requires.values`),
 * und der Bestand braucht keine Migration. Das Messverfahren (Matte,
 * Lichtschranke …) steht weiterhin in `protocol.method`, das Gerät im Kontext.
 *
 * NIE PFLICHT, NIE GERATEN: ohne Angabe ist die Variante unbekannt. Ältere
 * Messungen bleiben, wie sie sind, und lassen sich über «Wert korrigieren»
 * ergänzen.
 *
 * Eine vergebene Zahl behält ihre Bedeutung für immer; neue kommen dazu.
 */
export const VARIANT_CODES = {
  /** Körper- und Armhaltung; 2 ist die Haltung der Anleitung (Ellbogen gebeugt), 3 der hängende, gestreckte Arm */
  posture: { 1: 'seated', 2: 'standing', 3: 'standing_arm_straight' },
  /** Haltezeit in der Hocke: die Zahl ist die Dauer in Sekunden */
  holdSeconds: { 2: '2_s', 3: '3_s', 4: '4_s' },
  takeOff: { 1: 'standing', 2: 'approach_step' },
  punchType: { 1: 'jab', 2: 'cross', 3: 'hook', 4: 'uppercut' },
  bodySide: { 1: 'left', 2: 'right' },
  pullGrip: { 1: 'overhand', 2: 'neutral', 3: 'underhand' },
  /** Bahnlänge in Metern; andere Bahnen bleiben ohne Angabe. Die Lagentests führen dieselbe Angabe als Zahl. */
  poolLengthM: { 25: '25_m', 50: '50_m' },
  /** Offiziell gemessene Wettkampfzeit oder Zeit aus Test und Training */
  raceTime: { 1: 'official_competition', 2: 'test_or_training' },
  /** Bremslast in Promille des Körpergewichts (75 = 7,5 %) */
  brakeLoad: { 75: '7_5_percent', 90: '9_percent', 100: '10_percent' },
  /** Wann die Haltezeit endet: beim ersten Absinken oder nach einer erlaubten Korrektur */
  stopRule: { 1: 'first_drop', 2: 'one_correction' },
  /** Last eines festen Workouts: wie in der Anleitung oder abgeändert */
  workoutLoad: { 1: 'as_prescribed', 2: 'scaled' },
  /** Rahmen eines Maximalversuchs: Wettkampf im Dreikampf, Wettkampf nur in dieser Übung oder kein Wettkampf */
  liftEvent: { 1: 'competition_full_meet', 2: 'competition_single_lift', 3: 'test_or_training' },
  /** Ausrüstung im Wettkampf: ohne (Kniehülsen erlaubt) oder mit Kniebandagen oder Stützanzug */
  liftGear: { 1: 'raw', 2: 'wraps_or_suit' },
  /** Kategorie des Wettkampfs, nicht die Person: als dopinggeprüft geführt oder nicht so vermerkt */
  dopingTested: { 1: 'tested_category', 2: 'not_listed_as_tested' },
  /** 40-Sekunden-Form (UKK) oder ohne Zeitgrenze, gestreckt oder auf den Knien */
  pushUpForm: { 1: '40_s_straight', 2: '40_s_knees', 3: 'untimed_straight', 4: 'untimed_knees' },
} as const satisfies Record<string, Record<number, string>>

export type VariantKey = keyof typeof VARIANT_CODES

/** Angaben, die nur zu bestimmten Antworten einer anderen gehören. Sonst werden sie weder gefragt noch gespeichert. */
export const VARIANT_ONLY_WITH: Partial<Record<string, { key: VariantKey; values: readonly number[] }>> = {
  liftGear: { key: 'liftEvent', values: [1, 2] },
  dopingTested: { key: 'liftEvent', values: [1, 2] },
}

/** Beschreibt nur die Vergleichsgruppe, nicht die Durchführung: trennt weder Verlauf noch Bestwert. */
export const VARIANT_NOT_SEPARATING: ReadonlySet<string> = new Set<VariantKey>(['dopingTested'])

/** Das Auswahlfeld einer Variante; `choices` schränkt ein, wo ein Test nicht alle zulässt. */
export const variantField = (key: VariantKey, choices: readonly number[] = Object.keys(VARIANT_CODES[key]).map(Number)): TestField => ({
  key,
  type: 'choice',
  required: false,
  min: Math.min(...choices),
  max: Math.max(...choices),
  choices,
})
