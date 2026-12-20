/**
 * Künstliche Bewegungen für die Bewegungsmodelle (R12.2): eine Figur im
 * Raum, abgebildet auf 33 MediaPipe-Punkte.
 *
 * Anders als die Strichmännchen in `cameraCounter.spec.ts` (Gelenkwinkel
 * direkt in der Bildebene) bewegt sich hier eine räumliche Figur mit
 * Körpermaßen, die eine Kamera aus einer Richtung (seitlich, schräg, von
 * vorn), aus einer Entfernung (schwache Perspektive) und in einem
 * Bildformat (quer, hoch 9:16) filmt. Damit prüfen die Fälle, ob ein Modell
 * nur auf ein bestimmtes Strichmännchen passt (Überanpassung).
 *
 * KEINE MESSDATEN: Die Bewegungen sind plausible Abläufe, keine vermessenen
 * Aufnahmen. Was hier zählt, belegt die Logik, nicht die Erkennung echter
 * Aufnahmen (Entwicklungsstufe höchstens 3).
 *
 * Koordinaten: x vorwärts (Blickrichtung), y oben, z links. Längen in Metern.
 */
import type { Landmark } from '../src/domain/repCounter'

type P3 = { x: number; y: number; z: number }
const v3 = (x: number, y: number, z: number): P3 => ({ x, y, z })
const plus = (a: P3, b: P3, k = 1): P3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k })
const rad = (d: number) => (d * Math.PI) / 180
const lerp = (a: number, b: number, u: number) => a + (b - a) * u

export interface Proportions {
  shin: number
  thigh: number
  /** Hüftmitte → Schultermitte. */
  torso: number
  upperArm: number
  forearm: number
  /** Schultermitte → Nase. */
  neck: number
  hipHalf: number
  shoulderHalf: number
}

/** Drei Körperbauten (Längen in m; Verhältnisse wie bei kleinen, mittleren und langbeinigen Erwachsenen, nicht vermessen). */
export const BODIES: Record<'mittel' | 'langbeinig' | 'kompakt', Proportions> = {
  mittel: { shin: 0.43, thigh: 0.45, torso: 0.5, upperArm: 0.3, forearm: 0.27, neck: 0.22, hipHalf: 0.1, shoulderHalf: 0.19 },
  langbeinig: { shin: 0.5, thigh: 0.51, torso: 0.47, upperArm: 0.33, forearm: 0.3, neck: 0.21, hipHalf: 0.09, shoulderHalf: 0.17 },
  kompakt: { shin: 0.38, thigh: 0.4, torso: 0.53, upperArm: 0.27, forearm: 0.25, neck: 0.22, hipHalf: 0.12, shoulderHalf: 0.21 },
}

/**
 * Richtung eines Arms (vor dem Kippen `pitch`, also im Stehen gedacht):
 * `e` Winkel aus der Senkrechten nach unten (0 hängend, 90 waagerecht, 180
 * senkrecht nach oben); `phi` Richtung: 0 seitlich nach außen, 90 nach vorn,
 * −90 nach hinten, 180 quer vor den Körper.
 */
export interface Dir {
  e: number
  phi: number
}

export interface Leg {
  /** Oberschenkel Hüfte→Knie aus der Senkrechten nach vorn (90 = waagerecht nach vorn). */
  thigh: number
  /** Unterschenkel Knie→Knöchel aus der Senkrechten nach vorn (negativ: Fuß hinter dem Knie). */
  shin: number
  /** Abspreizen zur Seite (Grad). */
  abd?: number
}

export interface Arm {
  upper: Dir
  fore: Dir
}

export interface Pose {
  /** Rumpf aus der Senkrechten nach vorn (Grad). */
  trunk: number
  legs: [Leg, Leg]
  arms: [Arm, Arm]
  /** Ganze Figur um die Querachse kippen (Grad): + = vorwärts nach oben (Rückenlage), − = vorwärts nach unten (Bauchlage). */
  pitch?: number
  /** Anheben (m), z. B. Sprung; wirkt nach dem Verankern. */
  lift?: number
}

/** Was im Raum festliegt (Boden, Stange, Bank). */
export type Anchor =
  | { kind: 'feet' }
  | { kind: 'foot'; side: 0 | 1; y: number }
  | { kind: 'hands'; y: number }
  | { kind: 'hip'; y: number }
  | { kind: 'shoulders'; y: number }

