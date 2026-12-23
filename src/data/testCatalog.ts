import type { DeriveContext, PutMetric } from './testDerive'
import type { EquipmentId } from './equipment'
import { TEST_CLASSIFICATION, type TestClassification } from './testClassification'

/** Abschnitt einer Testuhr: eine Serie oder die Pause danach. */
export interface TestPhase {
  seconds: number
  rest?: boolean
}

/**
 * Testkatalog als Client-Daten.
 *
 * Spiegelt `public.test_definitions` samt Übersetzungen aus der Datenbank. Die
 * Doppelung ist beabsichtigt: der Gastmodus speichert ausschliesslich lokal und
 * muss ohne Netz und ohne Konto vollständig funktionieren — inklusive
 * Testauswahl, Protokolltexten und Metrikberechnung.
 *
 * Einzige Quelle der Wahrheit bleibt die Migration
 * `20260829120800_seed_test_catalog.sql`. Ändert sich dort etwas, ist diese
 * Datei mitzuziehen; der Test `catalog.spec.ts` vergleicht beide Seiten
 * über die Slugs.
 */

import {
  AGILITY_TESTS,
  CONDITIONING_TESTS,
  ENDURANCE_TESTS,
  JUMP_TESTS,
  REPEATED_JUMP,
  SPEED_TESTS,
  STRENGTH_TESTS,
} from './testCatalogAdditions'
import { SPORT_SPECIFIC_TESTS } from './testCatalogSportSpecific'
import { DOCUMENT_TESTS } from './testCatalogDocument'
import { EXTENDED_TESTS } from './testCatalogExtended'
import { LIBRARY_TESTS } from './testCatalogLibrary'
import { PROGRAM_TESTS } from './testCatalogProgram'
import { FIELD_V2_TESTS } from './testCatalogFieldV2'
import { REACTION_TESTS } from './testCatalogReaction'
import { vo2maxFromBeepTest, vo2maxFromCooper } from '@/lib/metrics'
import { deriveRowing } from './testDeriveShared'
import { variantField } from './testVariants'

export type FieldType = 'number' | 'integer' | 'duration' | 'rpe' | 'stages' | 'choice'

export interface TestField {
  key: string
  /** Eigene Beschriftung (`fields.<labelKey>`), wo die gemeinsame des Schlüssels missverständlich ist. */
  labelKey?: string
  type: FieldType
  unit?: string
  required: boolean
  min?: number
  max?: number
  step?: number
  /**
   * Nur bei `choice`: die zulässigen Kennzahlen der Messvariante. Gespeichert
   * wird die Zahl in `values` — sie ist eine Bedingung der Messung, nie eine
   * Leistung (`domain/testVariants.ts`). Beschriftung: `variants.<key>.<Zahl>`.
   * Eine vergebene Zahl wird nie umgedeutet.
   */
  choices?: readonly number[]
}

export type ProtocolMode = 'countdown' | 'stopwatch' | 'amrap' | 'attempts' | 'stages'

/**
 * Ein Test in drei Schichten (Befund 04).
 *
 *   Protokoll  — was der Athlet tut und welche Rohwerte dabei entstehen:
 *                `fields`, `protocol`, `requiresBodyWeight`, `setting`,
 *                `variant` und die Texte.
 *   Kennzahlen — `derive` und `derivedMetrics`, unmittelbar neben den
 *                Feldern, aus denen sie gebildet werden.
 *   Einordnung — Achsenzuordnung und Richtung. Sie ändert sich am
 *                häufigsten und steht deshalb geschlossen in
 *                `testClassification.ts`, nicht zwischen den Anzeigetexten.
 *
 * `TestBlueprint` ist der Test ohne seine Einordnung — die Form, in der die
 * Katalogdateien ihn aufschreiben. `TEST_CATALOG` fügt beides zusammen.
 */
