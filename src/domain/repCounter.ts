/**
 * Wiederholungen aus Körperpunkten zählen (Kameraerkennung im Training).
 *
 * WAS GEZÄHLT WIRD: ein Winkel je Übung, festgelegt im Regelkatalog
 * `src/data/cameraExercises.ts` (Knie bei der Kniebeuge, Hüfte beim
 * Kreuzheben, Ellbogen beim Drücken und Ziehen, Schulter beim Hampelmann …).
 * Eine Wiederholung ist der Weg Ausgangsstellung → Umkehrpunkt → zurück mit
 * einer Mindest-Amplitude; Zittern um einen Schwellwert zählt nicht
 * (Hysterese). Für Übungen ohne Katalogeintrag gilt das Muster der
 * Übungsdatenbank (Kniebeuge, Hüftbeugen, Drücken, Ziehen) wie bisher.
 *
 * JE WIEDERHOLUNG MITGEMESSEN: Bewegungsumfang in Grad, Dauer der beiden
 * Wege (exzentrisch/konzentrisch, wo die Regel das festlegt), Umfang weiterer
 * Winkel und Positionsmerkmale (z. B. Hüfte tiefer als Knie). Ein Merkmal
 * ist ein Messwert; ein Urteil daraus nur über ein Kriterium mit Quelle
 * (`criteria` im Katalog, `criterionVisible`).
 *
 * TEMPO NUR RELATIV: Winkelgeschwindigkeit im konzentrischen Weg (Grad je
 * Sekunde). Das ist keine Hantelgeschwindigkeit in m/s und darf nicht so
 * heissen — die Kamera misst mit rund 30 Bildern je Sekunde und ohne Massstab.
 * Aussagekräftig ist nur der Verlauf im Satz (Tempoverlust) und, sobald der
 * eigene Messfehler bekannt ist, der Vergleich zwischen Tagen
 * (`domain/change.ts`, Regel 7). Eine Last wird daraus nicht empfohlen.
 *
 * GLÄTTUNG: `stepCounter` legt den zählenden Winkel durch einen
 * zweiseitigen Filter mit Ausreißerprüfung (`domain/smoothing.ts`), um
 * eine halbe Fensterbreite verzögert. `stepReps` selbst rechnet mit dem,
 * was es bekommt.
 *
 * BEWEGUNGSMODELL (R12.2): Ein Zyklus des Zählwinkels zählt nur, wenn die
 * Pflichtmerkmale des Modells der Übung erfüllt sind (`domain/motionModels`):
 * Haltung, Lage der Hände, Weg der Hüfte, Phasenfolge, Ansicht. Sonst wird
 * er nicht gezählt — als «passt nicht» (Merkmal gemessen, nicht erfüllt) oder
 * «nicht bewertbar» (Ansicht falsch, Punkte verdeckt, Erkennung unsicher) —
 * und mit Grund in `RepState.skipped` mitgeführt. Ohne Körperpunkte (nur
 * Winkel, `stepReps` ohne `ctx`) und für die Muster der Übungsdatenbank gilt
 * kein Modell. Generisches Zählen über das Muster gibt es für
 * Bibliotheksübungen nicht mehr (`cameraRuleFor`).
 *
 * TEILWIEDERHOLUNGSSCHUTZ (R13.22-T, `partialRepCheck`): Ein Zyklus, den
 * Modell und Mindestumfang durchlassen, zählt nicht, wenn sein Umfang unter
 * der Hälfte des Medians der bis dahin im SELBEN Satz gezählten
 * Wiederholungen liegt (Grund `partialRep`, mit Wert und Schwelle). Bezug ist
 * der eigene Satz, keine Norm: ein Satz, der durchgehend kurz bleibt (Rack
 * Pull, Pin Squat, Board Press, Lengthened Partials), zählt vollständig. Die
 * erste gezählte Wiederholung eines Satzes hat keinen Bezug und zählt.
 * Gründe und Grenzen: docs/r13/r13-22-teilwiederholung.md.
 *
 * Die Punkte kommen von der Pose-Erkennung auf dem Gerät (MediaPipe Pose,
 * 33 Punkte, Koordinaten 0..1). Kein Bild erreicht diese Datei.
 *
 * Rein: kein React, keine Kamera, keine Uhr.
 */
import { ANGLES, anglePoints, CAMERA_EXERCISE_BY_ID, CAMERA_EXERCISES, CAMERA_ONLY_PREFIX, isDegreeMeasure, POSE_INDEX, type AngleId, type BodyPoint, type CameraExercise, type CameraView, type FeatureId, type PointRef, type PositionCondition, type TechniqueCriterion } from '@/data/cameraExercises'
import type { PlanMode } from '@/domain/planMode'
import { DEFAULT_STREAM, startStream, stepStream, flushStream, smoothSeries, type StreamState } from '@/domain/smoothing'
import { addSample, afterRequirements, AFTER_WINDOW_S, assessCycle, modelPoints, openCycle, resolveAfter, VIEW_CONFLICT_SHARE, type FrameSample, type ModelAccumulator } from '@/domain/motionModels/evaluate'
import { frameSignals, pointsVisibility, type Signals } from '@/domain/motionModels/signals'
import { motionModelFor } from '@/domain/motionModels/models'
import type { CycleAssessment, DevelopmentStage, MotionModel, PartialRepInfo, UnassessableReason } from '@/domain/motionModels/types'
import { addStability, isUnstableCycle, openStability, type StabilityAcc } from '@/domain/cycleStability'

export type RepPattern = 'squat' | 'hinge' | 'push' | 'pull'

export interface Landmark {
  x: number
  y: number
  /**
   * Geschätzte Tiefe laut Erkennung (kleiner = näher an der Kamera, im
   * Maßstab von x); optional, nur für die Ansicht der Bewegungsmodelle
   * (`motionModels/signals.frameView`, R12.2b).
   */
  z?: number
  /** Sichtbarkeit 0..1 laut Erkennung. */
  visibility?: number
}

/**
 * Die Punkte, mit denen die App zählt: x, y und Sichtbarkeit, ohne Tiefe —
 * wie `detect` in `src/lib/pose.ts`. Der Prüfmodus liest für seine Rohdaten
 * die volle Erkennung (mit Tiefe und Weltpunkten); zählen muss er mit diesen
 * Punkten, sonst misst er einen anderen Zähler als den der App (mit Tiefe
 * ordnet `frameView` 45° als «schräg» ein, ohne oft als «von vorn»). Ob die App
 * die Tiefe weitergibt, ist offen (bewegungsmodelle.md §9 Nr. 6). R12.18.
 */
export function appLandmarks(lm: readonly Landmark[] | null): Landmark[] | null {
  return lm ? lm.map((p) => ({ x: p.x, y: p.y, visibility: p.visibility })) : null
}

/** Unter dieser Sichtbarkeit gilt ein Punkt als nicht erkannt. */
export const MIN_VISIBILITY = 0.5
/** Mindest-Amplitude einer Wiederholung in Grad (Muster ohne Katalogeintrag). */
export const MIN_AMPLITUDE_DEG = 35

/**
 * Teilwiederholungsschutz (R13.22-T): kleinster Anteil am Bezugsumfang des
 * Satzes. 0,5 ist die in R13.20-K gewählte Stufe (Gitter 0,4 / 0,5 / 0,6 am
 * Entwicklungs- und Kalibriersatz): sie verlor auf der synthetischen Prüfung,
 * den eigenen Fällen, den Ermüdungssätzen, MyDeadlift und dem Mehrfach-
 * Prüfsatz keine richtige Wiederholung; 0,6 verlor 10 richtige.
 */
export const PARTIAL_REP_MIN_SHARE = 0.5

/**
 * Prüft, ob ein Zyklus mit Umfang `romDeg` (gerundet wie `Rep.romDeg`) eine
 * Teilwiederholung ist: Umfang unter `share` × Median der Umfänge der bisher
 * GEZÄHLTEN Wiederholungen des Satzes. Kausal (nur Vergangenes), ohne
 * gezählte Wiederholung kein Bezug (null). Verworfene Zyklen gehen nicht in
 * den Bezug ein, damit er nicht nach unten wandert. Rein.
 */
export function partialRepCheck(reps: readonly { romDeg: number }[], romDeg: number, share: number = PARTIAL_REP_MIN_SHARE): PartialRepInfo | null {
  if (reps.length === 0 || !(share > 0)) return null
  const refDeg = medianOf(reps.map((r) => r.romDeg))
  if (!(romDeg < share * refDeg)) return null
  return { romDeg, refDeg, refReps: reps.length, minShare: share, minDeg: Math.round(share * refDeg * 10) / 10 }
}

/**
 * Regeln für die vier Muster der Übungsdatenbank — der Rückfall für Übungen
 * ohne eigenen Katalogeintrag. Verhalten wie vor dem Katalog: ein Winkel,
 * beugen zuerst, keine Bedingungen, keine Urteile.
 */
const PATTERN_ANGLE: Record<RepPattern, AngleId> = { squat: 'knee', hinge: 'hip', push: 'elbow', pull: 'elbow' }
const patternRules = new Map<RepPattern, CameraExercise>()
/** Immer dasselbe Objekt je Muster (die Kamera startet neu, wenn sich die Regel ändert). */
export function patternRule(pattern: RepPattern): CameraExercise {
  let r = patternRules.get(pattern)
  if (!r) patternRules.set(pattern, (r = makePatternRule(pattern)))
  return r
}
function makePatternRule(pattern: RepPattern): CameraExercise {
  return {
    id: `pattern_${pattern}`,
    view: 'any',
    count: PATTERN_ANGLE[pattern],
    direction: 'flex',
    firstPhase: pattern === 'pull' ? 'concentric' : 'eccentric',
    minAmplitudeDeg: MIN_AMPLITUDE_DEG,
    returnFraction: 0.8,
    record: [],
    conditions: [],
    criteria: [],
    libraryIds: [],
  }
}