export interface Movement {
  /** Pose am Fortschritt u (0 = Ausgangsstellung, 1 = Umkehrpunkt). */
  pose: (u: number) => Pose
  anchor: Anchor
}

const STAND_ARM: Arm = { upper: { e: 4, phi: 90 }, fore: { e: 6, phi: 90 } }
const STRAIGHT: Leg = { thigh: 0, shin: 0 }
export const standing = (o: Partial<Pose> = {}): Pose => ({ trunk: 0, legs: [STRAIGHT, STRAIGHT], arms: [STAND_ARM, STAND_ARM], ...o })

const mixDir = (a: Dir, b: Dir, u: number): Dir => ({ e: lerp(a.e, b.e, u), phi: lerp(a.phi, b.phi, u) })
const mixLeg = (a: Leg, b: Leg, u: number): Leg => ({ thigh: lerp(a.thigh, b.thigh, u), shin: lerp(a.shin, b.shin, u), abd: lerp(a.abd ?? 0, b.abd ?? 0, u) })
const mixArm = (a: Arm, b: Arm, u: number): Arm => ({ upper: mixDir(a.upper, b.upper, u), fore: mixDir(a.fore, b.fore, u) })
export const mixPose = (a: Pose, b: Pose, u: number): Pose => ({
  trunk: lerp(a.trunk, b.trunk, u),
  legs: [mixLeg(a.legs[0], b.legs[0], u), mixLeg(a.legs[1], b.legs[1], u)],
  arms: [mixArm(a.arms[0], b.arms[0], u), mixArm(a.arms[1], b.arms[1], u)],
  pitch: lerp(a.pitch ?? 0, b.pitch ?? 0, u),
  lift: lerp(a.lift ?? 0, b.lift ?? 0, u),
})

/** Gerader Weg zwischen zwei Posen. */
export const between = (a: Pose, b: Pose) => (u: number) => mixPose(a, b, u)
/** Stationen nacheinander (`at` = Fortschritt, an dem die Station erreicht ist). */
export const stations = (list: { at: number; pose: Pose }[]) => (u: number): Pose => {
  for (let i = 1; i < list.length; i++) if (u <= list[i].at) return mixPose(list[i - 1].pose, list[i].pose, (u - list[i - 1].at) / Math.max(1e-9, list[i].at - list[i - 1].at))
  return list[list.length - 1].pose
}

/** Richtung eines Arms; `side` +1 links, −1 rechts. */
function armDir(d: Dir, side: 1 | -1): P3 {
  const e = rad(d.e)
  const p = rad(d.phi)
  return v3(Math.sin(e) * Math.sin(p), -Math.cos(e), Math.sin(e) * Math.cos(p) * side)
}
/** Richtung eines Beinsegments nach unten, nach vorn geneigt um `a`, zur Seite um `abd`. */
function legDir(a: number, abd: number, side: 1 | -1): P3 {
  const r = rad(a)
  const b = rad(abd)
  return v3(Math.sin(r) * Math.cos(b), -Math.cos(r) * Math.cos(b), Math.sin(b) * side)
}

type Joints = Record<'nose' | 'shoulder0' | 'shoulder1' | 'elbow0' | 'elbow1' | 'wrist0' | 'wrist1' | 'hip0' | 'hip1' | 'knee0' | 'knee1' | 'ankle0' | 'ankle1', P3>