export interface TestDefinition extends TestClassification {
  slug: string
  /** Metrik, die als Primärergebnis in der Liste erscheint. */
  primaryMetric: string
  primaryUnit: string
  fields: TestField[]
  protocol: { mode: ProtocolMode; durationSeconds?: number; targetDistanceM?: number; attempts?: number; phases?: TestPhase[] }
  requiresBodyWeight: boolean
  /**
   * `lab`: braucht Geräte oder Personal, die ausserhalb eines Instituts
   * selten verfügbar sind (Ergometer mit Drehmomentmessung, Laktatanalyse).
   * Solche Tests stehen zur Verfügung, sind aber nie Voraussetzung für ein
   * vollständiges Profil — sonst wäre das Profil für die meisten Nutzer
   * grundsätzlich unvollständig. Fehlt die Angabe, gilt `field`.
   */
  setting?: 'field' | 'lab'
  /**
   * Wie stark das Ergebnis am Messgerät hängt (Mastertabelle: «Geräte-/
   * Protokollabhängigkeit»).
   *
   * `critical` heisst: zwei Geräte liefern für dieselbe Leistung Zahlen, die
   * nicht ineinander umzurechnen sind. Die Mastertabelle nennt dafür ein
   * Beispiel, das für sich spricht — für den Jab stehen dort je nach Gerät
   * 1.212 N und 2.577 N. Ohne festgehaltenes Gerät wäre ein Vergleich kein
   * Leistungsvergleich, sondern ein Gerätevergleich; das Feld wird deshalb
   * zur Pflichtangabe.
   *
   * Fehlt die Angabe, gilt `none`.
   */
  deviceBound?: 'none' | 'high' | 'critical'
  derivedMetrics: string[]
  /**
   * Eingetragene Felder, die neben der Hauptkennzahl eine eigene Referenz
   * haben können (10RM Drücken allein, nicht die Summe mit der Kniebeuge).
   */
  referenceMetrics?: string[]
  /**
   * Der Parametersatz, wenn dieser Test aus einem parametrisierten Protokoll
   * entsteht (Dauer, Zielaktion, Lage). Steht hier, damit erkennbar bleibt,
   * worin sich zwei Tests desselben Protokolls unterscheiden.
   */
  variant?: Record<string, string | number>
  /**
   * Kennzahlen dieses Tests aus seinen Rohwerten.
   *
   * Steht bewusst neben `fields`: die Kennzahl gehört zu den Feldern, aus
   * denen sie entsteht. Was für jeden Test mit denselben Feldern gilt
   * (Relativkraft, Pace, Watt je Kilogramm), rechnet `deriveMetrics`
   * gemeinsam — hier steht nur, was diesen Test ausmacht.
   */
  derive?: (
    values: Record<string, number>,
    ctx: DeriveContext,
    put: PutMetric,
    test: TestDefinition,
  ) => void
  sortOrder: number
  name: { de: string; en: string }
  shortName: { de: string; en: string }
  summary: { de: string; en: string }
  instructions: { de: string; en: string }
  /**
   * Was zur Durchführung nötig ist, als Kennungen.
   *
   * Jede innere Liste ist eine Gruppe von Alternativen — eines davon genügt;
   * alle Gruppen zusammen sind nötig. `[['track','measured_course'],
   * ['stopwatch']]` heisst: Bahn ODER vermessene Strecke, UND eine Stoppuhr.
   * Der Satz in `equipment` bleibt daneben stehen und nennt die
   * Einzelheiten, die keine Kennung trägt.
   */
  equipmentIds: EquipmentId[][]
  equipment: { de: string; en: string }
}

/** Ein Test, wie ihn die Katalogdateien aufschreiben: ohne seine Einordnung. */
export type TestBlueprint = Omit<TestDefinition, keyof TestClassification>

/**
 * Fügt einem Protokoll seine Einordnung hinzu.
 *
 * Fehlt sie, bricht der Aufbau ab, statt einen Test ohne Achsenzuordnung
 * auszuliefern: ein solcher Test liesse sich messen, zahlte aber auf kein
 * Profil ein — und das würde niemandem auffallen.
 */
function classify(blueprint: TestBlueprint): TestDefinition {
  const classification = TEST_CLASSIFICATION[blueprint.slug]
  if (!classification) {
    throw new Error(`Test ohne Einordnung: ${blueprint.slug} (testClassification.ts)`)
  }
  return { ...blueprint, ...classification }
}

