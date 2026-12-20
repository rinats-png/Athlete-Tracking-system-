/**
 * Beobachtbare Merkmale je Kamerabild (R12.2, Bewegungsmodelle).
 *
 * Aus den 33 Körperpunkten der Pose-Erkennung (MediaPipe, Koordinaten 0..1,
 * y wächst nach unten) werden je Bild wenige, körpergrößenunabhängige Werte
 * gerechnet: Gelenkwinkel, Lage von Körperpunkten zueinander in Rumpflängen,
 * Abstände im Verhältnis zur Schulter- bzw. Hüftbreite. Daraus prüft
 * `evaluate.ts` je Wiederholung, ob die Bewegung zur gewählten Übung passt.
 *
 * MASSSTAB: die Rumpflänge (Schultermitte–Hüftmitte im Bild). Sie ist im
 * Stehen, Sitzen und Liegen dieselbe Strecke am Körper, anders als die
 * Körperhöhe im Bild. Werte in Rumpflängen sind Bildverhältnisse, keine
 * Körpermaße; sie hängen von der Kameraperspektive ab (Neigung, Abstand).
 *
 * KEINE NORM: Ein Signal ist ein Messwert im Bild. Was eine Übung verlangt,
 * steht in `models.ts` (mit Begründung je Schwelle).
 *
 * Rein: kein React, keine Kamera, keine Uhr.
 */
import { POSE_INDEX, type BodyPoint } from '@/data/cameraExercises'

export interface PosePoint {
  x: number
  y: number
  /**
   * Geschätzte Tiefe (kleiner = näher an der Kamera), im Maßstab von x;
   * optional (R12.2b). Nur für die Ansicht (`frameView`) genutzt.
   */
  z?: number
  visibility?: number
}

/** Unter dieser Sichtbarkeit gilt ein Punkt als nicht erkannt (wie im Zähler). */
export const SIGNAL_MIN_VISIBILITY = 0.5

/**
 * Die Signale. Winkel in Grad (Bildwinkel, nicht anatomisch), Lagen in
 * Rumpflängen (+ = höher bzw. weiter), Verhältnisse ohne Einheit.
 */
export type SignalId =
  /** Kniewinkel Hüfte–Knie–Knöchel (180 = gestreckt). */
  | 'knee'
  /** Hüftwinkel Schulter–Hüfte–Knie (180 = gestreckt). */
  | 'hip'
  /** Ellbogenwinkel Schulter–Ellbogen–Hand. */
  | 'elbow'
  /** Schulterwinkel Hüfte–Schulter–Ellbogen (0 = Oberarm am Rumpf). */
  | 'shoulder'
  /** Neigung des Rumpfs Hüfte→Schulter gegen die Waagerechte (90 = aufrecht, 0 = waagerecht, < 0 Schulter tiefer als Hüfte). */
  | 'trunk'
  /** Hand über (+) oder unter (−) der Schulter derselben Seite, Rumpflängen. */
  | 'wristHeight'
  /** Höhere der beiden Hände über der Schulter ihrer Seite (einarmige Übungen), Rumpflängen. */
  | 'wristHeightMax'
  /** Tiefere der beiden Hände über der Schulter ihrer Seite; nur, wenn BEIDE Hände erkannt sind (R12.2b). */
  | 'wristHeightMin'
  /** Länge des Oberarms im Bild (Schulter–Ellbogen der Zählseite) / Rumpflänge; zeigt der Oberarm zur Kamera, wird sie kurz (R12.2b). */
  | 'upperArmLength'
  /** Hand (Mitte beider) über (+) der Nase, Rumpflängen. */
  | 'wristOverNose'
  /** Hand über (+) dem Knie derselben Seite, Rumpflängen. */
  | 'wristOverKnee'
  /** Hüfte über (+) dem Knie derselben Seite, Rumpflängen. */
  | 'hipOverKnee'
  /** Kniebeugung / Hüftbeugung ((180 − Knie) / (180 − Hüfte)); fehlt, solange die Hüfte kaum gebeugt ist. */
  | 'kneeHipRatio'
  /** Schultermitte über (+) der Knöchelmitte, Rumpflängen. */
  | 'shoulderOverAnkle'
  /** Abstand der Hände / Schulterbreite (nur von vorn messbar). */
  | 'wristSpread'
  /** Abstand der Füße / Hüftbreite (nur von vorn messbar). */
  | 'ankleSpread'
  /** Höhe der Hüftmitte im Bild (−y), nur als Weg relativ zur Ausgangsstellung. */
  | 'hipLevel'
  /** Höhe der Schultermitte im Bild (−y), nur als Weg relativ zur Ausgangsstellung. */
  | 'shoulderLevel'
  /** Höhe des tieferen Fußes im Bild (−y), nur als Weg relativ zur Ausgangsstellung. */
  | 'lowFootLevel'
  /** Höhe der Handmitte im Bild (−y), nur als Weg relativ zur Ausgangsstellung: bewegen sich die Hände im Raum (R12.19b)? */
  | 'wristLevel'
  /**
   * Abstand der Knöchel waagerecht im Bild / Rumpflänge, nur wenn BEIDE erkannt
   * sind (R12.19b): Schrittstellung in der Seitenansicht. Vertauscht die
   * Erkennung linkes und rechtes Bein, bleibt der Abstand gleich.
   */
  | 'ankleStride'
  /**
   * Kniebeugung / Hüftbeugung wie `kneeHipRatio`, aber die Hüftbeugung mit
   * mindestens 15° gerechnet (R12.19b): bleibt die Hüfte gestreckt, während das
   * Knie tief beugt (hinteres Bein im Ausfallschritt), ist der Wert groß statt
   * fehlend.
   */
  | 'kneeDominance'

