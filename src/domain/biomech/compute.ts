/**
 * Biomechanik (R12.6): Rechenbausteine der Merkmale. Jeder Baustein bekommt
 * die Bilder EINER Wiederholung (`RepContext`) und liefert Messwerte mit
 * Unsicherheit oder einen Grund, warum keiner möglich ist.
 *
 * Messwert ≠ Bewertung: Hier entsteht nur, was die Kamera misst.
 *
 * Rein: kein React, kein DOM.
 */
import type { Rep } from '@/domain/repCounter'
import { jointAngle2, quantile, type Vec2 } from '@/domain/skeleton'
import {
  hipLateral,
  inclination,
  kneeFppa,
  lineTilt,
  mid,
  pt,
  trunkIncl,
  trunkInclSide,
  type BioPoint,
  type BiomechSample,
  type P,
} from './frame'
import { combine, extremeOf, noiseSd, SAGITTAL_TRAVEL, seriesOf, shortfall, smoothSeries, stretchOf, timeU, valueAt, type Series } from './measure'
import type { BiomechView, BodySide, CalibrationRecordV1, FeatureUnavailableReason } from './types'

export interface RepContext {
  rule: string
  /** Zählgröße der Regel (`CameraExercise.count`). */
  count: string
  /** Richtung des ersten Wegs der Regel. */
  direction: 'flex' | 'extend'
  rep: Rep
  /** Bilder von `rep.startT` bis `rep.endT`. */
  frames: BiomechSample[]
  /** Bildabstand (s). */
  dt: number
  /** Ansicht der Wiederholung (Mehrheit der Bilder). */
  view: BiomechView | null
  /** Gierwinkel gegen die Seitenansicht bzw. gegen die Frontansicht (Grad). */
  yawSide: number
  yawFront: number
  /** Rumpflänge als Maßstab (Bildhöhen), 0,9-Quantil der Bilder. */
  scale: number | null
  /** Kalibrierung dieser Ansicht, falls vorhanden. */
  cal: CalibrationRecordV1 | null
}

export interface Measured {
  value: number
  /** Gesamtunsicherheit ±. */
  u: number
  /** Anteil der Ansicht an u (für die Entscheidung «Ansicht ungeeignet»). */
  uView: number
  quality: number
  side?: BodySide
}

export type ComputeResult = Measured[] | FeatureUnavailableReason

// --- Hilfen ----------------------------------------------------------------------------------

export const SIDES: readonly BodySide[] = ['L', 'R']

/** Qualität 0–1: Anteil Bilder mit allen Punkten × mittlere Sichtbarkeit. */
export function pointsQuality(frames: readonly BiomechSample[], names: readonly BioPoint[], sides: readonly BodySide[]): number {
  if (!frames.length) return 0
  let ok = 0
  let vis = 0
  let nv = 0
  for (const s of frames) {
    let all = true
    for (const side of sides)
      for (const n of names) {
        const q = s.p[n][side === 'L' ? 0 : 1]
        vis += q?.v ?? 0
        nv++
        if (!pt(s, n, side)) all = false
      }
    if (all) ok++
  }
  return Math.round((ok / frames.length) * (nv ? vis / nv : 0) * 100) / 100
}

/** Kameranahe Seite: höhere mittlere Sichtbarkeit der Punkte (gleich: links). */
export function nearSide(frames: readonly BiomechSample[], names: readonly BioPoint[]): BodySide {
  let l = 0
  let r = 0
  for (const s of frames)
    for (const n of names) {
      l += s.p[n][0]?.v ?? 0
      r += s.p[n][1]?.v ?? 0
    }
  return r > l ? 'R' : 'L'
}

/** Waagerechten Abstand von p zum Bezugspunkt o um k strecken. */
const stretchPt = (p: Vec2, o: Vec2, k: number): Vec2 => ({ x: o.x + (p.x - o.x) * k, y: p.y })

export const JOINT_POINTS = {
  knee: ['hip', 'knee', 'ankle'],
  hip: ['shoulder', 'hip', 'knee'],
  elbow: ['shoulder', 'elbow', 'wrist'],
  shoulder: ['hip', 'shoulder', 'elbow'],
} as const satisfies Record<string, readonly [BioPoint, BioPoint, BioPoint]>
export type Joint = keyof typeof JOINT_POINTS

/**
 * Gelenkgröße je Bild: Beugung (180° − Gelenkwinkel) für Knie, Hüfte,
 * Ellbogen; Winkel Oberarm–Rumpf für die Schulter. `k` streckt waagerechte
 * Anteile (Ansichtsfehler).
 *
 * Hüfte und Schulter: Die Rumpflinie kommt aus den MITTELPUNKTEN von Hüften
 * und Schultern (liegen auf der Körpermitte), sonst aus der Seite selbst.
 * Bei schräger Kamera würde die Linie Schulter–Hüfte EINER Seite sonst die
 * Breitendifferenz von Schultern und Becken ins Bild tragen.
 */
export function jointValue(s: BiomechSample, joint: Joint, side: BodySide, k = 1): number | null {
  if (!Number.isFinite(k)) return null
  const [a, b, c] = JOINT_POINTS[joint]
  const B = pt(s, b, side)
  const C = pt(s, c, side)
  if (!B || !C) return null
  let u: Vec2 | null = null
  if (joint === 'hip' || joint === 'shoulder') {
    const hm = mid(pt(s, 'hip', 'L'), pt(s, 'hip', 'R'))
    const sm = mid(pt(s, 'shoulder', 'L'), pt(s, 'shoulder', 'R'))
    if (hm && sm) u = joint === 'hip' ? { x: sm.x - hm.x, y: sm.y - hm.y } : { x: hm.x - sm.x, y: hm.y - sm.y }
  }
  if (!u) {
    const A = pt(s, a, side)
    if (!A) return null
    u = { x: A.x - B.x, y: A.y - B.y }
  }
  const w = { x: (C.x - B.x) * k, y: C.y - B.y }
  const uu = { x: u.x * k, y: u.y }
  const n = Math.hypot(uu.x, uu.y) * Math.hypot(w.x, w.y)
  if (!(n > 0)) return null
  const ang = (Math.acos(Math.max(-1, Math.min(1, (uu.x * w.x + uu.y * w.y) / n))) * 180) / Math.PI
  return joint === 'shoulder' ? ang : 180 - ang
}

