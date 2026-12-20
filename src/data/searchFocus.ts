/**
 * Trainingsziele für die Suche («Was willst du trainieren?»).
 *
 * Nur Nachschlagetabellen; die Suche selbst steht in `domain/search.ts`.
 *
 * Ein Ziel ist eine Einordnung für das Finden, keine Wirkungsbehauptung: Es
 * sagt, wofür ein Test misst oder worauf eine Einheit ausgelegt ist — nicht,
 * wie gut sie es tut. Die Tests bringen ihr Ziel aus der Kategorie im
 * Katalog mit (`testClassification.ts`); hier stehen nur die Ergänzungen, die
 * die Kategorie nicht ausdrückt (VO2max, Schwelle, Griff, Rumpf).
 */
import type { TestCategory } from '@/types/domain'

export const TRAINING_FOCI = [
  'endurance',
  'vo2max',
  'threshold',
  'max_strength',
  'strength_endurance',
  'power',
  'speed',
  'agility',
  'grip',
  'core',
  'hypertrophy',
  'mobility',
  'conditioning',
] as const

export type TrainingFocus = (typeof TRAINING_FOCI)[number]

/**
 * Suchwörter je Ziel, in den acht Sprachen der App. Getippt wird in der
 * eigenen Sprache; die Chips tragen die übersetzte Bezeichnung aus i18n.
 * Ein Wort trifft nur als ganzes Wort (oder als ganze Eingabe) — «kraft»
 * findet die Kraft-Einheiten, nicht nebenbei alles mit «Kraftausdauer».
 */
export const FOCUS_TERMS: Record<TrainingFocus, string[]> = {
  endurance: ['ausdauer', 'grundlagenausdauer', 'aerob', 'cardio', 'endurance', 'aerobic', 'resistencia', 'uithoudingsvermogen', 'uthallighet', 'udholdenhed', 'utholdenhet', 'kondisjon'],
  vo2max: ['vo2max', 'vo2', 'sauerstoffaufnahme', 'maximale sauerstoffaufnahme', 'vo2 max', 'vmax'],
  threshold: ['schwelle', 'laktatschwelle', 'schwellentraining', 'laktat', 'threshold', 'lactate', 'ftp', 'seuil', 'umbral', 'drempel', 'troskel', 'taerskel', 'terskel'],
  max_strength: ['kraft', 'maximalkraft', 'maxkraft', 'strength', 'max strength', 'maximal strength', '1rm', 'force', 'fuerza', 'kracht', 'styrka', 'styrke'],
  strength_endurance: ['kraftausdauer', 'muskelausdauer', 'strength endurance', 'muscular endurance', 'endurance de force', 'resistencia a la fuerza', 'krachtuithoudingsvermogen', 'styrkeuthallighet', 'styrkeudholdenhed', 'styrkeutholdenhet'],
  power: ['schnellkraft', 'explosivkraft', 'sprungkraft', 'explosiv', 'power', 'explosive', 'puissance', 'potencia', 'explosiviteit', 'explosivitet', 'eksplosivitet'],
  speed: ['schnelligkeit', 'sprint', 'speed', 'antritt', 'vitesse', 'velocidad', 'snelheid', 'snabbhet', 'hurtighed', 'hurtighet'],
  agility: ['wendigkeit', 'agilitat', 'richtungswechsel', 'agility', 'change of direction', 'agilite', 'agilidad', 'wendbaarheid', 'smidighet', 'smidighed'],
  grip: ['griffkraft', 'griff', 'griffausdauer', 'unterarm', 'grip', 'grip strength', 'forearm', 'prehension', 'agarre', 'grijpkracht', 'greppstyrka', 'grepp', 'gribestyrke', 'greb', 'gripestyrke', 'grep'],
  core: ['rumpf', 'rumpfstabilitat', 'bauch', 'core', 'abs', 'trunk', 'gainage', 'tronco', 'romp', 'balstabilitet', 'mave', 'kjerne'],
  hypertrophy: ['hypertrophie', 'muskelaufbau', 'muskelmasse', 'hypertrophy', 'muscle', 'bodybuilding', 'hipertrofia', 'hypertrofie', 'hypertrofi', 'muskelopbygning', 'muskeloppbygging'],
  mobility: ['mobilitat', 'beweglichkeit', 'dehnen', 'mobility', 'stretching', 'flexibility', 'mobilite', 'souplesse', 'movilidad', 'flexibilidad', 'mobiliteit', 'rorlighet', 'mobilitet', 'bevaegelighed', 'bevegelighet'],
  conditioning: ['kondition', 'konditionstraining', 'metcon', 'hiit', 'intervall', 'intervalle', 'conditioning', 'interval', 'intervals', 'intervalles', 'intervalos', 'intervallen', 'intervaller'],
}

