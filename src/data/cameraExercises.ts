import type { ReviewState, TrainingSource } from '@/domain/trainingTypes'

/**
 * Kamera-Zählregeln je Übung — als Daten, nicht als Code (Aufgabe E1).
 *
 * Jede Regel sagt: welcher Gelenkwinkel zählt (MediaPipe-Pose-Punkte), in
 * welche Richtung er sich aus der Ausgangsstellung zuerst bewegt, welche
 * Mindest-Amplitude eine Wiederholung braucht, aus welcher Ansicht die
 * Kamera filmen soll, welche weiteren Winkel und Positionen je Wiederholung
 * MITGEMESSEN werden und welchen Übungen der Bibliothek sie gilt.
 *
 * MESSWERT, KEIN URTEIL: Positionsbedingungen liefern Merkmale je
 * Wiederholung («Hüfte tiefer als Knie: ja/nein»). Ein Urteil («nicht tief
 * genug») gibt es nur, wo eine Quelle die Grenze nennt (`criteria`, mit
 * Quelle und Prüfstatus; CLAUDE.md Regel 6 und 11). Ungeprüft erscheint ein
 * Urteil nur im Vorschaubau.
 *
 * Die Zahlen hier (Mindest-Amplitude, Rückweg-Anteil, Sprungschwelle) sind
 * ERKENNUNGSSCHWELLEN der Zählung, keine Normen über Menschen. Sie sind
 * nicht gegen eine Videozählung validiert (docs/kamera-zaehler.md).
 *
 * Nur Nachschlagen, keine Logik (architecture.md §17). Gezählt wird in
 * `src/domain/repCounter.ts`.
 */

/** Körperpunkte, die eine Regel benutzen darf. */
export type BodyPoint = 'nose' | 'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle'

/** MediaPipe-Pose-Indizes je Punkt: [links, rechts] (die Nase hat nur einen). */
export const POSE_INDEX: Record<BodyPoint, readonly [number, number]> = {
  nose: [0, 0],
  shoulder: [11, 12],
  elbow: [13, 14],
  wrist: [15, 16],
  hip: [23, 24],
  knee: [25, 26],
  ankle: [27, 28],
}

export type AngleId = 'knee' | 'hip' | 'elbow' | 'shoulder' | 'trunk' | 'wristHeight' | 'wristHeightMax' | 'wristSpread'

/**
 * Zählgrößen («Winkel» im weiten Sinn, R12.2 um Lagen erweitert):
 * - «joint» = Gelenkwinkel am mittleren Punkt (0..180°, 180 = gestreckt);
 * - «incline» = Neigung des Segments von → nach gegen die Waagerechte
 *   (0 = waagerecht, 90 = senkrecht nach oben);
 * - «height» = Höhe des Punkts über dem Bezugspunkt derselben Seite in
 *   PROZENT der Rumpflänge (Schultermitte–Hüftmitte); «higher»: die höhere
 *   der beiden Seiten zählt (einarmige Übungen);
 * - «spread» = Abstand der beiden Punkte quer im Bild in PROZENT des
 *   Abstands der Bezugspunkte (nur von vorn sinnvoll).
 * Mindest-Amplitude und Umfang (`romDeg`) sind bei «height» und «spread»
 * Prozentpunkte, keine Grad.
 */
export type AngleSpec =
  | { kind: 'joint'; points: readonly [BodyPoint, BodyPoint, BodyPoint] }
  | { kind: 'incline'; from: BodyPoint; to: BodyPoint }
  | { kind: 'height'; point: BodyPoint; ref: BodyPoint; pick: 'visible' | 'higher' }
  | { kind: 'spread'; point: BodyPoint; ref: BodyPoint }

export const ANGLES: Record<AngleId, AngleSpec> = {
  knee: { kind: 'joint', points: ['hip', 'knee', 'ankle'] },
  hip: { kind: 'joint', points: ['shoulder', 'hip', 'knee'] },
  elbow: { kind: 'joint', points: ['shoulder', 'elbow', 'wrist'] },
  shoulder: { kind: 'joint', points: ['hip', 'shoulder', 'elbow'] },
  trunk: { kind: 'incline', from: 'hip', to: 'shoulder' },
  wristHeight: { kind: 'height', point: 'wrist', ref: 'shoulder', pick: 'visible' },
  wristHeightMax: { kind: 'height', point: 'wrist', ref: 'shoulder', pick: 'higher' },
  wristSpread: { kind: 'spread', point: 'wrist', ref: 'shoulder' },
}