// --- Geometrie --------------------------------------------------------------------

/**
 * Winkel am Punkt b zwischen a und c in Grad (0..180). `aspect` = Breite/Höhe
 * des Bildes: die Koordinaten sind je Achse auf 0..1 normiert, ohne den
 * Faktor wäre ein rechter Winkel in einem 4:3-Bild schief.
 */
export function jointAngle(a: Landmark, b: Landmark, c: Landmark, aspect = 1): number {
  const v1 = { x: (a.x - b.x) * aspect, y: a.y - b.y }
  const v2 = { x: (c.x - b.x) * aspect, y: c.y - b.y }
  const n = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y)
  if (n === 0) return 180
  const cos = Math.min(1, Math.max(-1, (v1.x * v2.x + v1.y * v2.y) / n))
  return (Math.acos(cos) * 180) / Math.PI
}

/**
 * Räumlicher Winkel am Punkt b (R12.19a, Verfahren «räumlich» und «adaptiv»):
 * wie `jointAngle`, aber mit der geschätzten Tiefe z (im Maßstab von x, also
 * wie x mit `aspect` auf Bildhöhen umgerechnet). Fehlt z an einem der drei
 * Punkte, gilt der Bildwinkel. Die Tiefe ist eine Modellschätzung
 * (skeleton/landmarks.ts); ob sie hier eingeht, entscheidet allein, welche
 * Punkte `motionPipeline` mit z weitergibt.
 */
export function jointAngle3d(a: Landmark, b: Landmark, c: Landmark, aspect = 1): number {
  if (a.z == null || b.z == null || c.z == null || !Number.isFinite(a.z + b.z + c.z)) return jointAngle(a, b, c, aspect)
  const v1 = { x: (a.x - b.x) * aspect, y: a.y - b.y, z: (a.z - b.z) * aspect }
  const v2 = { x: (c.x - b.x) * aspect, y: c.y - b.y, z: (c.z - b.z) * aspect }
  const n = Math.hypot(v1.x, v1.y, v1.z) * Math.hypot(v2.x, v2.y, v2.z)
  if (n === 0) return 180
  const cos = Math.min(1, Math.max(-1, (v1.x * v2.x + v1.y * v2.y + v1.z * v2.z) / n))
  return (Math.acos(cos) * 180) / Math.PI
}

/** Räumliche Neigung a → b gegen die Waagerechte: waagerechter Anteil aus x und z (R12.19a); ohne z wie `inclineAngle`. */
export function inclineAngle3d(a: Landmark, b: Landmark, aspect = 1): number {
  if (a.z == null || b.z == null || !Number.isFinite(a.z + b.z)) return inclineAngle(a, b, aspect)
  const dx = Math.hypot((b.x - a.x) * aspect, (b.z - a.z) * aspect)
  return (Math.atan2(a.y - b.y, dx) * 180) / Math.PI
}

/** Neigung des Segments a → b gegen die Waagerechte (0 = waagerecht, 90 = senkrecht nach oben, bis 180). */
export function inclineAngle(a: Landmark, b: Landmark, aspect = 1): number {
  const dx = Math.abs((b.x - a.x) * aspect)
  const up = a.y - b.y
  return (Math.atan2(up, dx) * 180) / Math.PI
}

const visible = (p: Landmark | undefined): p is Landmark =>
  p != null && Number.isFinite(p.x) && Number.isFinite(p.y) && (p.visibility ?? 1) >= MIN_VISIBILITY

const pointOf = (lm: Landmark[], point: BodyPoint, side: 0 | 1): Landmark | undefined => lm[POSE_INDEX[point][side]]

/** Rumpflänge im Bild (Schultermitte–Hüftmitte, sichtbare Seiten); null, wenn Schulter oder Hüfte fehlt. */
function torsoLength(lm: Landmark[], aspect: number): number | null {
  const mid = (p: BodyPoint) => {
    const ps = [pointOf(lm, p, 0), pointOf(lm, p, 1)].filter(visible)
    return ps.length ? { x: ps.reduce((s, q) => s + q.x, 0) / ps.length, y: ps.reduce((s, q) => s + q.y, 0) / ps.length } : null
  }
  const s = mid('shoulder')
  const h = mid('hip')
  if (!s || !h) return null
  const d = Math.hypot((s.x - h.x) * aspect, s.y - h.y)
  return d > 1e-6 ? d : null
}

/** Zählgröße auf einer Seite; null, wenn ein Punkt fehlt. Liefert auch die schlechteste Sichtbarkeit. */
function angleOnSide(id: AngleId, lm: Landmark[], side: 0 | 1, aspect: number, spatial = false): { angle: number; vis: number } | null {
  const spec = ANGLES[id]
  const visOf = (ps: Landmark[]) => Math.min(...ps.map((p) => p.visibility ?? 1))
  if (spec.kind === 'spread') {
    // Beide Seiten zugleich: Abstand quer im Bild gegen den Abstand der Bezugspunkte.
    const pts = [pointOf(lm, spec.point, 0), pointOf(lm, spec.point, 1), pointOf(lm, spec.ref, 0), pointOf(lm, spec.ref, 1)]
    if (!pts.every(visible)) return null
    const [a, b, r0, r1] = pts as Landmark[]
    const ref = Math.abs((r0.x - r1.x) * aspect)
    // Seitlich decken sich die Bezugspunkte: das Verhältnis wäre Rauschen. Nur ab der
    // Schwelle der Ansicht «nicht seitlich» (Schulterbreite gegen Rumpf, `estimateView`).
    const T = torsoLength(lm, aspect)
    if (ref < 1e-6 || T == null || ref / T < VIEW_SIDE_MAX) return null
    return { angle: (100 * Math.abs((a.x - b.x) * aspect)) / ref, vis: visOf(pts as Landmark[]) }
  }
  if (spec.kind === 'height') {
    const p = pointOf(lm, spec.point, side)
    const ref = pointOf(lm, spec.ref, side)
    if (!visible(p) || !visible(ref)) return null
    const T = torsoLength(lm, aspect)
    if (T == null) return null
    return { angle: (100 * (ref.y - p.y)) / T, vis: visOf([p, ref]) }
  }
  const names = spec.kind === 'joint' ? spec.points : [spec.from, spec.to]
  const pts = names.map((n) => pointOf(lm, n, side))
  if (!pts.every(visible)) return null
  const vis = visOf(pts as Landmark[])
  const [a, b, c] = pts as Landmark[]
  const angle = spec.kind === 'joint' ? (spatial ? jointAngle3d : jointAngle)(a, b, c, aspect) : (spatial ? inclineAngle3d : inclineAngle)(a, b, aspect)
  return { angle, vis }
}

/**
 * Die Zählgröße der besser sichtbaren Seite und welche Seite das ist; null,
 * wenn keine erkannt ist. Bei «height» mit «higher» (einarmig) zählt die
 * höhere Seite — die arbeitende Hand.
 */
export function bestAngle(id: AngleId, lm: Landmark[] | null, aspect = 1, spatial = false): { angle: number; side: 0 | 1 } | null {
  if (!lm) return null
  const spec = ANGLES[id]
  const higher = spec.kind === 'height' && spec.pick === 'higher'
  let best: { angle: number; side: 0 | 1; vis: number } | null = null
  for (const side of [0, 1] as const) {
    const r = angleOnSide(id, lm, side, aspect, spatial)
    if (r && (!best || (higher ? r.angle > best.angle : r.vis > best.vis))) best = { ...r, side }
  }
  return best ? { angle: best.angle, side: best.side } : null
}

/** Einheit der Zählgröße einer Regel: Grad oder Prozent (Höhe, Abstand). */
export const countUnit = (rule: CameraExercise): 'deg' | 'percent' => (isDegreeMeasure(rule.count) ? 'deg' : 'percent')

/** Der Winkel der besser sichtbaren Seite; null, wenn keine Seite erkannt ist. */
export function patternAngle(pattern: RepPattern, landmarks: Landmark[]): number | null {
  return bestAngle(PATTERN_ANGLE[pattern], landmarks)?.angle ?? null
}

/** Ob die Punkte für das Muster vollständig im Bild sind (Einrichten). */
export function bodyVisible(pattern: RepPattern, landmarks: Landmark[] | null): boolean {
  return landmarks != null && patternAngle(pattern, landmarks) != null
}

// --- Aufstellhilfe -------------------------------------------------------------------

/** Welche Punkte eine Regel braucht (Zählgröße, Bedingungen, Pflichtmerkmale des Bewegungsmodells). */
export function requiredPoints(rule: CameraExercise): BodyPoint[] {
  const out = new Set<BodyPoint>()
  for (const p of anglePoints(ANGLES[rule.count])) out.add(p)
  const model = motionModelFor(rule.id)
  if (model) for (const p of modelPoints(model)) out.add(p)
  for (const c of rule.conditions) {
    const t = c.test
    if (t.kind === 'rise') {
      out.add(t.point.point)
      t.scale.forEach((p) => out.add(p))
    } else {
      out.add(t.a.point)
      out.add(t.b.point)
    }
  }
  return [...out]
}

/** Punkt sichtbar UND im Bild (Erkennung schätzt Punkte ausserhalb mit Koordinaten < 0 oder > 1). */
const inFrame = (p: Landmark | undefined): boolean => visible(p) && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1