/** Ansichtsfehler eines Bildwerts: Unterschied zum gestreckten Wert. */
function viewDelta(f: (k: number) => number | null, k: number): number {
  if (!Number.isFinite(k)) return Infinity
  const a = f(1)
  const b = f(k)
  return a == null || b == null ? 0 : Math.abs(b - a)
}

const kSide = (ctx: RepContext) => stretchOf(ctx.yawSide)
const kFront = (ctx: RepContext) => stretchOf(ctx.yawFront)

/** Frames im Fenster [a, b]. */
export const framesIn = (frames: readonly BiomechSample[], a: number, b: number) => frames.filter((s) => s.t >= a - 1e-9 && s.t <= b + 1e-9)

function reasonOf(s: Series): FeatureUnavailableReason {
  return shortfall(s) ?? 'other'
}

// --- Bausteine -----------------------------------------------------------------------------

/** Extremwert einer Gelenkgröße. Sagittal: kameranahe Seite; frontal: beide Seiten. */
export function jointExtreme(ctx: RepContext, joint: Joint, kind: 'max' | 'min', plane: 'sagittal' | 'frontal'): ComputeResult {
  const names = JOINT_POINTS[joint]
  const sides = plane === 'sagittal' ? [nearSide(ctx.frames, names)] : SIDES
  const k = plane === 'sagittal' ? kSide(ctx) : kFront(ctx)
  const out: Measured[] = []
  for (const side of sides) {
    const s = seriesOf(ctx.frames, (f) => jointValue(f, joint, side))
    const e = extremeOf(s, kind)
    if (!e) return reasonOf(s)
    const f = ctx.frames[e.index]
    const uView = viewDelta((kk) => jointValue(f, joint, side, kk), k)
    out.push({ value: e.value, u: combine(e.uNoise, e.uRate, uView), uView, quality: pointsQuality(ctx.frames, names, [side]), side })
  }
  return out
}

/** Gelenkgröße zum Zeitpunkt des Extremwerts einer anderen Gelenkgröße (z. B. Knie bei voller Hüftstreckung). */
export function jointAtExtremeOf(ctx: RepContext, joint: Joint, of: Joint, kind: 'max' | 'min'): ComputeResult {
  const side = nearSide(ctx.frames, [...JOINT_POINTS[joint], ...JOINT_POINTS[of]])
  const ref = seriesOf(ctx.frames, (f) => jointValue(f, of, side))
  const e = extremeOf(ref, kind)
  if (!e) return reasonOf(ref)
  const s = seriesOf(ctx.frames, (f) => jointValue(f, joint, side))
  const v = valueAt(s, e.t)
  if (!v) return reasonOf(s)
  const f = ctx.frames[v.index]
  const uView = viewDelta((kk) => jointValue(f, joint, side, kk), kSide(ctx))
  return [{ value: v.value, u: combine(v.uNoise, uView), uView, quality: pointsQuality(ctx.frames, JOINT_POINTS[joint], [side]), side }]
}

/** Gelenkgröße im Umkehrpunkt der Wiederholung (`rep.turnT`) je Seite, Frontansicht. */
export function jointAtTurnFrontal(ctx: RepContext, joint: Joint): ComputeResult {
  const names = JOINT_POINTS[joint]
  const k = kFront(ctx)
  const out: Measured[] = []
  for (const side of SIDES) {
    const s = seriesOf(ctx.frames, (f) => jointValue(f, joint, side))
    const v = valueAt(s, ctx.rep.turnT)
    if (!v) return reasonOf(s)
    const f = ctx.frames[v.index]
    const uView = viewDelta((kk) => jointValue(f, joint, side, kk), k)
    out.push({ value: v.value, u: combine(v.uNoise, uView), uView, quality: pointsQuality(ctx.frames, names, [side]), side })
  }
  return out
}

/** Bewegungsumfang (max − min) einer Gelenkgröße. */
export function jointRange(ctx: RepContext, joint: Joint, plane: 'sagittal' | 'frontal', both = false): ComputeResult {
  const names = JOINT_POINTS[joint]
  const sides = plane === 'sagittal' || !both ? [nearSide(ctx.frames, names)] : SIDES
  const k = plane === 'sagittal' ? kSide(ctx) : kFront(ctx)
  const out: Measured[] = []
  for (const side of sides) {
    const s = seriesOf(ctx.frames, (f) => jointValue(f, joint, side))
    const hi = extremeOf(s, 'max')
    const lo = extremeOf(s, 'min')
    if (!hi || !lo) return reasonOf(s)
    const uv = viewDelta((kk) => jointValue(ctx.frames[hi.index], joint, side, kk), k) + viewDelta((kk) => jointValue(ctx.frames[lo.index], joint, side, kk), k)
    out.push({ value: hi.value - lo.value, u: combine(hi.uNoise, hi.uRate, lo.uNoise, lo.uRate, uv), uView: uv, quality: pointsQuality(ctx.frames, names, [side]), side })
  }
  return out
}