/** Gelenke im Raum, vor dem Verankern (Hüftmitte im Ursprung). */
function joints(p: Pose, b: Proportions): Joints {
  const tr = rad(p.trunk)
  const up = v3(Math.sin(tr), Math.cos(tr), 0)
  const S = plus(v3(0, 0, 0), up, b.torso)
  const out: Partial<Joints> = {}
  for (const i of [0, 1] as const) {
    const side = i === 0 ? 1 : -1
    const H = v3(0, 0, b.hipHalf * side)
    const leg = p.legs[i]
    const K = plus(H, legDir(leg.thigh, leg.abd ?? 0, side), b.thigh)
    const A = plus(K, legDir(leg.shin, leg.abd ?? 0, side), b.shin)
    const Sh = plus(S, v3(0, 0, b.shoulderHalf * side))
    const E = plus(Sh, armDir(p.arms[i].upper, side), b.upperArm)
    const W = plus(E, armDir(p.arms[i].fore, side), b.forearm)
    Object.assign(out, { [`hip${i}`]: H, [`knee${i}`]: K, [`ankle${i}`]: A, [`shoulder${i}`]: Sh, [`elbow${i}`]: E, [`wrist${i}`]: W })
  }
  // Nase: über der Schultermitte, etwas vor dem Rumpf.
  out.nose = plus(plus(S, up, b.neck), v3(Math.cos(tr), -Math.sin(tr), 0), 0.09)
  // Kippen um die Querachse durch die Hüfte.
  const a = rad(p.pitch ?? 0)
  const turn = (q: P3): P3 => v3(q.x * Math.cos(a) - q.y * Math.sin(a), q.x * Math.sin(a) + q.y * Math.cos(a), q.z)
  for (const k of Object.keys(out) as (keyof Joints)[]) out[k] = turn(out[k] as P3)
  return out as Joints
}

/** Gelenke verankert (Boden, Stange …) und angehoben. */
export function place(m: Movement, u: number, b: Proportions): Joints {
  const p = m.pose(u)
  const j = joints(p, b)
  let dy = 0
  const a = m.anchor
  if (a.kind === 'feet') dy = -Math.min(j.ankle0.y, j.ankle1.y)
  else if (a.kind === 'foot') dy = a.y - (a.side === 0 ? j.ankle0.y : j.ankle1.y)
  else if (a.kind === 'hands') dy = a.y - (j.wrist0.y + j.wrist1.y) / 2
  else if (a.kind === 'hip') dy = a.y - (j.hip0.y + j.hip1.y) / 2
  else dy = a.y - (j.shoulder0.y + j.shoulder1.y) / 2
  dy += p.lift ?? 0
  for (const k of Object.keys(j) as (keyof Joints)[]) j[k] = { ...j[k], y: j[k].y + dy }
  return j
}

export interface Camera {
  /** Blickrichtung: 0 = von links seitlich, 90 = von vorn, dazwischen schräg (Grad). */
  yaw: number
  /** Bildformat Breite/Höhe in Pixeln (1 quadratisch, 9/16 hochkant). */
  aspect: number
  /** Abstand der Kamera (m), für die schwache Perspektive; Infinity = parallel. */
  distance: number
  /** Höhe der Kamera über dem Boden (m); Punkte näher an der Kamera erscheinen von ihr weg vergrößert. */
  height?: number
  /**
   * Tiefe je Punkt mitgeben (z wie bei der Pose-Erkennung: kleiner = näher,
   * im Maßstab von x; R12.2b). Standard: ja; `false` prüft die Ansicht ohne Tiefe.
   */
  depth?: boolean
}

const INDEX: Record<keyof Joints, number> = { nose: 0, shoulder0: 11, shoulder1: 12, elbow0: 13, elbow1: 14, wrist0: 15, wrist1: 16, hip0: 23, hip1: 24, knee0: 25, knee1: 26, ankle0: 27, ankle1: 28 }

/**
 * Eine Bewegung für eine feste Kamera: Abbildung je Fortschritt u. Der
 * Bildausschnitt wird einmal aus allen Stationen bestimmt (die Kamera
 * bewegt sich nicht) und füllt rund 80 % des Bilds.
 */
