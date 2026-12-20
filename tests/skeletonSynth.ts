/**
 * Künstliche Testfigur für das Skelettmodul (R12.4).
 *
 * Eigener kleiner Generator — NICHT die Bewegungsbibliothek von R12.3
 * (`tests/motion/**`). Er baut eine 3D-Gliederpuppe mit den 33 Punkten der
 * Erkennung, deren Gelenkwinkel exakt vorgegeben sind, stellt sie vor eine
 * Lochkamera (Seite, schräg, vorn) und liefert, was eine Erkennung liefern
 * würde: Bildkoordinaten 0..1 mit relativer Tiefe z (Maßstab der Bildbreite,
 * Ursprung Hüftmitte) und Weltkoordinaten (Meter, Ursprung Hüftmitte,
 * Achsen der Kamera, y nach unten).
 *
 * Die Wahrheit sind die 3D-Punkte der Puppe. Fehler kommen hinzu als
 * - Rauschen in Bild-x/y, Bild-z und Weltkoordinaten (Normalverteilung,
 *   fester Keim),
 * - systematische Tiefenstauchung (Tiefe relativ zur Hüftmitte × Faktor),
 *   ein Modell für «Monokulare Tiefe ist geschätzt».
 * Alle Fehlergrößen sind ANNAHMEN für die Prüfung, keine Eigenschaften von
 * MediaPipe — die sind nicht gemessen.
 *
 * Körpermaße der Testfiguren sind frei gewählt (Testdaten, keine Körpernorm).
 */
import { toSkeletonFrame, type RawPoint, type SkeletonFrame } from '../src/domain/skeleton'

export interface V3 {
  x: number
  y: number
  z: number
}
const v = (x: number, y: number, z: number): V3 => ({ x, y, z })
const add = (a: V3, b: V3): V3 => v(a.x + b.x, a.y + b.y, a.z + b.z)
const sub = (a: V3, b: V3): V3 => v(a.x - b.x, a.y - b.y, a.z - b.z)
const mul = (a: V3, k: number): V3 => v(a.x * k, a.y * k, a.z * k)
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z
const cross = (a: V3, b: V3): V3 => v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
const unit = (a: V3): V3 => mul(a, 1 / Math.hypot(a.x, a.y, a.z))
const rad = (d: number) => (d * Math.PI) / 180

/** Drehung von a um die Achse k (Einheitsvektor) um deg Grad (Rodrigues). */
export function rotate(a: V3, k: V3, deg: number): V3 {
  const c = Math.cos(rad(deg))
  const s = Math.sin(rad(deg))
  return add(add(mul(a, c), mul(cross(k, a), s)), mul(k, dot(k, a) * (1 - c)))
}

/** Körperachsen der Puppe (Weltrahmen = Körperrahmen in Grundstellung): links, oben, vorn. */
const L = v(1, 0, 0)
const U = v(0, 1, 0)
const F = v(0, 0, 1)

/** Testfigur in Metern. */
export interface Body {
  thigh: number
  shank: number
  upperArm: number
  forearm: number
  trunk: number
  shoulderWidth: number
  hipWidth: number
  foot: number
  /** Knöchelhöhe über dem Boden. */
  ankleHeight: number
}

export const BODY_A: Body = { thigh: 0.45, shank: 0.43, upperArm: 0.3, forearm: 0.27, trunk: 0.52, shoulderWidth: 0.38, hipWidth: 0.26, foot: 0.22, ankleHeight: 0.07 }
/** Deutlich andere Proportionen (lange Beine, kurzer Rumpf, schmale Schultern) für den Personenwechsel. */
export const BODY_B: Body = { thigh: 0.52, shank: 0.5, upperArm: 0.33, forearm: 0.29, trunk: 0.44, shoulderWidth: 0.3, hipWidth: 0.24, foot: 0.25, ankleHeight: 0.08 }

/**
 * Haltung, Winkel in Grad. Segmentwinkel sind GLOBAL in der Sagittalebene
 * gemessen (0 = senkrecht nach unten, positiv = nach vorn); Abduktion dreht
 * die ganze Gliedmaße um die Vorwärtsachse nach außen.
 */