/** Rumpfneigung je Bild: Mittelpunkte, sonst kameranahe Seite. `k` streckt. */
function trunkValue(s: BiomechSample, side: BodySide, k = 1): number | null {
  if (!Number.isFinite(k)) return null
  let a: Vec2 | null = mid(pt(s, 'hip', 'L'), pt(s, 'hip', 'R'))
  let b: Vec2 | null = mid(pt(s, 'shoulder', 'L'), pt(s, 'shoulder', 'R'))
  if (!a || !b) {
    a = pt(s, 'hip', side)
    b = pt(s, 'shoulder', side)
  }
  if (!a || !b) return null
  if (k === 1) return trunkIncl(s) ?? trunkInclSide(s, side)
  return inclination(a, stretchPt(b, a, k))
}

function shankValue(s: BiomechSample, side: BodySide, k = 1): number | null {
  if (!Number.isFinite(k)) return null
  const a = pt(s, 'ankle', side)
  const b = pt(s, 'knee', side)
  if (!a || !b) return null
  return inclination(a, k === 1 ? b : stretchPt(b, a, k))
}

/** Extremwert einer Segmentneigung (Rumpf, Unterschenkel) gegen die Senkrechte. */
export function inclExtreme(ctx: RepContext, seg: 'trunk' | 'shank', kind: 'max' | 'min'): ComputeResult {
  const names: BioPoint[] = seg === 'trunk' ? ['hip', 'shoulder'] : ['knee', 'ankle']
  const side = nearSide(ctx.frames, names)
  const fn = seg === 'trunk' ? trunkValue : shankValue
  const s = seriesOf(ctx.frames, (f) => fn(f, side))
  const e = extremeOf(s, kind)
  if (!e) return reasonOf(s)
  const uView = viewDelta((kk) => fn(ctx.frames[e.index], side, kk), kSide(ctx))
  return [{ value: e.value, u: combine(e.uNoise, e.uRate, uView), uView, quality: pointsQuality(ctx.frames, names, [side]), side }]
}

/** Spannweite (max − min) der Rumpfneigung in der Wiederholung (Ausholen, Mitschwingen). */
export function trunkRange(ctx: RepContext): ComputeResult {
  const side = nearSide(ctx.frames, ['hip', 'shoulder'])
  const s = seriesOf(ctx.frames, (f) => trunkValue(f, side))
  const hi = extremeOf(s, 'max')
  const lo = extremeOf(s, 'min')
  if (!hi || !lo) return reasonOf(s)
  const k = kSide(ctx)
  const uv = viewDelta((kk) => trunkValue(ctx.frames[hi.index], side, kk), k) + viewDelta((kk) => trunkValue(ctx.frames[lo.index], side, kk), k)
  return [{ value: hi.value - lo.value, u: combine(hi.uNoise, hi.uRate, lo.uNoise, lo.uRate, uv), uView: uv, quality: pointsQuality(ctx.frames, ['hip', 'shoulder'], [side]), side }]
}

/** Tiefe: Hüfte unter Kniehöhe in Rumpflängen (positiv = Hüfte tiefer als Knie), größter Wert. */
export function depth(ctx: RepContext): ComputeResult {
  if (!ctx.scale) return 'other'
  const scale = ctx.scale
  const side = nearSide(ctx.frames, ['hip', 'knee'])
  const s = seriesOf(ctx.frames, (f) => {
    const h = pt(f, 'hip', side)
    const k = pt(f, 'knee', side)
    return h && k ? (h.y - k.y) / scale : null
  })
  const e = extremeOf(s, 'max')
  if (!e) return reasonOf(s)
  // Senkrechte Strecke: von der Gierung nicht verkürzt.
  return [{ value: e.value, u: combine(e.uNoise, e.uRate), uView: 0, quality: pointsQuality(ctx.frames, ['hip', 'knee'], [side]), side }]
}

/**
 * Bezugsebene der kameranahen Seite (R12.19i): Rumpflänge aus Schulter und
 * Hüfte DIESER Seite (0,9-Quantil der Bilder) statt aus den Mittelpunkten.
 *
 * Lagen aus Punkten der kameranahen Seite (Hand, Fuß) liegen um die halbe
 * Schulter- bzw. Beckenbreite näher an der Kamera als die Körpermitte und
 * erscheinen darum um d / (d − z) vergrößert (bei 4 m und 0,1–0,19 m rund
 * 2,5–5 %). Die Rumpflinie derselben Seite liegt in derselben Tiefe wie
 * Schulter und Hüfte, also zwischen Hand- und Fußebene; als Maßstab hebt sie
 * die gemeinsame Vergrößerung auf. Ohne Perspektive (parallele Kamera, reine
 * Seitenansicht) ist sie so lang wie die Rumpflinie der Mitte.
 * Annahme: Hand und Fuß liegen etwa in der Tiefe von Schulter und Hüfte
 * (Langhantel, Griff außerhalb der Beine). Restfehler: docs/r12/biomechanik.md § 8.
 */
export function nearSideScale(ctx: RepContext, side: BodySide): number | null {
  const ls: number[] = []
  for (const f of ctx.frames) {
    const sh = pt(f, 'shoulder', side)
    const h = pt(f, 'hip', side)
    if (sh && h) ls.push(Math.hypot(sh.x - h.x, sh.y - h.y))
  }
  if (ls.length < Math.max(3, ctx.frames.length / 2)) return ctx.scale
  const v = quantile(ls, 0.9)
  return v > 0 ? v : ctx.scale
}