export function filmed(m: Movement, b: Proportions, cam: Camera): (u: number) => Landmark[] {
  const y = rad(cam.yaw)
  const proj = (q: P3) => {
    const X = q.x * Math.cos(y) - q.z * Math.sin(y)
    const D = q.x * Math.sin(y) + q.z * Math.cos(y)
    const k = Number.isFinite(cam.distance) ? cam.distance / (cam.distance - D) : 1
    return { X: X * k, Y: -(q.y - (cam.height ?? 1)) * k, D }
  }
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  for (let i = 0; i <= 20; i++) {
    const j = place(m, i / 20, b)
    for (const q of Object.values(j)) {
      const p = proj(q)
      x0 = Math.min(x0, p.X)
      x1 = Math.max(x1, p.X)
      y0 = Math.min(y0, p.Y - (q === j.nose ? 0.12 : 0))
      y1 = Math.max(y1, p.Y)
    }
  }
  const scale = Math.min(0.8 / (y1 - y0), (0.8 * cam.aspect) / (x1 - x0))
  const cx = (x0 + x1) / 2
  const cy = (y0 + y1) / 2
  // Abgewandte Seite: im Profil verdeckt, die Erkennung meldet sie unsicherer.
  const far = (D: number, mid: number) => (Math.abs(Math.cos(y)) > 0.7 && D < mid ? 0.8 : 0.97)
  return (u) => {
    const j = place(m, u, b)
    const mid = proj(v3(0, 0, 0)).D
    const lm: Landmark[] = []
    const nose = proj(j.nose)
    const z = (D: number) => (cam.depth === false ? {} : { z: (-(D - mid) * scale) / cam.aspect })
    for (let i = 0; i < 33; i++) lm.push({ x: 0.5 + ((nose.X - cx) * scale) / cam.aspect, y: 0.5 + (nose.Y - cy) * scale, ...z(nose.D), visibility: 0.97 })
    for (const k of Object.keys(INDEX) as (keyof Joints)[]) {
      const p = proj(j[k])
      lm[INDEX[k]] = { x: 0.5 + ((p.X - cx) * scale) / cam.aspect, y: 0.5 + (p.Y - cy) * scale, ...z(p.D), visibility: k === 'nose' ? 0.97 : far(p.D, mid) }
    }
    return lm
  }
}

/** Zufall mit festem Keim. */
export function rng(seed: number) {
  let s = Math.max(1, Math.floor(seed)) % 2147483647
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646 - 0.5
  }
}

export interface Take {
  fps: number
  /** Dauer erster Weg / Rückweg (s). */
  t1: number
  t2: number
  /** Halt im Umkehrpunkt (s). */
  holdTurn?: number
  /** Rauschen je Punkt, Bildanteil (gleichverteilt ±noise/2). */
  noise: number
  /** Schwankung der Bildabstände (Anteil). */
  jitter?: number
  seed: number
  /** Bild verändern oder verwerfen (null = nicht erkannt). */
  edit?: (t: number, lm: Landmark[], rep: number, u: number) => Landmark[] | null
}

/** Bildfolge: Ruhe, n Wiederholungen (erster Weg, Halt, Rückweg, Pause), Ruhe. */
export function takeFrames(gen: (u: number) => Landmark[], n: number, take: Take): { t: number; lm: Landmark[] | null }[] {
  const r = rng(take.seed)
  const rz = rng(take.seed + 7919)
  const out: { t: number; lm: Landmark[] | null }[] = []
  let t = 0
  const push = (u: number, rep: number) => {
    // Tiefe rauscht stärker als die Bildlage (eigener Zufall, damit x und y wie bisher rauschen).
    let lm: Landmark[] | null = gen(u).map((p) => ({ ...p, x: p.x + r() * take.noise, y: p.y + r() * take.noise, ...(p.z == null ? {} : { z: p.z + rz() * 3 * take.noise }) }))
    if (take.edit) lm = take.edit(t, lm, rep, u)
    out.push({ t, lm })
    t += (1 / take.fps) * (1 + 2 * (take.jitter ?? 0) * r())
  }
  const hold = (d: number, u: number, rep: number) => {
    const end = t + d
    while (t < end) push(u, rep)
  }
  hold(0.7, 0, -1)
  for (let i = 0; i < n; i++) {
    let s0 = t
    while (t < s0 + take.t1) push((1 - Math.cos((Math.PI * (t - s0)) / take.t1)) / 2, i)
    hold(take.holdTurn ?? 0, 1, i)
    s0 = t
    while (t < s0 + take.t2) push((1 + Math.cos((Math.PI * (t - s0)) / take.t2)) / 2, i)
    hold(0.5, 0, i)
  }
  hold(0.7, 0, n)
  return out
}

// --- Bewegungen ------------------------------------------------------------------------------