/** Körperpunkte einer Zählgröße (Nachschlagen). «height» braucht die Hüfte für die Rumpflänge. */
export function anglePoints(spec: AngleSpec): BodyPoint[] {
  switch (spec.kind) {
    case 'joint':
      return [...spec.points]
    case 'incline':
      return [spec.from, spec.to]
    case 'height':
      return [spec.point, spec.ref, 'hip']
    case 'spread':
      return [spec.point, spec.ref]
  }
}

/** Ist die Zählgröße ein Winkel in Grad (sonst Prozent einer Körperstrecke)? */
export const isDegreeMeasure = (id: AngleId): boolean => ANGLES[id].kind === 'joint' || ANGLES[id].kind === 'incline'

/** Ein Punkt der zählenden Seite («same») oder die Mitte beider Seiten («mid»). */
export interface PointRef {
  point: BodyPoint
  side: 'same' | 'mid'
}

/**
 * Positionsprüfung im Bild (y wächst nach unten):
 * - below: a liegt tiefer als b;  above: a liegt höher als b.
 * - rise: der Punkt liegt um `fraction` × Länge (scale) höher als in der
 *   Ausgangsstellung der Wiederholung (Sprung: Füße vom Boden).
 */
export type PositionTest =
  | { kind: 'below'; a: PointRef; b: PointRef }
  | { kind: 'above'; a: PointRef; b: PointRef }
  | { kind: 'rise'; point: PointRef; fraction: number; scale: readonly [BodyPoint, BodyPoint] }

export type FeatureId = 'depthReached' | 'noseAboveWrists' | 'wristsOverhead' | 'flight'

/**
 * Wann eine Bedingung gilt: «rep» = zwischen Verlassen der Ausgangsstellung
 * und Zählung; «before» = in der Ausgangsstellung davor; «after» = nach der
 * Zählung bis zum Beginn der nächsten Wiederholung (z. B. Drücken über Kopf
 * am Ende des Thrusters, Flugphase nach dem Strecken).
 */
export interface PositionCondition {
  feature: FeatureId
  window: 'rep' | 'before' | 'after'
  test: PositionTest
}

/** Ein Technikurteil — nur mit Quelle, die die Grenze nennt. */
export interface TechniqueCriterion {
  id: string
  version: string
  /** Das Merkmal, an dem das Urteil hängt (true = Grenze erreicht). */
  feature: FeatureId
  sourceId: string
  /** Was die Quelle sagt (sinngemäß, Wortlaut am Volltext prüfen). */
  rule: string
  /** Wie die Kamera das annähert. */
  approximation: string
  limitations: string[]
  review: ReviewState
}

export type CameraView = 'side' | 'front' | 'any'

export interface CameraExercise {
  id: string
  /** Aus welcher Richtung die Kamera filmt. */
  view: CameraView
  /** Der zählende Winkel. */
  count: AngleId
  /** In welche Richtung sich der zählende Winkel aus der Ausgangsstellung zuerst bewegt. */
  direction: 'flex' | 'extend'
  /** Ist der erste Weg nachgebend (exzentrisch) oder überwindend (konzentrisch)? null: keins von beiden (Hampelmann). */
  firstPhase: 'eccentric' | 'concentric' | null
  /** Mindest-Amplitude der Zählgröße in Grad, bei «height»/«spread» in Prozentpunkten (Erkennungsschwelle). */
  minAmplitudeDeg: number
  /** Gezählt wird, wenn dieser Anteil des Wegs zurückgelegt ist. */
  returnFraction: number
  /** Weitere Winkel: Bewegungsumfang je Wiederholung (Messwert). */
  record: AngleId[]
  conditions: PositionCondition[]
  /** Technikurteile mit Quelle; leer = nur Messwerte. */
  criteria: TechniqueCriterion[]
  /** Übungen der Bibliothek (`exerciseRegistry.json`), für die diese Regel gilt. */
  libraryIds: string[]
}