/** Waagerechter Weg eines Punkts (max − min) in Rumpflängen, kameranahe Seite. `near`: Maßstab der kameranahen Seite. */
export function horizontalPath(ctx: RepContext, name: BioPoint, near = false): ComputeResult {
  if (!ctx.scale) return 'other'
  const side = nearSide(ctx.frames, [name])
  const scale = (near ? nearSideScale(ctx, side) : ctx.scale) as number
  const s = seriesOf(ctx.frames, (f) => {
    const p = pt(f, name, side)
    return p ? p.x / scale : null
  })
  const hi = extremeOf(s, 'max')
  const lo = extremeOf(s, 'min')
  if (!hi || !lo) return reasonOf(s)
  const v = hi.value - lo.value
  const k = kSide(ctx)
  const uView = Number.isFinite(k) ? v * (k - 1) : Infinity
  return [{ value: v, u: combine(hi.uNoise, hi.uRate, lo.uNoise, lo.uRate, uView), uView, quality: pointsQuality(ctx.frames, [name], [side]), side }]
}

/** Mittelfuß: Mitte Ferse–Fußspitze, sonst Knöchel. */
function midFoot(s: BiomechSample, side: BodySide): P | Vec2 | null {
  const m = mid(pt(s, 'heel', side), pt(s, 'footIndex', side))
  return m ?? pt(s, 'ankle', side)
}

/** Größter waagerechter Abstand Hand ↔ Mittelfuß in Rumpflängen (Hantel ↔ Körper, soweit erkennbar). */
export function handFootMax(ctx: RepContext): ComputeResult {
  if (!ctx.scale) return 'other'
  const side = nearSide(ctx.frames, ['wrist', 'ankle'])
  // Bezugsebene der kameranahen Seite (R12.19i, s. `nearSideScale`).
  const scale = nearSideScale(ctx, side) as number
  const s = seriesOf(ctx.frames, (f) => {
    const w = pt(f, 'wrist', side)
    const m = midFoot(f, side)
    return w && m ? Math.abs(w.x - m.x) / scale : null
  })
  const e = extremeOf(s, 'max')
  if (!e) return reasonOf(s)
  const k = kSide(ctx)
  const uView = Number.isFinite(k) ? e.value * (k - 1) : Infinity
  return [{ value: e.value, u: combine(e.uNoise, e.uRate, uView), uView, quality: pointsQuality(ctx.frames, ['wrist', 'ankle'], [side]), side }]
}

/** Handhöhe über der Schulter in Rumpflängen (positiv = Hand höher), größter Wert. */
export function wristOverShoulderMax(ctx: RepContext): ComputeResult {
  if (!ctx.scale) return 'other'
  const scale = ctx.scale
  const side = nearSide(ctx.frames, ['wrist', 'shoulder'])
  const s = seriesOf(ctx.frames, (f) => {
    const w = pt(f, 'wrist', side)
    const sh = pt(f, 'shoulder', side)
    return w && sh ? (sh.y - w.y) / scale : null
  })
  const e = extremeOf(s, 'max')
  if (!e) return reasonOf(s)
  return [{ value: e.value, u: combine(e.uNoise, e.uRate), uView: 0, quality: pointsQuality(ctx.frames, ['wrist', 'shoulder'], [side]), side }]
}

/** Fersenanhebung: größter Anstieg der Ferse gegenüber Beginn der Wiederholung, Rumpflängen. */
export function heelRise(ctx: RepContext): ComputeResult {
  if (!ctx.scale) return 'other'
  const scale = ctx.scale
  const side = nearSide(ctx.frames, ['heel'])
  const s = seriesOf(ctx.frames, (f) => {
    const h = pt(f, 'heel', side)
    return h ? h.y / scale : null
  })
  const lo = extremeOf(s, 'min')
  if (!lo) return reasonOf(s)
  const first = s.y.filter((v): v is number => v != null).slice(0, 3)
  const base = first.reduce((a, b) => a + b, 0) / first.length
  const sigma = noiseSd(s) ?? 0
  return [{ value: Math.max(0, base - lo.value), u: combine(lo.uNoise, lo.uRate, (2.5 * sigma) / Math.sqrt(first.length)), uView: 0, quality: pointsQuality(ctx.frames, ['heel'], [side]), side }]
}

/** Abweichung der Körperlinie Schulter–Hüfte–Knöchel von der Geraden (Grad), positiv: Hüfte zum Boden hin. */
function bodyLineValue(s: BiomechSample, side: BodySide, k = 1): number | null {
  if (!Number.isFinite(k)) return null
  const S0 = pt(s, 'shoulder', side)
  const H = pt(s, 'hip', side)
  const A0 = pt(s, 'ankle', side)
  if (!S0 || !H || !A0) return null
  const S = k === 1 ? S0 : stretchPt(S0, H, k)
  const A = k === 1 ? A0 : stretchPt(A0, H, k)
  const ang = jointAngle2(S, H, A)
  if (ang == null) return null
  const line = { x: A.x - S.x, y: A.y - S.y }
  const n = Math.hypot(line.x, line.y)
  if (n === 0) return null
  // Normale der Linie, die nach unten (Bild-y wächst) zeigt.
  let nx = -line.y / n
  let ny = line.x / n
  if (ny < 0) {
    nx = -nx
    ny = -ny
  }
  const below = (H.x - S.x) * nx + (H.y - S.y) * ny
  return below >= 0 ? 180 - ang : -(180 - ang)
}

export function bodyLine(ctx: RepContext): ComputeResult {
  const names: BioPoint[] = ['shoulder', 'hip', 'ankle']
  const side = nearSide(ctx.frames, names)
  const s = seriesOf(ctx.frames, (f) => bodyLineValue(f, side))
  const e = extremeOf(s, 'absMax')
  if (!e) return reasonOf(s)
  const uView = viewDelta((kk) => bodyLineValue(ctx.frames[e.index], side, kk), kSide(ctx))
  return [{ value: e.value, u: combine(e.uNoise, e.uRate, uView), uView, quality: pointsQuality(ctx.frames, names, [side]), side }]
}