export interface Pose {
  trunkLean: number
  thighL: number
  thighR: number
  shankL: number
  shankR: number
  upperArmL: number
  upperArmR: number
  forearmL: number
  forearmR: number
  legAbd: number
  armAbd: number
  /** Drehung der ganzen Figur um die Senkrechte (Grad, positiv = nach links). */
  yaw: number
}

export const STAND: Pose = { trunkLean: 0, thighL: 0, thighR: 0, shankL: 0, shankR: 0, upperArmL: 0, upperArmR: 0, forearmL: 0, forearmR: 0, legAbd: 0, armAbd: 0, yaw: 0 }

const down = v(0, -1, 0)

/** 33 Punkte der Puppe im Weltrahmen (Meter, y nach oben, Füße auf dem Boden y = 0). */
export function buildBody(body: Body, pose: Pose): V3[] {
  const P: V3[] = new Array(33)
  const hipMid = v(0, 0, 0)
  const side = (s: 1 | -1) => mul(L, s) // +1 = links
  const hip = (s: 1 | -1) => add(hipMid, mul(side(s), body.hipWidth / 2))
  const trunkDir = rotate(U, L, pose.trunkLean)
  const trunkFwd = rotate(F, L, pose.trunkLean)
  const shoulderMid = add(hipMid, mul(trunkDir, body.trunk))
  const shoulder = (s: 1 | -1) => add(shoulderMid, mul(side(s), body.shoulderWidth / 2))

  const leg = (s: 1 | -1, thighDeg: number, shankDeg: number) => {
    const h = hip(s)
    const tDir = rotate(down, L, thighDeg)
    const sDir = rotate(down, L, shankDeg)
    const knee = add(h, mul(tDir, body.thigh))
    const ankle = add(knee, mul(sDir, body.shank))
    const heel = add(ankle, add(mul(F, -0.25 * body.foot), mul(U, -body.ankleHeight)))
    const toe = add(ankle, add(mul(F, 0.75 * body.foot), mul(U, -body.ankleHeight)))
    // Abduktion: ganze Gliedmaße um die Vorwärtsachse am Hüftpunkt drehen (nach außen).
    const ab = (p: V3) => add(h, rotate(sub(p, h), F, -s * pose.legAbd))
    return [knee, ankle, heel, toe].map(ab)
  }
  const arm = (s: 1 | -1, upperDeg: number, foreDeg: number) => {
    const sh = shoulder(s)
    const uDir = rotate(down, L, upperDeg)
    const fDir = rotate(down, L, foreDeg)
    const elbow = add(sh, mul(uDir, body.upperArm))
    const wrist = add(elbow, mul(fDir, body.forearm))
    const hand = add(wrist, mul(fDir, 0.07))
    const pinky = add(hand, mul(side(s), 0.025))
    const index = add(hand, mul(side(s), -0.02))
    const thumb = add(add(wrist, mul(fDir, 0.03)), add(mul(side(s), -0.035), mul(F, 0.02)))
    const ab = (p: V3) => add(sh, rotate(sub(p, sh), F, -s * pose.armAbd))
    return [elbow, wrist, pinky, index, thumb].map(ab)
  }

  P[11] = shoulder(1)
  P[12] = shoulder(-1)
  P[23] = hip(1)
  P[24] = hip(-1)
  ;[P[25], P[27], P[29], P[31]] = leg(1, pose.thighL, pose.shankL)
  ;[P[26], P[28], P[30], P[32]] = leg(-1, pose.thighR, pose.shankR)
  ;[P[13], P[15], P[17], P[19], P[21]] = arm(1, pose.upperArmL, pose.forearmL)
  ;[P[14], P[16], P[18], P[20], P[22]] = arm(-1, pose.upperArmR, pose.forearmR)
  // Kopf: an der Rumpfachse, Nase vorn.
  const head = add(shoulderMid, mul(trunkDir, 0.2))
  P[0] = add(head, mul(trunkFwd, 0.1))
  const eyeBase = add(add(head, mul(trunkDir, 0.035)), mul(trunkFwd, 0.08))
  P[1] = add(eyeBase, mul(L, 0.015))
  P[2] = add(eyeBase, mul(L, 0.032))
  P[3] = add(eyeBase, mul(L, 0.048))
  P[4] = add(eyeBase, mul(L, -0.015))
  P[5] = add(eyeBase, mul(L, -0.032))
  P[6] = add(eyeBase, mul(L, -0.048))
  P[7] = add(head, mul(L, 0.075))
  P[8] = add(head, mul(L, -0.075))
  const mouth = add(add(head, mul(trunkDir, -0.04)), mul(trunkFwd, 0.085))
  P[9] = add(mouth, mul(L, 0.025))
  P[10] = add(mouth, mul(L, -0.025))

  // Füße auf den Boden: tiefste Fußsohle auf y = 0.
  const floor = Math.min(P[29].y, P[30].y, P[31].y, P[32].y)
  const turned = P.map((p) => rotate(v(p.x, p.y - floor, p.z), U, pose.yaw))
  return turned
}