/** Signale, die eine absolute Bildhöhe sind: nur als Weg relativ zur Ausgangsstellung auswertbar (geteilt durch deren Rumpflänge). */
export const LEVEL_SIGNALS: ReadonlySet<SignalId> = new Set<SignalId>(['hipLevel', 'shoulderLevel', 'lowFootLevel', 'wristLevel'])

/** Welche Körperpunkte ein Signal braucht (für Aufstellhilfe und Sichtbarkeit). */
export const SIGNAL_POINTS: Record<SignalId, readonly BodyPoint[]> = {
  knee: ['hip', 'knee', 'ankle'],
  hip: ['shoulder', 'hip', 'knee'],
  elbow: ['shoulder', 'elbow', 'wrist'],
  shoulder: ['hip', 'shoulder', 'elbow'],
  trunk: ['hip', 'shoulder'],
  wristHeight: ['wrist', 'shoulder', 'hip'],
  wristHeightMax: ['wrist', 'shoulder', 'hip'],
  wristHeightMin: ['wrist', 'shoulder', 'hip'],
  upperArmLength: ['shoulder', 'elbow', 'hip'],
  wristOverNose: ['wrist', 'nose', 'shoulder', 'hip'],
  wristOverKnee: ['wrist', 'knee', 'shoulder', 'hip'],
  hipOverKnee: ['hip', 'knee', 'shoulder'],
  kneeHipRatio: ['shoulder', 'hip', 'knee', 'ankle'],
  shoulderOverAnkle: ['shoulder', 'ankle', 'hip'],
  wristSpread: ['wrist', 'shoulder'],
  ankleSpread: ['ankle', 'hip'],
  hipLevel: ['hip', 'shoulder'],
  shoulderLevel: ['shoulder', 'hip'],
  lowFootLevel: ['ankle', 'shoulder', 'hip'],
  wristLevel: ['wrist', 'shoulder', 'hip'],
  ankleStride: ['ankle', 'shoulder', 'hip'],
  kneeDominance: ['shoulder', 'hip', 'knee', 'ankle'],
}

export type Signals = Partial<Record<SignalId, number>>
/**
 * Ansicht eines Bildes: seitlich, von vorn (bzw. hinten), schräg dazwischen
 * oder unklar (Schultern oder Hüften nicht alle erkannt). «oblique» seit
 * R12.2b; vorher hieß der Bereich zwischen den Schwellen «unclear»
 * (`frameView`).
 */
export type FrameView = 'side' | 'front' | 'oblique' | 'unclear'

/** Was je Bild gemessen wurde: Signale, Rumpflänge (Maßstab), Ansicht. */
export interface FrameSignals {
  values: Signals
  /** Rumpflänge im Bild (Seitenverhältnis berücksichtigt); null, wenn Schulter oder Hüfte fehlt. */
  torso: number | null
  view: FrameView
}