/** Punkte, die auf keiner Seite sichtbar im Bild liegen. Leer = alles da. */
export function missingPoints(rule: CameraExercise, lm: Landmark[] | null): BodyPoint[] {
  const need = requiredPoints(rule)
  if (!lm) return need
  return need.filter((p) => !inFrame(pointOf(lm, p, 0)) && !inFrame(pointOf(lm, p, 1)))
}

/**
 * Ansicht aus Schulterbreite gegen Rumpflänge (beides im Bild): von vorn
 * sind die Schultern breit, seitlich liegen sie fast übereinander.
 * Schwellen sind Erkennungsschwellen, keine Körpermasse.
 */
export const VIEW_FRONT_MIN = 0.5
export const VIEW_SIDE_MAX = 0.3
export type DetectedView = 'side' | 'front' | 'unclear'

export function estimateView(lm: Landmark[] | null, aspect = 1): DetectedView {
  if (!lm) return 'unclear'
  const [ls, rs] = POSE_INDEX.shoulder.map((i) => lm[i])
  const [lh, rh] = POSE_INDEX.hip.map((i) => lm[i])
  if (!visible(ls) || !visible(rs) || !visible(lh) || !visible(rh)) return 'unclear'
  const dist = (a: Landmark, b: Landmark) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  const torso = dist({ x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 }, { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 })
  if (torso <= 0) return 'unclear'
  const ratio = dist(ls, rs) / torso
  if (ratio >= VIEW_FRONT_MIN) return 'front'
  if (ratio <= VIEW_SIDE_MAX) return 'side'
  return 'unclear'
}

export const viewMatches = (want: CameraView, got: DetectedView): boolean => want === 'any' || want === got

// --- Positionsbedingungen --------------------------------------------------------------

function refPoint(lm: Landmark[], ref: PointRef, side: 0 | 1): Landmark | null {
  if (ref.side === 'same') {
    const p = pointOf(lm, ref.point, side)
    return visible(p) ? p : null
  }
  const ps = [pointOf(lm, ref.point, 0), pointOf(lm, ref.point, 1)].filter(visible)
  if (ps.length === 0) return null
  return { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length }
}

/** Ausgangslage für «rise»: Höhe des Punkts und Länge des Massstabs. */
export interface Baseline {
  y: number
  scale: number
}

function baselineFor(cond: PositionCondition, lm: Landmark[], side: 0 | 1, aspect: number): Baseline | null {
  const t = cond.test
  if (t.kind !== 'rise') return null
  const p = refPoint(lm, t.point, side)
  const a = refPoint(lm, { point: t.scale[0], side: t.point.side }, side)
  const b = refPoint(lm, { point: t.scale[1], side: t.point.side }, side)
  if (!p || !a || !b) return null
  const scale = Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  return scale > 0 ? { y: p.y, scale } : null
}

/**
 * Abstand zur Grenze, positiv = erfüllt, null = nicht messbar (Punkt
 * verdeckt). Einheit: Bildhöhe, bei «rise» Anteil des Massstabs.
 */
export function conditionMargin(cond: PositionCondition, lm: Landmark[], side: 0 | 1, baseline: Baseline | null): number | null {
  const t = cond.test
  if (t.kind === 'rise') {
    const p = refPoint(lm, t.point, side)
    if (!p || !baseline) return null
    return (baseline.y - p.y) / baseline.scale - t.fraction
  }
  const a = refPoint(lm, t.a, side)
  const b = refPoint(lm, t.b, side)
  if (!a || !b) return null
  return t.kind === 'below' ? a.y - b.y : b.y - a.y
}

// --- Zählwerk -------------------------------------------------------------------------

export interface Rep {
  index: number
  /** Winkel am Umkehrpunkt (bei Beugen zuerst: der kleinste). */
  bottomDeg: number
  /** Winkel in der Ausgangsstellung. */
  topDeg: number
  /** Bewegungsumfang des zählenden Winkels in Grad. */
  romDeg: number
  /** Dauer des ersten Wegs (Ausgangsstellung → Umkehrpunkt) in Sekunden. */
  phase1S: number
  /** Dauer des Rückwegs bis zur Zählung in Sekunden. */
  upS: number
  /** Exzentrisch/konzentrisch in Sekunden; null, wo die Regel keine Richtung festlegt. */
  eccentricS: number | null
  concentricS: number | null
  /** Winkelgeschwindigkeit im konzentrischen Weg (ohne Richtung: im Rückweg), Grad/s — nur relativ vergleichbar. */
  speed: number
  /**
   * Größte Winkelgeschwindigkeit im selben Weg wie `speed` (Einheit der
   * Zählgröße je Sekunde), aus aufeinanderfolgenden Bildern des GEGLÄTTETEN
   * Zählwinkels (R12.19c). Nur relativ vergleichbar; die Unsicherheit rechnet
   * `domain/repTempo.ts`. Fehlt bei Wiederholungen, die von Hand gebaut sind.
   */
  peakSpeed?: number
  /**
   * Zeitmessung belastbar: keine Lücke ohne erkannten Winkel, die länger ist,
   * als die Glättung überbrückt (`MAX_TIMED_GAP_S`). Fehlt der Winkel länger
   * (verdeckt, aus dem Bild, Gerät hängt), zählt die Wiederholung als
   * Vorschlag, ihre Dauer und ihr Tempo aber nicht (kein Tempoverlust daraus).
   */
  timed: boolean
  /** Umfang weiterer Winkel (kleinster/größter Wert in der Wiederholung). */
  angles: Partial<Record<AngleId, { min: number; max: number }>>
  /** Positionsmerkmale: true/false, null = nicht messbar (verdeckt). */
  features: Partial<Record<FeatureId, boolean | null>>
  /** Zeitpunkte (s, Zeitbasis des Zählers): Beginn des ersten Wegs, Umkehrpunkt, Zählung. */
  startT: number
  turnT: number
  endT: number
  /** Phasen mit Zeitraum: exzentrisch/konzentrisch, wo die Regel die Richtung kennt, sonst «hin»/«zurück». */
  phases: RepPhase[]
  /** Bewertung durch das Bewegungsmodell (Merkmale, Messqualität); null ohne Modell oder ohne Körperpunkte. */
  assessment: CycleAssessment | null
}

export interface RepPhase {
  kind: 'eccentric' | 'concentric' | 'out' | 'back'
  startT: number
  endT: number
}

/**
 * Ein Bewegungszyklus, der NICHT gezählt wurde: das Bewegungsmodell hat ihn
 * abgelehnt (Merkmal nicht erfüllt) oder konnte ihn nicht bewerten.
 */
export interface SkippedCycle {
  startT: number
  turnT: number
  endT: number
  romDeg: number
  assessment: CycleAssessment
}

/** Was je Bild zum Winkel dazukommt, damit Bedingungen und weitere Winkel gemessen werden können. */
export interface FrameContext {
  landmarks: Landmark[] | null
  side: 0 | 1
  aspect: number
  /** Ungeglätteter Zählwinkel dieses Bildes (für das Rauschen, `counterQuality`). */
  raw?: number | null
  /** Zählwinkel dieses Bildes räumlich gemessen (alle Punkte mit Tiefe; nur Verfahren räumlich/adaptiv, R12.19a). */
  depth?: boolean
}

export interface RepState {
  phase: 'top' | 'down' | 'up'
  /** Extremwert der Ausgangsstellung im Zählraum (bei Strecken zuerst: negativer Winkel). */
  top: number | null
  /** Letzter Zeitpunkt nahe der Ausgangsstellung (Beginn des ersten Wegs). */
  topT: number | null
  bottom: number | null
  bottomT: number | null
  reps: Rep[]
  lastT: number | null
  /** Laufende Messung der aktuellen Wiederholung. */
  ranges: Partial<Record<AngleId, { min: number; max: number }>>
  margins: Partial<Record<FeatureId, number | null>>
  /** Merkmale aus der Ausgangsstellung vor dieser Wiederholung. */
  before: Partial<Record<FeatureId, number | null>>
  /** Ausgangslage für «rise» (in der Ausgangsstellung gemessen). */
  baseline: Baseline | null
  /** Letzter Zeitpunkt mit erkanntem Winkel. */
  seenT: number | null
  /** Längste Lücke ohne Winkel seit Beginn der laufenden Wiederholung (s). */
  gapS: number
  /** Nicht gezählte Zyklen mit Grund (R12.2). */
  skipped: SkippedCycle[]
  /** War der letzte abgeschlossene Zyklus ein nicht gezählter? Dann gehört «danach» zu keiner Wiederholung. */
  lastSkipped: boolean
  /** Signale der Ausgangsstellung (letztes Bild nahe dem Start) für das Bewegungsmodell. */
  startSample: FrameSample | null
  /** Gesammelte Signale des laufenden Zyklus; null ohne Modell. */
  acc: ModelAccumulator | null
  /** Sprünge (`MotionModel.landing`): seit dem letzten Zyklus war eine Flugphase. */
  airborne: boolean
  /** Der laufende Zyklus folgt einer Flugphase (Landung). */
  afterFlight: boolean
  /** Gezählter Zyklus nach einer Flugphase, der erst mit der nächsten Flugphase zählt. */
  pending: Rep | null
  /**
   * Zyklus, dessen Modell ein Merkmal NACH der Zählung verlangt
   * (`take: 'afterMax'`, R12.2b): er zählt, sobald es erfüllt ist; `best` =
   * größte Werte seit der Zählung, `until` = Ende des Fensters (s).
   */
  awaiting?: { rep: Rep; until: number; best: Signals } | null
  /** Höhe des «rise»-Punkts in den letzten Bildern (Median gegen Ausreißer, R12.2b). */
  riseRecent?: number[]
  /** Bilder des laufenden Zyklus mit Zählwinkel und davon räumlich gemessene (R12.19a, Schrägfreigabe). */
  cycleN?: number
  depthN?: number
  /** Ruhe des laufenden Zyklus (R13.22-S): Weg, Richtungswechsel, Quellenwechsel der Körperseite. */
  stab?: StabilityAcc | null
  /**
   * Letztes Bild des Zählwerts und die größten Geschwindigkeiten im laufenden
   * Zyklus (R12.19c): `down` im ersten Weg (seit der Ausgangsstellung),
   * `up` im Rückweg (seit dem letzten Umkehrpunkt). Nur Messung, kein Einfluss
   * auf das Zählen.
   */
  vel?: { t: number; x: number; down: number; up: number } | null
  /**
   * Teilwiederholungsschutz (R13.22-T): kleinster Anteil am Bezugsumfang des Satzes.
   * Fehlt = `PARTIAL_REP_MIN_SHARE` (der Weg der App); `null` schaltet den Schutz aus —
   * nur für den Prüfstand (Vorher-Nachher-Messung, Verfahrensvergleich), nie im Produkt.
   */
  partialShare?: number | null
}