/*
 * QUELLENPRÜFUNG ONLINE (28.10.2026, docs/quellenpruefung.md):
 * IPF Technical Rules Book, Squat, «Rules of Performance»: «… the lifter must
 * bend the knees and lower the body until the top surface of the legs at the
 * hip joint is lower than the top of the knees.» — gleichlautend in den
 * Fassungen 2021, 2024 und 2026 (Suchauszüge; die PDFs selbst waren aus
 * dieser Umgebung nicht erreichbar). Aktuelle Fassung: Technical Rules Book
 * 2026 (Datei vom 1. Januar 2026; laut Schiedsrichterunterlage der IPF gültig
 * ab 1. März 2026, Änderung betrifft die Hantelablage, nicht die Tiefe).
 * Nachtrag: Wortlaut am PDF 2026 (Version 3) gelesen; fachlich nicht
 * abgezeichnet.
 * Bestätigt: die Grenze «Oberseite der Beine am Hüftgelenk tiefer als
 * Oberkante der Knie». Abweichung korrigiert: `rule` sagte «Hüftfalte» — das
 * ist die übliche Trainersprache, nicht der Wortlaut. `fullTextChecked` und
 * `review` bleiben, bis jemand die Näherung fachlich abgezeichnet hat.
 */
export const CAMERA_SOURCES: Record<string, TrainingSource> = {
  ipf_technical_rules: {
    id: 'ipf_technical_rules',
    citation:
      'International Powerlifting Federation (2026). Technical Rules Book, Abschnitt «Squat», Rules of Performance — die Oberseite der Beine am Hüftgelenk muss tiefer liegen als die Oberkante der Knie.',
    url: 'https://www.powerlifting.sport/rules/codes/info/technical-rules',
    fullTextChecked: false,
  },
}

const same = (point: BodyPoint): PointRef => ({ point, side: 'same' })
const mid = (point: BodyPoint): PointRef => ({ point, side: 'mid' })

/** Hüfte tiefer als Knie (seitlich). Näherung an die IPF-Regel über Gelenkpunkte; kein Regelurteil. */
const DEPTH: PositionCondition = { feature: 'depthReached', window: 'rep', test: { kind: 'below', a: same('hip'), b: same('knee') } }

export const IPF_SQUAT_DEPTH: TechniqueCriterion = {
  id: 'ipf_squat_depth',
  version: '1.0.0',
  feature: 'depthReached',
  sourceId: 'ipf_technical_rules',
  rule: 'Wettkampfkniebeuge: Oberseite der Beine am Hüftgelenk tiefer als die Oberkante der Knie (IPF, Wortlaut «top surface of the legs at the hip joint is lower than the top of the knees»).',
  approximation: 'Hüftpunkt der Erkennung tiefer im Bild als der Kniepunkt (seitliche Ansicht).',
  limitations: [
    'Wettkampfregel des Kraftdreikampfs, keine Aussage über Gesundheit oder Trainingswirkung.',
    'Hüft- und Kniepunkt sind Gelenkmitten, nicht Oberseite der Beine am Hüftgelenk und Knieoberkante; die Abweichung ist nicht vermessen.',
    'Nur seitlich und mit aufrechtem Telefon; eine geneigte Kamera verschiebt die Grenze.',
    'Wortlaut am PDF 2026 (Version 3) gelesen; fachlich nicht abgezeichnet.',
  ],
  review: { state: 'unreviewed' },
}

const base = { returnFraction: 0.8, record: [] as AngleId[], conditions: [] as PositionCondition[], criteria: [] as TechniqueCriterion[] }

