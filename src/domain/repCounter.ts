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
 * Die Punkte kommen von der Pose-Erkennung auf dem Gerät (MediaPipe Pose,
 * 33 Punkte, Koordinaten 0..1). Kein Bild erreicht diese Datei.
 *
 * Rein: kein React, keine Kamera, keine Uhr.
 */
import { ANGLES, CAMERA_EXERCISE_BY_ID, CAMERA_EXERCISES, CAMERA_ONLY_PREFIX, POSE_INDEX, type AngleId, type BodyPoint, type CameraExercise, type CameraView, type FeatureId, type PointRef, type PositionCondition, type TechniqueCriterion } from '@/data/cameraExercises'
import type { PlanMode } from '@/domain/planMode'
import { DEFAULT_STREAM, startStream, stepStream, flushStream, type StreamState } from '@/domain/smoothing'

export type RepPattern = 'squat' | 'hinge' | 'push' | 'pull'

export interface Landmark {
  x: number
  y: number
  /** Sichtbarkeit 0..1 laut Erkennung. */
  visibility?: number
}

/** Unter dieser Sichtbarkeit gilt ein Punkt als nicht erkannt. */
export const MIN_VISIBILITY = 0.5
/** Mindest-Amplitude einer Wiederholung in Grad (Muster ohne Katalogeintrag). */
export const MIN_AMPLITUDE_DEG = 35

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

/** Neigung des Segments a → b gegen die Waagerechte (0 = waagerecht, 90 = senkrecht nach oben, bis 180). */
export function inclineAngle(a: Landmark, b: Landmark, aspect = 1): number {
  const dx = Math.abs((b.x - a.x) * aspect)
  const up = a.y - b.y
  return (Math.atan2(up, dx) * 180) / Math.PI
}

const visible = (p: Landmark | undefined): p is Landmark =>
  p != null && Number.isFinite(p.x) && Number.isFinite(p.y) && (p.visibility ?? 1) >= MIN_VISIBILITY

const pointOf = (lm: Landmark[], point: BodyPoint, side: 0 | 1): Landmark | undefined => lm[POSE_INDEX[point][side]]

/** Winkel auf einer Seite; null, wenn ein Punkt fehlt. Liefert auch die schlechteste Sichtbarkeit. */
function angleOnSide(id: AngleId, lm: Landmark[], side: 0 | 1, aspect: number): { angle: number; vis: number } | null {
  const spec = ANGLES[id]
  const names = spec.kind === 'joint' ? spec.points : [spec.from, spec.to]
  const pts = names.map((n) => pointOf(lm, n, side))
  if (!pts.every(visible)) return null
  const vis = Math.min(...pts.map((p) => (p as Landmark).visibility ?? 1))
  const [a, b, c] = pts as Landmark[]
  const angle = spec.kind === 'joint' ? jointAngle(a, b, c, aspect) : inclineAngle(a, b, aspect)
  return { angle, vis }
}

/** Der Winkel der besser sichtbaren Seite und welche Seite das ist; null, wenn keine erkannt ist. */
export function bestAngle(id: AngleId, lm: Landmark[] | null, aspect = 1): { angle: number; side: 0 | 1 } | null {
  if (!lm) return null
  let best: { angle: number; side: 0 | 1; vis: number } | null = null
  for (const side of [0, 1] as const) {
    const r = angleOnSide(id, lm, side, aspect)
    if (r && (!best || r.vis > best.vis)) best = { ...r, side }
  }
  return best ? { angle: best.angle, side: best.side } : null
}

/** Der Winkel der besser sichtbaren Seite; null, wenn keine Seite erkannt ist. */
export function patternAngle(pattern: RepPattern, landmarks: Landmark[]): number | null {
  return bestAngle(PATTERN_ANGLE[pattern], landmarks)?.angle ?? null
}

/** Ob die Punkte für das Muster vollständig im Bild sind (Einrichten). */
export function bodyVisible(pattern: RepPattern, landmarks: Landmark[] | null): boolean {
  return landmarks != null && patternAngle(pattern, landmarks) != null
}

// --- Aufstellhilfe -------------------------------------------------------------------