/** `opt.partialShare`: nur Prüfstand (siehe `RepState.partialShare`). */
export const startReps = (opt: { partialShare?: number | null } = {}): RepState => ({ ...(opt.partialShare !== undefined ? { partialShare: opt.partialShare } : {}), phase: 'top', top: null, topT: null, bottom: null, bottomT: null, reps: [], lastT: null, ranges: {}, margins: {}, before: {}, baseline: null, seenT: null, gapS: 0, skipped: [], lastSkipped: false, startSample: null, acc: null, airborne: false, afterFlight: false, pending: null, awaiting: null, riseRecent: [] })

/** Ein wartender Landungszyklus ohne folgende Flugphase: Abfangen des letzten Sprungs, zählt nicht. */
function landingSkipped(s: RepState): RepState {
  const p = s.pending
  if (!p || !p.assessment) return { ...s, pending: null }
  const assessment: CycleAssessment = { ...p.assessment, verdict: 'rejected', reason: 'landing' }
  return { ...s, pending: null, skipped: [...s.skipped, { startT: p.startT, turnT: p.turnT, endT: p.endT, romDeg: p.romDeg, assessment }] }
}

/**
 * Eine Wiederholung, die alle Merkmale erfüllt hat, in den Satz aufnehmen —
 * der EINE Eingang für alle Wege (sofort, nach dem Merkmal «danach», nach der
 * Flugphase). Hier greift der Teilwiederholungsschutz (R13.22-T): gegen den
 * Bezug des Satzes zu klein → nicht gezählt, mit Grund `partialRep`, Wert und
 * Schwelle in der Bewertung. Ohne Bewertung (kein Modell, nur Winkel) gilt er nicht.
 */
function admitRep(s: RepState, rep: Rep): RepState {
  const share = s.partialShare === undefined ? PARTIAL_REP_MIN_SHARE : s.partialShare
  const partial = rep.assessment && share != null ? partialRepCheck(s.reps, rep.romDeg, share) : null
  if (!rep.assessment || !partial) return { ...s, reps: [...s.reps, { ...rep, index: s.reps.length + 1 }], lastSkipped: false }
  const assessment: CycleAssessment = { ...rep.assessment, verdict: 'rejected', reason: 'partialRep', partial }
  return { ...s, skipped: [...s.skipped, { startT: rep.startT, turnT: rep.turnT, endT: rep.endT, romDeg: rep.romDeg, assessment }], lastSkipped: true }
}

/**
 * Einen Zyklus, der auf ein Merkmal nach der Zählung wartet, mit dem
 * nächsten Bild fortschreiben bzw. (`final`) abschließen: erfüllt → zählt,
 * sonst nicht gezählt mit Grund (R12.2b).
 */
function settleAwaiting(s: RepState, model: MotionModel | null, sample: FrameSample | null, t: number, final: boolean): RepState {
  const w = s.awaiting
  if (!w) return s
  if (!model || !w.rep.assessment) return admitRep({ ...s, awaiting: null }, w.rep)
  const best: Signals = { ...w.best }
  if (sample) {
    for (const r of afterRequirements(model)) {
      const v = sample.signals.values[r.signal]
      if (v != null && (best[r.signal] == null || v > (best[r.signal] as number))) best[r.signal] = v
    }
  }
  const done = resolveAfter(model, w.rep.assessment, best, final || t > w.until)
  if (!done) return { ...s, awaiting: { ...w, best } }
  const rep: Rep = { ...w.rep, assessment: done }
  if (done.verdict === 'counted') return admitRep({ ...s, awaiting: null }, rep)
  return { ...s, awaiting: null, skipped: [...s.skipped, { startT: rep.startT, turnT: rep.turnT, endT: rep.endT, romDeg: rep.romDeg, assessment: done }], lastSkipped: true }
}

/**
 * Satzende für den Zähler: Wartendes auflösen (eine Landung ohne folgenden
 * Sprung zählt nicht; ein Merkmal nach der Zählung, das bis hier nicht
 * erfüllt ist, entscheidet jetzt). `rule` seit R12.2b, für das Modell.
 */
export function settleReps(s: RepState, rule: CameraExercise = DEFAULT_RULE): RepState {
  let out = s.awaiting ? settleAwaiting(s, motionModelFor(rule.id), null, s.lastT ?? 0, true) : s
  if (out.pending) out = landingSkipped(out)
  return out
}

/**
 * Bilder, aus deren Median die Höhe des «rise»-Punkts (Flugphase) gerechnet
 * wird (R12.2b). Verarbeitungsgrenze: ein einzelnes Ausreißerbild des
 * Knöchels setzte bis dahin die Ausgangslage zu tief (ein Bild genügte), und
 * jeder folgende Stand galt als Flugphase — im Prüfstand R12.3 zählten so 11
 * von 16 Landungen mit (validierung.md §8.2 Nr. 3). Der Median aus drei
 * Bildern übergeht ein einzelnes Ausreißerbild in beide Richtungen; eine
 * Flugphase dauert selbst bei 10 Bildern/s mehrere Bilder.
 */
const RISE_MEDIAN_N = 3

/** Benötigte Punkte je Regel, einmal gerechnet (für die Sichtbarkeit je Bild). */
const pointsCache = new WeakMap<CameraExercise, BodyPoint[]>()
const neededPoints = (rule: CameraExercise): BodyPoint[] => {
  let p = pointsCache.get(rule)
  if (!p) pointsCache.set(rule, (p = requiredPoints(rule)))
  return p
}

/**
 * Längste Lücke ohne erkannten Winkel, über die hinweg Dauer und Tempo einer
 * Wiederholung noch gemessen gelten: zwei halbe Fensterbreiten der Glättung
 * (`DEFAULT_STREAM.halfWidthS`), also das, was die Glättung selbst überbrückt.
 * Eine Verarbeitungsgrenze, kein Körpermaß.
 */
export const MAX_TIMED_GAP_S = 2 * DEFAULT_STREAM.halfWidthS

/** Toleranz in Grad, innerhalb der die Ausgangsstellung als «noch da» gilt (Beginn des ersten Wegs). */
const TOP_TOLERANCE_DEG = 3

const DEFAULT_RULE = patternRule('squat')

const better = (old: number | null | undefined, v: number | null): number | null => (v == null ? (old ?? null) : old == null ? v : Math.max(old, v))

/** `riseY`: geglättete Höhe des «rise»-Punkts (Median, `RISE_MEDIAN_N`); null = nicht messbar. */
function accumulate(into: Partial<Record<FeatureId, number | null>>, conds: PositionCondition[], ctx: FrameContext | undefined, baseline: Baseline | null, riseY: number | null) {
  const out = { ...into }
  for (const c of conds) {
    const t = c.test
    const m = !ctx?.landmarks ? null : t.kind === 'rise' ? (riseY == null || !baseline ? null : (baseline.y - riseY) / baseline.scale - t.fraction) : conditionMargin(c, ctx.landmarks, ctx.side, baseline)
    out[c.feature] = better(out[c.feature], m)
  }
  return out
}

const toFeature = (m: number | null | undefined): boolean | null => (m == null ? null : m > 0)
const round1 = (v: number) => Math.round(v * 10) / 10
const round2 = (v: number) => Math.round(v * 100) / 100

/**
 * Einen Messpunkt verarbeiten (Zeit in Sekunden, Winkel oder null).
 * Hysterese: «unten» erst, wenn der Winkel um die halbe Mindestamplitude von
 * der Ausgangsstellung weg ist; gezählt wird beim Rückweg auf `returnFraction`
 * des Wegs. Ohne Regel gilt das Kniebeuge-Muster (beugen zuerst, 35°).
 */
/**
 * Schrägfreigabe nur mit Tiefe (R12.19a). Modelle ohne Schrägfreigabe
 * (`MotionModel.oblique.assessable` falsch) sperrten schräg, weil der
 * BILDwinkel von Knie, Hüfte und Ellbogen dort verzerrt ist und fremde
 * Übungen mitzählte (Prüfstand R12.3, Begründungen in `models.ts`). Am
 * Prüfstand R12.19a zählte die Freigabe ohne Tiefe schräg 362 statt 80
 * fremde Wiederholungen (docs/r12/raeumlich.md §6). Deshalb zählt ein schräger
 * Zyklus eines solchen Modells nur, wenn sein Zählwinkel überwiegend
 * räumlich gemessen war (Anteil wie bei der Ansicht, `VIEW_CONFLICT_SHARE`);
 * sonst bleibt er nicht bewertbar (`oblique`, Stufe «eingeschränkt
 * beobachtbar») wie bis R12.19.
 */