// --- Frontansicht ---------------------------------------------------------------------------

/** Bild am nächsten zum Umkehrpunkt (Tiefpunkt der Kniebeuge, oberer Punkt beim Drücken). */
const turnT = (ctx: RepContext) => ctx.rep.turnT

/** Ansichtsfehler einer frontalen Winkelgröße bei gebeugtem Bein: Vor-/Rücklage der Knie erscheint seitlich (sin ψ). */
function fppaContamination(ctx: RepContext, f: BiomechSample, side: BodySide): number {
  const psi = (ctx.yawFront * Math.PI) / 180
  if (psi <= 0) return 0
  const H = pt(f, 'hip', side)
  const K = pt(f, 'knee', side)
  const A = pt(f, 'ankle', side)
  if (!H || !K || !A) return 0
  // Volle Oberschenkellänge im Bild: 0,9-Quantil der Wiederholung (aufrecht = unverkürzt).
  const lens = ctx.frames
    .map((s) => {
      const h = pt(s, 'hip', side)
      const k = pt(s, 'knee', side)
      return h && k ? Math.hypot(h.x - k.x, h.y - k.y) : null
    })
    .filter((v): v is number => v != null)
    .sort((a, b) => a - b)
  const full = lens[Math.floor(0.9 * (lens.length - 1))] ?? 0
  const a = Math.hypot(H.x - K.x, H.y - K.y)
  const b = Math.hypot(A.x - K.x, A.y - K.y)
  if (a <= 0 || b <= 0) return Infinity
  const forward = Math.sqrt(Math.max(0, full * full - a * a))
  const d = Math.sin(psi) * forward
  return ((Math.atan(d / a) + Math.atan(d / b)) * 180) / Math.PI
}

function fppaValue(s: BiomechSample, side: BodySide, k = 1): number | null {
  if (!Number.isFinite(k)) return null
  if (k === 1) return kneeFppa(s, side)
  const K = pt(s, 'knee', side)
  if (!K) return null
  const st = (p: P | null): P | null => (p ? { ...p, ...stretchPt(p, K, k) } : null)
  const ankle: [P | null, P | null] = side === 'L' ? [st(s.p.ankle[0]), s.p.ankle[1]] : [s.p.ankle[0], st(s.p.ankle[1])]
  const copy: BiomechSample = { ...s, p: { ...s.p, hip: [st(s.p.hip[0]), st(s.p.hip[1])], ankle } }
  return kneeFppa(copy, side)
}

/**
 * Mindestanteil der vollen Oberschenkellänge im Bild für den frontalen
 * Projektionswinkel (cos 60°). Darunter zeigt der Oberschenkel so weit zur
 * Kamera, dass der Winkel im Bild von wenigen Bildpunkten abhängt und kein
 * Projektionswinkel mehr im Sinn von Munro 2012 ist (dort einbeinige
 * Kniebeuge und Landung). Annahme dieses Pakets, ungeprüft.
 */
export const MIN_THIGH_IN_IMAGE = 0.5

/** Anteil der vollen Oberschenkellänge (0,9-Quantil der Wiederholung) im Bild f. */
function thighShare(ctx: RepContext, f: BiomechSample, side: BodySide): number | null {
  const len = (s: BiomechSample) => {
    const h = pt(s, 'hip', side)
    const k = pt(s, 'knee', side)
    return h && k ? Math.hypot(h.x - k.x, h.y - k.y) : null
  }
  const lens = ctx.frames.map(len).filter((v): v is number => v != null).sort((a, b) => a - b)
  const full = lens[Math.floor(0.9 * (lens.length - 1))]
  const a = len(f)
  return full && a != null ? a / full : null
}

/** Frontaler Projektionswinkel des Knies je Seite im Umkehrpunkt. */
export function kneeFppaAtTurn(ctx: RepContext): ComputeResult {
  const names: BioPoint[] = ['hip', 'knee', 'ankle']
  const out: Measured[] = []
  for (const side of SIDES) {
    const s = seriesOf(ctx.frames, (f) => kneeFppa(f, side))
    const v = valueAt(s, turnT(ctx))
    if (!v) return reasonOf(s)
    const f = ctx.frames[v.index]
    const share = thighShare(ctx, f, side)
    if (share == null || share < MIN_THIGH_IN_IMAGE) return 'view'
    const uView = combine(viewDelta((kk) => fppaValue(f, side, kk), kFront(ctx)), fppaContamination(ctx, f, side))
    out.push({ value: v.value, u: combine(v.uNoise, uView), uView, quality: pointsQuality(ctx.frames, [...names], ['L', 'R']), side })
  }
  return out
}

/**
 * Kniebreite im Umkehrpunkt: waagerechter Abstand der Knie / waagerechter
 * Abstand der Hüften (Bild, Frontansicht; Noyes 2005). Eine gemeinsame
 * seitliche Verschiebung beider Knie (Oberschenkel zeigen zur Kamera, Kamera
 * leicht gedreht) und die Verkürzung cos ψ wirken auf Zähler und Nenner
 * gleich — darum robuster als der Projektionswinkel bei tiefer Beuge.
 * Ansichtsfehler: nur der UNTERSCHIED der Vorlage beider Oberschenkel (sin ψ).
 */
function kneeSepValue(s: BiomechSample): number | null {
  const kl = pt(s, 'knee', 'L')
  const kr = pt(s, 'knee', 'R')
  const hl = pt(s, 'hip', 'L')
  const hr = pt(s, 'hip', 'R')
  if (!kl || !kr || !hl || !hr) return null
  const hip = Math.abs(hr.x - hl.x)
  return hip > 1e-6 ? Math.abs(kr.x - kl.x) / hip : null
}