export const CAMERA_EXERCISES: CameraExercise[] = [
  {
    ...base,
    id: 'back_squat',
    view: 'side',
    count: 'knee',
    direction: 'flex',
    firstPhase: 'eccentric',
    minAmplitudeDeg: 35,
    record: ['hip'],
    conditions: [DEPTH],
    criteria: [IPF_SQUAT_DEPTH],
    libraryIds: ['EX_STR_BAR_001_KNIEBEUGE', 'EX_STR_BAR_014_PAUSEN_KNIEBEUGE'],
  },
  {
    ...base,
    id: 'front_squat',
    view: 'side',
    count: 'knee',
    direction: 'flex',
    firstPhase: 'eccentric',
    minAmplitudeDeg: 35,
    record: ['hip'],
    conditions: [DEPTH],
    libraryIds: ['EX_STR_BAR_002_FRONTKNIEBEUGE', 'EX_STR_BAR_012_ZERCHER_KNIEBEUGE', 'EX_STR_ACC_021_GOBLET_SQUAT', 'EX_KB_082_GOBLET_SQUAT', 'EX_KB_083_KETTLEBELL_FRONT_RACK_SQUAT', 'EX_OLY_075_OVERHEAD_SQUAT'],
  },
  {
    ...base,
    id: 'deadlift',
    view: 'side',
    count: 'hip',
    // Vom Boden: zuerst strecken (Hochziehen), gezählt beim Absetzen.
    direction: 'extend',
    firstPhase: 'concentric',
    minAmplitudeDeg: 35,
    record: ['knee'],
    libraryIds: ['EX_STR_BAR_003_KREUZHEBEN', 'EX_STR_BAR_009_SUMO_KREUZHEBEN', 'EX_STR_BAR_015_SNATCH_GRIP_DEADLIFT'],
  },
  {
    ...base,
    id: 'hip_hinge',
    view: 'side',
    count: 'hip',
    direction: 'flex',
    firstPhase: 'eccentric',
    minAmplitudeDeg: 35,
    record: ['knee'],
    libraryIds: ['EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN', 'EX_STR_BAR_010_GOOD_MORNING'],
  },
  {
    ...base,
    id: 'lunge',
    view: 'side',
    count: 'knee',
    direction: 'flex',
    firstPhase: 'eccentric',
    minAmplitudeDeg: 35,
    record: ['hip'],
    libraryIds: ['EX_STR_BAR_016_AUSFALLSCHRITT_MIT_LANGHANTE', 'EX_BW_043_BULGARISCHE_SPLIT_KNIEBEUGE'],
  },
  {
    ...base,
    id: 'push_up',
    view: 'side',
    count: 'elbow',
    direction: 'flex',
    firstPhase: 'eccentric',
    minAmplitudeDeg: 35,
    record: ['hip'],
    libraryIds: ['EX_BW_034_LIEGESTUTZ', 'EX_BW_039_DIAMANT_LIEGESTUTZ', 'EX_BW_040_PIKE_PUSH_UP_HANDSTAND_LIEGE', 'EX_PLYO_061_PLYO_LIEGESTUTZ'],
  },
  {
    ...base,
    id: 'dip',
    view: 'side',
    count: 'elbow',
    direction: 'flex',
    firstPhase: 'eccentric',
    minAmplitudeDeg: 35,
    record: ['shoulder'],
    libraryIds: ['EX_BW_037_DIPS'],
  },
  {
    ...base,
    id: 'pull_up',
    view: 'front',
    count: 'elbow',
    // Aus dem Hang: zuerst beugen (Hochziehen), gezählt beim Ablassen.
    direction: 'flex',
    firstPhase: 'concentric',
    minAmplitudeDeg: 35,
    record: ['shoulder'],
    conditions: [{ feature: 'noseAboveWrists', window: 'rep', test: { kind: 'above', a: same('nose'), b: mid('wrist') } }],
    libraryIds: ['EX_BW_035_KLIMMZUG', 'EX_BW_036_CHIN_UP'],
  },
  {
    ...base,
    id: 'lat_pulldown',
    view: 'front',
    count: 'elbow',
    direction: 'flex',
    firstPhase: 'concentric',
    minAmplitudeDeg: 35,
    record: ['shoulder'],
    libraryIds: ['EX_STR_ACC_027_LATZUG_ZUR_BRUST'],
  },
  {
    ...base,
    id: 'bent_over_row',
    view: 'side',
    count: 'elbow',
    direction: 'flex',
    firstPhase: 'concentric',
    minAmplitudeDeg: 35,
    record: ['hip'],
    libraryIds: ['EX_STR_BAR_006_VORGEBEUGTES_RUDERN', 'EX_STR_BAR_013_PENDLAY_RUDERN', 'EX_STR_ACC_019_EINARMIGES_KURZHANTEL_RUDERN', 'EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL'],
  },
  {
    ...base,
    id: 'shoulder_press',
    view: 'front',
    count: 'elbow',
    // Aus der Schulterablage: zuerst strecken (Drücken), gezählt beim Absenken.
    direction: 'extend',
    firstPhase: 'concentric',
    minAmplitudeDeg: 35,
    record: ['shoulder'],
    conditions: [{ feature: 'wristsOverhead', window: 'rep', test: { kind: 'above', a: mid('wrist'), b: same('nose') } }],
    // Split Jerk (R12.2): gleicher Armweg Schulter → über Kopf; die Beinarbeit wird nicht ausgewertet.
    libraryIds: ['EX_STR_BAR_007_UBERKOPFDRUCKEN', 'EX_STR_ACC_020_SCHULTERDRUCKEN_MIT_KURZHANT', 'EX_OLY_073_PUSH_PRESS', 'EX_OLY_074_SPLIT_JERK'],
  },
  {
    ...base,
    id: 'bench_press',
    view: 'side',
    count: 'elbow',
    direction: 'flex',
    firstPhase: 'eccentric',
    minAmplitudeDeg: 35,
    libraryIds: ['EX_STR_BAR_005_BANKDRUCKEN', 'EX_STR_ACC_018_KURZHANTEL_BANKDRUCKEN'],
  },
  {
    ...base,
    id: 'biceps_curl',
    view: 'side',
    count: 'elbow',
    direction: 'flex',
    firstPhase: 'concentric',
    minAmplitudeDeg: 35,
    record: ['shoulder'],
    libraryIds: ['EX_STR_ACC_030_BIZEPSCURL_MIT_KURZHANTELN'],
  },
  {
    ...base,
    id: 'sit_up',
    view: 'side',
    count: 'hip',
    direction: 'flex',
    firstPhase: 'concentric',
    minAmplitudeDeg: 35,
    record: ['trunk'],
    libraryIds: [],
  },
  {
    ...base,
    id: 'crunch',
    view: 'side',
    count: 'trunk',
    // Rumpf hebt aus der Rückenlage: die Neigung nimmt zuerst zu.
    direction: 'extend',
    firstPhase: 'concentric',
    // Kleiner Weg: der Rumpf hebt nur wenig ab.
    minAmplitudeDeg: 15,
    libraryIds: [],
  },
  {
    ...base,
    id: 'jumping_jack',
    view: 'front',
    count: 'shoulder',
    direction: 'extend',
    firstPhase: null,
    minAmplitudeDeg: 60,
    libraryIds: [],
  },
  {
    ...base,
    id: 'thruster',
    view: 'side',
    count: 'knee',
    direction: 'flex',
    firstPhase: 'eccentric',
    minAmplitudeDeg: 35,
    record: ['elbow', 'hip'],
    conditions: [DEPTH, { feature: 'wristsOverhead', window: 'after', test: { kind: 'above', a: mid('wrist'), b: same('nose') } }],
    libraryIds: ['EX_OLY_076_FRONT_SQUAT_THRUSTER'],
  },
  {
    ...base,
    id: 'kettlebell_swing',
    view: 'side',
    count: 'hip',
    direction: 'flex',
    firstPhase: 'eccentric',
    minAmplitudeDeg: 35,
    record: ['knee', 'shoulder'],
    libraryIds: ['EX_KB_078_KETTLEBELL_SWING'],
  },
  {
    ...base,
    id: 'hip_thrust',
    view: 'side',
    count: 'hip',
    direction: 'extend',
    firstPhase: 'concentric',
    minAmplitudeDeg: 35,
    libraryIds: ['EX_STR_BAR_011_HIP_THRUST_BECKENHEBEN_MIT_L'],
  },
  {
    ...base,
    id: 'squat_jump',
    view: 'side',
    count: 'knee',
    direction: 'flex',
    firstPhase: 'eccentric',
    minAmplitudeDeg: 35,
    record: ['hip'],
    // Füße mindestens ein Zehntel der Beinlänge über der Ausgangsstellung: Erkennungsschwelle, keine Sprunghöhe.
    conditions: [{ feature: 'flight', window: 'after', test: { kind: 'rise', point: mid('ankle'), fraction: 0.1, scale: ['hip', 'ankle'] } }],
    libraryIds: ['EX_PLYO_067_ZWEIBEINIGER_SPRUNG_AUF_TIEF'],
  },
  // R12.2: vier Übungen, die bis R11 generisch über den Ellbogen zählten (und Bizepscurls mitzählten),
  // mit eigener Zählgröße und eigenem Bewegungsmodell (`src/domain/motionModels/models.ts`).
  {
    ...base,
    id: 'seated_cable_row',
    view: 'side',
    count: 'elbow',
    direction: 'flex',
    firstPhase: 'concentric',
    minAmplitudeDeg: 35,
    record: ['shoulder', 'trunk'],
    libraryIds: ['EX_STR_ACC_026_KABEL_RUDERN_SITZEND'],
  },
  {
    ...base,
    id: 'butterfly',
    view: 'front',
    // Abstand der Hände quer im Bild: der Ellbogenwinkel bleibt beim Fliegen fast gleich.
    count: 'wristSpread',
    direction: 'flex',
    firstPhase: 'concentric',
    // Prozent der Schulterbreite: weit (über 200 %) → zusammen (unter 100 %). Erkennungsschwelle.
    minAmplitudeDeg: 100,
    // Kein Ellbogenwinkel: von vorn zeigt der Oberarm zur Kamera, der Winkel wäre verkürzt.
    record: [],
    libraryIds: ['EX_STR_ACC_029_BUTTERFLY_CABLE_FLY'],
  },
  {
    ...base,
    id: 'clean_and_jerk',
    view: 'front',
    // Höhe der Hände über der Schulter: Boden → Schulter → über Kopf → zurück ist ein Zyklus.
    count: 'wristHeight',
    direction: 'extend',
    firstPhase: 'concentric',
    // Prozent der Rumpflänge: hängende Arme (um −100) bis über Kopf (um +100). Erkennungsschwelle;
    // Curl, Seitheben und Drücken aus der Ablage bleiben darunter (um 90–100).
    minAmplitudeDeg: 150,
    record: ['elbow', 'hip'],
    libraryIds: ['EX_OLY_069_UMSETZEN_UND_STOEN'],
  },
  {
    ...base,
    id: 'kettlebell_clean_press',
    view: 'front',
    // Einarmig: die höhere Hand zählt.
    count: 'wristHeightMax',
    direction: 'extend',
    firstPhase: 'concentric',
    minAmplitudeDeg: 150,
    record: ['elbow'],
    libraryIds: ['EX_KB_080_KETTLEBELL_CLEAN_AND_PRESS'],
  },
]

/**
 * Übungen, die es nur hier gibt (nicht in der Bibliothek): eigene Kennung
 * für das freie Training. Der Name kommt aus `workout.camera.ex.<id>`.
 */
export const CAMERA_ONLY_PREFIX = 'CAM_'

/**
 * Was die Kamera bewusst NICHT zählt (docs/kamera-zaehler.md):
 * Box Jump (Landung auf dem Kasten verschiebt die Ausgangsstellung, Absteigen
 * ist kein Sprung), einbeinige Varianten (Pistol, Single-Leg RDL: die
 * sichtbare Seite ist oft das freie Bein), Würfe, Läufe, Halten.
 * Seit R12.2 auch kein generisches Zählen über das Muster der Übungsdatenbank
 * mehr: Eignung je Übung in `src/domain/motionModels/suitability.ts`.
 */
export const CAMERA_EXERCISE_BY_ID: ReadonlyMap<string, CameraExercise> = new Map(CAMERA_EXERCISES.map((e) => [e.id, e]))
