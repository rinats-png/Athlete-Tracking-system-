/**
 * Merkmalskatalog der biomechanischen Bewegungsanalyse (R12.6).
 *
 * Jedes Merkmal ist ein Datensatz: wofür (Regeln), aus welcher Ansicht,
 * welche Körperpunkte, Einheit, Rechenweg, Voraussetzungen, Fehlerquellen,
 * Quelle (PubMed, DOI), Grenzen, Entwicklungsstufe 0–6 und ob eine
 * individuelle Kalibrierung (R12.7) hilft. Die Doku
 * `docs/r12/biomechanik.md` ist gegen DIESEN Katalog geprüft
 * (`tests/biomech.spec.ts`).
 *
 * Drei Ebenen bleiben getrennt (types.ts): Hier stehen nur MESSWERTE. Kein
 * Merkmal enthält einen Idealwinkel, Grenzwert oder eine Bewertung; die
 * Quellen begründen, WARUM ein Wert beobachtenswert ist, nicht was «gut» ist.
 *
 * Entwicklungsstufen: 0 Konzept · 1 Algorithmus vorbereitet · 2 implementiert
 * · 3 synthetisch geprüft · 4 mit realen Aufnahmen geprüft · 5 gegen
 * unabhängige Referenz validiert · 6 auf Echtgeräten unter Zielbedingungen
 * verifiziert. Kein Merkmal ist über Stufe 3.
 *
 * Rein: kein React, kein DOM.
 */
import type { BioPoint } from './frame'
import {
  bodyLine,
  countRange,
  depth,
  duration,
  extensionSync,
  handFootMax,
  heelRise,
  hipShareEarly,
  hipShift,
  horizontalPath,
  inclExtreme,
  jointAtExtremeOf,
  jointAtTurnFrontal,
  jointExtreme,
  jointRange,
  kneeFppaAtTurn,
  kneeHipRatio,
  kneeSeparationAtTurn,
  lineTiltAtTurn,
  onsetLag,
  sideDifference,
  trunkLateral,
  trunkRange,
  turnHold,
  wristHeightDiffAtTurn,
  wristOverShoulderMax,
  type ComputeResult,
  type RepContext,
} from './compute'
import type { BiomechSourceId } from './sources'
import type { BiomechView, BodySide, CalibrationRecordV1, DevelopmentStage, FeatureValue } from './types'

export type NeedsCalibration = 'no' | 'benefits' | 'required'

/**
 * Familie eines Merkmals für die Hinweise von R12.8 (`detectHints`, Feld
 * `families`; gleichlautend mit `ObservationFamily` in
 * `src/domain/feedback/observe.ts`): «rom» — größerer Wert = größerer
 * Bewegungsumfang; «sideDiff» — Seitenunterschied (R − L). Ohne Familie
 * entsteht aus dem Merkmal kein Hinweis.
 */
export type FeatureFamily = 'rom' | 'sideDiff'
export type FeaturePlane = 'sagittal' | 'frontal' | 'time'

/**
 * Wie eine Kalibrierung ein Merkmal ergänzt (abgeleiteter Wert, der Rohwert
 * bleibt unverändert):
 * - `range`: `<id>.rel` = (Wert − eigener Ausgangswert) / (eigener Referenzwert − Ausgangswert);
 *   Referenz aus Referenzwiederholungen (`rom['<regel>:<id>']`).
 * - `offset`: `<id>.cal` = Wert − eigener Wert in neutraler Stellung (`neutral`) bzw. eigener
 *   Seitenunterschied (`sideDiff`).
 * - `tempo`: `<id>.rel` = Dauer / eigene Referenzdauer (`tempo['<regel>']`).
 * - `view`: nur die Ansichtsschätzung (Schulterbreite/Rumpf aus der Frontkalibrierung).
 */
export interface CalibrationUse {
  kind: 'range' | 'offset' | 'tempo' | 'view'
  /** range: Ausgangswert aus der neutralen Stellung bzw. den Segmenten des Datensatzes. */
  base?: (rec: CalibrationRecordV1) => number | null
  /** offset: Bezugswert je Seite. */
  offset?: (rec: CalibrationRecordV1, rule: string, side?: BodySide) => number | null
  note: string
}

export interface BiomechFeature {
  id: string
  /** Kurzname (Doku, Deutsch). */
  name: string
  /** Kamera-Regeln (`CameraExercise.id`), für die das Merkmal gerechnet wird. */
  rules: string[]
  /** Ansichten, in denen ein Wert entsteht; sonst `unavailable: 'view'`. */
  views: BiomechView[]
  plane: FeaturePlane
  points: BioPoint[]
  unit: FeatureValue['unit']
  /** Ein Wert je Körperseite (L, R). */
  perSide: boolean
  formula: string
  requires: string[]
  errors: string[]
  sources: BiomechSourceId[]
  limits: string
  stage: DevelopmentStage
  needsCalibration: NeedsCalibration
  calibration?: CalibrationUse
  /** Familie für die Hinweise (R12.8); optional. */
  family?: FeatureFamily
  /** Größte zulässige Unsicherheit; darüber kein Wert. */
  maxU: number
  compute: (ctx: RepContext) => ComputeResult
}

/**
 * Anzeigegrenzen der Unsicherheit je Einheit. Grad: Wade 2023 nennt ± 12°
 * Übereinstimmungsgrenze (Sprunggelenk) «zu hoch für die Praxis» — darüber
 * zeigt KYDON keinen Wert. Übrige Einheiten: Annahmen dieses Pakets
 * (ungeprüft, Stufe 3), keine Referenzwerte.
 */
export const MAX_U: Record<FeatureValue['unit'], number> = { deg: 12, rel: 0.15, ratio: 0.25, s: 0.25 }

// --- Bausteine der Texte ------------------------------------------------------------------