/**
 * Scheinwiederholungen (R13.22-S): Ein knapper Zyklus mit unruhigem Verlauf (Seitenwechsel mit Sprung, ineffizienter Weg)
 * zählt nicht, sondern bleibt als «nicht bewertbar: Messung unruhig» im Prüfmodus sichtbar. Ein bereits abgelehnter oder
 * nicht bewertbarer Zyklus bleibt, wie er ist; ohne Bewegungsmodell entsteht dafür eine leere Bewertung.
 */
function stabilityGuard(a: CycleAssessment | null, s: RepState, range: number, rule: CameraExercise): CycleAssessment | null {
  // Nur Winkel in Grad: bei Prozent einer Körperstrecke (Handhöhe, Spreizung) sind Umfang und Sprung andere Größen.
  if ((a && a.verdict !== 'counted') || !isDegreeMeasure(rule.count) || !isUnstableCycle(s.stab, range, rule.minAmplitudeDeg)) return a
  if (a) return { ...a, verdict: 'unassessable', reason: 'unstable', perspective: 'eingeschraenktBeobachtbar' }
  return { verdict: 'unassessable', reason: 'unstable', requirements: [], sequence: null, quality: { frames: s.cycleN ?? 0, visibility: null, view: 'unclear', viewShare: 0 }, fulfilment: null, perspective: 'eingeschraenktBeobachtbar' }
}

function obliqueGuard(a: CycleAssessment | null, s: RepState): CycleAssessment | null {
  if (!a || a.perspective !== 'eingeschraenkteZusatzwerte') return a
  const n = s.cycleN ?? 0
  if (n > 0 && (s.depthN ?? 0) / n >= VIEW_CONFLICT_SHARE) return a
  return { ...a, verdict: 'unassessable', reason: 'oblique', perspective: 'eingeschraenktBeobachtbar' }
}

/** Zählwinkel auf dieser Seite räumlich messbar: alle Punkte mit Tiefe (nur Gelenk- und Neigungswinkel). */
function angleHasDepth(id: AngleId, lm: Landmark[], side: 0 | 1): boolean {
  const spec = ANGLES[id]
  if (spec.kind !== 'joint' && spec.kind !== 'incline') return false
  const names = spec.kind === 'joint' ? spec.points : [spec.from, spec.to]
  return names.every((n) => {
    const z = pointOf(lm, n, side)?.z
    return z != null && Number.isFinite(z)
  })
}

export function stepReps(state: RepState, t: number, angle: number | null, rule: CameraExercise = DEFAULT_RULE, ctx?: FrameContext): RepState {
  if (angle == null || !Number.isFinite(angle)) return { ...state, lastT: t }
  const sign = rule.direction === 'flex' ? 1 : -1
  const x = sign * angle
  const amp = rule.minAmplitudeDeg
  const lm = ctx?.landmarks ?? null
  const gap = state.seenT == null ? 0 : Math.max(0, t - state.seenT)
  let s: RepState = { ...state, lastT: t, seenT: t, gapS: state.phase === 'top' ? 0 : Math.max(state.gapS, gap) }
  // Größte Geschwindigkeit je Weg (R12.19c), aus zwei aufeinanderfolgenden Werten; zählt nicht mit.
  {
    const pv = state.vel ?? null
    const v = pv && t > pv.t ? (x - pv.x) / (t - pv.t) : 0
    let down = pv?.down ?? 0
    let up = pv?.up ?? 0
    if (state.phase === 'top') {
      if (x >= (state.top == null ? x : Math.max(state.top, x)) - TOP_TOLERANCE_DEG) down = up = 0
      else if (v < 0) down = Math.max(down, -v)
    } else if (state.bottom == null || x < state.bottom) {
      if (v < 0) down = Math.max(down, -v)
      up = 0
    } else if (v > 0) up = Math.max(up, v)
    s = { ...s, vel: { t, x, down, up } }
  }
  // Bewegungsmodell nur mit Körperpunkten (ohne `ctx` zählt der Winkel allein, wie bisher).
  const model: MotionModel | null = ctx ? motionModelFor(rule.id) : null
  const sample: FrameSample | null = model && ctx ? { t, signals: frameSignals(lm, ctx.side, ctx.aspect), visibility: pointsVisibility(lm, neededPoints(rule)) } : null
  const hasSignals = sample != null && Object.keys(sample.signals.values).length > 0

  // Weitere Winkel und Bedingungen der laufenden Wiederholung bzw. danach.
  const recordAngles = (r: RepState): RepState => {
    if (!lm || rule.record.length === 0) return r
    const ranges = { ...r.ranges }
    for (const id of rule.record) {
      const a = bestAngle(id, lm, ctx?.aspect ?? 1)?.angle
      if (a == null) continue
      const old = ranges[id]
      ranges[id] = old ? { min: Math.min(old.min, a), max: Math.max(old.max, a) } : { min: a, max: a }
    }
    return { ...r, ranges }
  }
  const repConds = rule.conditions.filter((c) => c.window === 'rep')
  const beforeConds = rule.conditions.filter((c) => c.window === 'before')
  const afterConds = rule.conditions.filter((c) => c.window === 'after')

  // Ausgangslage für «rise»: der tiefste Stand des Punkts (Füße am Boden), aus dem Median der letzten Bilder.
  const riseCond = rule.conditions.find((c) => c.test.kind === 'rise')
  let riseY: number | null = null
  if (riseCond && lm && ctx) {
    const b = baselineFor(riseCond, lm, ctx.side, ctx.aspect)
    if (b) {
      const recent = [...(s.riseRecent ?? []).slice(-(RISE_MEDIAN_N - 1)), b.y]
      s = { ...s, riseRecent: recent }
      if (recent.length === RISE_MEDIAN_N) {
        riseY = [...recent].sort((a, c) => a - c)[RISE_MEDIAN_N >> 1]
        if (!s.baseline || riseY > s.baseline.y) s = { ...s, baseline: { y: riseY, scale: b.scale } }
      }
    }
  }
  // Ein Zyklus, der auf ein Merkmal nach der Zählung wartet, sieht jedes Bild (R12.2b).
  if (s.awaiting) s = settleAwaiting(s, model, sample, t, false)

  if (s.phase === 'top') {
    const top = s.top == null ? x : Math.max(s.top, x)
    const nearTop = x >= top - TOP_TOLERANCE_DEG
    const baseline = s.baseline
    // «after» gehört zur letzten gezählten Wiederholung (nicht, wenn der letzte Zyklus nicht gezählt wurde)
    // bzw. zum wartenden Landungszyklus.
    const target = s.pending ?? s.awaiting?.rep ?? (s.reps.length && !s.lastSkipped ? s.reps[s.reps.length - 1] : null)
    if (afterConds.length && target && lm) {
      const margins = accumulate(Object.fromEntries(afterConds.map((c) => [c.feature, target.features[c.feature] === true ? 1 : target.features[c.feature] === false ? -1 : null])), afterConds, ctx, s.baseline, riseY)
      const features = { ...target.features }
      for (const c of afterConds) features[c.feature] = toFeature(margins[c.feature])
      if (s.pending) s = { ...s, pending: { ...target, features } }
      else if (s.awaiting) s = { ...s, awaiting: { ...s.awaiting, rep: { ...target, features } } }
      else s = { ...s, reps: [...s.reps.slice(0, -1), { ...target, features }] }
      // Sprünge: Flugphase nach dem Zyklus. Ein wartender Landungszyklus war zugleich Ausholen — er zählt jetzt.
      const landing = model?.landing
      if (landing && features[landing.feature as FeatureId] === true) {
        s = { ...s, airborne: true }
        if (s.pending) s = admitRep({ ...s, pending: null }, s.pending)
      }
    }
    const before = beforeConds.length ? accumulate(s.before, beforeConds, ctx, baseline, riseY) : s.before
    // Ausgangsstellung fürs Modell: das letzte Bild nahe dem Start (mit Körperpunkten).
    const startSample = nearTop && hasSignals ? sample : s.startSample
    if (x < top - amp / 2) {
      // Erster Weg beginnt: Messung der Wiederholung neu aufsetzen.
      // Eine Lücke direkt davor gehört zum ersten Weg (er beginnt beim letzten Bild nahe der Ausgangsstellung).
      let acc: ModelAccumulator | null = null
      if (model) {
        acc = openCycle(model, startSample)
        if (sample) acc = addSample(acc, model, sample, x)
      }
      // Ein wartender Landungszyklus ohne folgende Flugphase war nur das Abfangen;
      // ein Merkmal nach der Zählung, das bis zum nächsten Zyklus nicht erfüllt ist, entscheidet jetzt.
      let settled = s.awaiting ? settleAwaiting(s, model, null, t, true) : s
      if (settled.pending) settled = landingSkipped(settled)
      const fresh: RepState = { ...settled, stab: openStability(x, ctx?.side ?? null, ctx?.raw ?? null), top, topT: s.topT ?? t, phase: 'down', bottom: x, bottomT: t, baseline, before, ranges: {}, margins: accumulate({}, repConds, ctx, baseline, riseY), gapS: gap, startSample, acc, afterFlight: s.airborne, airborne: false, cycleN: 1, depthN: ctx?.depth ? 1 : 0 }
      return recordAngles(fresh)
    }
    return recordAngles({ ...s, top, topT: nearTop ? t : (s.topT ?? t), baseline, before, ranges: nearTop ? {} : s.ranges, startSample })
  }

  const top = s.top ?? x
  // Rückkehr über die Ausgangsstellung hinaus, ohne dass der Weg den Mindestumfang erreicht hat: das war kein
  // Zyklus (Ausreißer oder Zittern nahe der Ausgangsstellung), die Ausgangsstellung liegt höher (R12.2b). Bis dahin
  // blieb der Zyklus offen und behielt die alte Ausgangsstellung — im Prüfstand R12.3 (Schulterdrücken, Kamera
  // hoch) begann er mit einem Ausreißer auf dem Weg in die Ablage, und danach erreichte keine Wiederholung mehr
  // den Umfang gegen die zu tiefe Ausgangsstellung (0 von 8).
  if (x > top && s.bottom != null && top - s.bottom < amp) {
    return recordAngles({ ...s, phase: 'top', top: x, topT: t, bottom: null, bottomT: null, ranges: {}, margins: {}, gapS: 0, acc: null, startSample: hasSignals ? sample : null })
  }
  s = recordAngles({ ...s, margins: accumulate(s.margins, repConds, ctx, s.baseline, riseY), cycleN: (s.cycleN ?? 0) + 1, depthN: (s.depthN ?? 0) + (ctx?.depth ? 1 : 0), stab: s.stab ? addStability(s.stab, x, ctx?.side ?? null, ctx?.raw ?? null) : s.stab })
  if (s.bottom == null || x < s.bottom) {
    const acc = model && s.acc && sample ? addSample(s.acc, model, sample, x) : s.acc
    return { ...s, phase: 'down', bottom: x, bottomT: t, acc }
  }
  const bottom = s.bottom
  if (model && s.acc && sample) s = { ...s, acc: addSample(s.acc, model, sample, x) }
  const range = top - bottom
  const back = bottom + range * rule.returnFraction
  if (range >= amp && x >= back) {
    const phase1S = Math.max(0.05, (s.bottomT ?? t) - (s.topT ?? s.bottomT ?? t))
    const upS = Math.max(0.05, t - (s.bottomT ?? t))
    const ecc = rule.firstPhase === 'eccentric' ? phase1S : rule.firstPhase === 'concentric' ? upS : null
    const con = rule.firstPhase === 'eccentric' ? upS : rule.firstPhase === 'concentric' ? phase1S : null
    // Konzentrisch: im Rückweg sind es returnFraction des Umfangs, im ersten Weg der ganze.
    const speed = rule.firstPhase === 'concentric' ? range / phase1S : (range * rule.returnFraction) / upS
    const assessment = stabilityGuard(obliqueGuard(model && s.acc ? assessCycle(model, s.acc, rule.view) : null, s), s, range, rule)
    // Schräg aufgenommen (R12.19a): Die Wiederholung zählt über die Pflichtmerkmale, die
    // Technikmerkmale («rep», «before») entfallen als nicht messbar (null). «after» bleibt: es
    // entscheidet bei Sprüngen über das Zählen selbst (Flugphase).
    const dropped = assessment?.perspective === 'eingeschraenkteZusatzwerte'
    const features: Rep['features'] = {}
    for (const c of rule.conditions) {
      features[c.feature] = dropped ? null : c.window === 'rep' ? toFeature(s.margins[c.feature]) : c.window === 'before' ? toFeature(s.before[c.feature]) : null
    }
    const angles: Rep['angles'] = {}
    for (const [id, r] of Object.entries(s.ranges) as [AngleId, { min: number; max: number }][]) angles[id] = { min: Math.round(r.min), max: Math.round(r.max) }
    const startT = round2(s.topT ?? s.bottomT ?? t)
    const turnT = round2(s.bottomT ?? t)
    const endT = round2(t)
    // Nach dem Zyklus beginnt die Ausgangsstellung neu (die Zählung liegt auf dem Rückweg).
    const peak = rule.firstPhase === 'concentric' ? (s.vel?.down ?? 0) : (s.vel?.up ?? 0)
    const after: Partial<RepState> = { phase: 'top', top: x, topT: t, bottom: null, bottomT: null, ranges: {}, margins: {}, before: {}, baseline: s.baseline, gapS: 0, acc: null, startSample: hasSignals ? sample : null, vel: { t, x, down: 0, up: 0 } }
    if (assessment && assessment.verdict !== 'counted') {
      const skipped: SkippedCycle = { startT, turnT, endT, romDeg: Math.round(range), assessment }
      return { ...s, ...after, skipped: [...s.skipped, skipped], lastSkipped: true }
    }
    const first: RepPhase['kind'] = rule.firstPhase === 'eccentric' ? 'eccentric' : rule.firstPhase === 'concentric' ? 'concentric' : 'out'
    const second: RepPhase['kind'] = rule.firstPhase === 'eccentric' ? 'concentric' : rule.firstPhase === 'concentric' ? 'eccentric' : 'back'
    const rep: Rep = {
      index: s.reps.length + 1,
      bottomDeg: Math.round(sign * bottom),
      topDeg: Math.round(sign * top),
      romDeg: Math.round(range),
      phase1S: round2(phase1S),
      upS: round2(upS),
      eccentricS: ecc == null ? null : round2(ecc),
      concentricS: con == null ? null : round2(con),
      speed: round1(speed),
      peakSpeed: round1(peak),
      timed: s.gapS <= MAX_TIMED_GAP_S,
      angles,
      features,
      startT,
      turnT,
      endT,
      phases: [
        { kind: first, startT, endT: turnT },
        { kind: second, startT: turnT, endT },
      ],
      assessment,
    }
    // Nach einer Flugphase: erst zählen, wenn wieder eine folgt (sonst Abfangen der Landung).
    if (model?.landing && s.afterFlight) return { ...s, ...after, pending: rep, lastSkipped: false }
    // Merkmal nach der Zählung (R12.2b): warten, ab dem Bild der Zählung.
    if (model && assessment && afterRequirements(model).length) return settleAwaiting({ ...s, ...after, awaiting: { rep, until: t + AFTER_WINDOW_S, best: {} }, lastSkipped: false }, model, sample, t, false)
    return admitRep({ ...s, ...after }, rep)
  }
  return { ...s, phase: 'up' }
}