export function kneeSeparationAtTurn(ctx: RepContext): ComputeResult {
  const s = seriesOf(ctx.frames, kneeSepValue)
  const v = valueAt(s, turnT(ctx))
  if (!v) return reasonOf(s)
  const f = ctx.frames[v.index]
  const hl = pt(f, 'hip', 'L')
  const hr = pt(f, 'hip', 'R')
  const hip = hl && hr ? Math.abs(hr.x - hl.x) : 0
  const fwd = (side: BodySide) => {
    const H = pt(f, 'hip', side)
    const K = pt(f, 'knee', side)
    if (!H || !K) return 0
    const lens = ctx.frames
      .map((q) => {
        const h = pt(q, 'hip', side)
        const k = pt(q, 'knee', side)
        return h && k ? Math.hypot(h.x - k.x, h.y - k.y) : null
      })
      .filter((x): x is number => x != null)
      .sort((a, b) => a - b)
    const full = lens[Math.floor(0.9 * (lens.length - 1))] ?? 0
    const a = Math.hypot(H.x - K.x, H.y - K.y)
    return Math.sqrt(Math.max(0, full * full - a * a))
  }
  const psi = (ctx.yawFront * Math.PI) / 180
  const uView = hip > 0 ? (Math.sin(psi) * Math.abs(fwd('L') - fwd('R'))) / hip : Infinity
  return [{ value: v.value, u: combine(v.uNoise, uView), uView, quality: pointsQuality(ctx.frames, ['hip', 'knee'], ['L', 'R']) }]
}

/** Unterschied rechts − links aus einem Baustein mit zwei Seiten. */
export function sideDifference(r: ComputeResult): ComputeResult {
  if (typeof r === 'string') return r
  const L = r.find((m) => m.side === 'L')
  const R = r.find((m) => m.side === 'R')
  if (!L || !R) return 'occluded'
  return [{ value: R.value - L.value, u: combine(L.u, R.u), uView: combine(L.uView, R.uView), quality: Math.min(L.quality, R.quality) }]
}

/** Neigung einer Querlinie (Hüfte, Schulter) im Umkehrpunkt; positiv: rechte Seite höher. */
export function lineTiltAtTurn(ctx: RepContext, name: BioPoint): ComputeResult {
  const s = seriesOf(ctx.frames, (f) => lineTilt(f, name))
  const v = valueAt(s, turnT(ctx))
  if (!v) return reasonOf(s)
  const f = ctx.frames[v.index]
  const tiltK = (kk: number) => {
    if (!Number.isFinite(kk)) return null
    const L = pt(f, name, 'L')
    const R = pt(f, name, 'R')
    if (!L || !R) return null
    return (Math.atan2(L.y - R.y, Math.abs(R.x - L.x) * kk) * 180) / Math.PI
  }
  const uView = viewDelta(tiltK, kFront(ctx))
  return [{ value: v.value, u: combine(v.uNoise, uView), uView, quality: pointsQuality(ctx.frames, [name], ['L', 'R']) }]
}

/** Seitliche Verschiebung der Hüftmitte vom Beginn zum Umkehrpunkt in Rumpflängen, positiv: nach rechts. */
export function hipShift(ctx: RepContext): ComputeResult {
  if (!ctx.scale) return 'other'
  const scale = ctx.scale
  const s = seriesOf(ctx.frames, (f) => hipLateral(f, scale))
  const at = valueAt(s, turnT(ctx))
  const start = valueAt(s, ctx.rep.startT)
  if (!at || !start) return reasonOf(s)
  const v = at.value - start.value
  const k = kFront(ctx)
  const uView = Number.isFinite(k) ? Math.abs(v) * (k - 1) + Math.sin((ctx.yawFront * Math.PI) / 180) * SAGITTAL_TRAVEL : Infinity
  return [{ value: v, u: combine(at.uNoise, start.uNoise, uView), uView, quality: pointsQuality(ctx.frames, ['hip', 'ankle'], ['L', 'R']) }]
}

/** Seitliche Rumpfneigung gegen die Bildsenkrechte (Frontansicht), positiv: zur rechten Körperseite. */
function trunkLateralValue(s: BiomechSample, k = 1): number | null {
  if (!Number.isFinite(k)) return null
  const lh = pt(s, 'hip', 'L')
  const rh = pt(s, 'hip', 'R')
  const sm = mid(pt(s, 'shoulder', 'L'), pt(s, 'shoulder', 'R'))
  if (!lh || !rh || !sm || rh.x === lh.x) return null
  const hm = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 }
  const right = Math.sign(rh.x - lh.x)
  return (Math.atan2((sm.x - hm.x) * k * right, hm.y - sm.y) * 180) / Math.PI
}

export function trunkLateral(ctx: RepContext): ComputeResult {
  const s = seriesOf(ctx.frames, (f) => trunkLateralValue(f))
  const e = extremeOf(s, 'absMax')
  if (!e) return reasonOf(s)
  const uView = viewDelta((kk) => trunkLateralValue(ctx.frames[e.index], kk), kFront(ctx))
  return [{ value: e.value, u: combine(e.uNoise, e.uRate, uView), uView, quality: pointsQuality(ctx.frames, ['hip', 'shoulder'], ['L', 'R']) }]
}

/** Höhenunterschied der Hände im Umkehrpunkt in Rumpflängen, positiv: rechte Hand höher. */
export function wristHeightDiffAtTurn(ctx: RepContext): ComputeResult {
  if (!ctx.scale) return 'other'
  const scale = ctx.scale
  const s = seriesOf(ctx.frames, (f) => {
    const l = pt(f, 'wrist', 'L')
    const r = pt(f, 'wrist', 'R')
    return l && r ? (l.y - r.y) / scale : null
  })
  const v = valueAt(s, turnT(ctx))
  if (!v) return reasonOf(s)
  return [{ value: v.value, u: v.uNoise, uView: 0, quality: pointsQuality(ctx.frames, ['wrist'], ['L', 'R']) }]
}

