/**
 * Künstliche Bewegungen mit bekannter Wahrheit für die Biomechanik (R12.6)
 * und die Kalibrierung (R12.7).
 *
 * Baut auf der Figur von R12.2 auf (`motionModelsSynth.ts`: Körperbauten,
 * Posen, Verankerung) und ergänzt — nur hier, ohne die Datei zu ändern —
 * Fersen- und Fußpunkte, Abwandlungen (Knie zur Mitte, Hüftverschiebung,
 * Fersenanhebung), Bildfüllung (Abstand) und die WAHRHEIT jedes Bildes:
 * Winkel in der anatomischen Ebene der 3D-Figur (Sagittalebene x/y,
 * Frontalebene z/y), also das, was eine ideale Kamera senkrecht zur Ebene
 * ohne Perspektive sähe.
 *
 * KEINE MESSDATEN: Die Bewegungen sind plausible Abläufe, keine vermessenen
 * Aufnahmen; die Prüfung belegt Formeln und Logik (Entwicklungsstufe 3),
 * nicht die Genauigkeit an echten Aufnahmen.
 *
 * Koordinaten der Figur: x vorwärts, y oben, z links (Meter).
 */
import { CAMERA_EXERCISE_BY_ID, type CameraExercise } from '../src/data/cameraExercises'
import type { CounterState, Landmark, Rep } from '../src/domain/repCounter'
import { finishSession, mainCounter, startSession, stepSession } from '../src/domain/motionSession'
import { collectNewReps, finishFrontReps, pushBiomechFrame, startBiomech, startFrontReps, stepFrontReps, type CalibrationRecordV1, type RepFeatures } from '../src/domain/biomech'
import { BODIES, MOVES, place, rng, type Camera, type Movement, type Proportions } from './motionModelsSynth'

type P3 = { x: number; y: number; z: number }
const deg = (r: number) => (r * 180) / Math.PI
const rad = (d: number) => (d * Math.PI) / 180

export { BODIES, MOVES }
export type BodyName = keyof typeof BODIES

/** Abwandlungen je Fortschritt u (0 = Ausgangsstellung, 1 = Umkehrpunkt); Meter. */
export interface Mods {
  /** Knie zur Körpermitte [links, rechts] im Umkehrpunkt (wächst mit u). */
  kneeIn?: [number, number]
  /** Oberkörper seitlich nach rechts im Umkehrpunkt (wächst mit u). */
  hipShift?: number
  /** Ferse heben im Umkehrpunkt (wächst mit u). */
  heelLift?: number
}

export type JointName = 'nose' | 'shoulder0' | 'shoulder1' | 'elbow0' | 'elbow1' | 'wrist0' | 'wrist1' | 'hip0' | 'hip1' | 'knee0' | 'knee1' | 'ankle0' | 'ankle1' | 'heel0' | 'heel1' | 'toe0' | 'toe1'

const INDEX: Record<JointName, number> = {
  nose: 0,
  shoulder0: 11,
  shoulder1: 12,
  elbow0: 13,
  elbow1: 14,
  wrist0: 15,
  wrist1: 16,
  hip0: 23,
  hip1: 24,
  knee0: 25,
  knee1: 26,
  ankle0: 27,
  ankle1: 28,
  heel0: 29,
  heel1: 30,
  toe0: 31,
  toe1: 32,
}

/** Gelenke im Raum mit Füßen und Abwandlungen. */
export function joints(m: Movement, b: Proportions, u: number, mods: Mods = {}): Record<JointName, P3> {
  const j0 = place(m, u, b) as Record<string, P3>
  // Am Boden verankert: Füße bleiben auch waagerecht stehen (die Figur von R12.2 hält nur die Höhe fest).
  const a = m.anchor
  const dx = a.kind === 'feet' ? -(j0.ankle0.x + j0.ankle1.x) / 2 : a.kind === 'foot' ? -(a.side === 0 ? j0.ankle0.x : j0.ankle1.x) : 0
  const j: Record<string, P3> = {}
  for (const [k, q] of Object.entries(j0)) j[k] = { ...q, x: q.x + dx }
  const out = { ...j } as Record<JointName, P3>
  for (const i of [0, 1] as const) {
    const ank = j[`ankle${i}`]
    out[`heel${i}` as JointName] = { x: ank.x - 0.06, y: ank.y - 0.05 + (mods.heelLift ?? 0) * u, z: ank.z }
    out[`toe${i}` as JointName] = { x: ank.x + 0.15, y: ank.y - 0.06, z: ank.z }
  }
  if (mods.kneeIn) {
    // Links liegt bei +z, die Mitte also bei −z; rechts umgekehrt.
    out.knee0 = { ...out.knee0, z: out.knee0.z - mods.kneeIn[0] * u }
    out.knee1 = { ...out.knee1, z: out.knee1.z + mods.kneeIn[1] * u }
  }
  if (mods.hipShift) {
    const dz = -mods.hipShift * u
    for (const k of ['nose', 'shoulder0', 'shoulder1', 'elbow0', 'elbow1', 'wrist0', 'wrist1', 'hip0', 'hip1'] as JointName[]) out[k] = { ...out[k], z: out[k].z + dz }
  }
  return out
}