const ok = (p: PosePoint | undefined): p is PosePoint =>
  p != null && Number.isFinite(p.x) && Number.isFinite(p.y) && (p.visibility ?? 1) >= SIGNAL_MIN_VISIBILITY

function angleAt(a: PosePoint, b: PosePoint, c: PosePoint, aspect: number): number {
  const v1x = (a.x - b.x) * aspect
  const v1y = a.y - b.y
  const v2x = (c.x - b.x) * aspect
  const v2y = c.y - b.y
  const n = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)
  if (n === 0) return 180
  const cos = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / n))
  return (Math.acos(cos) * 180) / Math.PI
}

/**
 * Ansicht ohne Tiefe: Schulterbreite gegen Rumpflänge im Bild, Schwellen wie
 * in der Aufstellhilfe (`repCounter.estimateView`): bis 0,3 seitlich, ab 0,5
 * von vorn, dazwischen schräg (bis R12.2: «unklar», sperrte nicht).
 *
 * Mehr leistet das Verhältnis nicht (R12.2b): es ist frontal je nach
 * Körperbau 0,73–1,06 (zwei Generatoren, acht Körperbauten), bei 45°
 * Drehung 0,52–0,75 — die Bereiche überlappen, eine feste Schwelle trennt
 * «schräg» nicht körperbauunabhängig von «von vorn». Deshalb bei 0,5
 * geblieben; die Trennung leistet die Tiefe (unten), wo es sie gibt.
 */
const FRONT_MIN = 0.5
const SIDE_MAX = 0.3
/**
 * Ansicht mit Tiefe (R12.2b): Drehung der Schulter- und Hüftlinie aus der
 * Bildebene, atan(Tiefenunterschied / Breite im Bild) — unabhängig vom
 * Körperbau. Bis 25° von vorn, ab 65° seitlich, dazwischen schräg.
 * Erkennungsparameter: R12.2 prüft ±15° um die verlangte Ansicht
 * (bewegungsmodelle.md §7), 10° Abstand für das Rauschen der geschätzten
 * Tiefe; 45° (Befund R12.3, validierung.md §8.2 Nr. 2) liegt 20° von beiden
 * Grenzen. Die Tiefe der Pose-Erkennung ist eine Schätzung; wie stark sie
 * rauscht, zeigen erst reale Aufnahmen (R12.17).
 */
export const VIEW_DEPTH_FRONT_MAX_DEG = 25
export const VIEW_DEPTH_SIDE_MIN_DEG = 65

/**
 * Ansicht ohne Tiefe aus mehreren Segmenten (R12.19a, Perspektive): Die
 * Querachse (Schultern, Hüfte) verkürzt sich mit dem Kosinus der Drehung aus
 * der Frontalebene, die Füße (Ferse → Fußspitze, zeigen nach vorn) wachsen
 * mit dem Sinus. Das Verhältnis beider ist vom Abstand und weitgehend vom
 * Körperbau unabhängig:
 *   Drehung ≈ atan( (Fuß/R₀ᶠ) / ((Schulter/R₀ˢ + Hüfte/R₀ʰ) / 2) ),
 * jede Länge in Rumpflängen. R₀ = Median am Prüfstand (Kalibrierkeime 700+,
 * 34 Übungen × 4 Körperbauten, docs/r12/raeumlich.md §5.1): Schulterbreite
 * von vorn 0,94, Hüftbreite von vorn 0,42, Fußlänge seitlich 0,50. Die
 * Grenzen 38° und 62° liegen zwischen den gemessenen Verteilungen: von vorn
 * (0°) 95 % ≤ 38,5°, Drehung 45° 42–57°, 70° 61–73° (5.–95. Perzentil).
 * Auch gebeugt und liegend (Rumpf unter 60° aufgerichtet, gleiche Keime,
 * Bilder mit allen vier Rumpfpunkten): 0° zu 100 % «von vorn», 45° zu 99 %
 * «schräg», 70° zu 99,7 % «seitlich» — die Schulterbreite allein nannte 45°
 * gebeugt zu 100 % «von vorn» (Kniebeuge, Kreuzheben schräg: Ansichtskonflikt
 * statt Zählung). Fehlen die Füße, gilt die Schulterbreite allein (wie bis
 * R12.19). Ein Fuß zählt nur, wenn Ferse und Fußspitze näher am Knöchel als
 * an der Hüfte derselben Seite liegen (Plausibilität gegen Punkte, die die
 * Erkennung irgendwo ablegt): am Prüfstand (Keime 700–703, alle Übungen,
 * 0°/45°/90°) erfüllen das bei 45° und 90° 100 % der Bilder, von vorn
 * 99,8 % (Ferse) bzw. 99,2 % (Spitze) — die übrigen fallen auf die
 * Schulterbreite zurück, die von vorn ohnehin «von vorn» liest. Das ist eine Bildgeometrie am Generator mit Proportionen nach
 * Drillis & Contini — an realen Aufnahmen nicht geprüft (Stufe 3).
 */