const arms = (a: Arm, b: Arm = a): [Arm, Arm] => [a, b]
const legs = (a: Leg, b: Leg = a): [Leg, Leg] => [a, b]
const HANG: Arm = { upper: { e: 0, phi: 90 }, fore: { e: 0, phi: 90 } }
/** Hantel auf dem oberen Rücken: Ellbogen nach hinten unten, Hände an den Schultern. */
const BAR_BACK: Arm = { upper: { e: 55, phi: -20 }, fore: { e: 160, phi: 40 } }
/** Vordere Ablage: Ellbogen vorn hoch, Hände an den Schultern. */
const RACK: Arm = { upper: { e: 70, phi: 80 }, fore: { e: 150, phi: -80 } }
const OVERHEAD: Arm = { upper: { e: 172, phi: 20 }, fore: { e: 176, phi: 20 } }

export const MOVES: Record<string, Movement> = {
  /** Kniebeuge mit Hantel auf dem Rücken, tief. */
  back_squat: { pose: between(standing({ arms: arms(BAR_BACK) }), { trunk: 40, legs: legs({ thigh: 100, shin: -35 }), arms: arms(BAR_BACK) }), anchor: { kind: 'feet' } },
  /** Frontkniebeuge, aufrechter. */
  front_squat: { pose: between(standing({ arms: arms(RACK) }), { trunk: 22, legs: legs({ thigh: 105, shin: -40 }), arms: arms(RACK) }), anchor: { kind: 'feet' } },
  /** Kniebeuge nur bis knapp über parallel (flach, aber gezählt). */
  half_squat: { pose: between(standing({ arms: arms(BAR_BACK) }), { trunk: 25, legs: legs({ thigh: 60, shin: -22 }), arms: arms(BAR_BACK) }), anchor: { kind: 'feet' } },
  /** Kreuzheben vom Boden (Ausgangsstellung unten). */
  deadlift: { pose: between({ trunk: 55, legs: legs({ thigh: 70, shin: -22 }), arms: arms(HANG) }, standing({ arms: arms(HANG) })), anchor: { kind: 'feet' } },
  /** Rumänisches Kreuzheben (aus dem Stand, Hüfte nach hinten, Knie fast gestreckt). */
  rdl: { pose: between(standing({ arms: arms(HANG) }), { trunk: 75, legs: legs({ thigh: 18, shin: -8 }), arms: arms(HANG) }), anchor: { kind: 'feet' } },
  /** Good Morning: Hantel auf dem Rücken, Hüfte beugt, Knie leicht gebeugt. */
  good_morning: { pose: between(standing({ arms: arms(BAR_BACK) }), { trunk: 80, legs: legs({ thigh: 12, shin: -10 }), arms: arms(BAR_BACK) }), anchor: { kind: 'feet' } },
  /** Kettlebell-Swing: Glocke zwischen den Beinen ↔ Arme waagerecht vorn. */
  kettlebell_swing: { pose: between(standing({ arms: arms({ upper: { e: 90, phi: 90 }, fore: { e: 92, phi: 90 } }) }), { trunk: 70, legs: legs({ thigh: 25, shin: -12 }), arms: arms({ upper: { e: 25, phi: -90 }, fore: { e: 30, phi: -90 } }) }), anchor: { kind: 'feet' } },
  /** Ausfallschritt am Ort (Split Squat): vorn links, hinteres Knie zum Boden. */
  lunge: { pose: between(standing(), { trunk: 6, legs: [{ thigh: 88, shin: -2 }, { thigh: -27, shin: -85 }], arms: arms(HANG) }), anchor: { kind: 'foot', side: 0, y: 0 } },
  /** Step-up: links auf dem Kasten (0,4 m); vom Stand oben hinab bis rechts auf dem Boden. */
  step_up: { pose: between(standing(), { trunk: 15, legs: [{ thigh: 78, shin: -22 }, { thigh: 0, shin: 0 }], arms: arms(HANG) }), anchor: { kind: 'foot', side: 0, y: 0.4 } },
  /** Strecksprung aus der halben Hocke. */
  squat_jump: {
    pose: stations([
      { at: 0, pose: standing() },
      { at: 0.55, pose: { trunk: 30, legs: legs({ thigh: 75, shin: -30 }), arms: arms({ upper: { e: 30, phi: -90 }, fore: { e: 30, phi: -90 } }) } },
      { at: 0.8, pose: standing({ arms: arms({ upper: { e: 150, phi: 90 }, fore: { e: 155, phi: 90 } }) }) },
      { at: 1, pose: standing({ arms: arms({ upper: { e: 150, phi: 90 }, fore: { e: 155, phi: 90 } }), lift: 0.3 }) },
    ]),
    anchor: { kind: 'feet' },
  },
  /** Bizepscurl im Stand, beide Arme. */
  biceps_curl: { pose: between(standing({ arms: arms(HANG) }), standing({ arms: arms({ upper: { e: 12, phi: 90 }, fore: { e: 150, phi: 90 } }) })), anchor: { kind: 'feet' } },
  /** Vorgebeugtes Rudern mit der Langhantel. */
  bent_over_row: {
    pose: between({ trunk: 70, legs: legs({ thigh: 25, shin: -15 }), arms: arms(HANG) }, { trunk: 70, legs: legs({ thigh: 25, shin: -15 }), arms: arms({ upper: { e: 100, phi: -90 }, fore: { e: 3, phi: 90 } }) }),
    anchor: { kind: 'feet' },
  },
  /** Barrenstütz (Dips): Hände fest am Barren, Körper sinkt, Rumpf leicht vor. */
  dip: {
    pose: between(
      { trunk: 10, legs: legs({ thigh: 15, shin: -60 }), arms: arms({ upper: { e: 6, phi: -90 }, fore: { e: 3, phi: 90 } }) },
      { trunk: 25, legs: legs({ thigh: 15, shin: -60 }), arms: arms({ upper: { e: 80, phi: -90 }, fore: { e: 3, phi: 90 } }) },
    ),
    anchor: { kind: 'hands', y: 1.3 },
  },
  /** Bizepscurl einarmig (links), rechts hängend. */
  curl_one_arm: { pose: between(standing({ arms: arms(HANG) }), standing({ arms: [{ upper: { e: 12, phi: 90 }, fore: { e: 150, phi: 90 } }, HANG] })), anchor: { kind: 'feet' } },
  /** Hammercurl mit leicht abgespreiztem Oberarm. */
  hammer_curl: { pose: between(standing({ arms: arms({ upper: { e: 8, phi: 30 }, fore: { e: 8, phi: 30 } }) }), standing({ arms: arms({ upper: { e: 18, phi: 60 }, fore: { e: 140, phi: 75 } }) })), anchor: { kind: 'feet' } },
  /** Seitheben bis über den Kopf, ohne Sprung (Arme wie beim Hampelmann, Beine still). */
  overhead_raise: { pose: between(standing({ arms: arms({ upper: { e: 10, phi: 0 }, fore: { e: 12, phi: 0 } }) }), standing({ arms: arms({ upper: { e: 165, phi: 0 }, fore: { e: 170, phi: 0 } }) })), anchor: { kind: 'feet' } },
  /** Kabelrudern sitzend: Beine nach vorn, Rumpf aufrecht, Zug zum Bauch. */
  seated_cable_row: {
    pose: between(
      { trunk: 5, legs: legs({ thigh: 88, shin: 75 }), arms: arms({ upper: { e: 62, phi: 90 }, fore: { e: 66, phi: 90 } }) },
      { trunk: -8, legs: legs({ thigh: 88, shin: 75 }), arms: arms({ upper: { e: 25, phi: -90 }, fore: { e: 90, phi: 90 } }) },
    ),
    anchor: { kind: 'hip', y: 0.1 },
  },
  /** Butterfly am Kabel/Gerät: Arme waagerecht von der Seite nach vorn, Ellbogen leicht gebeugt. */
  butterfly: {
    pose: between(standing({ arms: arms({ upper: { e: 88, phi: -5 }, fore: { e: 90, phi: 25 } }) }), standing({ arms: arms({ upper: { e: 88, phi: 80 }, fore: { e: 90, phi: 112 } }) })),
    anchor: { kind: 'feet' },
  },
  /** Seitheben der gestreckten Arme bis Schulterhöhe. */
  lateral_raise: { pose: between(standing({ arms: arms({ upper: { e: 8, phi: 0 }, fore: { e: 10, phi: 0 } }) }), standing({ arms: arms({ upper: { e: 90, phi: 0 }, fore: { e: 92, phi: 0 } }) })), anchor: { kind: 'feet' } },
  /** Schulterdrücken im Stand: Hantel von der Schulter über den Kopf. */
  shoulder_press: { pose: between(standing({ arms: arms({ upper: { e: 85, phi: 35 }, fore: { e: 178, phi: 0 } }) }), standing({ arms: arms(OVERHEAD) })), anchor: { kind: 'feet' } },
  /** Bankdrücken: Rückenlage, Knie gebeugt, Füße am Boden. */
  bench_press: {
    pose: between(
      { trunk: 0, pitch: 90, legs: legs({ thigh: 0, shin: -90 }), arms: arms({ upper: { e: 90, phi: 85 }, fore: { e: 90, phi: 88 } }) },
      { trunk: 0, pitch: 90, legs: legs({ thigh: 0, shin: -90 }), arms: arms({ upper: { e: 70, phi: -40 }, fore: { e: 90, phi: 85 } }) },
    ),
    anchor: { kind: 'shoulders', y: 0.45 },
  },
  /** Liegestütz: Körper gestreckt, um die Füße gekippt. */
  push_up: {
    pose: between(
      { trunk: 0, pitch: -72, legs: legs(STRAIGHT), arms: arms({ upper: { e: 72, phi: 90 }, fore: { e: 72, phi: 90 } }) },
      { trunk: 0, pitch: -84, legs: legs(STRAIGHT), arms: arms({ upper: { e: 8, phi: 80 }, fore: { e: 84, phi: 90 } }) },
    ),
    anchor: { kind: 'feet' },
  },
  /** Klimmzug: Hände fest an der Stange, Körper steigt. */
  pull_up: {
    pose: between(standing({ arms: arms({ upper: { e: 172, phi: 15 }, fore: { e: 176, phi: 15 } }), legs: legs({ thigh: 10, shin: -25 }) }), standing({ arms: arms({ upper: { e: 50, phi: 15 }, fore: { e: 178, phi: 15 } }), legs: legs({ thigh: 10, shin: -25 }) })),
    anchor: { kind: 'hands', y: 2.3 },
  },
  /** Latzug sitzend: Körper fest, Hände ziehen die Stange herab. */
  lat_pulldown: {
    pose: between(
      { trunk: -8, legs: legs({ thigh: 88, shin: 0 }), arms: arms({ upper: { e: 165, phi: 15 }, fore: { e: 175, phi: 15 } }) },
      { trunk: -12, legs: legs({ thigh: 88, shin: 0 }), arms: arms({ upper: { e: 50, phi: 15 }, fore: { e: 178, phi: 15 } }) },
    ),
    anchor: { kind: 'hip', y: 0.5 },
  },
  /** Hip Thrust: Schultern auf der Bank, Füße am Boden, Hüfte hebt bis zur Streckung. */
  hip_thrust: {
    pose: between(
      { trunk: 0, pitch: 55, legs: legs({ thigh: 77, shin: -55 }), arms: arms({ upper: { e: 20, phi: 90 }, fore: { e: 20, phi: 90 } }) },
      { trunk: 0, pitch: 88, legs: legs({ thigh: 2, shin: -88 }), arms: arms({ upper: { e: 20, phi: 90 }, fore: { e: 20, phi: 90 } }) },
    ),
    anchor: { kind: 'shoulders', y: 0.42 },
  },
  /** Glute Bridge: Schultern am Boden. */
  glute_bridge: {
    pose: between(
      { trunk: 0, pitch: 85, legs: legs({ thigh: 65, shin: -60 }), arms: arms({ upper: { e: 10, phi: 90 }, fore: { e: 10, phi: 90 } }) },
      { trunk: 0, pitch: 115, legs: legs({ thigh: -10, shin: -86 }), arms: arms({ upper: { e: 10, phi: 90 }, fore: { e: 10, phi: 90 } }) },
    ),
    anchor: { kind: 'shoulders', y: 0.05 },
  },
  /** Sit-up: Rückenlage, Füße aufgestellt, Rumpf richtet sich auf. */
  sit_up: {
    pose: between(
      { trunk: 0, pitch: 90, legs: legs({ thigh: 45, shin: -45 }), arms: arms({ upper: { e: 30, phi: 90 }, fore: { e: 120, phi: 150 } }) },
      { trunk: 80, pitch: 90, legs: legs({ thigh: 45, shin: -45 }), arms: arms({ upper: { e: 30, phi: 90 }, fore: { e: 120, phi: 150 } }) },
    ),
    anchor: { kind: 'hip', y: 0.1 },
  },
  /** Crunch: wie Sit-up, nur die Schultern heben ab. */
  crunch: {
    pose: between(
      { trunk: 0, pitch: 90, legs: legs({ thigh: 45, shin: -45 }), arms: arms({ upper: { e: 30, phi: 90 }, fore: { e: 120, phi: 150 } }) },
      { trunk: 32, pitch: 90, legs: legs({ thigh: 45, shin: -45 }), arms: arms({ upper: { e: 30, phi: 90 }, fore: { e: 120, phi: 150 } }) },
    ),
    anchor: { kind: 'hip', y: 0.1 },
  },
  /** Thruster (nur der Kniebeugeteil; das Drücken ist Merkmal «danach», kein Pflichtmerkmal). */
  thruster: { pose: between(standing({ arms: arms(RACK) }), { trunk: 22, legs: legs({ thigh: 100, shin: -38 }), arms: arms(RACK) }), anchor: { kind: 'feet' } },
  /** Hampelmann: Arme seitlich über den Kopf, Beine gespreizt, kleiner Sprung. */
  jumping_jack: {
    pose: between(standing({ arms: arms({ upper: { e: 10, phi: 0 }, fore: { e: 12, phi: 0 } }) }), standing({ legs: legs({ thigh: 0, shin: 0, abd: 18 }), arms: arms({ upper: { e: 165, phi: 0 }, fore: { e: 170, phi: 0 } }) })),
    anchor: { kind: 'feet' },
  },
  /** Umsetzen und Stoßen: Zug vom Boden → Ablage mit Halt → Stoß über Kopf. */
  clean_and_jerk: {
    pose: stations([
      { at: 0, pose: { trunk: 50, legs: legs({ thigh: 75, shin: -22 }), arms: arms(HANG) } },
      { at: 0.25, pose: standing({ arms: arms(RACK) }) },
      { at: 0.75, pose: standing({ arms: arms(RACK) }) },
      { at: 0.85, pose: { trunk: 5, legs: legs({ thigh: 30, shin: -15 }), arms: arms(RACK) } },
      { at: 1, pose: standing({ legs: [{ thigh: 25, shin: 0 }, { thigh: -20, shin: -30 }], arms: arms(OVERHEAD) }) },
    ]),
    anchor: { kind: 'feet' },
  },
  /** Reißen: in einem Zug vom Boden über Kopf, ohne Halt auf den Schultern. */
  snatch: {
    pose: stations([
      { at: 0, pose: { trunk: 50, legs: legs({ thigh: 75, shin: -22 }), arms: arms({ upper: { e: 10, phi: 0 }, fore: { e: 10, phi: 0 } }) } },
      { at: 0.5, pose: standing({ arms: arms({ upper: { e: 90, phi: 0 }, fore: { e: 120, phi: 0 } }) }) },
      { at: 1, pose: standing({ arms: arms({ upper: { e: 170, phi: 0 }, fore: { e: 172, phi: 0 } }) }) },
    ]),
    anchor: { kind: 'feet' },
  },
  /** Kettlebell Clean & Press einarmig (links): unten → Ablage mit Halt → über Kopf. */
  kettlebell_clean_press: {
    pose: stations([
      { at: 0, pose: { trunk: 35, legs: legs({ thigh: 30, shin: -15 }), arms: [{ upper: { e: 10, phi: -90 }, fore: { e: 15, phi: -90 } }, HANG] } },
      { at: 0.25, pose: standing({ arms: [RACK, HANG] }) },
      { at: 0.7, pose: standing({ arms: [RACK, HANG] }) },
      { at: 1, pose: standing({ arms: [OVERHEAD, HANG] }) },
    ]),
    anchor: { kind: 'feet' },
  },
}

/** Kamera seitlich (von links), von vorn oder schräg; hochkant 9:16 wie am Telefon. */
export const SIDE: Camera = { yaw: 0, aspect: 9 / 16, distance: 4 }
export const FRONT: Camera = { yaw: 90, aspect: 9 / 16, distance: 4 }
