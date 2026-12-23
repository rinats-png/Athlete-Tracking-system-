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
  /** Wann die Haltezeit endet: beim ersten Absinken, nach einer erlaubten Korrektur oder nach dem Ablauf von 10.3390/app15052722 (Band 3 cm unter dem Becken, Ende beim zweiten Kontakt); 4 zählt jeden Formfehler, eine Korrektur (10.1186/s12889-018-5891-x) */
  stopRule: { 1: 'first_drop', 2: 'one_correction', 3: 'one_warning_hip_band', 4: 'one_warning_any_fault' },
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
  /** Bronco-Test: Rasen, Stollenschuhe und Fuss bei jeder Wende auf der Linie, oder anders gelaufen */
  broncoForm: { 1: 'grass_studs_foot_on_line', 2: 'other' },
  /** Positionsgruppe im Rugby Union: nur für den Vergleich, der Ablauf ist derselbe */
  rugbyPosition: { 1: 'front_row', 2: 'second_row', 3: 'back_row', 4: 'half_backs', 5: 'centres', 6: 'back_three' },
  /** Wende im Pendellauf: beide Füsse über die Linie oder nur berühren; 3: beide Füsse, in der Halle bestätigt */
  lineRule: { 1: 'both_feet_over', 2: 'touch_only', 3: 'both_feet_over_indoor' },
  /** Körperrudern an hüfthoher Stange oder modifizierter Klimmzug mit Band 20 cm unter der Stange */
  rowForm: { 1: 'hip_height_bar', 2: 'modified_pull_up' },
  /** Die Drückvariante im 10RM-Test; sie gilt für «Drücken 10RM», nicht für die Summe. 3 und 4: mit dem festgelegten Herantasten von 10.47206/ijsc.v1i1.40 */
  pressExercise: { 1: 'barbell_bench_press', 2: 'other_press', 3: 'bench_press_guided', 4: 'seated_front_press_guided' },
  /** Die Kniebeugevariante im 10RM-Test (Liste fachlich noch nicht durchgesehen) */
  squatExercise: { 1: 'back_squat', 2: 'front_squat', 3: 'goblet_squat', 4: 'other_squat' },
  /** Tragetest der Feuerwehr (Last, Strecke und Absetzen festgelegt) oder eigene Last und Strecke */
  carryForm: { 1: '2x18_kg_4x22_86_m', 2: 'other_load_or_course' },
  /** Tragetest: gilt das eingetragene Gewicht je Hand oder für beide zusammen? */
  loadBasis: { 1: 'per_hand', 2: 'both_hands' },
  /** Rücken: wurde jeder Armzug gezählt oder der ganze Zyklus (links und rechts)? */
  strokeUnit: { 1: 'arm_strokes', 2: 'full_cycles' },
  /** Zehn Sprünge: Mittel aller Sprünge, der fünf besten oder der fünf besten aus dem besten von drei Durchgängen (10.3390/sports14110482) */
  jumpForm: { 1: 'all_ten', 2: 'best_five', 3: 'best_five_of_three_sets' },
  /** Kraft-Geschwindigkeits-Test: Reibungsergometer, 4 × 7 s gegen 2 bis 5 kg, oder anders */
  fvForm: { 1: 'friction_4x7_s_2_to_5_kg', 2: 'other' },
  /** Stufung und Schwellenmodell gehören zusammen: jede andere Verbindung ist ein anderer Test */
  lactateForm: { 1: 'treadmill_4_mmol', 2: 'treadmill_mod_dmax', 3: 'other' },
  /** Anlauf vor der fliegenden 20-m-Messstrecke, aus dem Stand; 20 m ist auch der Abschnitt 20–40 m eines 40-m-Sprints */
  flyingRunUp: { 1: 'standing_20_m', 2: 'standing_30_m', 3: 'other' },
  /** Gelaufene Strecke im 1,5-Meilen-Lauf: 2414 m wie in der Anleitung oder 2,4 km als sechs Bahnrunden (10.3389/fpubh.2023.1076065); nie ineinander umgerechnet */
  runDistance: { 1: '1_5_miles_2414_m', 2: '2_4_km_2400_m' },
  /** 5-10-5: anderer Start oder andere Pausen, oder der Ablauf von 10.3390/children8090748 */
  startForm: { 1: 'other', 2: 'three_point_right_first_30_s_rest' },
} as const satisfies Record<string, Record<number, string>>

export type VariantKey = keyof typeof VARIANT_CODES

/** Strecke, wo eine Variante eine andere hat als die Anleitung. Ohne Angabe gilt die Anleitung. */
const VARIANT_DISTANCE_M: Partial<Record<string, { key: VariantKey; meters: Record<number, number> }>> = {
  run_1_5_mile: { key: 'runDistance', meters: { 2: 2400 } },
}

/** Die gelaufene Strecke eines Tests mit fester Strecke; `standard` ist die der Anleitung. */
export function runMeters(slug: string, values: Record<string, number>, standard: number): number {
  const variant = VARIANT_DISTANCE_M[slug]
  return (variant && variant.meters[values[variant.key]]) ?? standard
}

/** Angaben, die nur zu bestimmten Antworten einer anderen gehören. Sonst werden sie weder gefragt noch gespeichert. */
export const VARIANT_ONLY_WITH: Partial<Record<string, { key: VariantKey; values: readonly number[] }>> = {
  liftGear: { key: 'liftEvent', values: [1, 2] },
  dopingTested: { key: 'liftEvent', values: [1, 2] },
}

/** Angaben, die je nach den übrigen Eingaben gar nichts beschreiben. */
export const VARIANT_ASKED_WHEN: Partial<Record<string, (values: Record<string, number | null | undefined>) => boolean>> = {
  // Die feste Vorschrift nennt die Gewichte schon.
  loadBasis: (values) => values.carryForm !== 1,
  strokeUnit: (values) => values.strokeCount != null,
}

/** Ändert den Hauptwert nicht (Vergleichsgruppe, Zählweise der Züge): trennt weder Verlauf noch Bestwert. */
export const VARIANT_NOT_SEPARATING: ReadonlySet<string> = new Set<VariantKey>(['dopingTested', 'rugbyPosition', 'strokeUnit'])

/** Das Auswahlfeld einer Variante; `choices` schränkt ein, wo ein Test nicht alle zulässt. */
export const variantField = (key: VariantKey, choices: readonly number[] = Object.keys(VARIANT_CODES[key]).map(Number)): TestField => ({
  key,
  type: 'choice',
  required: false,
  min: Math.min(...choices),
  max: Math.max(...choices),
  choices,
})