export const VIEW_SHOULDER_FRONT = 0.94
export const VIEW_HIP_FRONT = 0.42
export const VIEW_FOOT_SIDE = 0.5
export const VIEW_SEGMENTS_FRONT_MAX_DEG = 38
export const VIEW_SEGMENTS_SIDE_MIN_DEG = 62
const HEEL: readonly [number, number] = [29, 30]
const TOE: readonly [number, number] = [31, 32]
const ANKLE: readonly [number, number] = [27, 28]

/** Drehung aus der Frontalebene aus Schultern, Hüfte und Füßen (Grad, 0 = von vorn); null ohne Füße. */
export function segmentTurnDeg(lm: readonly PosePoint[], aspect: number): number | null {
  const [ls, rs, lh, rh] = [...POSE_INDEX.shoulder, ...POSE_INDEX.hip].map((i) => lm[i])
  if (![ls, rs, lh, rh].every((p) => ok(p))) return null
  const dist = (a: PosePoint, b: PosePoint) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  const sm = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 }
  const hm = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 }
  const T = dist(sm, hm)
  if (T <= 1e-6) return null
  const hips = [lh, rh]
  const foot = (k: 0 | 1): number | null => {
    const [an, he, to] = [lm[ANKLE[k]], lm[HEEL[k]], lm[TOE[k]]]
    if (!ok(an) || !ok(he) || !ok(to)) return null
    if (dist(he, an) >= dist(he, hips[k]) || dist(to, an) >= dist(to, hips[k])) return null
    return dist(he, to) / T
  }
  const feet = [foot(0), foot(1)].filter((v): v is number => v != null)
  if (!feet.length) return null
  const across = (dist(ls, rs) / T / VIEW_SHOULDER_FRONT + dist(lh, rh) / T / VIEW_HIP_FRONT) / 2
  return (Math.atan2(Math.max(...feet) / VIEW_FOOT_SIDE, across) * 180) / Math.PI
}

/**
 * Ansicht eines Bildes aus Schultern und Hüften (alle vier erkannt): mit
 * Tiefe über den Drehwinkel, sonst aus mehreren Segmenten
 * (`segmentTurnDeg`), ohne Füße über die Schulterbreite. Rein.
 */