// --- Wahrheit ------------------------------------------------------------------------------

const ang2 = (a: [number, number], b: [number, number], c: [number, number]) => {
  const u = [a[0] - b[0], a[1] - b[1]]
  const v = [c[0] - b[0], c[1] - b[1]]
  return deg(Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]))))))
}
const sag = (p: P3): [number, number] => [p.x, p.y]
const fro = (p: P3): [number, number] => [p.z, p.y]
const midP = (a: P3, b: P3): P3 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 })

export interface Truth {
  kneeFlex: [number, number]
  hipFlex: [number, number]
  elbowFlex: [number, number]
  shoulder: [number, number]
  trunkIncl: number
  shankIncl: [number, number]
  /** Hüfte unter Kniehöhe in Rumpflängen (> 0: tiefer), je Seite. */
  depth: [number, number]
  /** Frontale Kniewinkel, positiv: Knie zur Mitte. */
  fppa: [number, number]
  elbowFlexFront: [number, number]
  /** Hüftmitte über Knöchelmitte, positiv nach rechts, Rumpflängen. */
  hipLateral: number
  pelvisTilt: number
  /** (rechts − links) Handhöhe in Rumpflängen. */
  wristDiff: number
  bodyLine: number
  heelY: [number, number]
  hipX: [number, number]
  wristX: [number, number]
  /** |Handgelenk − Mittelfuß| waagerecht, Rumpflängen. */
  handFoot: [number, number]
  /** Schulterlinie frontal, positiv: rechte Schulter höher. */
  shoulderTilt: number
  /** Seitliche Rumpfneigung frontal, positiv: zur rechten Seite. */
  trunkLateral: number
  /** Hand über Schulter (Rumpflängen). */
  wristOverShoulder: [number, number]
  kneeSep: number
}

export function truthOf(j: Record<JointName, P3>, b: Proportions): Truth {
  const both = <T>(f: (i: 0 | 1) => T): [T, T] => [f(0), f(1)]
  const sideKey = (n: string, i: 0 | 1) => j[`${n}${i}` as JointName]
  const hm = midP(j.hip0, j.hip1)
  const sm = midP(j.shoulder0, j.shoulder1)
  const am = midP(j.ankle0, j.ankle1)
  const incl = (a: P3, c: P3) => deg(Math.atan2(Math.abs(c.x - a.x), c.y - a.y))
  const fppa = (i: 0 | 1) => {
    const H = fro(sideKey('hip', i))
    const K = fro(sideKey('knee', i))
    const A = fro(sideKey('ankle', i))
    const dev = 180 - ang2(H, K, A)
    // Knie zur Mitte: für links (z > 0) ist die Mitte −z.
    const line = (K[1] - H[1]) / (A[1] - H[1] || 1e-9)
    const zLine = H[0] + (A[0] - H[0]) * line
    const medial = i === 0 ? K[0] < zLine : K[0] > zLine
    return Math.abs(K[0] - zLine) < 1e-9 ? 0 : medial ? dev : -dev
  }
  const bodyLine = () => {
    const s = sag(j.shoulder0)
    const h = sag(j.hip0)
    const a = sag(j.ankle0)
    const dev = 180 - ang2(s, h, a)
    const t = (h[0] - s[0]) / (a[0] - s[0] || 1e-9)
    const yLine = s[1] + (a[1] - s[1]) * t
    return h[1] < yLine ? dev : -dev
  }
  return {
    kneeFlex: both((i) => 180 - ang2(sag(sideKey('hip', i)), sag(sideKey('knee', i)), sag(sideKey('ankle', i)))),
    hipFlex: both((i) => 180 - ang2(sag(sideKey('shoulder', i)), sag(sideKey('hip', i)), sag(sideKey('knee', i)))),
    elbowFlex: both((i) => 180 - ang2(sag(sideKey('shoulder', i)), sag(sideKey('elbow', i)), sag(sideKey('wrist', i)))),
    shoulder: both((i) => ang2(sag(sideKey('hip', i)), sag(sideKey('shoulder', i)), sag(sideKey('elbow', i)))),
    trunkIncl: incl(hm, sm),
    shankIncl: both((i) => incl(sideKey('ankle', i), sideKey('knee', i))),
    depth: both((i) => (sideKey('knee', i).y - sideKey('hip', i).y) / b.torso),
    fppa: both(fppa),
    elbowFlexFront: both((i) => 180 - ang2(fro(sideKey('shoulder', i)), fro(sideKey('elbow', i)), fro(sideKey('wrist', i)))),
    hipLateral: -(hm.z - am.z) / b.torso,
    pelvisTilt: deg(Math.atan2(j.hip1.y - j.hip0.y, Math.abs(j.hip1.z - j.hip0.z))),
    wristDiff: (j.wrist1.y - j.wrist0.y) / b.torso,
    bodyLine: bodyLine(),
    heelY: both((i) => sideKey('heel', i).y / b.torso),
    hipX: both((i) => sideKey('hip', i).x / b.torso),
    wristX: both((i) => sideKey('wrist', i).x / b.torso),
    handFoot: both((i) => Math.abs(sideKey('wrist', i).x - (sideKey('heel', i).x + sideKey('toe', i).x) / 2) / b.torso),
    shoulderTilt: deg(Math.atan2(j.shoulder1.y - j.shoulder0.y, Math.abs(j.shoulder1.z - j.shoulder0.z))),
    trunkLateral: deg(Math.atan2(-(sm.z - hm.z), sm.y - hm.y)),
    wristOverShoulder: both((i) => (sideKey('wrist', i).y - sideKey('shoulder', i).y) / b.torso),
    kneeSep: Math.abs(j.knee0.z - j.knee1.z) / Math.abs(j.hip0.z - j.hip1.z),
  }
}