/** Hüftmitte (Ursprung der Weltkoordinaten der Erkennung). */
export const hipMidOf = (P: V3[]): V3 => mul(add(P[23], P[24]), 0.5)

export interface Camera {
  /** Blickwinkel um die Person: 0 = von vorn, 90 = von ihrer rechten Seite, 45 = schräg. */
  viewDeg: number
  /** Abstand zur Hüftmitte waagerecht (m). */
  distance: number
  /** Höhe der Kamera (m). */
  height: number
  /** Bildgröße in Pixeln. */
  width: number
  heightPx: number
  /** Senkrechter Bildwinkel (Grad). */
  vfovDeg: number
  /** Drehung des Telefons um die Blickachse (Grad), 0 = aufrecht. */
  rollDeg: number
}

/** Hochformat 1080×1920, 65° senkrechter Bildwinkel, 2,8 m, Kamera auf Hüfthöhe: frei gewählte Prüfkamera. */
export const PHONE_PORTRAIT: Camera = { viewDeg: 90, distance: 2.8, height: 0.95, width: 1080, heightPx: 1920, vfovDeg: 65, rollDeg: 0 }

interface CamFrame {
  c: V3
  r: V3
  d: V3
  k: V3
  f: number
}

export function cameraFrame(cam: Camera, target: V3): CamFrame {
  const yaw = rad(cam.viewDeg)
  // Kamera vor der Person (+vorn) bzw. an ihrer rechten Seite (−links).
  const dir = add(mul(F, Math.cos(yaw)), mul(L, -Math.sin(yaw)))
  const c = add(v(target.x, 0, target.z), add(mul(dir, cam.distance), v(0, cam.height, 0)))
  const k = unit(sub(target, c))
  let r = unit(cross(k, U))
  let d = cross(k, r)
  if (cam.rollDeg) {
    r = rotate(r, k, cam.rollDeg)
    d = rotate(d, k, cam.rollDeg)
  }
  const f = cam.heightPx / 2 / Math.tan(rad(cam.vfovDeg) / 2)
  return { c, r, d, k, f }
}

/** Gauß-Zufall mit festem Keim (mulberry32 + Box-Muller). */
export function gauss(seed = 1) {
  let a = seed >>> 0
  const uni = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return () => {
    const u = Math.max(uni(), 1e-12)
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * uni())
  }
}

export interface Noise {
  /** Bild-x/y in Bildhöhen (isotrop). */
  image: number
  /** Bild-z in Bildhöhen. */
  imageZ: number
  /** Welt x/y in Metern. */
  world: number
  /** Welt z in Metern. */
  worldZ: number
  /** Systematische Tiefenstauchung: Tiefe relativ zur Hüftmitte × Faktor (1 = keine). */
  depthScale: number
}

export const NO_NOISE: Noise = { image: 0, imageZ: 0, world: 0, worldZ: 0, depthScale: 1 }

export interface Rendered {
  frame: SkeletonFrame
  raw: RawPoint[]
  rawWorld: RawPoint[]
  /** Wahrheit: Weltpunkte der Puppe im Kamerarahmen (Meter, Hüftmitte = 0, y nach unten). */
  truthWorld: V3[]
}

/** Hüftmitte der Testfigur A im Stand: Ziel einer festen, waagerechten Kamera auf Hüfthöhe. */
export const STAND_TARGET: V3 = { x: 0, y: BODY_A.ankleHeight + BODY_A.shank + BODY_A.thigh, z: 0 }