/** Welche Punkte eine Regel braucht (Zählwinkel, weitere Winkel, Bedingungen). */
export function requiredPoints(rule: CameraExercise): BodyPoint[] {
  const out = new Set<BodyPoint>()
  const add = (id: AngleId) => {
    const s = ANGLES[id]
    for (const p of s.kind === 'joint' ? s.points : [s.from, s.to]) out.add(p)
  }
  add(rule.count)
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
  /** Umfang weiterer Winkel (kleinster/größter Wert in der Wiederholung). */
  angles: Partial<Record<AngleId, { min: number; max: number }>>
  /** Positionsmerkmale: true/false, null = nicht messbar (verdeckt). */
  features: Partial<Record<FeatureId, boolean | null>>
}

/** Was je Bild zum Winkel dazukommt, damit Bedingungen und weitere Winkel gemessen werden können. */
export interface FrameContext {
  landmarks: Landmark[] | null
  side: 0 | 1
  aspect: number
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
}

export const startReps = (): RepState => ({ phase: 'top', top: null, topT: null, bottom: null, bottomT: null, reps: [], lastT: null, ranges: {}, margins: {}, before: {}, baseline: null })

/** Toleranz in Grad, innerhalb der die Ausgangsstellung als «noch da» gilt (Beginn des ersten Wegs). */
const TOP_TOLERANCE_DEG = 3

const DEFAULT_RULE = patternRule('squat')

const better = (old: number | null | undefined, v: number | null): number | null => (v == null ? (old ?? null) : old == null ? v : Math.max(old, v))