// --- Kamera ----------------------------------------------------------------------------------

export interface Cam extends Camera {
  /** Anteil der Bildhöhe, den die Figur füllt (Abstand); Standard 0,8. */
  fill?: number
  /** Bildmitte verschieben (Anteil), z. B. um Punkte aus dem Bild zu schieben. */
  offsetX?: number
  /** Kamera längs zur Figur versetzt (m, in Blickrichtung der Figur); die Figur bleibt im Bild mittig (R12.19i). */
  axisX?: number
  /**
   * Tiefe eines Gelenks für die Abbildung ersetzen (Zerlegung der Perspektive, R12.19i):
   * z. B. die Hand in die Tiefe des Knöchels legen. Die Wahrheit bleibt die der Figur.
   */
  depthOf?: (name: JointName, j: Record<JointName, P3>) => number
}

export const SIDE: Cam = { yaw: 0, aspect: 9 / 16, distance: 4, height: 1 }
export const FRONT: Cam = { yaw: 90, aspect: 9 / 16, distance: 4, height: 1 }
export const yawCam = (yaw: number): Cam => ({ ...SIDE, yaw })

/** Abbildung je Fortschritt u: Bildpunkte (33) und Wahrheit. */
export function film(m: Movement, b: Proportions, cam: Cam, mods: Mods = {}, extent?: Movement): (u: number) => { lm: Landmark[]; truth: Truth } {
  const y = rad(cam.yaw)
  const ax = cam.axisX ?? 0
  const proj = (q0: P3) => {
    const q = ax ? { ...q0, x: q0.x - ax } : q0
    const X = q.x * Math.cos(y) - q.z * Math.sin(y)
    const D = q.x * Math.sin(y) + q.z * Math.cos(y)
    const k = Number.isFinite(cam.distance) ? cam.distance / (cam.distance - D) : 1
    return { X: X * k, Y: -(q.y - (cam.height ?? 1)) * k, D }
  }
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  const ref = extent ?? m
  const at = (k: JointName, j: Record<JointName, P3>): P3 => (cam.depthOf ? { ...j[k], z: cam.depthOf(k, j) } : j[k])
  for (let i = 0; i <= 20; i++) {
    const j = joints(ref, b, i / 20, mods)
    for (const k of Object.keys(j) as JointName[]) {
      const p = proj(at(k, j))
      x0 = Math.min(x0, p.X)
      x1 = Math.max(x1, p.X)
      y0 = Math.min(y0, p.Y - (k === 'nose' ? 0.12 : 0))
      y1 = Math.max(y1, p.Y)
    }
  }
  const fill = cam.fill ?? 0.8
  const scale = Math.min(fill / (y1 - y0), (fill * cam.aspect) / (x1 - x0))
  const cx = (x0 + x1) / 2
  const cy = (y0 + y1) / 2
  const far = (D: number, mid: number) => (Math.abs(Math.cos(y)) > 0.7 && D < mid ? 0.8 : 0.97)
  return (u) => {
    const j = joints(m, b, u, mods)
    const mid = proj({ x: ax, y: 0, z: 0 }).D
    const nose = proj(j.nose)
    const lm: Landmark[] = []
    for (let i = 0; i < 33; i++) lm.push({ x: 0.5 + ((nose.X - cx) * scale) / cam.aspect + (cam.offsetX ?? 0), y: 0.5 + (nose.Y - cy) * scale, visibility: 0.97 })
    for (const k of Object.keys(INDEX) as JointName[]) {
      const p = proj(at(k, j))
      lm[INDEX[k]] = { x: 0.5 + ((p.X - cx) * scale) / cam.aspect + (cam.offsetX ?? 0), y: 0.5 + (p.Y - cy) * scale, visibility: k === 'nose' ? 0.97 : far(p.D, mid) }
    }
    return { lm, truth: truthOf(j, b) }
  }
}