// --- Zeitlicher Verlauf ----------------------------------------------------------------------

/** Konzentrischer Weg der Wiederholung (Zeitraum); null ohne Richtung. */
function concentricWindow(rep: Rep): { a: number; b: number } | null {
  const ph = rep.phases.find((p) => p.kind === 'concentric')
  return ph ? { a: ph.startT, b: ph.endT } : null
}

interface Progress {
  t: number[]
  y: number[]
  sigma: number
  range: number
}

/** Streckverlauf eines Gelenks im konzentrischen Weg: geglättete Beugung, Spannweite, Rauschen. */
function extensionTrack(ctx: RepContext, joint: Joint, side: BodySide, w: { a: number; b: number }): Progress | null {
  const fr = framesIn(ctx.frames, w.a, w.b)
  const s = seriesOf(fr, (f) => jointValue(f, joint, side))
  if (shortfall(s)) return null
  const sigma = noiseSd(s)
  if (sigma == null) return null
  const sm = smoothSeries(s)
  const t: number[] = []
  const y: number[] = []
  sm.y.forEach((v, i) => {
    if (v != null) {
      t.push(sm.t[i])
      y.push(v)
    }
  })
  const range = y[0] - y[y.length - 1]
  return { t, y, sigma: sigma * 0.7, range }
}

/** Zeitpunkt, an dem ein Anteil `p` der Streckung erreicht ist (linear interpoliert), mit Steigung (°/s). */
function crossing(tr: Progress, p: number): { t: number; slope: number } | null {
  if (tr.range <= 0) return null
  const goal = tr.y[0] - p * tr.range
  for (let i = 1; i < tr.y.length; i++) {
    if (tr.y[i] <= goal) {
      const dy = tr.y[i] - tr.y[i - 1]
      const dt = tr.t[i] - tr.t[i - 1]
      const u = dy === 0 ? 0 : (goal - tr.y[i - 1]) / dy
      return { t: tr.t[i - 1] + u * dt, slope: dt > 0 ? Math.abs(dy / dt) : 0 }
    }
  }
  return null
}

function progressAt(tr: Progress, t: number): number {
  let i = 1
  while (i < tr.t.length && tr.t[i] < t) i++
  if (i >= tr.t.length) return 1
  const u = (t - tr.t[i - 1]) / Math.max(1e-9, tr.t[i] - tr.t[i - 1])
  const y = tr.y[i - 1] + u * (tr.y[i] - tr.y[i - 1])
  return (tr.y[0] - y) / tr.range
}

/** Mindestspannweite (Grad) einer Streckung, damit Verhältnisse und Zeitpunkte etwas bedeuten. */
export const MIN_EXTENSION_DEG = 15

/**
 * Gleichzeitigkeit der Streckung: Anteil der Hüftstreckung, wenn das Knie
 * die Hälfte seiner Streckung erreicht hat (0,5 = gleichzeitig, > 0,5 Hüfte
 * voraus, < 0,5 Knie voraus). Konzentrischer Weg.
 */
export function extensionSync(ctx: RepContext): ComputeResult {
  const w = concentricWindow(ctx.rep)
  if (!w) return 'other'
  const side = nearSide(ctx.frames, ['shoulder', 'hip', 'knee', 'ankle'])
  const K = extensionTrack(ctx, 'knee', side, w)
  const H = extensionTrack(ctx, 'hip', side, w)
  if (!K || !H) return 'fewFrames'
  if (K.range < MIN_EXTENSION_DEG || H.range < MIN_EXTENSION_DEG) return 'other'
  const c = crossing(K, 0.5)
  if (!c) return 'other'
  const v = progressAt(H, c.t)
  const eps = 0.02
  const dpdt = (progressAt(H, c.t + eps) - progressAt(H, c.t - eps)) / (2 * eps)
  const sigmaT = c.slope > 0 ? K.sigma / c.slope : Infinity
  const u = combine((2.5 * H.sigma) / H.range, 2.5 * dpdt * sigmaT, (dpdt * ctx.dt) / 2)
  return [{ value: v, u, uView: 0, quality: pointsQuality(ctx.frames, ['shoulder', 'hip', 'knee', 'ankle'], [side]), side }]
}

/** Anteil der Hüftstreckung an der Gelenkstreckung in der ersten Hälfte (Zeit) des konzentrischen Wegs. */
export function hipShareEarly(ctx: RepContext): ComputeResult {
  const w = concentricWindow(ctx.rep)
  if (!w) return 'other'
  const side = nearSide(ctx.frames, ['shoulder', 'hip', 'knee', 'ankle'])
  const half = { a: w.a, b: w.a + (w.b - w.a) / 2 }
  const K = extensionTrack(ctx, 'knee', side, half)
  const H = extensionTrack(ctx, 'hip', side, half)
  if (!K || !H) return 'fewFrames'
  const a = Math.max(0, H.range)
  const b = Math.max(0, K.range)
  if (a + b < MIN_EXTENSION_DEG) return 'other'
  const share = a / (a + b)
  const u = (2.5 * Math.SQRT2 * Math.hypot(b * H.sigma, a * K.sigma)) / ((a + b) * (a + b))
  return [{ value: share, u, uView: 0, quality: pointsQuality(ctx.frames, ['shoulder', 'hip', 'knee', 'ankle'], [side]), side }]
}