const HR_RPE: TestField[] = [
  { key: 'avgHeartRate', type: 'integer', unit: 'bpm', required: false, min: 30, max: 240 },
  { key: 'maxHeartRate', type: 'integer', unit: 'bpm', required: false, min: 30, max: 240 },
  { key: 'rpe', type: 'rpe', required: false, min: 1, max: 10 },
]

const TEST_BLUEPRINTS: TestBlueprint[] = [
  {
    slug: 'cooper_12min',
    primaryMetric: 'distanceM',
    primaryUnit: 'm',
    fields: [{ key: 'distanceM', type: 'number', unit: 'm', required: true, min: 500, max: 6000, step: 10 }, ...HR_RPE],
    protocol: { mode: 'countdown', durationSeconds: 720 },
    requiresBodyWeight: false,
    derivedMetrics: ['vo2max_ml_kg_min'],
    derive: (values, _ctx, put) => {
      put('vo2max_ml_kg_min', vo2maxFromCooper(values.distanceM))
    },
    sortOrder: 10,
    name: { de: 'Cooper-Test (12 Minuten)', en: 'Cooper Test (12 minutes)' },
    shortName: { de: 'Cooper', en: 'Cooper' },
    summary: {
      de: 'Maximal zurückgelegte Distanz in 12 Minuten. Robuster Feldtest zur Schätzung der VO2max.',
      en: 'Maximum distance covered in 12 minutes. A robust field test for estimating VO2max.',
    },
    instructions: {
      de: 'Nach lockerem Einlaufen 12 Minuten in gleichmässig maximalem Tempo laufen. Distanz auf 10 m genau erfassen.',
      en: 'After a light warm-up, run for 12 minutes at an evenly paced maximum effort. Record distance to the nearest 10 m.',
    },
    equipmentIds: [['track', 'measured_course'], ['stopwatch']],
    equipment: { de: 'Laufbahn oder vermessene Strecke, Stoppuhr', en: 'Running track or measured course, stopwatch' },
  },
  {
    slug: 'beep_test_20m',
    primaryMetric: 'level',
    primaryUnit: 'Level',
    fields: [
      { key: 'level', type: 'number', unit: 'Level', required: true, min: 1, max: 21, step: 0.5 },
      { key: 'shuttle', type: 'integer', unit: 'Shuttle', required: false, min: 1, max: 16 },
      ...HR_RPE,
    ],
    protocol: { mode: 'stages' },
    requiresBodyWeight: false,
    derivedMetrics: ['vo2max_ml_kg_min'],
    derive: (values, ctx, put) => {
      // Léger et al. (1988): ohne Alter keine Schätzung, ab 18 Jahren mit 18 gerechnet.
      put('vo2max_ml_kg_min', vo2maxFromBeepTest(values.level, ctx.ageYears))
    },
    sortOrder: 20,
    name: { de: '20 m Shuttle Run (Beep-Test)', en: '20 m Shuttle Run (Beep Test)' },
    shortName: { de: 'Beep-Test', en: 'Beep Test' },
    summary: {
      de: 'Stufentest über 20 m bis zur Ausbelastung. Ergebnis ist die zuletzt ganz gelaufene Stufe.',
      en: 'Incremental 20 m shuttle test to exhaustion. The result is the last level completed in full.',
    },
    instructions: {
      de: 'Bei jedem Signalton die 20-m-Linie erreichen. Test endet, wenn die Linie zweimal in Folge verfehlt wird.',
      en: 'Reach the 20 m line on every beep. The test ends after missing the line twice in a row.',
    },
    equipmentIds: [['measured_course'], ['audio_protocol']],
    equipment: { de: '20 m markierte Strecke, Audio-Protokoll', en: '20 m marked course, audio protocol' },
  },
  {
    slug: 'row_2000m',
    primaryMetric: 'durationSeconds',
    primaryUnit: 's',
    fields: [
      { key: 'durationSeconds', type: 'duration', required: true, min: 300, max: 900 },
      { key: 'dragFactor', type: 'integer', required: false, min: 60, max: 250 },
      ...HR_RPE,
    ],
    protocol: { mode: 'stopwatch', targetDistanceM: 2000 },
    requiresBodyWeight: true,
    derivedMetrics: ['avg_pace_s_per_500m', 'avg_power_w', 'watts_per_kg'],
    derive: deriveRowing,
    sortOrder: 40,
    name: { de: '2000 m Rudern', en: '2000 m Row' },
    shortName: { de: '2k Row', en: '2k Row' },
    summary: {
      de: 'Klassischer Ruderergometer-Test über 2000 m. Misst anaerobe Kapazität und Ausdauerleistung.',
      en: 'The classic 2000 m rowing ergometer test. Measures anaerobic capacity and endurance.',
    },
    instructions: {
      de: 'Damper 4–6, nach Einrudern 2000 m auf Zeit. Splits alle 500 m notieren.',
      en: 'Damper 4–6, row 2000 m for time after warm-up. Record 500 m splits.',
    },
    equipmentIds: [['rowing_erg']],
    equipment: { de: 'Ruderergometer (Concept2 o. ä.)', en: 'Rowing ergometer (Concept2 or similar)' },
  },
  ...(
    [
      ['back_squat_1rm', 'Kniebeuge (Back Squat) 1RM', 'Back Squat 1RM', 'Squat', 'Squat', 110, 400],
      ['deadlift_1rm', 'Kreuzheben (Deadlift) 1RM', 'Deadlift 1RM', 'Deadlift', 'Deadlift', 120, 450],
      ['bench_press_1rm', 'Bankdrücken (Bench Press) 1RM', 'Bench Press 1RM', 'Bench', 'Bench', 130, 300],
    ] as const
  ).map<TestBlueprint>(([slug, nameDe, nameEn, shortDe, shortEn, sort, maxLoad]) => ({
    slug,
    primaryMetric: 'one_rm_kg',
    primaryUnit: 'kg',
    fields: [
      { key: 'loadKg', type: 'number', unit: 'kg', required: true, min: 20, max: maxLoad, step: 2.5 },
      { key: 'reps', type: 'integer', unit: 'Wdh.', required: true, min: 1, max: 10 },
      // Einzelwettkämpfe gibt es im Vergleichsbestand nur für Bankdrücken und Kreuzheben.
      variantField('liftEvent', slug === 'back_squat_1rm' ? [1, 3] : [1, 2, 3]),
      variantField('liftGear'),
      variantField('dopingTested'),
      ...HR_RPE,
    ],
    protocol: { mode: 'attempts', attempts: 5 },
    requiresBodyWeight: true,
    derivedMetrics: ['one_rm_kg', 'relative_strength_bw'],
    sortOrder: sort,
    name: { de: nameDe, en: nameEn },
    shortName: { de: shortDe, en: shortEn },
    summary: {
      de: 'Maximalkraft. Bei mehr als einer Wiederholung wird das 1RM nach Epley geschätzt.',
      en: 'Maximal strength. With more than one repetition the 1RM is estimated using Epley.',
    },
    instructions: {
      de: 'Nach Aufwärmsätzen in 3–5 Versuchen an das Maximum herantasten. Nur saubere Wiederholungen zählen.',
      en: 'After warm-up sets, work up to a maximum in 3–5 attempts. Only clean repetitions count.',
    },
    equipmentIds: [['barbell']],
    equipment: { de: 'Langhantel, Rack, Scheiben', en: 'Barbell, rack, plates' },
  })),
  ...(
    [
      ['clean_and_jerk_1rm', 'Umsetzen und Stossen (Clean & Jerk)', 'Clean & Jerk 1RM', 'C&J', 140, 260],
      ['snatch_1rm', 'Reissen (Snatch)', 'Snatch 1RM', 'Snatch', 150, 200],
    ] as const
  ).map<TestBlueprint>(([slug, nameDe, nameEn, short, sort, maxLoad]) => ({
    slug,
    primaryMetric: 'one_rm_kg',
    primaryUnit: 'kg',
    fields: [
      { key: 'loadKg', type: 'number', unit: 'kg', required: true, min: 20, max: maxLoad, step: 1 },
      { key: 'reps', type: 'integer', unit: 'Wdh.', required: true, min: 1, max: 3 },
      ...HR_RPE,
    ],
    protocol: { mode: 'attempts', attempts: 6 },
    requiresBodyWeight: true,
    derivedMetrics: ['one_rm_kg', 'relative_strength_bw', 'sinclair_points'],
    sortOrder: sort,
    name: { de: nameDe, en: nameEn },
    shortName: { de: short, en: short },
    summary: {
      de: 'Olympische Disziplin. Zahlt auf Maxkraft, Relativkraft und Schnellkraft ein.',
      en: 'Olympic lift. Feeds max strength, relative strength and power.',
    },
    instructions: {
      de: 'Aufwärmsätze, dann Steigerungsversuche bis zum Maximum. Nur gültige Versuche zählen.',
      en: 'Warm-up sets, then increasing attempts to a maximum. Only valid lifts count.',
    },
    equipmentIds: [['barbell']],
    equipment: { de: 'Olympische Langhantel, Bumper, Plattform', en: 'Olympic barbell, bumper plates, platform' },
  })),
  {
    slug: 'bear_complex',
    primaryMetric: 'loadKg',
    primaryUnit: 'kg',
    fields: [{ key: 'loadKg', type: 'number', unit: 'kg', required: true, min: 20, max: 150, step: 2.5 }, ...HR_RPE],
    protocol: { mode: 'attempts', attempts: 5 },
    requiresBodyWeight: true,
    derivedMetrics: ['relative_strength_bw'],
    sortOrder: 210,
    name: { de: 'Bear Complex (Maximallast)', en: 'Bear Complex (Max Load)' },
    shortName: { de: 'Bear', en: 'Bear' },
    summary: {
      de: '5 Runden à 7 unterbrechungsfreie Wiederholungen. Gewertet wird die schwerste vollständige Runde.',
      en: '5 rounds of 7 unbroken repetitions. The heaviest completed round counts.',
    },
    instructions: {
      de: '5 Runden zu 7 Wiederholungen. Eine Wiederholung ist Power Clean, Front Squat, Push Press, Back Squat, Push Press. Innerhalb einer Runde die Hantel nicht absetzen. Zwischen den Runden 3–5 Minuten Pause, dann die Last steigern.',
      en: '5 rounds of 7 repetitions. One repetition is power clean, front squat, push press, back squat, push press. Do not set the bar down within a round. Rest 3–5 minutes between rounds, then increase the load.',
    },
    equipmentIds: [['barbell']],
    equipment: { de: 'Langhantel, Scheiben', en: 'Barbell, plates' },
  },
  {
    slug: 'cindy_20min_amrap',
    primaryMetric: 'rounds',
    primaryUnit: 'Runden',
    fields: [
      { key: 'rounds', type: 'number', unit: 'Runden', required: true, min: 0, max: 40, step: 1 },
      { key: 'partialReps', type: 'integer', unit: 'Wdh.', required: false, min: 0, max: 29 },
      ...HR_RPE,
    ],
    protocol: { mode: 'amrap', durationSeconds: 1200 },
    requiresBodyWeight: false,
    derivedMetrics: ['total_reps', 'reps_per_minute'],
    derive: (values, _ctx, put) => {
      // Eine Runde Cindy sind 5 + 10 + 15 = 30 Wiederholungen.
      const total = (values.rounds ?? 0) * 30 + (values.partialReps ?? 0)
      put('total_reps', total)
      put('reps_per_minute', total / 20)
    },
    sortOrder: 220,
    name: { de: 'Cindy (20 Min AMRAP)', en: 'Cindy (20 min AMRAP)' },
    shortName: { de: 'Cindy', en: 'Cindy' },
    summary: {
      de: '20 Minuten so viele Runden wie möglich: 5 Klimmzüge, 10 Liegestütze, 15 Kniebeugen.',
      en: 'As many rounds as possible in 20 minutes: 5 pull-ups, 10 push-ups, 15 air squats.',
    },
    instructions: {
      de: 'Durchgehend arbeiten, Pausen frei wählbar. Am Ende volle Runden plus angefangene Wiederholungen notieren.',
      en: 'Work continuously, rest as needed. Record full rounds plus partial repetitions at the buzzer.',
    },
    equipmentIds: [['pull_up_bar'], ['stopwatch']],
    equipment: { de: 'Klimmzugstange, Zeitmesser', en: 'Pull-up bar, timer' },
  },
  {
    slug: 'assault_bike_10min_cal',
    primaryMetric: 'calories',
    primaryUnit: 'kcal',
    fields: [{ key: 'calories', type: 'number', unit: 'kcal', required: true, min: 20, max: 400, step: 1 }, ...HR_RPE],
    protocol: { mode: 'countdown', durationSeconds: 600 },
    requiresBodyWeight: false,
    derivedMetrics: ['calories_per_minute'],
    derive: (values, _ctx, put) => {
      put('calories_per_minute', values.calories / 10)
    },
    sortOrder: 230,
    name: { de: 'Assault Bike — 10 Minuten', en: 'Assault Bike — 10 minutes' },
    shortName: { de: 'Bike 10 Min', en: 'Bike 10 min' },
    summary: {
      de: 'Maximale Kalorienzahl in 10 Minuten. Misst, wie lange hohe Leistung gehalten wird.',
      en: 'Maximum calories in 10 minutes. Measures the ability to sustain high power output.',
    },
    instructions: {
      de: 'Aus dem Stand starten, 10 Minuten maximal gleichmässig arbeiten.',
      en: 'Start from a standstill and work at an evenly paced maximum for 10 minutes.',
    },
    equipmentIds: [['bike_erg']],
    equipment: { de: 'Assault Bike / Air Bike', en: 'Assault bike / air bike' },
  },
  {
    slug: 'illinois_agility',
    primaryMetric: 'durationSeconds',
    primaryUnit: 's',
    fields: [
      { key: 'durationSeconds', type: 'number', unit: 's', required: true, min: 10, max: 40, step: 0.01 },
      ...HR_RPE,
    ],
    protocol: { mode: 'stopwatch', attempts: 2 },
    requiresBodyWeight: false,
    derivedMetrics: [],
    sortOrder: 310,
    name: { de: 'Illinois Agility Test', en: 'Illinois Agility Test' },
    shortName: { de: 'Illinois', en: 'Illinois' },
    summary: {
      de: 'Standardisierter Wendigkeitsparcours auf einer Fläche von 10 × 5 m mit Slalom. Der schnellere von zwei Läufen zählt.',
      en: 'Standardised agility course on a 10 × 5 m area including a slalom. The faster of two runs counts.',
    },
    instructions: {
      de: 'Start in Bauchlage. Zeit auf Hundertstel erfassen. Zwei Versuche mit voller Pause.',
      en: 'Start lying prone. Time to hundredths. Two attempts with full recovery.',
    },
    equipmentIds: [['cones'], ['stopwatch']],
    equipment: { de: '8 Markierungshütchen, Stoppuhr', en: '8 cones, stopwatch' },
  },
  {
    slug: 'standing_broad_jump',
    primaryMetric: 'distanceM',
    primaryUnit: 'm',
    fields: [
      { key: 'distanceM', type: 'number', unit: 'm', required: true, min: 0.5, max: 4, step: 0.01 },
      ...HR_RPE,
    ],
    protocol: { mode: 'attempts', attempts: 3 },
    requiresBodyWeight: true,
    derivedMetrics: [],
    sortOrder: 320,
    name: { de: 'Standweitsprung', en: 'Standing Broad Jump' },
    shortName: { de: 'Standweitsprung', en: 'Broad Jump' },
    summary: {
      de: 'Horizontale Schnellkraft aus dem Stand. Gemessen zur hintersten Landespur.',
      en: 'Horizontal explosive power from a standing start. Measured to the nearest landing mark.',
    },
    instructions: {
      de: 'Beidbeiniger Absprung ohne Anlauf, beidbeinige Landung ohne Rückfallen. Drei Versuche, der beste zählt.',
      en: 'Two-footed take-off without a run-up, two-footed landing. Three attempts, best counts.',
    },
    equipmentIds: [['tape_measure'], ['cones']],
    equipment: { de: 'Massband, rutschfeste Absprungmarkierung', en: 'Tape measure, non-slip take-off marking' },
  },

  // Erweiterung (§12) — in einer eigenen Datei, damit dieser Katalog lesbar
  // bleibt. Aufnahmekriterium und die Begründungen für bewusst weggelassene
  // Tests stehen dort.
  ...SPEED_TESTS,
  ...AGILITY_TESTS,
  ...JUMP_TESTS,
  REPEATED_JUMP,
  ...STRENGTH_TESTS,
  ...ENDURANCE_TESTS,
  ...CONDITIONING_TESTS,
  // Sportartspezifische Tests zu den Disziplinen aus src/data/sportProfiles.ts.
  ...SPORT_SPECIFIC_TESTS,
  // Namentlich im Zielgruppendokument genannte Verfahren; die Herkunft steht
  // je Disziplin in src/data/documentCoverage.ts.
  ...DOCUMENT_TESTS,
  // Aus der erweiterten Quelltabelle; Aufnahmekriterium steht dort.
  ...EXTENDED_TESTS,
  // Testbibliothek, Protokoll 1.0: Tests, die die App vorher nicht hatte.
  ...LIBRARY_TESTS,
  ...PROGRAM_TESTS,
  // Feldtests aus der Mastertabelle v2; Formeln in domain/fieldPhysiology.ts.
  ...FIELD_V2_TESTS,
  // Reaktionszeit am Bildschirm, gerätegebunden, ohne Achse und ohne Normen.
  ...REACTION_TESTS,
]