function accumulate(into: Partial<Record<FeatureId, number | null>>, conds: PositionCondition[], ctx: FrameContext | undefined, baseline: Baseline | null) {
  const out = { ...into }
  for (const c of conds) {
    const m = ctx?.landmarks ? conditionMargin(c, ctx.landmarks, ctx.side, baseline) : null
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
export function stepReps(state: RepState, t: number, angle: number | null, rule: CameraExercise = DEFAULT_RULE, ctx?: FrameContext): RepState {
  if (angle == null || !Number.isFinite(angle)) return { ...state, lastT: t }
  const sign = rule.direction === 'flex' ? 1 : -1
  const x = sign * angle
  const amp = rule.minAmplitudeDeg
  const lm = ctx?.landmarks ?? null
  let s: RepState = { ...state, lastT: t }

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

  // Ausgangslage für «rise»: der tiefste Stand des Punkts (Füße am Boden).
  const riseCond = rule.conditions.find((c) => c.test.kind === 'rise')
  if (riseCond && lm && ctx) {
    const b = baselineFor(riseCond, lm, ctx.side, ctx.aspect)
    if (b && (!s.baseline || b.y > s.baseline.y)) s = { ...s, baseline: b }
  }

  if (s.phase === 'top') {
    const top = s.top == null ? x : Math.max(s.top, x)
    const nearTop = x >= top - TOP_TOLERANCE_DEG
    const baseline = s.baseline
    // «after» gehört zur letzten gezählten Wiederholung.
    if (afterConds.length && s.reps.length && lm) {
      const last = s.reps[s.reps.length - 1]
      const margins = accumulate(Object.fromEntries(afterConds.map((c) => [c.feature, last.features[c.feature] === true ? 1 : last.features[c.feature] === false ? -1 : null])), afterConds, ctx, s.baseline)
      const features = { ...last.features }
      for (const c of afterConds) features[c.feature] = toFeature(margins[c.feature])
      s = { ...s, reps: [...s.reps.slice(0, -1), { ...last, features }] }
    }
    const before = beforeConds.length ? accumulate(s.before, beforeConds, ctx, baseline) : s.before
    if (x < top - amp / 2) {
      // Erster Weg beginnt: Messung der Wiederholung neu aufsetzen.
      const fresh: RepState = { ...s, top, topT: s.topT ?? t, phase: 'down', bottom: x, bottomT: t, baseline, before, ranges: {}, margins: accumulate({}, repConds, ctx, baseline) }
      return recordAngles(fresh)
    }
    return recordAngles({ ...s, top, topT: nearTop ? t : (s.topT ?? t), baseline, before, ranges: nearTop ? {} : s.ranges })
  }

  const top = s.top ?? x
  s = recordAngles({ ...s, margins: accumulate(s.margins, repConds, ctx, s.baseline) })
  if (s.bottom == null || x < s.bottom) return { ...s, phase: 'down', bottom: x, bottomT: t }
  const range = top - s.bottom
  const back = s.bottom + range * rule.returnFraction
  if (range >= amp && x >= back) {
    const phase1S = Math.max(0.05, (s.bottomT ?? t) - (s.topT ?? s.bottomT ?? t))
    const upS = Math.max(0.05, t - (s.bottomT ?? t))
    const ecc = rule.firstPhase === 'eccentric' ? phase1S : rule.firstPhase === 'concentric' ? upS : null
    const con = rule.firstPhase === 'eccentric' ? upS : rule.firstPhase === 'concentric' ? phase1S : null
    // Konzentrisch: im Rückweg sind es returnFraction des Umfangs, im ersten Weg der ganze.
    const speed = rule.firstPhase === 'concentric' ? range / phase1S : (range * rule.returnFraction) / upS
    const features: Rep['features'] = {}
    for (const c of rule.conditions) {
      features[c.feature] = c.window === 'rep' ? toFeature(s.margins[c.feature]) : c.window === 'before' ? toFeature(s.before[c.feature]) : null
    }
    const angles: Rep['angles'] = {}
    for (const [id, r] of Object.entries(s.ranges) as [AngleId, { min: number; max: number }][]) angles[id] = { min: Math.round(r.min), max: Math.round(r.max) }
    const rep: Rep = {
      index: s.reps.length + 1,
      bottomDeg: Math.round(sign * s.bottom),
      topDeg: Math.round(sign * top),
      romDeg: Math.round(range),
      phase1S: round2(phase1S),
      upS: round2(upS),
      eccentricS: ecc == null ? null : round2(ecc),
      concentricS: con == null ? null : round2(con),
      speed: round1(speed),
      angles,
      features,
    }
    return { ...s, phase: 'top', top: x, topT: t, bottom: null, bottomT: null, reps: [...s.reps, rep], ranges: {}, margins: {}, before: {}, baseline: s.baseline }
  }
  return { ...s, phase: 'up' }
}

/**
 * Tempoverlust im Satz in Prozent: schnellste der ersten beiden
 * Wiederholungen gegen die letzte. Null unter zwei Wiederholungen.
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
}

export const startCounter = (rule: CameraExercise): CounterState => ({ rule, stream: startStream<FrameContext>(), reps: startReps() })

/**
 * Ein Bild verarbeiten: Winkel der besser sichtbaren Seite, Ausreisser
 * raus, zweiseitig geglättet, dann gezählt. Verdeckte Bilder (null) werden
 * kurz überbrückt; länger verdeckt zählt nichts.
 */
export function stepCounter(state: CounterState, t: number, landmarks: Landmark[] | null, aspect = 1): CounterState {
  const best = bestAngle(state.rule.count, landmarks, aspect)
  const ctx: FrameContext = { landmarks, side: best?.side ?? 0, aspect }
  const { state: stream, out } = stepStream(state.stream, t, best?.angle ?? null, ctx, DEFAULT_STREAM)
  let reps = state.reps
  for (const o of out) reps = stepReps(reps, o.t, o.value, state.rule, o.payload)
  return { ...state, stream, reps }
}

/** Satzende: die noch gepufferten Bilder zählen. */
export function finishCounter(state: CounterState): CounterState {
  let reps = state.reps
  for (const o of flushStream(state.stream, DEFAULT_STREAM)) reps = stepReps(reps, o.t, o.value, state.rule, o.payload)
  return { ...state, stream: startStream<FrameContext>(), reps }
}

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
 * Die Zählregel einer Übung: zuerst der Katalog (Bibliotheks-Id oder eigene
 * Kamera-Kennung), sonst das Muster der Übungsdatenbank. Null: nicht zählbar.
 */
export function cameraRuleFor(exerciseId: string | null | undefined, patterns?: readonly string[] | null): CameraExercise | null {
  if (exerciseId) {
    if (exerciseId.startsWith(CAMERA_ONLY_PREFIX)) return CAMERA_EXERCISE_BY_ID.get(exerciseId.slice(CAMERA_ONLY_PREFIX.length)) ?? null
    const hit = CAMERA_EXERCISES.find((e) => e.libraryIds.includes(exerciseId))
    if (hit) return hit
  }
  const p = patternForExercise(patterns)
  return p ? patternRule(p) : null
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