/** Kategorie im Testkatalog → Ziel. */
export const FOCUS_OF_TEST_CATEGORY: Record<TestCategory, TrainingFocus> = {
  endurance: 'endurance',
  max_strength: 'max_strength',
  strength_endurance: 'strength_endurance',
  power: 'power',
  speed: 'speed',
  agility: 'agility',
  conditioning: 'conditioning',
}

/**
 * Tests, die zusätzlich zu ihrer Kategorie ein Ziel ansprechen. VO2max ergibt
 * sich ausserdem von selbst aus jeder Kennzahl `vo2max…` (`domain/search.ts`).
 */
export const EXTRA_TEST_FOCI: Partial<Record<TrainingFocus, string[]>> = {
  vo2max: ['vo2max_ergospirometry', 'ramp_test_bike', 'run_5min_mas'],
  threshold: ['threshold_run_30min', 'ftp_20min', 'lactate_step_test', 'critical_power_test', 'critical_speed_run', 'run_3min_all_out', 'swim_css_test', 'swim_incremental', 'vt1_talk_test'],
  grip: ['grip_strength', 'grip_hang_time', 'gi_grip_hang', 'farmers_carry', 'judogi_chin_up_reps', 'judogi_chin_up_hold', 'rope_climb'],
  core: ['plank_hold', 'mcgill_flexor_endurance', 'side_plank_endurance', 'trunk_extension_endurance', 'trunk_peak_torque'],
}

/** Einheitenvorlage der Trainingsbibliothek → Ziele. */
export const FOCI_OF_SESSION_TEMPLATE: Record<string, TrainingFocus[]> = {
  SES_AEROBIC_BASE: ['endurance'],
  SES_THRESHOLD: ['endurance', 'threshold'],
  SES_VO2: ['endurance', 'vo2max'],
  SES_RSA: ['speed', 'conditioning'],
  SES_METCON: ['conditioning', 'strength_endurance'],
  SES_STATION_SPECIFIC: ['strength_endurance', 'conditioning'],
  SES_MAX_STRENGTH: ['max_strength'],
  'SES_STRENGTH_VOLUME*': ['max_strength'],
  'SES_GPP*': ['max_strength', 'strength_endurance'],
  'SES_HYPERTROPHY*': ['hypertrophy'],
  SES_POWER: ['power'],
  SES_PRIMING: ['power'],
  SES_MOBILITY: ['mobility'],
  SES_MAINTENANCE: ['endurance'],
}

/** Kategorie der Übungsdatenbank → Ziele. */
export const FOCI_OF_EXERCISE_CATEGORY: Record<string, TrainingFocus[]> = {
  STR_BAR: ['max_strength'],
  STR_ACC: ['hypertrophy'],
  OLY: ['power'],
  PLYO: ['power'],
  SPD: ['speed'],
  MOB: ['mobility'],
  COND: ['conditioning', 'strength_endurance'],
  KB: ['strength_endurance', 'power'],
  BW: ['strength_endurance'],
  CORE: ['core'],
}

/** Bewegungsmuster → zusätzliche Ziele. */
export const FOCI_OF_PATTERN: Record<string, TrainingFocus[]> = {
  CARRY: ['grip'],
  COD_DECELERATION: ['agility'],
  REACTIVE_AGILITY: ['agility'],
  LOCOMOTION_SPRINT: ['speed'],
}

/** Übungen, bei denen der Griff begrenzt, ohne dass das Muster es sagt. */
export const GRIP_EXERCISES = ['EX_BW_035_KLIMMZUG', 'EX_BW_036_CHIN_UP']

/**
 * Fähigkeit eines Planziels (`DIMS_OF_GOAL` in `domain/library.ts`) → Ziel.
 * Relativkraft zählt für die Suche zur Kraft.
 */
export const FOCUS_OF_DIMENSION: Record<string, TrainingFocus> = {
  endurance: 'endurance',
  max_strength: 'max_strength',
  relative_strength: 'max_strength',
  strength_endurance: 'strength_endurance',
  power: 'power',
  agility: 'agility',
}

/**
 * Ziele, die ein Planziel über seine Fähigkeiten hinaus trägt. Was die
 * Einheiten eines Plans ansprechen (VO2max, Schwelle …), kommt zusätzlich aus
 * ihren Vorlagen, sobald die Wochen geladen sind.
 */
export const EXTRA_FOCI_OF_PLAN_GOAL: Record<string, TrainingFocus[]> = {
  HYPERTROPHY: ['hypertrophy'],
  HYROX: ['conditioning'],
  COMBAT_SPORT_GRAPPLING: ['grip', 'conditioning'],
  COMBAT_SPORT_STRIKING: ['conditioning'],
}