/**
 * Der fertige Katalog: Protokoll und Kennzahlen aus den Katalogdateien,
 * Einordnung aus `testClassification.ts`.
 */
export const TEST_CATALOG: TestDefinition[] = TEST_BLUEPRINTS.map(classify)

export const TEST_BY_SLUG = new Map(TEST_CATALOG.map((test) => [test.slug, test]))

export function getTest(slug: string): TestDefinition | undefined {
  return TEST_BY_SLUG.get(slug)
}

/**
 * Tests, deren Kennzahl neu bestimmt ist, mit ihrer früheren Fassung. Ein
 * alter Wert bleibt, was er war: gleiche Zahl, gleiche Einheit, nie umgerechnet.
 */
const FORMER_DEFINITION: Record<string, Pick<TestDefinition, 'primaryMetric' | 'primaryUnit' | 'fields' | 'derivedMetrics' | 'derive'>> = {
  // TAAA bis Protokoll 1.0: ein Punktwert, dessen Rechenregel keine Quelle nennt.
  taaa_test: {
    primaryMetric: 'taaaScore',
    primaryUnit: 'Punkte',
    fields: [
      { key: 'taaaScore', type: 'number', unit: 'Punkte', required: true, min: 0, max: 1000, step: 1 },
      { key: 'hrDifference', type: 'integer', unit: 'bpm', required: false, min: 0, max: 120 },
    ],
    derivedMetrics: [],
    derive: undefined,
  },
}

/** Wurde die Kennzahl dieses Tests neu bestimmt? Dann sagt eine blosse Zahl nicht, was sie zählt. */
export const hasFormerDefinition = (testSlug: string): boolean => FORMER_DEFINITION[testSlug] != null

/** Nach der früheren Fassung erfasst: der alte Leitwert steht da. */
export const isFormerMeasure = (testSlug: string, values: Record<string, unknown> | null | undefined): boolean =>
  FORMER_DEFINITION[testSlug] != null && values?.[FORMER_DEFINITION[testSlug].primaryMetric] != null

/** Der Test, wie DIESE Messung ihn erfasst hat. Überall richtig, wo ein gespeicherter Wert gelesen oder gerechnet wird. */
export function testOf(testSlug: string, values: Record<string, unknown> | null | undefined): TestDefinition | undefined {
  const test = getTest(testSlug)
  return test && isFormerMeasure(testSlug, values) ? { ...test, ...FORMER_DEFINITION[testSlug] } : test
}