export function frameView(lm: readonly PosePoint[] | null, aspect = 1): FrameView {
  if (!lm) return 'unclear'
  const pts = [...POSE_INDEX.shoulder, ...POSE_INDEX.hip].map((i) => lm[i])
  const mid = (a: PosePoint, b: PosePoint) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const dist = (a: PosePoint, b: PosePoint) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  if (!pts.every((p) => ok(p))) {
    // Gegenseite verdeckt (R12.2b): Schulter und Hüfte EINER Seite erkannt, beide der anderen
    // nicht, aber geschätzt und mit der erkannten Seite fast deckungsgleich — so verdeckt nur der
    // eigene Rumpf, von der Seite gesehen. Bis R12.2 hieß das «unklar» (Befund R12.3 §8.2 Nr. 2).
    const [ls, rs, lh, rh] = pts
    const placed = pts.every((p) => p != null && Number.isFinite(p.x) && Number.isFinite(p.y))
    const left = ok(ls) && ok(lh) && !ok(rs) && !ok(rh)
    const right = ok(rs) && ok(rh) && !ok(ls) && !ok(lh)
    if (!placed || !(left || right)) return 'unclear'
    const T = dist(mid(ls as PosePoint, rs as PosePoint), mid(lh as PosePoint, rh as PosePoint))
    return T > 1e-6 && dist(ls as PosePoint, rs as PosePoint) / T <= SIDE_MAX ? 'side' : 'unclear'
  }
  const [ls, rs, lh, rh] = pts as PosePoint[]
  if (pts.every((p) => p != null && p.z != null && Number.isFinite(p.z))) {
    // Breite im Bild in Einheiten der Bildbreite (wie z), Tiefe ebenso.
    const dx = Math.abs(ls.x - rs.x) + Math.abs(lh.x - rh.x)
    const dz = Math.abs((ls.z as number) - (rs.z as number)) + Math.abs((lh.z as number) - (rh.z as number))
    if (dx + dz > 1e-6) {
      const deg = (Math.atan2(dz, dx) * 180) / Math.PI
      return deg <= VIEW_DEPTH_FRONT_MAX_DEG ? 'front' : deg >= VIEW_DEPTH_SIDE_MIN_DEG ? 'side' : 'oblique'
    }
  }
  const turn = segmentTurnDeg(lm, aspect)
  if (turn != null) return turn <= VIEW_SEGMENTS_FRONT_MAX_DEG ? 'front' : turn >= VIEW_SEGMENTS_SIDE_MIN_DEG ? 'side' : 'oblique'
  const T = dist(mid(ls, rs), mid(lh, rh))
  if (T <= 1e-6) return 'unclear'
  const r = dist(ls, rs) / T
  return r >= FRONT_MIN ? 'front' : r <= SIDE_MAX ? 'side' : 'oblique'
}

/**
 * Unter dieser Hüftbeugung (Grad) wird `kneeHipRatio` nicht gerechnet: die
 * Division durch einen fast verschwindenden Wert wäre Rauschen.
 */
const RATIO_MIN_HIP_FLEX = 15

/**
 * Alle Signale eines Bildes. `side` ist die Seite, auf der der Zähler den
 * Winkel misst (0 links, 1 rechts); Signale einer Seite nehmen diese und nur
 * dann die andere, wenn dort Punkte fehlen. `aspect` = Breite/Höhe des Bildes.
 */