/**
 * Tempoverlust im Satz in Prozent: schnellste der ersten beiden
 * Wiederholungen gegen die letzte. Null unter zwei Wiederholungen. Rohwert
 * ohne Messfehler — gezeigt wird er nur über `cameraVelocityLoss`.
 */
export function velocityLossPercent(reps: Rep[]): number | null {
  if (reps.length < 2) return null
  const best = Math.max(...reps.slice(0, 2).map((r) => r.speed))
  if (best <= 0) return null
  const last = reps[reps.length - 1].speed
  return Math.round(((best - last) / best) * 100)
}

// --- Zähler mit Glättung (live) -----------------------------------------------------------

export interface CounterState {
  rule: CameraExercise
  stream: StreamState<FrameContext>
  reps: RepState
  quality: CounterQualityState
  /** Für den Satz gebundene Seite des Zählwinkels (R12.2b); null bis zum ersten erkannten Winkel. */
  side?: SideBinding | null
  /**
   * Zählwinkel räumlich (R12.19a): Gelenk- und Neigungswinkel nehmen die Tiefe z der Punkte
   * mit, wo sie geliefert wird (`jointAngle3d`). Nur die Verfahren «räumlich» und «adaptiv» der
   * `motionPipeline` setzen das; ohne (Standard) zählt der Bildwinkel wie bisher.
   */
  spatial?: boolean
}

/**
 * Seite, auf der der Zählwinkel gemessen wird, für den Satz gebunden
 * (R12.2b; Befund R11/R12.3: die Seite sprang mit der Sichtbarkeit von Bild
 * zu Bild). `since`: seit wann die andere Seite klar besser sichtbar bzw.
 * die gebundene nicht messbar ist (s); null = nicht.
 */
export interface SideBinding {
  side: 0 | 1
  since: number | null
}

/**
 * Wechsel der gebundenen Seite: die andere Seite ist um mindestens 0,2
 * sichtbarer (oder die gebundene nicht messbar), und zwar mindestens 0,5 s
 * ohne Unterbrechung. Erkennungsparameter: von vorn sind beide Seiten etwa
 * gleich sichtbar (im Prüfstand R12.3 0,97 ± 0,02 — die Wahl je Bild folgte
 * dort dem Rauschen); seitlich liegt die abgewandte Seite deutlich darunter
 * (0,4–0,5). 0,5 s ist etwa ein Weg einer Wiederholung: kürzer ist eine
 * Verdeckung (Arm vor dem Körper, Gerät), die die Glättung überbrückt.
 * Nicht an Aufnahmen vermessen.
 */
export const SIDE_SWITCH_VIS = 0.2
export const SIDE_SWITCH_S = 0.5

/**
 * Zählgröße auf der gebundenen Seite (R12.2b). «higher» (die höhere Hand)
 * und «spread» (beide Seiten zugleich) wählen wie bisher je Bild.
 */