const REQ_SIDE = 'Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5)'
const REQ_FRONT = 'Kamera frontal (Schulterbreite/Rumpf ≥ 0,5), beide Körperseiten sichtbar (Sichtbarkeit ≥ 0,5)'
const REQ_BODY = 'beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder'
const REQ_TIMED = 'Wiederholung ohne Lücke über der Glättung (`Rep.timed`)'
const ERR_POSE = 'systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten'
const ERR_YAW = 'Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u)'
const ERR_TILT = 'geneigtes Telefon: Bildsenkrechte ≠ Lot; Neigungen um den Kippwinkel verschoben'
const ERR_OCCL = 'Verdeckung durch Hantel, Scheiben, Bank, weite Kleidung; abgewandte Seite unsicherer (Wade 2023)'
const ERR_NOISE = 'Zittern der Punkte, niedrige Bildrate'
const ERR_FAR = 'Bewegung aus der Bildebene erscheint in der Frontansicht verkürzt oder seitlich verschoben (Ansichtsfehler in u)'
const ERR_TIME = 'Phasengrenzen aus dem geglätteten Zählwinkel; Bildabstand und Glättung begrenzen die Genauigkeit'
const LIM = 'Beschreibender Messwert der Kamera; kein Idealwert, keine Bewertung, keine Diagnose, keine Aussage zu Verletzungsrisiko.'
const LIM_SET = ' Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung).'
const LIM_ABS = ' Absolutwerte nicht mit Laborwerten vergleichbar.'

const SQUATS = ['back_squat', 'front_squat']
const SQUAT_LIKE = [...SQUATS, 'thruster']
const LUNGES = ['lunge']

/**
 * Aufgaben, für die Munro 2012 den Messfehler des Projektionswinkels bestimmt
 * hat. Für beidbeinige Kniebeugen, Thruster und Ausfallschritte gilt er nicht.
 */
const MUNRO_TASKS = ['single_leg_squat', 'drop_jump', 'single_leg_landing']

/** Messfehler-Satz zum FPPA je Übung — ohne passende Aufgabe ehrlich «keiner». */
export const fppaErrorText = (rule: string): string =>
  MUNRO_TASKS.includes(rule) ? 'Munro 2012: Messfehler SEM 2,7–3,0°, kleinste erkennbare Veränderung 7,5–8,9°.' : 'Kein belegter Messfehler für diese Übung.'

const neutral = (key: string) => (rec: CalibrationRecordV1) => (Number.isFinite(rec.neutral[key]) ? rec.neutral[key] : null)

const RANGE = (key: string, note: string): CalibrationUse => ({ kind: 'range', base: neutral(key), note })
const VIEW_NOTE = 'Gierwinkelschätzung mit eigenem Verhältnis Schulterbreite/Rumpf (Frontkalibrierung) statt Annahme'

interface Spec extends Omit<BiomechFeature, 'maxU' | 'stage' | 'perSide'> {
  maxU?: number
  stage?: DevelopmentStage
  perSide?: boolean
}

const feature = (s: Spec): BiomechFeature => ({ perSide: false, stage: 3, maxU: MAX_U[s.unit], ...s })

// --- Katalog ----------------------------------------------------------------------------------