// --- Aufnahme --------------------------------------------------------------------------------

export interface Take {
  fps: number
  t1: number
  t2: number
  holdTurn?: number
  /** Rauschen je Punkt (Bildanteil, gleichverteilt ± noise/2). */
  noise: number
  jitter?: number
  seed: number
  /** Sichtbarkeit aller Punkte überschreiben. */
  visibility?: number
  /** Bild verändern oder verwerfen (null = nicht erkannt). */
  edit?: (lm: Landmark[], rep: number, u: number) => Landmark[] | null
}

export const TAKE: Take = { fps: 30, t1: 1, t2: 1, noise: 0.003, seed: 7 }

export interface Frame {
  t: number
  lm: Landmark[] | null
  rep: number
  u: number
  truth: Truth
}

/** Bildfolge: Ruhe, n Wiederholungen (je eigene Abbildung möglich), Ruhe. */
export function record(gen: (rep: number) => (u: number) => { lm: Landmark[]; truth: Truth }, n: number, take: Take): Frame[] {
  const r = rng(take.seed)
  const out: Frame[] = []
  let t = 0
  const push = (u: number, rep: number) => {
    const g = gen(Math.max(0, Math.min(n - 1, rep)))(u)
    let lm: Landmark[] | null = g.lm.map((p) => ({ ...p, x: p.x + r() * take.noise, y: p.y + r() * take.noise, ...(take.visibility != null ? { visibility: take.visibility } : {}) }))
    if (take.edit) lm = take.edit(lm, rep, u)
    out.push({ t, lm, rep, u, truth: g.truth })
    t += (1 / take.fps) * (1 + 2 * (take.jitter ?? 0) * r())
  }
  const hold = (d: number, u: number, rep: number) => {
    const end = t + d
    while (t < end) push(u, rep)
  }
  hold(0.7, 0, 0)
  for (let i = 0; i < n; i++) {
    let s0 = t
    while (t < s0 + take.t1) push((1 - Math.cos((Math.PI * (t - s0)) / take.t1)) / 2, i)
    hold(take.holdTurn ?? 0, 1, i)
    s0 = t
    while (t < s0 + take.t2) push((1 + Math.cos((Math.PI * (t - s0)) / take.t2)) / 2, i)
    hold(0.5, 0, i)
  }
  hold(0.7, 0, n - 1)
  return out
}

export const rule = (id: string): CameraExercise => {
  const r = CAMERA_EXERCISE_BY_ID.get(id)
  if (!r) throw new Error(id)
  return r
}

export interface Run {
  counter: CounterState
  reps: Rep[]
  features: RepFeatures[]
  frames: Frame[]
}

/**
 * Zähler und Biomechanik-Sammler wie live: Bild für Bild, neue Wiederholungen
 * sofort abschließen. `front`: Wiederholungen aus der Frontzählung
 * (`stepFrontReps`) statt aus dem Zähler.
 *
 * Seit R12.19f über denselben Weg wie `CameraCounter` (`domain/motionSession`,
 * R12.19a): jedes Bild erst durch die Vorverarbeitung (Skelettmodul), dann
 * bekommen Zähler, Frontzählung und Sammler die Punkte des Standardverfahrens
 * — vorher sahen sie hier die Rohpunkte, die App aber die vorverarbeiteten.
 */