export function boundAngle(id: AngleId, lm: Landmark[] | null, aspect: number, bind: SideBinding | null, t: number, spatial = false): { best: { angle: number; side: 0 | 1 } | null; bind: SideBinding | null } {
  const spec = ANGLES[id]
  if (!lm || spec.kind === 'spread' || (spec.kind === 'height' && spec.pick === 'higher')) return { best: bestAngle(id, lm, aspect, spatial), bind }
  const r = [angleOnSide(id, lm, 0, aspect, spatial), angleOnSide(id, lm, 1, aspect, spatial)] as const
  if (!bind) {
    const side: 0 | 1 | null = r[0] && (!r[1] || r[0].vis >= r[1].vis) ? 0 : r[1] ? 1 : null
    return side == null ? { best: null, bind: null } : { best: { angle: (r[side] as { angle: number }).angle, side }, bind: { side, since: null } }
  }
  const mine = r[bind.side]
  const otherSide: 0 | 1 = bind.side === 0 ? 1 : 0
  const other = r[otherSide]
  const clearlyBetter = other != null && (mine == null || other.vis >= mine.vis + SIDE_SWITCH_VIS)
  // Ist die gebundene Seite in diesem Bild nicht messbar, gilt für dieses Bild die andere (wie bis R12.2),
  // ohne die Bindung zu wechseln. Sonst entstünden Lücken: im Prüfstand R12.3 verließ bei hoher Kamera
  // die gebundene Hand über dem Kopf immer wieder kurz das Bild, und Schulterdrücken zählte 0 von 8.
  const keep = (since: number | null) => ({ best: mine ? { angle: mine.angle, side: bind.side } : other ? { angle: other.angle, side: otherSide } : null, bind: { side: bind.side, since } })
  if (!clearlyBetter) return keep(null)
  const since = bind.since ?? t
  if (t - since >= SIDE_SWITCH_S) return { best: { angle: other.angle, side: otherSide }, bind: { side: otherSide, since: null } }
  return keep(since)
}

/**
 * Was die Kamera über ihre eigene Messung weiß: Abstände der Bilder mit
 * erkanntem Winkel und Abweichung des Rohwinkels von der Glättung. Daraus
 * kommt das Fehlerband des Tempoverlusts (`cameraVelocityLoss`).
 */
export interface CounterQualityState {
  /** Letzte Bildabstände mit erkanntem Winkel (s), ohne Lücken. */
  dts: number[]
  /** Letzte Abweichungen Rohwinkel − geglätteter Winkel (Grad). */
  resid: number[]
  lastT: number | null
}

const QUALITY_KEEP = 150

export const startCounter = (rule: CameraExercise, opt: { spatial?: boolean; partialShare?: number | null } = {}): CounterState => ({ rule, stream: startStream<FrameContext>(), reps: startReps({ partialShare: opt.partialShare }), quality: { dts: [], resid: [], lastT: null }, side: null, ...(opt.spatial ? { spatial: true } : {}) })

const keep = (xs: number[], v: number) => (xs.length >= QUALITY_KEEP ? [...xs.slice(xs.length - QUALITY_KEEP + 1), v] : [...xs, v])

/**
 * Ein Bild verarbeiten: Winkel der für den Satz gebundenen Seite (zuerst
 * die besser sichtbare, `boundAngle`), Ausreisser raus, zweiseitig
 * geglättet, dann gezählt. Verdeckte Bilder (null) werden kurz überbrückt;
 * länger verdeckt zählt nichts.
 */
export function stepCounter(state: CounterState, t: number, landmarks: Landmark[] | null, aspect = 1): CounterState {
  const { best, bind } = boundAngle(state.rule.count, landmarks, aspect, state.side ?? null, t, state.spatial ?? false)
  const ctx: FrameContext = { landmarks, side: best?.side ?? 0, aspect, raw: best?.angle ?? null, ...(state.spatial && best && landmarks ? { depth: angleHasDepth(state.rule.count, landmarks, best.side) } : {}) }
  const { state: stream, out } = stepStream(state.stream, t, best?.angle ?? null, ctx, DEFAULT_STREAM)
  let reps = state.reps
  let quality = state.quality
  if (best) {
    const dt = quality.lastT == null ? null : t - quality.lastT
    quality = { ...quality, lastT: t, dts: dt != null && dt > 0 && dt <= MAX_TIMED_GAP_S ? keep(quality.dts, dt) : quality.dts }
  }
  for (const o of out) {
    reps = stepReps(reps, o.t, o.value, state.rule, o.payload)
    if (o.value != null && o.payload.raw != null) quality = { ...quality, resid: keep(quality.resid, o.payload.raw - o.value) }
  }
  return { ...state, stream, reps, quality, side: bind }
}

/** Satzende: die noch gepufferten Bilder zählen. */
export function finishCounter(state: CounterState): CounterState {
  let reps = state.reps
  for (const o of flushStream(state.stream, DEFAULT_STREAM)) reps = stepReps(reps, o.t, o.value, state.rule, o.payload)
  return { ...state, stream: startStream<FrameContext>(), reps: settleReps(reps, state.rule) }
}

const medianOf = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Bildrate der Erkennung (Bilder mit Winkel je Sekunde) und Rauschen des Rohwinkels (Grad, robust). */
export function counterQuality(state: CounterState): { fps: number | null; noiseDeg: number | null } {
  const { dts, resid } = state.quality
  const fps = dts.length >= 10 ? 1 / medianOf(dts) : null
  const noiseDeg = resid.length >= 10 ? 1.4826 * medianOf(resid.map((r) => Math.abs(r - medianOf(resid)))) : null
  return { fps, noiseDeg }
}

/**
 * Tempoverlust gegen den Messfehler (Regel 7). Ohne Band hätte die Kamera
 * bei gleichbleibendem Tempo aus dem Rauschen allein «Tempoverluste» von
 * 10–35 % gezeigt (künstliche Prüfung R11.9, 24–30 Bilder/s).
 *
 * Fehlerband wie bei der Laufanalyse aus einer künstlichen Prüfung, hier
 * klein genug für das Gerät: `runs` künstliche Sätze mit drei
 * Wiederholungen GLEICHEN Tempos — Umfang, Dauer der Wege und Ausgangswinkel
 * wie im echten Satz, Bildabstände aus den gemessenen Abständen gezogen,
 * Rauschen so geeicht, dass die Abweichung von der Glättung der gemessenen
 * entspricht — durch dieselbe Glättung und dasselbe Zählwerk. Das Band ist
 * die Abweichung, unter der 99 % dieser Tempoverluste liegen, mindestens
 * ein Bildabstand gegen die konzentrische Dauer. Es ist eine UNTERGRENZE: Fehler der Posenerkennung selbst (Gelenkmitten, Perspektive,
 * zeitlich zusammenhängendes Zittern) kommen hinzu.
 *
 * `withinNoise`: der Verlust liegt im Band — dann wird keine Zahl gezeigt.
 * `bandPct` null: nicht bestimmbar (zu wenige Bilder oder Wiederholungen
 * mit belastbarer Zeit) — dann auch nicht.
 */
export interface CameraVelocityLoss {
  percent: number
  bandPct: number | null
  withinNoise: boolean
}

export function cameraVelocityLoss(state: CounterState, opt: { runs?: number; seed?: number; stream?: typeof DEFAULT_STREAM } = {}): CameraVelocityLoss | null {
  const all = state.reps.reps
  if (all.length < 2) return null
  // Tempo nur aus Wiederholungen mit belastbarer Zeit; die letzte muss es haben.
  const timed = all.filter((r) => r.timed)
  if (timed.length < 2 || !all[all.length - 1].timed) return null
  const percent = velocityLossPercent(timed)
  if (percent == null) return null
  const { fps, noiseDeg } = counterQuality(state)
  if (fps == null || noiseDeg == null) return { percent, bandPct: null, withinNoise: true }
  const band = simulatedLossBand(state.rule, timed, state.quality.dts, noiseDeg, opt.runs ?? 40, opt.seed ?? 1, opt.stream ?? SIM_STREAM)
  if (band == null) return { percent, bandPct: null, withinNoise: true }
  return { percent, bandPct: band, withinNoise: Math.abs(percent) <= band }
}