export const BIOMECH_FEATURES: BiomechFeature[] = [
  // Kniebeuge, Ausfallschritt, Sprung, Kreuzheben: Sagittalebene, Seitenansicht
  feature({
    id: 'knee_flex_max',
    family: 'rom',
    name: 'Knieflexion, größte',
    rules: [...SQUAT_LIKE, 'deadlift', 'hip_hinge', ...LUNGES, 'squat_jump', 'kettlebell_swing'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['hip', 'knee', 'ankle'],
    unit: 'deg',
    formula: 'max über die Wiederholung von 180° − ∠(Hüfte, Knie, Knöchel) der kameranahen Seite im Bild (isotrop), geglättet (Savitzky-Golay, 5 Bilder)',
    requires: [REQ_SIDE, REQ_BODY],
    errors: [ERR_POSE, ERR_YAW, ERR_OCCL, ERR_NOISE],
    sources: ['escamilla2001', 'schoenfeld2010', 'hooper2014', 'ota2020', 'wade2023'],
    limits: LIM + LIM_SET + LIM_ABS + ' Ausfallschritt: kameranahes Bein, Seitenvergleich über zwei Sätze (je Seite gefilmt).',
    needsCalibration: 'benefits',
    calibration: RANGE('kneeFlex', 'Anteil am eigenen Referenzumfang (Stand → Referenzwiederholungen); Körperproportionen beeinflussen die Gelenkumfänge (Demers 2018)'),
    compute: (c) => jointExtreme(c, 'knee', 'max', 'sagittal'),
  }),
  feature({
    id: 'hip_flex_max',
    family: 'rom',
    name: 'Hüftflexion, größte',
    rules: [...SQUAT_LIKE, 'deadlift', 'hip_hinge', ...LUNGES, 'squat_jump', 'kettlebell_swing'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['shoulder', 'hip', 'knee'],
    unit: 'deg',
    formula: 'max von 180° − Winkel zwischen Rumpflinie (Hüftmitte → Schultermitte, sonst Hüfte → Schulter der Seite) und Oberschenkel (Hüfte → Knie) der kameranahen Seite (Rumpf-Oberschenkel-Winkel; enthält Rumpf- und Beckenbewegung)',
    requires: [REQ_SIDE, REQ_BODY],
    errors: [ERR_POSE, ERR_YAW, ERR_OCCL, ERR_NOISE, 'Schulterpunkt statt Becken: Wirbelsäulenbeugung geht in den Winkel ein'],
    sources: ['schoenfeld2010', 'hooper2014', 'escamilla2000', 'ota2020'],
    limits: LIM + LIM_SET + LIM_ABS + ' Kein Hüftgelenkswinkel im anatomischen Sinn (kein Beckenpunkt).',
    needsCalibration: 'benefits',
    calibration: RANGE('hipFlex', 'Anteil am eigenen Referenzumfang (Demers 2018)'),
    compute: (c) => jointExtreme(c, 'hip', 'max', 'sagittal'),
  }),
  feature({
    id: 'trunk_incl_max',
    name: 'Rumpfneigung, größte',
    rules: [...SQUAT_LIKE, 'deadlift', 'hip_hinge', ...LUNGES, 'squat_jump', 'kettlebell_swing', 'bent_over_row', 'dip'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['hip', 'shoulder'],
    unit: 'deg',
    formula: 'max der Neigung Hüftmitte → Schultermitte gegen die Bildsenkrechte (0° = aufrecht)',
    requires: [REQ_SIDE, REQ_BODY, 'Telefon aufrecht (Bildsenkrechte = Lot)'],
    errors: [ERR_POSE, ERR_TILT, ERR_YAW, ERR_NOISE],
    sources: ['schoenfeld2010', 'yavuz2015', 'hooper2014', 'farrokhi2008', 'ota2020'],
    limits: LIM + LIM_SET + ' Längere Oberschenkel bei gleichem Rumpf gehen mit anderer Rumpfneigung einher (Demers 2018) — kein pauschaler Vergleich zwischen Personen.',
    needsCalibration: 'benefits',
    calibration: RANGE('trunkIncl', 'Anteil an der eigenen Referenzneigung; neutrale Stellung gleicht Telefonneigung aus'),
    compute: (c) => inclExtreme(c, 'trunk', 'max'),
  }),
  feature({
    id: 'shank_incl_max',
    name: 'Unterschenkelneigung, größte (Sprunggelenk, Näherung)',
    rules: [...SQUAT_LIKE, ...LUNGES],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['knee', 'ankle'],
    unit: 'deg',
    formula: 'max der Neigung Knöchel → Knie gegen die Bildsenkrechte, kameranahe Seite (Knie vor dem Fuß); Näherung für die Dorsalflexion ohne Fußpunkte',
    requires: [REQ_SIDE, REQ_BODY, 'Telefon aufrecht'],
    errors: [ERR_POSE, ERR_TILT, ERR_YAW, 'Knöchelwinkel selbst ist aus einer Kamera zu ungenau (Wade 2023: ± 12°); darum Segmentneigung statt Gelenkwinkel'],
    sources: ['macrum2012', 'schoenfeld2010', 'wade2023'],
    limits: LIM + LIM_SET + ' Keine Dorsalflexion im anatomischen Sinn (Fuß nicht berücksichtigt).',
    needsCalibration: 'benefits',
    calibration: RANGE('shankIncl', 'Anteil an der eigenen Referenzneigung'),
    compute: (c) => inclExtreme(c, 'shank', 'max'),
  }),
  feature({
    id: 'depth',
    family: 'rom',
    name: 'Tiefe (Hüfte relativ zur Kniehöhe)',
    rules: [...SQUAT_LIKE, ...LUNGES],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['hip', 'knee'],
    unit: 'rel',
    formula: 'max von (Hüfte_y − Knie_y) / Rumpflänge der kameranahen Seite; > 0: Hüftpunkt tiefer als Kniepunkt. Rumpflänge = 0,9-Quantil Hüftmitte–Schultermitte der Wiederholung',
    requires: [REQ_SIDE, REQ_BODY],
    errors: [ERR_POSE, 'Hüftpunkt der Erkennung ≠ Oberseite der Beine am Hüftgelenk (IPF-Regel); Kamerahöhe (Perspektive)', ERR_NOISE],
    sources: ['schoenfeld2010', 'needham2021'],
    limits: LIM + LIM_SET + ' Kein Regelurteil (die Näherung an die IPF-Regel ist ein eigenes Kriterium in cameraExercises.ts).',
    needsCalibration: 'benefits',
    calibration: { kind: 'range', base: (rec) => (Number.isFinite(rec.segments.thigh) ? -rec.segments.thigh : null), note: 'Anteil am eigenen Weg vom Stand (Hüfte eine Oberschenkellänge über dem Knie) zur Referenztiefe; Oberschenkel/Rumpf aus der Kalibrierung' },
    compute: depth,
  }),
  feature({
    id: 'hip_path_x',
    name: 'Hüftbewegung waagerecht',
    rules: [...SQUAT_LIKE, 'deadlift', 'hip_hinge'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['hip'],
    unit: 'rel',
    formula: '(max − min) der waagerechten Lage des kameranahen Hüftpunkts in Rumpflängen',
    requires: [REQ_SIDE, REQ_BODY, 'Kamera fest'],
    errors: [ERR_POSE, ERR_YAW, 'bewegte Kamera'],
    sources: ['schoenfeld2010', 'hales2009'],
    limits: LIM + LIM_SET,
    needsCalibration: 'no',
    compute: (c) => horizontalPath(c, 'hip'),
  }),
  feature({
    id: 'heel_rise',
    name: 'Fersenanhebung',
    rules: [...SQUAT_LIKE, ...LUNGES, 'deadlift', 'hip_hinge'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['heel'],
    unit: 'rel',
    formula: 'größter Anstieg des kameranahen Fersenpunkts gegenüber den ersten drei Bildern der Wiederholung, in Rumpflängen',
    requires: [REQ_SIDE, REQ_BODY, 'Füße im Bild, Fersenpunkt sichtbar'],
    errors: ['Fersen- und Fußpunkte der Erkennung sind klein und unsicher', ERR_OCCL, 'Schuhe mit Absatz'],
    sources: ['macrum2012', 'wade2023'],
    limits: LIM + ' Kleine Werte liegen im Rauschen; nur Werte über u sind Beobachtungen.',
    needsCalibration: 'no',
    compute: heelRise,
  }),
  feature({
    id: 'ext_sync',
    name: 'Zeitlicher Verlauf der Streckung (Gleichzeitigkeit Hüfte/Knie)',
    rules: [...SQUAT_LIKE, ...LUNGES],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['shoulder', 'hip', 'knee', 'ankle'],
    unit: 'ratio',
    formula: 'im konzentrischen Weg: Anteil der Hüftstreckung (0–1) in dem Moment, in dem das Knie 50 % seiner Streckung erreicht hat; 0,5 = gleichzeitig',
    requires: [REQ_SIDE, REQ_BODY, 'Knie- und Hüftstreckung je ≥ 15° in der Wiederholung'],
    errors: [ERR_POSE, ERR_NOISE, 'Ansichtsfehler wirkt auf beide Gelenke ähnlich und ist nicht eigens geschätzt'],
    sources: ['hales2009', 'vandenTillaar2014'],
    limits: LIM + LIM_SET,
    needsCalibration: 'no',
    compute: extensionSync,
  }),
  feature({
    id: 'knee_fppa',
    name: 'Kniebewegung frontal (Projektionswinkel, je Seite)',
    rules: [...SQUAT_LIKE, ...LUNGES],
    views: ['front'],
    plane: 'frontal',
    points: ['hip', 'knee', 'ankle'],
    unit: 'deg',
    perSide: true,
    formula: 'im Umkehrpunkt: 180° − ∠(Hüfte, Knie, Knöchel) im Bild, positiv wenn das Knie zur Körpermitte hin von der Linie Hüfte–Knöchel liegt (FPPA nach Munro 2012)',
    requires: [REQ_FRONT, REQ_BODY, 'Kamera auf Kniehöhe bis Hüfthöhe'],
    errors: [ERR_POSE, ERR_FAR, 'Fußstellung und Standbreite verändern den Winkel (Lorenzetti 2018)', ERR_OCCL],
    sources: ['munro2012', 'lorenzetti2018', 'macrum2012', 'wade2023'],
    limits: LIM + LIM_SET + ' Projektionswinkel, kein 3D-Kniewinkel. ' + [...new Set([...SQUAT_LIKE, ...LUNGES].map(fppaErrorText))].join(' ') + ' Zeigt der Oberschenkel zur Kamera (Bildlänge unter 50 % der vollen Länge, tiefe Beuge), kein Wert — dann `knee_sep`. Ohne Frontkalibrierung ist die Drehung der Kamera nicht von der eigenen Schulterbreite zu trennen; schon wenige Grad Drehung verschieben den Winkel bei gebeugtem Bein stark.',
    needsCalibration: 'required',
    calibration: { kind: 'offset', offset: (rec, _rule, side) => (side ? (Number.isFinite(rec.neutral[`kneeFppa${side}`]) ? rec.neutral[`kneeFppa${side}`] : null) : null), note: 'Abzug des eigenen Winkels im Stand (Bein- und Punktlage) und eigene Schulterbreite für die Ansichtsschätzung' },
    compute: kneeFppaAtTurn,
  }),
  feature({
    id: 'knee_fppa_diff',
    family: 'sideDiff',
    name: 'Seitenunterschied Kniebewegung frontal (R − L)',
    rules: [...SQUAT_LIKE],
    views: ['front'],
    plane: 'frontal',
    points: ['hip', 'knee', 'ankle'],
    unit: 'deg',
    formula: 'knee_fppa rechts − knee_fppa links im Umkehrpunkt',
    requires: [REQ_FRONT, REQ_BODY],
    errors: [ERR_POSE, ERR_FAR, 'Drehung des Körpers zur Kamera wirkt links und rechts verschieden'],
    sources: ['munro2012', 'satoHeise2012', 'bishop2018'],
    limits: LIM + ' Seitenunterschiede sind häufig und ihr Zusammenhang mit Leistung ist uneinheitlich (Bishop 2018) — nur beschreiben. Grenzen wie `knee_fppa`.',
    needsCalibration: 'required',
    calibration: {
      kind: 'offset',
      offset: (rec, rule) => {
        const ref = rec.sideDiff[`${rule}:knee_fppa_diff`]
        if (Number.isFinite(ref)) return ref
        const l = rec.neutral.kneeFppaL
        const r = rec.neutral.kneeFppaR
        return Number.isFinite(l) && Number.isFinite(r) ? r - l : null
      },
      note: 'Abzug des eigenen Seitenunterschieds (Referenzwiederholungen, sonst Stand)',
    },
    compute: (c) => sideDifference(kneeFppaAtTurn(c)),
  }),
  feature({
    id: 'knee_sep',
    name: 'Kniebreite frontal (Knie- zu Hüftabstand)',
    rules: [...SQUAT_LIKE],
    views: ['front'],
    plane: 'frontal',
    points: ['hip', 'knee'],
    unit: 'ratio',
    formula: 'im Umkehrpunkt: waagerechter Abstand linkes ↔ rechtes Knie / waagerechter Abstand linke ↔ rechte Hüfte im Bild (Noyes 2005)',
    requires: [REQ_FRONT, REQ_BODY, 'beidbeinige Übung, Kamera auf Kniehöhe bis Hüfthöhe'],
    errors: [ERR_POSE, 'Standbreite und Fußstellung bestimmen den Wert mit (Lorenzetti 2018)', 'ungleich weit vorgeschobene Knie bei gedrehter Kamera (als Ansichtsfehler in u)', ERR_OCCL],
    sources: ['noyes2005', 'lorenzetti2018', 'macrum2012'],
    limits: LIM + LIM_SET + ' Verhältnis im Bild, kein Gelenkwinkel; hängt von der Standbreite ab — nur bei gleicher Aufstellung vergleichen.',
    needsCalibration: 'benefits',
    calibration: { kind: 'offset', offset: neutral('kneeSep'), note: 'Abzug des eigenen Verhältnisses im Stand (Standbreite)' },
    compute: kneeSeparationAtTurn,
  }),
  feature({
    id: 'hip_shift',
    name: 'Seitliche Hüftverschiebung',
    rules: [...SQUAT_LIKE, ...LUNGES],
    views: ['front'],
    plane: 'frontal',
    points: ['hip', 'ankle'],
    unit: 'rel',
    formula: 'Lage der Hüftmitte über der Knöchelmitte entlang der Linie linke → rechte Hüfte, in Rumpflängen; Umkehrpunkt minus Beginn der Wiederholung; positiv: nach rechts',
    requires: [REQ_FRONT, REQ_BODY, 'Füße fest am Boden'],
    errors: [ERR_POSE, ERR_FAR, 'Vor-/Rückverlagerung der Hüfte erscheint bei schräger Kamera als Seitenweg (Annahme ≤ 0,3 Rumpflängen in u)'],
    sources: ['satoHeise2012', 'bishop2018'],
    limits: LIM + LIM_SET,
    needsCalibration: 'benefits',
    calibration: { kind: 'view', note: VIEW_NOTE },
    compute: hipShift,
  }),
  feature({
    id: 'pelvis_tilt',
    name: 'Beckenschiefstand im Bild (Hüftlinie)',
    rules: [...SQUAT_LIKE, ...LUNGES],
    views: ['front'],
    plane: 'frontal',
    points: ['hip'],
    unit: 'deg',
    formula: 'im Umkehrpunkt: Neigung der Linie linke → rechte Hüfte gegen die Bildwaagerechte; positiv: rechte Hüfte höher',
    requires: [REQ_FRONT, REQ_BODY, 'Telefon nicht gekippt'],
    errors: [ERR_POSE, ERR_TILT, ERR_FAR],
    sources: ['satoHeise2012', 'bishop2018'],
    limits: LIM + ' Hüftpunkte sind keine Beckenknochenpunkte.' + LIM_SET,
    needsCalibration: 'benefits',
    calibration: { kind: 'offset', offset: neutral('pelvisTilt'), note: 'Abzug des eigenen Werts im Stand (gleicht auch Telefonneigung aus)' },
    compute: (c) => lineTiltAtTurn(c, 'hip'),
  }),
  // Kreuzheben, Hüftscharnier
  feature({
    id: 'hip_share_early',
    name: 'Verhältnis Hüft-/Kniestreckung zu Beginn',
    rules: ['deadlift', 'hip_hinge'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['shoulder', 'hip', 'knee', 'ankle'],
    unit: 'ratio',
    formula: 'erste Hälfte (Zeit) des konzentrischen Wegs: ΔHüftstreckung / (ΔHüftstreckung + ΔKniestreckung)',
    requires: [REQ_SIDE, REQ_BODY, 'Gelenkstreckung zusammen ≥ 15°'],
    errors: [ERR_POSE, ERR_NOISE, 'Hüftwinkel enthält Wirbelsäulenbeugung'],
    sources: ['hales2009', 'escamilla2000', 'schellenberg2013'],
    limits: LIM + LIM_SET,
    needsCalibration: 'no',
    compute: hipShareEarly,
  }),
  feature({
    id: 'onset_lag',
    name: 'Bewegungsbeginn: Versatz Hüft- gegen Kniestreckung',
    rules: ['deadlift', 'hip_hinge', 'squat_jump', ...SQUATS],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['shoulder', 'hip', 'knee', 'ankle'],
    unit: 's',
    formula: 'konzentrischer Weg: Zeitpunkt, an dem die Hüfte 10 % ihrer Streckung erreicht, minus derselbe Zeitpunkt des Knies; negativ: Hüfte zuerst',
    requires: [REQ_SIDE, REQ_BODY, 'Knie- und Hüftstreckung je ≥ 15°'],
    errors: [ERR_POSE, ERR_NOISE, ERR_TIME],
    sources: ['hales2009', 'bobbert1988'],
    limits: LIM + ' Unterschiede unter einem Bildabstand sind nicht auflösbar.',
    needsCalibration: 'no',
    compute: onsetLag,
  }),
  feature({
    id: 'knee_hip_ratio',
    name: 'Verhältnis Knie- zu Hüftbeugung',
    rules: ['deadlift', 'hip_hinge', 'kettlebell_swing', ...SQUATS],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['shoulder', 'hip', 'knee', 'ankle'],
    unit: 'ratio',
    formula: 'knee_flex_max / hip_flex_max (Muster Beugen ↔ Hüftscharnier)',
    requires: [REQ_SIDE, REQ_BODY, 'Hüftbeugung ≥ 15°'],
    errors: [ERR_POSE, ERR_YAW],
    sources: ['schellenberg2013', 'lee2018', 'mcgill2012'],
    limits: LIM + LIM_SET,
    needsCalibration: 'no',
    compute: kneeHipRatio,
  }),
  feature({
    id: 'hand_foot_x_max',
    name: 'Hand ↔ Mittelfuß waagerecht (Hantel zum Körper)',
    rules: ['deadlift', 'hip_hinge', 'kettlebell_swing'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['wrist', 'ankle', 'heel', 'footIndex'],
    unit: 'rel',
    formula: 'größter waagerechter Abstand Handgelenk ↔ Mittelfuß (Mitte Ferse–Fußspitze, sonst Knöchel) der kameranahen Seite, in Rumpflängen der kameranahen Seite (Schulter–Hüfte dieser Seite, R12.19i)',
    requires: [REQ_SIDE, REQ_BODY, 'Hand nicht von Scheiben verdeckt'],
    errors: [ERR_POSE, ERR_YAW, 'Handgelenk ≠ Hantelmitte; Scheiben verdecken die Hand', ERR_OCCL],
    sources: ['escamilla2000'],
    limits: LIM + ' Lage der Hand, nicht der Hantel; soweit erkennbar.' + LIM_SET,
    needsCalibration: 'no',
    compute: handFootMax,
  }),
  feature({
    id: 'turn_hold',
    name: 'Umkehr: Verweildauer im Umkehrpunkt',
    rules: ['deadlift', 'hip_hinge', ...SQUATS, 'bench_press', 'push_up', 'pull_up'],
    views: ['side', 'oblique', 'front'],
    plane: 'time',
    points: ['hip', 'knee'],
    unit: 's',
    formula: 'Zeit, in der die zählende Gelenkgröße innerhalb max(5 % des Umfangs, Rauschgrenze) um ihren Umkehrwert bleibt',
    requires: [REQ_BODY, 'Umfang der zählenden Größe ≥ 15°'],
    errors: [ERR_NOISE, ERR_TIME],
    sources: ['vandenTillaar2014', 'escamilla2000'],
    limits: LIM + ' Kurze Umkehr (unter zwei Bildabständen) ist nicht auflösbar.',
    needsCalibration: 'no',
    compute: turnHold,
  }),
  // Oberkörper
  feature({
    id: 'elbow_flex_max',
    family: 'rom',
    name: 'Ellbogenbeugung, größte',
    rules: ['push_up', 'bench_press', 'biceps_curl', 'bent_over_row', 'seated_cable_row', 'dip'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['shoulder', 'elbow', 'wrist'],
    unit: 'deg',
    formula: 'max von 180° − ∠(Schulter, Ellbogen, Handgelenk) der kameranahen Seite',
    requires: [REQ_SIDE, REQ_BODY],
    errors: [ERR_POSE, ERR_YAW, 'Ellbogen außerhalb der Bildebene (abgespreizt) verkürzt den Bildwinkel', ERR_OCCL],
    sources: ['donkers1993', 'marcolin2018', 'signorile2017', 'mausehund2023'],
    limits: LIM + LIM_SET,
    needsCalibration: 'benefits',
    calibration: RANGE('elbowFlex', 'Anteil am eigenen Referenzumfang'),
    compute: (c) => jointExtreme(c, 'elbow', 'max', 'sagittal'),
  }),
  feature({
    id: 'elbow_flex_min',
    name: 'Ellbogenbeugung, kleinste (Streckung)',
    rules: ['biceps_curl', 'push_up', 'bench_press'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['shoulder', 'elbow', 'wrist'],
    unit: 'deg',
    formula: 'min von 180° − ∠(Schulter, Ellbogen, Handgelenk) der kameranahen Seite',
    requires: [REQ_SIDE, REQ_BODY],
    errors: [ERR_POSE, ERR_YAW, ERR_OCCL],
    sources: ['marcolin2018', 'signorile2017'],
    limits: LIM + LIM_SET,
    needsCalibration: 'benefits',
    calibration: { kind: 'offset', offset: neutral('elbowFlex'), note: 'Abzug der eigenen Ellbogenstellung im Stand (Armhaltung, Punktlage)' },
    compute: (c) => jointExtreme(c, 'elbow', 'min', 'sagittal'),
  }),
  feature({
    id: 'elbow_flex_turn_lr',
    name: 'Ellbogenbeugung frontal im Umkehrpunkt (je Seite)',
    rules: ['pull_up', 'lat_pulldown', 'shoulder_press'],
    views: ['front'],
    plane: 'frontal',
    points: ['shoulder', 'elbow', 'wrist'],
    unit: 'deg',
    perSide: true,
    formula: '180° − ∠(Schulter, Ellbogen, Handgelenk) je Seite im Umkehrpunkt der Wiederholung (Klimmzug, Latzug: oben gezogen; Schulterdrücken: Streckung oben), Frontansicht',
    requires: [REQ_FRONT, REQ_BODY, 'Arme bewegen sich überwiegend seitlich (breiter Griff)'],
    errors: [ERR_POSE, ERR_FAR, 'enger Griff: Ellbogen vor dem Körper, Bildwinkel verkürzt'],
    sources: ['youdas2010', 'signorile2017'],
    limits: LIM + LIM_SET,
    needsCalibration: 'benefits',
    calibration: { kind: 'view', note: VIEW_NOTE },
    compute: (c) => jointAtTurnFrontal(c, 'elbow'),
  }),
  feature({
    id: 'elbow_flex_diff',
    family: 'sideDiff',
    name: 'Seitenunterschied Ellbogenbeugung (R − L)',
    rules: ['pull_up', 'lat_pulldown', 'shoulder_press'],
    views: ['front'],
    plane: 'frontal',
    points: ['shoulder', 'elbow', 'wrist'],
    unit: 'deg',
    formula: 'elbow_flex_turn_lr rechts − links im Umkehrpunkt',
    requires: [REQ_FRONT, REQ_BODY],
    errors: [ERR_POSE, ERR_FAR, 'Körperdrehung wirkt links und rechts verschieden'],
    sources: ['youdas2010', 'bishop2018'],
    limits: LIM + ' Seitenunterschiede nur beschreiben (Bishop 2018).',
    needsCalibration: 'benefits',
    calibration: { kind: 'offset', offset: (rec, rule) => (Number.isFinite(rec.sideDiff[`${rule}:elbow_flex_diff`]) ? rec.sideDiff[`${rule}:elbow_flex_diff`] : null), note: 'Abzug des eigenen Seitenunterschieds aus Referenzwiederholungen' },
    compute: (c) => sideDifference(jointAtTurnFrontal(c, 'elbow')),
  }),
  feature({
    id: 'wrist_height_diff',
    family: 'sideDiff',
    name: 'Höhenunterschied der Hände im Umkehrpunkt (R − L)',
    rules: ['shoulder_press', 'lat_pulldown'],
    views: ['front'],
    plane: 'frontal',
    points: ['wrist'],
    unit: 'rel',
    formula: 'im Umkehrpunkt: (Hand_y links − Hand_y rechts) / Rumpflänge; positiv: rechte Hand höher',
    requires: [REQ_FRONT, REQ_BODY, 'Telefon nicht gekippt'],
    errors: [ERR_POSE, ERR_TILT],
    sources: ['signorile2017', 'bishop2018'],
    limits: LIM + ' Seitenunterschiede nur beschreiben.',
    needsCalibration: 'no',
    compute: wristHeightDiffAtTurn,
  }),
  feature({
    id: 'shoulder_tilt',
    name: 'Schulterlinie im Umkehrpunkt',
    rules: ['pull_up', 'shoulder_press', 'lat_pulldown'],
    views: ['front'],
    plane: 'frontal',
    points: ['shoulder'],
    unit: 'deg',
    formula: 'im Umkehrpunkt: Neigung der Linie linke → rechte Schulter gegen die Bildwaagerechte; positiv: rechte Schulter höher',
    requires: [REQ_FRONT, REQ_BODY, 'Telefon nicht gekippt'],
    errors: [ERR_POSE, ERR_TILT, ERR_FAR],
    sources: ['youdas2010', 'bishop2018'],
    limits: LIM + LIM_SET,
    needsCalibration: 'benefits',
    calibration: { kind: 'offset', offset: neutral('shoulderTilt'), note: 'Abzug der eigenen Schulterlinie im Stand (gleicht Telefonneigung aus)' },
    compute: (c) => lineTiltAtTurn(c, 'shoulder'),
  }),
  feature({
    id: 'trunk_lateral',
    name: 'Seitliche Rumpfneigung (Rumpfkompensation frontal)',
    rules: ['shoulder_press', 'pull_up', 'lat_pulldown'],
    views: ['front'],
    plane: 'frontal',
    points: ['hip', 'shoulder'],
    unit: 'deg',
    formula: 'Wert mit größtem Betrag der Neigung Hüftmitte → Schultermitte gegen die Bildsenkrechte, positiv zur rechten Körperseite',
    requires: [REQ_FRONT, REQ_BODY, 'Telefon nicht gekippt'],
    errors: [ERR_POSE, ERR_TILT, ERR_FAR],
    sources: ['signorile2017'],
    limits: LIM + ' Rumpfkompensation in der Sagittalebene (Hohlkreuz) ist von vorn nicht sichtbar.' + LIM_SET,
    needsCalibration: 'no',
    compute: trunkLateral,
  }),
  feature({
    id: 'body_line',
    name: 'Körperlinie Schulter–Hüfte–Knöchel (Rumpfkompensation)',
    rules: ['push_up'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['shoulder', 'hip', 'ankle'],
    unit: 'deg',
    formula: 'Wert mit größtem Betrag von 180° − ∠(Schulter, Hüfte, Knöchel), positiv: Hüfte zum Boden hin',
    requires: [REQ_SIDE, REQ_BODY, 'ganzer Körper im Bild'],
    errors: [ERR_POSE, ERR_YAW, ERR_OCCL],
    sources: ['howarth2008', 'donkers1993'],
    limits: LIM + ' Hüftpunkt ≠ Lendenwirbelsäule.' + LIM_SET,
    needsCalibration: 'no',
    compute: bodyLine,
  }),
  feature({
    id: 'bar_path_x',
    name: 'Waagerechter Hantelweg (Hand)',
    rules: ['bench_press', 'deadlift', 'hip_hinge'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['wrist'],
    unit: 'rel',
    formula: '(max − min) der waagerechten Lage des kameranahen Handgelenks in Rumpflängen der kameranahen Seite (Schulter–Hüfte dieser Seite, R12.19i)',
    requires: [REQ_SIDE, REQ_BODY, 'Kamera fest'],
    errors: [ERR_POSE, ERR_YAW, 'Handgelenk ≠ Hantelmitte'],
    sources: ['duffey2007', 'mausehund2023'],
    limits: LIM + LIM_SET,
    needsCalibration: 'no',
    compute: (c) => horizontalPath(c, 'wrist', true),
  }),
  feature({
    id: 'shoulder_swing',
    name: 'Oberarmbewegung gegen den Rumpf (Spannweite)',
    rules: ['biceps_curl', 'push_up', 'bench_press', 'bent_over_row', 'seated_cable_row'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['hip', 'shoulder', 'elbow'],
    unit: 'deg',
    formula: '(max − min) des Winkels zwischen Rumpflinie (Schultermitte → Hüftmitte, sonst Schulter → Hüfte der Seite) und Oberarm (Schulter → Ellbogen) der kameranahen Seite',
    requires: [REQ_SIDE, REQ_BODY],
    errors: [ERR_POSE, ERR_YAW, ERR_OCCL],
    sources: ['marcolin2018', 'signorile2017'],
    limits: LIM + LIM_SET,
    needsCalibration: 'no',
    compute: (c) => jointRange(c, 'shoulder', 'sagittal'),
  }),
  feature({
    id: 'trunk_swing',
    name: 'Rumpfbewegung (Spannweite der Neigung)',
    rules: ['biceps_curl', 'bent_over_row', 'seated_cable_row', 'kettlebell_swing'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['hip', 'shoulder'],
    unit: 'deg',
    formula: '(max − min) der Rumpfneigung gegen die Bildsenkrechte in der Wiederholung',
    requires: [REQ_SIDE, REQ_BODY],
    errors: [ERR_POSE, ERR_YAW, ERR_NOISE],
    sources: ['fenwick2009', 'marcolin2018'],
    limits: LIM + LIM_SET,
    needsCalibration: 'no',
    compute: trunkRange,
  }),
  // Hip Thrust, Kettlebell
  feature({
    id: 'hip_flex_min',
    name: 'Hüftstreckung oben (kleinste Hüftbeugung)',
    rules: ['hip_thrust'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['shoulder', 'hip', 'knee'],
    unit: 'deg',
    formula: 'min von 180° − Winkel zwischen Rumpflinie (Hüftmitte → Schultermitte) und Oberschenkel der kameranahen Seite (0 = Rumpf und Oberschenkel auf einer Linie)',
    requires: [REQ_SIDE, REQ_BODY],
    errors: [ERR_POSE, ERR_YAW, 'Überstreckung nicht unterscheidbar (Winkel ohne Vorzeichen)'],
    sources: ['brazil2021'],
    limits: LIM + LIM_SET,
    needsCalibration: 'benefits',
    calibration: { kind: 'offset', offset: neutral('hipFlex'), note: 'Abzug der eigenen Hüftstellung im Stand' },
    compute: (c) => jointExtreme(c, 'hip', 'min', 'sagittal'),
  }),
  feature({
    id: 'knee_flex_top',
    name: 'Kniebeugung bei voller Hüftstreckung',
    rules: ['hip_thrust'],
    views: ['side', 'oblique'],
    plane: 'sagittal',
    points: ['shoulder', 'hip', 'knee', 'ankle'],
    unit: 'deg',
    formula: 'Knieflexion der kameranahen Seite im Bild der kleinsten Hüftbeugung',
    requires: [REQ_SIDE, REQ_BODY],
    errors: [ERR_POSE, ERR_YAW],
    sources: ['brazil2021'],
    limits: LIM + LIM_SET,
    needsCalibration: 'no',
    compute: (c) => jointAtExtremeOf(c, 'knee', 'hip', 'min'),
  }),
  feature({
    id: 'wrist_over_shoulder_max',
    name: 'Handhöhe über der Schulter, größte',
    rules: ['kettlebell_swing'],
    views: ['side', 'oblique', 'front'],
    plane: 'sagittal',
    points: ['wrist', 'shoulder'],
    unit: 'rel',
    formula: 'max von (Schulter_y − Hand_y) / Rumpflänge der kameranahen Seite; positiv: Hand höher als Schulter',
    requires: [REQ_BODY, 'Hände im Bild'],
    errors: [ERR_POSE, ERR_TILT],
    sources: ['mcgill2012'],
    limits: LIM + LIM_SET,
    needsCalibration: 'no',
    compute: wristOverShoulderMax,
  }),
  // Zeit und Umfang für alle Regeln mit Richtung
  feature({
    id: 'eccentric_s',
    name: 'Dauer exzentrisch',
    rules: ['back_squat', 'front_squat', 'deadlift', 'hip_hinge', 'lunge', 'push_up', 'dip', 'pull_up', 'lat_pulldown', 'bent_over_row', 'shoulder_press', 'bench_press', 'biceps_curl', 'sit_up', 'crunch', 'thruster', 'kettlebell_swing', 'hip_thrust', 'squat_jump', 'seated_cable_row', 'butterfly', 'clean_and_jerk', 'kettlebell_clean_press'],
    views: ['side', 'front', 'oblique'],
    plane: 'time',
    points: [],
    unit: 's',
    formula: 'Rep.eccentricS des Zählers (Phasengrenzen aus dem geglätteten Zählwinkel)',
    requires: [REQ_TIMED, 'Regel mit festgelegter Richtung (nicht Hampelmann)'],
    errors: [ERR_TIME, ERR_NOISE],
    sources: ['sanchezMedina2011', 'duffey2007'],
    limits: LIM + ' Veränderung im Satz deutet nur über dem Messfehler auf Ermüdung hin.',
    needsCalibration: 'no',
    compute: (c) => duration(c, 'eccentric'),
  }),
  feature({
    id: 'concentric_s',
    name: 'Dauer konzentrisch',
    rules: ['back_squat', 'front_squat', 'deadlift', 'hip_hinge', 'lunge', 'push_up', 'dip', 'pull_up', 'lat_pulldown', 'bent_over_row', 'shoulder_press', 'bench_press', 'biceps_curl', 'sit_up', 'crunch', 'thruster', 'kettlebell_swing', 'hip_thrust', 'squat_jump', 'seated_cable_row', 'butterfly', 'clean_and_jerk', 'kettlebell_clean_press'],
    views: ['side', 'front', 'oblique'],
    plane: 'time',
    points: [],
    unit: 's',
    formula: 'Rep.concentricS des Zählers',
    requires: [REQ_TIMED, 'Regel mit festgelegter Richtung'],
    errors: [ERR_TIME, ERR_NOISE],
    sources: ['sanchezMedina2011', 'duffey2007'],
    limits: LIM + ' Längere konzentrische Dauer im Satz ist ein Ermüdungszeichen nur über dem Messfehler (Sánchez-Medina 2011).',
    needsCalibration: 'no',
    compute: (c) => duration(c, 'concentric'),
  }),
  feature({
    id: 'rep_s',
    name: 'Dauer der Wiederholung',
    rules: ['back_squat', 'front_squat', 'deadlift', 'hip_hinge', 'lunge', 'push_up', 'dip', 'pull_up', 'lat_pulldown', 'bent_over_row', 'shoulder_press', 'bench_press', 'biceps_curl', 'sit_up', 'crunch', 'jumping_jack', 'thruster', 'kettlebell_swing', 'hip_thrust', 'squat_jump', 'seated_cable_row', 'butterfly', 'clean_and_jerk', 'kettlebell_clean_press'],
    views: ['side', 'front', 'oblique'],
    plane: 'time',
    points: [],
    unit: 's',
    formula: 'Rep.endT − Rep.startT (Beginn des ersten Wegs bis zur Zählung)',
    requires: [REQ_TIMED],
    errors: [ERR_TIME],
    sources: ['sanchezMedina2011'],
    limits: LIM + LIM_SET,
    needsCalibration: 'benefits',
    calibration: { kind: 'tempo', note: 'Verhältnis zur eigenen Referenzdauer der Regel' },
    compute: (c) => duration(c, 'rep'),
  }),
  feature({
    id: 'count_rom',
    family: 'rom',
    name: 'Bewegungsumfang der Zählgröße',
    rules: ['back_squat', 'front_squat', 'deadlift', 'hip_hinge', 'lunge', 'push_up', 'dip', 'pull_up', 'lat_pulldown', 'bent_over_row', 'shoulder_press', 'bench_press', 'biceps_curl', 'sit_up', 'crunch', 'jumping_jack', 'thruster', 'kettlebell_swing', 'hip_thrust', 'squat_jump', 'seated_cable_row'],
    views: ['side', 'front', 'oblique'],
    plane: 'sagittal',
    points: ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'],
    unit: 'deg',
    formula: '(max − min) der zählenden Gelenkgröße der Regel (Knie-, Hüft-, Ellbogenbeugung, Oberarm–Rumpf-Winkel, Rumpfneigung); Frontregeln frontal',
    requires: [REQ_BODY, 'Ansicht der Regel'],
    errors: [ERR_POSE, ERR_YAW, ERR_NOISE],
    sources: ['signorile2017', 'ota2020'],
    limits: LIM + LIM_SET + ' Nicht für Regeln mit Lagegrößen (Handhöhe, Handabstand).',
    needsCalibration: 'benefits',
    calibration: { kind: 'range', base: () => 0, note: 'Anteil am eigenen Referenzumfang der Regel' },
    compute: countRange,
  }),
]

export const FEATURE_BY_ID: Record<string, BiomechFeature> = Object.fromEntries(BIOMECH_FEATURES.map((f) => [f.id, f]))

/** Familien für `detectHints({ families })` (R12.8): Merkmalskennung → Familie. */
export const FEATURE_FAMILIES: Readonly<Record<string, FeatureFamily>> = Object.fromEntries(BIOMECH_FEATURES.filter((f) => f.family).map((f) => [f.id, f.family as FeatureFamily]))

/** Merkmale einer Regel in Katalogreihenfolge. */
export const featuresForRule = (rule: string): BiomechFeature[] => BIOMECH_FEATURES.filter((f) => f.rules.includes(rule))

/**
 * Abdeckung der 15 vorrangigen Übungen (Auftrag R12.6): Übung → Kamera-Regel
 * und, wo eine Übung keine eigenen Merkmale über die Regel hinaus hat, der Grund.
 */
export const PRIORITY_EXERCISES: { name: string; rule: string; note?: string }[] = [
  { name: 'Back Squat', rule: 'back_squat' },
  { name: 'Front Squat', rule: 'front_squat' },
  { name: 'Kreuzheben', rule: 'deadlift' },
  { name: 'Rumänisches Kreuzheben', rule: 'hip_hinge' },
  { name: 'Ausfallschritt', rule: 'lunge' },
  { name: 'Bulgarische Kniebeuge', rule: 'lunge', note: 'gleiche Kamera-Regel wie der Ausfallschritt (vorderes Bein, Seitenansicht); Seitenvergleich über je einen Satz pro Seite' },
  { name: 'Liegestütz', rule: 'push_up' },
  { name: 'Klimmzug', rule: 'pull_up' },
  { name: 'Bankdrücken', rule: 'bench_press' },
  { name: 'Schulterdrücken', rule: 'shoulder_press' },
  { name: 'Hip Thrust', rule: 'hip_thrust' },
  { name: 'Kettlebell Swing', rule: 'kettlebell_swing' },
  { name: 'Bizepscurl', rule: 'biceps_curl' },
  { name: 'Rudern', rule: 'bent_over_row', note: 'sitzendes Kabelrudern: Regel seated_cable_row mit denselben Oberkörpermerkmalen' },
  { name: 'Strecksprung', rule: 'squat_jump', note: 'Flugzeit und Sprunghöhe gehören zur Sprunganalyse; hier nur Ausholbewegung und Streckreihenfolge' },
]

/** Regeln ohne eigene Gelenkmerkmale (nur Zeit), mit Grund. */
export const TIME_ONLY_RULES: Record<string, string> = {
  butterfly: 'Zählgröße ist der Handabstand (Lage), kein Gelenkwinkel; Ellbogenwinkel bei fast gestrecktem Arm von vorn unsicher',
  clean_and_jerk: 'mehrphasige Bewegung (Zug, Ablage, Stoß) mit Punkten außerhalb der Bildebene; eigene Phasenanalyse fehlt',
  kettlebell_clean_press: 'mehrphasig und einseitig; eigene Phasenanalyse fehlt',
}