export function frameSignals(lm: readonly PosePoint[] | null, side: 0 | 1, aspect = 1): FrameSignals {
  const values: Signals = {}
  if (!lm) return { values, torso: null, view: 'unclear' }
  const at = (p: BodyPoint, s: 0 | 1): PosePoint | undefined => {
    const q = lm[POSE_INDEX[p][s]]
    return ok(q) ? q : undefined
  }
  const midOf = (p: BodyPoint): PosePoint | undefined => {
    const a = at(p, 0)
    const b = at(p, 1)
    if (a && b) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    return a ?? b
  }
  const dist = (a: PosePoint, b: PosePoint) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  const set = (id: SignalId, v: number | null | undefined) => {
    if (v != null && Number.isFinite(v)) values[id] = v
  }

  const sMid = midOf('shoulder')
  const hMid = midOf('hip')
  const torsoLen = sMid && hMid ? dist(sMid, hMid) : 0
  const T = torsoLen > 1e-6 ? torsoLen : null

  const view = T ? frameView(lm, aspect) : 'unclear'

  // Seitengebundene Signale: zuerst die Zählseite, sonst die andere.
  const order: (0 | 1)[] = side === 0 ? [0, 1] : [1, 0]
  const firstSide = (f: (s: 0 | 1) => number | null): number | null => {
    for (const s of order) {
      const v = f(s)
      if (v != null) return v
    }
    return null
  }
  const joint = (a: BodyPoint, b: BodyPoint, c: BodyPoint) =>
    firstSide((s) => {
      const pa = at(a, s)
      const pb = at(b, s)
      const pc = at(c, s)
      return pa && pb && pc ? angleAt(pa, pb, pc, aspect) : null
    })

  set('knee', joint('hip', 'knee', 'ankle'))
  set('hip', joint('shoulder', 'hip', 'knee'))
  set('elbow', joint('shoulder', 'elbow', 'wrist'))
  set('shoulder', joint('hip', 'shoulder', 'elbow'))
  set(
    'trunk',
    firstSide((s) => {
      const h = at('hip', s)
      const sh = at('shoulder', s)
      return h && sh ? (Math.atan2(h.y - sh.y, Math.abs((sh.x - h.x) * aspect)) * 180) / Math.PI : null
    }),
  )
  set(
    'kneeHipRatio',
    firstSide((s) => {
      const sh = at('shoulder', s)
      const h = at('hip', s)
      const k = at('knee', s)
      const a = at('ankle', s)
      if (!sh || !h || !k || !a) return null
      const hipFlex = 180 - angleAt(sh, h, k, aspect)
      return hipFlex < RATIO_MIN_HIP_FLEX ? null : (180 - angleAt(h, k, a, aspect)) / hipFlex
    }),
  )
  set(
    'kneeDominance',
    firstSide((s) => {
      const sh = at('shoulder', s)
      const h = at('hip', s)
      const k = at('knee', s)
      const a = at('ankle', s)
      if (!sh || !h || !k || !a) return null
      return (180 - angleAt(h, k, a, aspect)) / Math.max(RATIO_MIN_HIP_FLEX, 180 - angleAt(sh, h, k, aspect))
    }),
  )
  if (T) {
    const above = (p: BodyPoint, ref: BodyPoint) =>
      firstSide((s) => {
        const a = at(p, s)
        const b = at(ref, s)
        return a && b ? (b.y - a.y) / T : null
      })
    set('wristHeight', above('wrist', 'shoulder'))
    const hs: number[] = []
    for (const s of [0, 1] as const) {
      const w = at('wrist', s)
      const sh = at('shoulder', s)
      if (w && sh) hs.push((sh.y - w.y) / T)
    }
    if (hs.length) set('wristHeightMax', Math.max(...hs))
    if (hs.length === 2) set('wristHeightMin', Math.min(...hs))
    set(
      'upperArmLength',
      firstSide((s) => {
        const sh = at('shoulder', s)
        const el = at('elbow', s)
        return sh && el ? dist(sh, el) / T : null
      }),
    )
    const nose = at('nose', 0)
    const wMid = midOf('wrist')
    if (nose && wMid) set('wristOverNose', (nose.y - wMid.y) / T)
    set('wristOverKnee', above('wrist', 'knee'))
    set('hipOverKnee', above('hip', 'knee'))
    const aMid = midOf('ankle')
    if (sMid && aMid) set('shoulderOverAnkle', (aMid.y - sMid.y) / T)
    // Abstände quer zur Kamera: nur von vorn oder schräg, seitlich liegen die Seiten übereinander.
    if (view === 'front' || view === 'oblique') {
      const [ls, rs] = [at('shoulder', 0), at('shoulder', 1)]
      const [lh, rh] = [at('hip', 0), at('hip', 1)]
      const lw = at('wrist', 0)
      const rw = at('wrist', 1)
      if (lw && rw && ls && rs) {
        const sw = Math.abs((ls.x - rs.x) * aspect)
        if (sw > 1e-6) set('wristSpread', Math.abs((lw.x - rw.x) * aspect) / sw)
      }
      const la = at('ankle', 0)
      const ra = at('ankle', 1)
      if (la && ra && lh && rh) {
        const hw = Math.abs((lh.x - rh.x) * aspect)
        if (hw > 1e-6) set('ankleSpread', Math.abs((la.x - ra.x) * aspect) / hw)
      }
    }
    if (hMid) set('hipLevel', -hMid.y)
    if (sMid) set('shoulderLevel', -sMid.y)
    const feet = [at('ankle', 0), at('ankle', 1)].filter((p): p is PosePoint => p != null)
    if (feet.length) set('lowFootLevel', -Math.max(...feet.map((p) => p.y)))
    if (wMid) set('wristLevel', -wMid.y)
    const [la, ra] = [at('ankle', 0), at('ankle', 1)]
    if (la && ra) set('ankleStride', Math.abs((la.x - ra.x) * aspect) / T)
  }

  return { values, torso: T, view }
}

/** Mittlere Sichtbarkeit der genannten Punkte (je Punkt die besser sichtbare Seite); null ohne Punkte. */
export function pointsVisibility(lm: readonly PosePoint[] | null, points: readonly BodyPoint[]): number | null {
  if (!lm || points.length === 0) return null
  let sum = 0
  for (const p of points) {
    const [l, r] = POSE_INDEX[p]
    sum += Math.max(lm[l]?.visibility ?? 0, lm[r]?.visibility ?? 0)
  }
  return sum / points.length
}