/** Zufall mit festem Keim (gleiche Eingabe → gleiches Band, die Anzeige springt nicht). */
function seeded(seed: number) {
  let s = Math.max(1, Math.floor(seed)) % 2147483647
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const meanOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

/**
 * Glättung der künstlichen Prüfung: wie live, aber ohne Hampel — die
 * künstliche Reihe hat Gaußrauschen ohne Ausreißer, Hampel ändert daran
 * nichts Messbares und kostet am Gerät das Zehnfache der Rechenzeit
 * (verglichen in tests/cameraCounter.spec.ts).
 */
export const SIM_STREAM = { ...DEFAULT_STREAM, hampel: false }

/**
 * Künstliche Sätze GLEICHEN Tempos zum echten Satz (Umfang, Dauer der Wege
 * und Ausgangswinkel gemittelt, Bildabstände aus den gemessenen gezogen),
 * durch dieselbe Glättung und dasselbe Zählwerk. Das Rauschen ist so
 * geeicht, dass die Abweichung von der Glättung der gemessenen entspricht
 * (`noiseDeg`). Grundlage des Fehlerbands beim Tempoverlust und — seit
 * R12.19c — der Messunsicherheit der Tempokenngrößen (`domain/repTempo.ts`).
 * Null, wenn die Grundlage fehlt (zu wenige Bildabstände, kein Umfang).
 * Fester Keim: gleiche Eingabe → gleiche Läufe.
 */
export function steadySimulator(rule: CameraExercise, reps: Rep[], dts: number[], noiseDeg: number, seed: number, stream: typeof DEFAULT_STREAM, cycles = 3): { sigma: number; once: () => { reps: Rep[]; resid: number[] } } | null {
  if (dts.length < 10 || reps.length === 0) return null
  const sign = rule.direction === 'flex' ? 1 : -1
  const range = meanOf(reps.map((r) => r.romDeg))
  const top = meanOf(reps.map((r) => r.topDeg))
  const t1 = meanOf(reps.map((r) => r.phase1S))
  // Der Rückweg wird bis zur Zählung gemessen; beim Kosinusweg erreicht er
  // `returnFraction` nach acos(1 − 2f)/π seiner Dauer.
  const share = Math.acos(1 - 2 * rule.returnFraction) / Math.PI
  const t2 = meanOf(reps.map((r) => r.upS)) / share
  if (!(range > 0 && t1 > 0 && t2 > 0)) return null
  const rand = seeded(seed * 7919 + reps.length)
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rand()))) * Math.cos(2 * Math.PI * rand())
  const run = (sigma: number): { reps: Rep[]; resid: number[] } => {
    const ts: number[] = []
    const raw: number[] = []
    let t = 0
    const emit = (u: number) => {
      ts.push(t)
      raw.push(top - sign * range * u + sigma * gauss())
      t += dts[Math.floor(rand() * dts.length)]
    }
    const hold = (d: number) => {
      const end = t + d
      while (t < end) emit(0)
    }
    hold(0.6)
    for (let k = 0; k < cycles; k++) {
      let s0 = t
      while (t < s0 + t1) emit((1 - Math.cos((Math.PI * (t - s0)) / t1)) / 2)
      s0 = t
      while (t < s0 + t2) emit((1 + Math.cos((Math.PI * (t - s0)) / t2)) / 2)
      hold(0.5)
    }
    hold(0.6)
    const smooth = smoothSeries(ts, raw, stream)
    let r = startReps()
    const resid: number[] = []
    for (let i = 0; i < ts.length; i++) {
      r = stepReps(r, ts[i], smooth[i], rule)
      const v = smooth[i]
      if (v != null) resid.push(raw[i] - v)
    }
    return { reps: r.reps, resid }
  }
  // Rauschen eichen: die Abweichung von der Glättung ist kleiner als das Rauschen selbst.
  const probe = run(noiseDeg)
  const probeNoise = probe.resid.length >= 10 ? 1.4826 * medianOf(probe.resid.map((r) => Math.abs(r - medianOf(probe.resid)))) : 0
  const sigma = probeNoise > 0 ? (noiseDeg * noiseDeg) / probeNoise : noiseDeg
  return { sigma, once: () => run(sigma) }
}

function simulatedLossBand(rule: CameraExercise, reps: Rep[], dts: number[], noiseDeg: number, runs: number, seed: number, stream: typeof DEFAULT_STREAM): number | null {
  const simulator = steadySimulator(rule, reps, dts, noiseDeg, seed, stream)
  if (!simulator) return null
  const losses: number[] = []
  for (let k = 0; k < runs; k++) {
    const got = simulator.once().reps
    const l = got.length === 3 ? velocityLossPercent(got) : null
    if (l != null) losses.push(Math.abs(l))
  }
  // Findet die Prüfung die Wiederholungen selbst nicht sicher, ist das Band nicht bestimmbar.
  if (losses.length < runs * 0.8) return null
  // 99-%-Punkt der künstlichen Läufe: aus 40 Läufen geschätzt und mit
  // geeichtem statt echtem Rauschen deckt erst er in der Prüfung
  // (tests/cameraCounter.spec.ts) mindestens 95 % der Sätze gleichen Tempos ab.
  losses.sort((a, b) => a - b)
  const sim = losses[Math.min(losses.length - 1, Math.ceil(0.99 * losses.length) - 1)]
  // Untergrenze: ein Bildabstand gegen die kürzeste gemessene konzentrische Dauer
  // (Auflösung der Zeit; bei streng gleichen Bildabständen liefe die Prüfung sonst auf 0).
  const conS = Math.min(...reps.map((r) => (rule.firstPhase === 'concentric' ? r.phase1S : r.upS)))
  const step = 100 * medianOf(dts) / Math.max(0.05, conS)
  return Math.max(sim, step)
}

/**
 * Technikurteile nur, wenn die Aufstellhilfe erfüllt war (Ansicht, ganzer
 * Körper, Licht, Telefon still). «Ohne Haken zählen» zählt, urteilt aber
 * nicht: das Kriterium nennt die Ansicht als Voraussetzung (`limitations`),
 * und ohne geprüfte Ansicht wäre ein «nicht erreicht» unbelegt.
 */
export const criteriaForSession = (rule: CameraExercise, mode: PlanMode, setupPassed: boolean): TechniqueCriterion[] =>
  setupPassed ? rule.criteria.filter((c) => criterionVisible(c, mode)) : []

// --- Zuordnung und Urteile -----------------------------------------------------------------

/**
 * Muster einer Übung aus ihren Bewegungsmustern in der Übungsdatenbank
 * (`patterns`, z. B. SQUAT_KNEE_DOMINANT). Null: die Kamera zählt diese
 * Übung nicht (Halten, Laufen, Werfen …).
 */
export function patternForExercise(patterns: readonly string[] | null | undefined): RepPattern | null {
  for (const p of patterns ?? []) {
    if (p === 'SQUAT_KNEE_DOMINANT') return 'squat'
    if (p === 'HINGE_HIP_EXTENSION') return 'hinge'
    if (p === 'HORIZONTAL_PUSH' || p === 'VERTICAL_PUSH') return 'push'
    if (p === 'HORIZONTAL_PULL' || p === 'VERTICAL_PULL') return 'pull'
  }
  return null
}

/** Kennung einer Übung, die es nur im Kamerakatalog gibt (freies Training). */
export const cameraOnlyId = (ruleId: string): string => `${CAMERA_ONLY_PREFIX}${ruleId}`

/**
 * Die Zählregel einer Übung: nur der Katalog (Bibliotheks-Id oder eigene
 * Kamera-Kennung). Null: nicht zählbar.
 *
 * Bis R11 fiel jede Übung mit einem Kraftmuster der Übungsdatenbank auf
 * eine generische Regel über EINEN Winkel zurück (`patternRule`) — dann
 * zählten bei «Kabelrudern», «Butterfly», «Umsetzen und Stoßen»,
 * «Kettlebell Clean & Press» und «Medizinball-Brustwurf» fünf Bizepscurls als
 * fünf Wiederholungen (externe Prüfung R11). Seit R12.2 zählt nur, was ein
 * eigenes Bewegungsmodell hat; `patterns` bleibt als Parameter, damit die
 * Aufrufer unverändert bleiben, und wird nicht mehr ausgewertet. Die Eignung
 * je Übung mit Grund: `cameraSuitability` (domain/motionModels).
 */
export function cameraRuleFor(exerciseId: string | null | undefined, _patterns?: readonly string[] | null): CameraExercise | null {
  if (!exerciseId) return null
  if (exerciseId.startsWith(CAMERA_ONLY_PREFIX)) return CAMERA_EXERCISE_BY_ID.get(exerciseId.slice(CAMERA_ONLY_PREFIX.length)) ?? null
  return CAMERA_EXERCISES.find((e) => e.libraryIds.includes(exerciseId)) ?? null
}

/**
 * Ergebnis eines Satzes für die spätere Speicherung (R12.9): je gezählter
 * Wiederholung Zeiten, Phasen, Bewegungsumfang, erfüllte Merkmale und
 * Messqualität; je nicht gezähltem Zyklus der Grund. Keine Bilder, keine
 * Bild-für-Bild-Punkte.
 */
export interface CounterSummary {
  ruleId: string
  /** Einheit von `romDeg`, `topDeg`, `bottomDeg`: Grad oder Prozent (Höhe/Abstand gegen Rumpf bzw. Schulterbreite). */
  unit: 'deg' | 'percent'
  model: { stage: DevelopmentStage; suitability: MotionModel['suitability'] } | null
  reps: Rep[]
  skipped: SkippedCycle[]
  /** Nicht bewertbare Zyklen je Grund. */
  unassessable: Partial<Record<UnassessableReason, number>>
  /** Abgelehnte Zyklen je fehlendem Merkmal. */
  rejected: Partial<Record<string, number>>
  quality: { fps: number | null; noiseDeg: number | null }
}

export function counterSummary(state: CounterState): CounterSummary {
  const model = motionModelFor(state.rule.id)
  const unassessable: CounterSummary['unassessable'] = {}
  const rejected: CounterSummary['rejected'] = {}
  for (const c of state.reps.skipped) {
    const { verdict, reason } = c.assessment
    if (verdict === 'unassessable') unassessable[reason as UnassessableReason] = (unassessable[reason as UnassessableReason] ?? 0) + 1
    else if (reason) rejected[reason] = (rejected[reason] ?? 0) + 1
  }
  return {
    ruleId: state.rule.id,
    unit: countUnit(state.rule),
    model: model ? { stage: model.stage, suitability: model.suitability } : null,
    reps: state.reps.reps,
    skipped: state.reps.skipped,
    unassessable,
    rejected,
    quality: counterQuality(state),
  }
}

/** Regeln ohne Bibliotheksübung (Sit-up, Crunch, Hampelmann). */
export const cameraOnlyRules = (): CameraExercise[] => CAMERA_EXERCISES.filter((e) => e.libraryIds.length === 0)

/** Ein Technikurteil erscheint im Vorschaubau, sonst nur geprüft (Regel 11). */
export const criterionVisible = (c: TechniqueCriterion, mode: PlanMode): boolean => mode === 'preview' || (mode === 'live' && c.review.state === 'reviewed')

/** Anteil der Wiederholungen mit Merkmal (nur messbare zählen mit). */
export function featureTally(reps: Rep[], feature: FeatureId): { yes: number; of: number } {
  const known = reps.map((r) => r.features[feature]).filter((v): v is boolean => v != null)
  return { yes: known.filter(Boolean).length, of: known.length }
}