export function analyse(ruleId: string, frames: Frame[], aspect: number, calibration?: CalibrationRecordV1 | CalibrationRecordV1[] | null, front = false): Run {
  const r = rule(ruleId)
  let s = startSession(r)
  let fr = startFrontReps(r)
  let bio = startBiomech(r, calibration ?? null)
  const features: RepFeatures[] = []
  for (const f of frames) {
    const step = stepSession(s, { t: f.t, aspect, image: f.lm, world: null }, { count: true })
    s = step.state
    const lm = step.landmarks
    if (front) fr = stepFrontReps(fr, f.t, lm, aspect)
    bio = pushBiomechFrame(bio, f.t, lm, null, aspect)
    const x = collectNewReps(bio, front ? fr.reps.reps : mainCounter(s).reps.reps)
    bio = x.state
    features.push(...x.features)
  }
  const c = mainCounter(finishSession(s))
  fr = finishFrontReps(fr)
  const reps = front ? fr.reps.reps : c.reps.reps
  const x = collectNewReps(bio, reps)
  features.push(...x.features)
  return { counter: c, reps, features, frames }
}

/** Bequem: Bewegung, Körperbau, Kamera → Analyse. */
export function perform(ruleId: string, move: Movement | string, o: { body?: BodyName; cam?: Cam; n?: number; take?: Partial<Take>; mods?: Mods | ((rep: number) => Mods); perRep?: (rep: number) => Movement; calibration?: CalibrationRecordV1 | CalibrationRecordV1[] | null; front?: boolean } = {}): Run {
  const m = typeof move === 'string' ? MOVES[move] : move
  const b = BODIES[o.body ?? 'mittel']
  const cam = o.cam ?? (rule(ruleId).view === 'front' ? FRONT : SIDE)
  const n = o.n ?? 4
  const modsOf = (i: number) => (typeof o.mods === 'function' ? o.mods(i) : (o.mods ?? {}))
  const gens = Array.from({ length: n }, (_, i) => film(o.perRep ? o.perRep(i) : m, b, cam, modsOf(i), m))
  const frames = record((i) => gens[i], n, { ...TAKE, ...o.take })
  return analyse(ruleId, frames, cam.aspect, o.calibration, o.front ?? (cam.yaw >= 60 && rule(ruleId).view === 'side'))
}

/** Größter Wahrheitswert einer Größe in den Bildern einer Wiederholung. */
export function truthMax(run: Run, repIndex0: number, f: (t: Truth) => number): number {
  const rep = run.reps[repIndex0]
  return Math.max(...run.frames.filter((x) => x.t >= rep.startT && x.t <= rep.endT).map((x) => f(x.truth)))
}

export function truthMin(run: Run, repIndex0: number, f: (t: Truth) => number): number {
  const rep = run.reps[repIndex0]
  return Math.min(...run.frames.filter((x) => x.t >= rep.startT && x.t <= rep.endT).map((x) => f(x.truth)))
}

/** Wahrheit im Bild am nächsten zu t. */
export function truthAt(run: Run, t: number): Truth {
  let best = run.frames[0]
  for (const f of run.frames) if (Math.abs(f.t - t) < Math.abs(best.t - t)) best = f
  return best.truth
}

export const valueOf = (rf: RepFeatures | undefined, id: string, side?: 'L' | 'R') => rf?.features.find((f) => f.id === id && (side == null || f.side === side))
export const reasonOf = (rf: RepFeatures | undefined, id: string) => rf?.unavailable.find((f) => f.id === id)?.reason


/** Ruhig stehen (oder eine feste Pose halten) für die Kalibrierung: Bilder über `seconds`. */
export function holdFrames(m: Movement, b: Proportions, cam: Cam, o: { seconds?: number; fps?: number; noise?: number; seed?: number; sway?: number; u?: number; extent?: Movement; visibility?: number } = {}): { t: number; lm: Landmark[] }[] {
  const gen = film(m, b, cam, {}, o.extent)
  const r = rng(o.seed ?? 3)
  const fps = o.fps ?? 30
  const out: { t: number; lm: Landmark[] }[] = []
  for (let i = 0; i < (o.seconds ?? 3) * fps; i++) {
    const t = i / fps
    const sway = (o.sway ?? 0) * Math.sin(2 * Math.PI * 0.7 * t)
    const lm = gen(o.u ?? 0).lm.map((p) => ({ ...p, x: p.x + sway + r() * (o.noise ?? 0.003), y: p.y + r() * (o.noise ?? 0.003), ...(o.visibility != null ? { visibility: o.visibility } : {}) }))
    out.push({ t, lm })
  }
  return out
}