/** Zeitversatz des Streckbeginns Hüfte − Knie (s) im konzentrischen Weg; negativ: Hüfte zuerst. */
export function onsetLag(ctx: RepContext): ComputeResult {
  const w = concentricWindow(ctx.rep)
  if (!w) return 'other'
  const side = nearSide(ctx.frames, ['shoulder', 'hip', 'knee', 'ankle'])
  const K = extensionTrack(ctx, 'knee', side, w)
  const H = extensionTrack(ctx, 'hip', side, w)
  if (!K || !H) return 'fewFrames'
  if (K.range < MIN_EXTENSION_DEG || H.range < MIN_EXTENSION_DEG) return 'other'
  const ck = crossing(K, 0.1)
  const ch = crossing(H, 0.1)
  if (!ck || !ch) return 'other'
  const tk = ck.slope > 0 ? (2.5 * K.sigma) / ck.slope : Infinity
  const th = ch.slope > 0 ? (2.5 * H.sigma) / ch.slope : Infinity
  return [{ value: ch.t - ck.t, u: combine(tk, th, ctx.dt), uView: 0, quality: pointsQuality(ctx.frames, ['shoulder', 'hip', 'knee', 'ankle'], [side]), side }]
}

/** Verhältnis größte Knie- zu größter Hüftbeugung (Muster Beugen ↔ Hüftscharnier). */
export function kneeHipRatio(ctx: RepContext): ComputeResult {
  const k = jointExtreme(ctx, 'knee', 'max', 'sagittal')
  const h = jointExtreme(ctx, 'hip', 'max', 'sagittal')
  if (typeof k === 'string') return k
  if (typeof h === 'string') return h
  const K = k[0]
  const H = h[0]
  if (H.value < MIN_EXTENSION_DEG) return 'other'
  const r = K.value / H.value
  const rel = (m: Measured, x: number) => (x > 0 ? m.u / x : Infinity)
  const relV = (m: Measured, x: number) => (x > 0 ? m.uView / x : Infinity)
  return [{ value: r, u: Math.abs(r) * combine(rel(K, Math.max(1, K.value)), rel(H, H.value)), uView: Math.abs(r) * combine(relV(K, Math.max(1, K.value)), relV(H, H.value)), quality: Math.min(K.quality, H.quality), side: K.side }]
}

/** Dauer im Umkehrpunkt (s): Zeit, in der die zählende Gelenkgröße nahe ihrem Umkehrwert bleibt. */
export function turnHold(ctx: RepContext): ComputeResult {
  const joint = (['knee', 'hip', 'elbow', 'shoulder'] as const).find((j) => j === ctx.count)
  if (!joint) return 'other'
  const side = nearSide(ctx.frames, JOINT_POINTS[joint])
  const s = seriesOf(ctx.frames, (f) => jointValue(f, joint, side))
  const hi = extremeOf(s, 'max')
  const lo = extremeOf(s, 'min')
  if (!hi || !lo) return reasonOf(s)
  const range = hi.value - lo.value
  if (range < MIN_EXTENSION_DEG) return 'other'
  // Umkehrpunkt: der Extremwert, der näher an rep.turnT liegt.
  const e = Math.abs(hi.t - ctx.rep.turnT) <= Math.abs(lo.t - ctx.rep.turnT) ? hi : lo
  const thr = Math.max(0.05 * range, 2.5 * 0.7 * hi.sigma)
  const sm = smoothSeries(s)
  let a = e.index
  let b = e.index
  while (a - 1 >= 0 && (sm.y[a - 1] == null || Math.abs((sm.y[a - 1] as number) - e.value) <= thr)) a--
  while (b + 1 < sm.y.length && (sm.y[b + 1] == null || Math.abs((sm.y[b + 1] as number) - e.value) <= thr)) b++
  return [{ value: sm.t[b] - sm.t[a], u: timeU(ctx.dt), uView: 0, quality: pointsQuality(ctx.frames, JOINT_POINTS[joint], [side]), side }]
}

/** Dauer des exzentrischen bzw. konzentrischen Wegs (aus dem Zähler) oder der ganzen Wiederholung. */
export function duration(ctx: RepContext, which: 'eccentric' | 'concentric' | 'rep'): ComputeResult {
  if (!ctx.rep.timed) return 'occluded'
  const v = which === 'rep' ? ctx.rep.endT - ctx.rep.startT : which === 'eccentric' ? ctx.rep.eccentricS : ctx.rep.concentricS
  if (v == null) return 'other'
  return [{ value: v, u: timeU(ctx.dt), uView: 0, quality: 1 }]
}

/** Bewegungsumfang der zählenden Gelenkgröße der Regel (Knie, Hüfte, Ellbogen, Schulter, Rumpf). */
export function countRange(ctx: RepContext): ComputeResult {
  if (ctx.count === 'trunk') {
    const side = nearSide(ctx.frames, ['hip', 'shoulder'])
    const s = seriesOf(ctx.frames, (f) => trunkValue(f, side))
    const hi = extremeOf(s, 'max')
    const lo = extremeOf(s, 'min')
    if (!hi || !lo) return reasonOf(s)
    const k = kSide(ctx)
    const uv = viewDelta((kk) => trunkValue(ctx.frames[hi.index], side, kk), k) + viewDelta((kk) => trunkValue(ctx.frames[lo.index], side, kk), k)
    return [{ value: hi.value - lo.value, u: combine(hi.uNoise, hi.uRate, lo.uNoise, lo.uRate, uv), uView: uv, quality: pointsQuality(ctx.frames, ['hip', 'shoulder'], [side]), side }]
  }
  const joint = (['knee', 'hip', 'elbow', 'shoulder'] as const).find((j) => j === ctx.count)
  if (!joint) return 'other'
  return jointRange(ctx, joint, ctx.view === 'front' ? 'frontal' : 'sagittal')
}