/**
 * Puppe abbilden. Sichtbarkeit je Punkt (Vorgabe 0,95) und presence 0,98;
 * `visibility` überschreibt einzelne Punkte. `target`: Punkt, auf den die
 * Kamera zielt (fest = Telefon steht still); ohne Angabe die Hüftmitte
 * dieses Bildes (die Kamera folgt der Person).
 */
export function render(points: V3[], cam: Camera, t: number, noise: Noise = NO_NOISE, rnd: () => number = gauss(1), visibility: Record<number, number> = {}, target?: V3): Rendered {
  const hm = hipMidOf(points)
  const C = cameraFrame(cam, target ?? hm)
  const toCam = (p: V3) => {
    const q = sub(p, C.c)
    return v(dot(q, C.r), dot(q, C.d), dot(q, C.k))
  }
  const hc = toCam(hm)
  const aspect = cam.width / cam.heightPx
  const raw: RawPoint[] = []
  const rawWorld: RawPoint[] = []
  const truthWorld: V3[] = []
  for (let i = 0; i < 33; i++) {
    const pc = toCam(points[i])
    const u = (C.f * pc.x) / pc.z + cam.width / 2
    const w = (C.f * pc.y) / pc.z + cam.heightPx / 2
    // MediaPipe-ähnlich: z relativ zur Hüftmitte, im Maßstab der Bildbreite (schwache Perspektive).
    const zRel = (pc.z - hc.z) * noise.depthScale
    const zNorm = (zRel * C.f) / hc.z / cam.width
    const vis = visibility[i] ?? 0.95
    raw.push({
      x: u / cam.width + (noise.image * rnd()) / aspect,
      y: w / cam.heightPx + noise.image * rnd(),
      z: zNorm + (noise.imageZ * rnd()) / aspect,
      visibility: vis,
      presence: 0.98,
    })
    const wt = sub(toCam(points[i]), hc)
    truthWorld.push(wt)
    rawWorld.push({ x: wt.x + noise.world * rnd(), y: wt.y + noise.world * rnd(), z: wt.z * noise.depthScale + noise.worldZ * rnd(), visibility: vis, presence: 0.98 })
  }
  const frame = toSkeletonFrame({ t, aspect, landmarks: raw, worldLandmarks: rawWorld })
  if (!frame) throw new Error('Rahmen ungültig')
  return { frame, raw, rawWorld, truthWorld }
}

// --- Bewegungen ---------------------------------------------------------------------------

/** Kniebeuge, s = 0 (Stand) … 1 (tief). Knie leicht nach außen. */
export function squatPose(s: number, base: Pose = STAND): Pose {
  return { ...base, thighL: 85 * s, thighR: 85 * s, shankL: -35 * s, shankR: -35 * s, trunkLean: 40 * s, legAbd: 8 * s, upperArmL: 70 * s, upperArmR: 70 * s, forearmL: 80 * s, forearmR: 80 * s }
}

/** Bizepscurl beidseitig, s = 0 (gestreckt) … 1 (gebeugt, 140°). */
export function curlPose(s: number, base: Pose = STAND): Pose {
  return { ...base, upperArmL: 5, upperArmR: 5, forearmL: 5 + 140 * s, forearmR: 5 + 140 * s }
}

/** Laufen, Phase φ in Grad: Beine und Arme gegengleich, Knie im Schwung stärker gebeugt. */
export function runPose(phaseDeg: number, base: Pose = STAND): Pose {
  const leg = (ph: number) => {
    const thigh = 30 * Math.sin(rad(ph))
    const flex = 25 + 55 * Math.max(0, Math.sin(rad(ph + 60)))
    return { thigh, shank: thigh - flex }
  }
  const l = leg(phaseDeg)
  const r = leg(phaseDeg + 180)
  return { ...base, trunkLean: 8, thighL: l.thigh, shankL: l.shank, thighR: r.thigh, shankR: r.shank, upperArmL: -25 * Math.sin(rad(phaseDeg)), upperArmR: 25 * Math.sin(rad(phaseDeg)), forearmL: 70 - 25 * Math.sin(rad(phaseDeg)), forearmR: 70 + 25 * Math.sin(rad(phaseDeg)) }
}

/** Kosinusförmige Wiederholung 0 → 1 → 0 mit Periode in Sekunden. */
export const cycle = (t: number, period: number) => (1 - Math.cos((2 * Math.PI * t) / period)) / 2
