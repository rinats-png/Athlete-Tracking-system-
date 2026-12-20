/**
 * Künstlicher Springer mit bekannter Wahrheit (R12.12, docs/r12/sprungdiagnostik.md).
 *
 * Erzeugt Körperpunkte im Format von MediaPipe Pose (33 Punkte, Videopixel,
 * Sichtbarkeit) für Countermovement Jump, Squat Jump, Niedersprung,
 * Sprungserie, einbeinigen Sprung und Standweitsprung, seitlich gefilmt.
 *
 * Modell: Fuß als starrer Körper (Fußspitze, Ferse, Knöchel) mit
 * Plantarflexion um die Fußspitze; Knie aus zwei gleich langen Segmenten;
 * im Flug folgt der Knöchel einer Wurfparabel mit g, Fußwinkel und Abstand
 * Hüfte–Knöchel ändern sich linear (die Beschleunigung der Hüfte bleibt g).
 * Die Wahrheit (Absprung = letzter Fuß verlässt den Boden, Landung = erster
 * Fuß berührt ihn) wird aus dem stetigen Modell auf 0,1 ms bestimmt — so,
 * wie eine Kontaktmatte sie messen würde.
 *
 * Bildzeiten: echte Bildrate mit zufälliger Phase und optionaler Schwankung,
 * Dateizeit = Zeitlupenfaktor × Echtzeit. Rauschen auf allen Punkten,
 * Aussetzer (Bild ohne Person) zufällig oder in einem Fenster.
 *
 * Nur für Prüffälle; nicht Teil der App.
 */
import { rng } from '../src/domain/gaitSynthetic'
import type { GaitPoint } from '../src/domain/gait'
import type { JumpTest } from '../src/domain/jump'

const G = 9.81

export interface SynthJumpParams {
  test: JumpTest
  realFps: number
  /** Dateizeit = Faktor × Echtzeit (Zeitlupe mit gedehnten Zeitstempeln). */
  slowFactor: number
  /** Versatz des ersten Bildes in Bildintervallen [0, 1). */
  phase: number
  noisePx: number
  /** Schwankung der Bildabstände (Anteil eines Intervalls, gleichverteilt ±). */
  jitter: number
  /** Anteil Bilder ohne Person (zufällig). */
  dropout: number
  /** Fenster ohne Erkennung (echte Sekunden ab Beginn der Bewegung). */
  dropWindow: [number, number] | null
  pxPerM: number
  tiltDeg: number
  /** Oberschenkel + Unterschenkel (m). */
  legM: number
  /** Flugzeit(en) in s; Serie: je Sprung. */
  flightS: number[]
  /** Kontaktzeit(en) in s: Niedersprung eine, Serie je Kontakt zwischen zwei Sprüngen. */
  contactS: number[]
  depthM: number
  boxM: number
  /** Hüfte bei der Landung um so viel tiefer (relativ zum Fuß) als beim Absprung. */
  landingFlexM: number
  /** Rechter Fuß verlässt den Boden und landet um so viel später (s). */
  footLagS: number
  /** Standweitsprung: Fußspitze beim Absprung bis Ferse bei der Landung (m). */
  distanceM: number
  /** Squat Jump: Absinken nach dem Halten (Gegenbewegung, m). */
  sjDipM: number
  /** Squat Jump ohne Halten (direkt aus der Bewegung). */
  sjNoHold: boolean
  /** Sichtbarkeit der abgewandten Seite (rechts). */
  farVisibility: number
  seed: number
}

export const SYNTH_DEFAULTS: SynthJumpParams = {
  test: 'cmj',
  realFps: 240,
  slowFactor: 1,
  phase: 0.37,
  noisePx: 2,
  jitter: 0,
  dropout: 0,
  dropWindow: null,
  pxPerM: 600,
  tiltDeg: 1.5,
  legM: 0.86,
  flightS: [0.5],
  contactS: [0.22],
  depthM: 0.3,
  boxM: 0.4,
  landingFlexM: 0,
  footLagS: 0,
  distanceM: 2.0,
  sjDipM: 0,
  sjNoHold: false,
  farVisibility: 0.9,
  seed: 1,
}

export interface SynthTruth {
  /** Echte Zeiten relativ zum ersten Bild (s). */
  events: { kind: 'takeoff' | 'landing'; t: number }[]
  flights: number[]
  contacts: number[]
  distanceM: number | null
  /** Springendes Bein beim einbeinigen Sprung. */
  jumpSide: 'L' | 'R' | null
}

export interface SynthJump {
  /** Dateizeiten (s). */
  t: number[]
  frames: (GaitPoint[] | null)[]
  truth: SynthTruth
  width: number
  height: number
  /** Videopixel zweier Bodenpunkte 1 m auseinander in der Sprungebene (Kalibrierung). */
  calibration: { a: { x: number; y: number }; b: { x: number; y: number }; meters: number }
  params: SynthJumpParams
}

type V = { x: number; z: number }
const v = (x: number, z: number): V => ({ x, z })
const add = (a: V, b: V): V => v(a.x + b.x, a.z + b.z)
const lerp = (a: number, b: number, s: number) => a + (b - a) * s
const lerpV = (a: V, b: V, s: number): V => v(lerp(a.x, b.x, s), lerp(a.z, b.z, s))
const rad = (d: number) => (d * Math.PI) / 180

/** Fußpunkte relativ zur Fußspitze, flach: Ferse 0,21 m dahinter, Knöchel 0,15 m dahinter und 0,07 m hoch. */
const HEEL = v(-0.21, 0)
const ANKLE = v(-0.15, 0.07)
/** Drehung um die Fußspitze: φ > 0 hebt die Ferse (Plantarflexion). */
const rot = (p: V, phiDeg: number): V => {
  const c = Math.cos(rad(phiDeg))
  const s = Math.sin(rad(phiDeg))
  return v(p.x * c + p.z * s, -p.x * s + p.z * c)
}
interface Foot {
  toe: V
  heel: V
  ankle: V
}
const footFromToe = (toe: V, phi: number): Foot => ({ toe, heel: add(toe, rot(HEEL, phi)), ankle: add(toe, rot(ANKLE, phi)) })
const footFromHeel = (heel: V, phi: number): Foot => {
  const toe = v(heel.x - rot(HEEL, phi).x, heel.z - rot(HEEL, phi).z)
  return footFromToe(toe, phi)
}
const footFromAnkle = (ankle: V, phi: number): Foot => {
  const toe = v(ankle.x - rot(ANKLE, phi).x, ankle.z - rot(ANKLE, phi).z)
  return footFromToe(toe, phi)
}
const lowest = (f: Foot) => Math.min(f.toe.z, f.heel.z)

/** Hermite-Kurve zwischen zwei Zuständen (Lage, Geschwindigkeit) über die Dauer d. */
function hermite(p0: number, v0: number, p1: number, v1: number, d: number, s: number): number {
  const s2 = s * s
  const s3 = s2 * s
  return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * d * v0 + (-2 * s3 + 3 * s2) * p1 + (s3 - s2) * d * v1
}
const ease = (s: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, s)))

interface Body {
  hip: V
  feet: { L: Foot; R: Foot }
}

/** Zeitplan: Funktion der echten Zeit (s) → Körper, dazu die Gesamtdauer. */
function choreography(p: SynthJumpParams): { at: (t: number) => Body; duration: number; jumpSide: 'L' | 'R' | null } {
  const leg = p.legM
  const PHI_TO = 40
  const standToe = v(0.15, 0)
  const ankleFlat = footFromToe(standToe, 0).ankle
  const hipStand = (ankle: V) => add(ankle, v(-0.02, 0.985 * leg))
  const H0 = hipStand(ankleFlat).z
  const toFoot = footFromToe(standToe, PHI_TO)
  const hipTO = add(toFoot.ankle, v(-0.01, 0.995 * leg))

  type Seg = { from: number; to: number; at: (t: number) => Body }
  const segs: Seg[] = []
  let now = 0
  const push = (d: number, at: (s: number, t: number) => Body) => {
    const from = now
    segs.push({ from, to: from + d, at: (t) => at(Math.min(1, Math.max(0, (t - from) / d)), t - from) })
    now += d
  }
  const both = (f: Foot): { L: Foot; R: Foot } => ({ L: f, R: f })

  /** Flug von einem Fuß am Boden (Absprung) zu einem anderen (Landung). */
  const flight = (T: number, f0: Foot, f1: Foot, phi0: number, phi1: number, off0: V, off1: V) =>
    push(T, (s, tau) => {
      const ankle = add(lerpV(f0.ankle, f1.ankle, s), v(0, (G * T * tau) / 2 - (G * tau * tau) / 2))
      const foot = footFromAnkle(ankle, lerp(phi0, phi1, s))
      return { hip: add(ankle, lerpV(off0, off1, s)), feet: both(foot) }
    })

  /** Landung mit Fußspitze voran und Abfangen bis zum Stand; Hüfte startet mit Lage und Geschwindigkeit. */
  const landAndStand = (toe: V, phi: number, hip0: V, vHip: number, depth: number) => {
    push(0.08, (s) => ({ hip: v(hip0.x, hip0.z + vHip * 0.08 * s), feet: both(footFromToe(toe, lerp(phi, 0, s))) }))
    const hip1 = v(hip0.x, hip0.z + vHip * 0.08)
    const flatAnkle = footFromToe(toe, 0).ankle
    const stand = hipStand(flatAnkle)
    push(0.3, (s) => ({ hip: v(lerp(hip1.x, stand.x, s), hermite(hip1.z, vHip, stand.z - depth, 0, 0.3, s)), feet: both(footFromToe(toe, 0)) }))
    push(0.5, (s) => ({ hip: v(stand.x, hermite(stand.z - depth, 0, stand.z, 0, 0.5, s)), feet: both(footFromToe(toe, 0)) }))
    push(0.8, () => ({ hip: stand, feet: both(footFromToe(toe, 0)) }))
  }

  /** Gegenbewegung und Abdruck vom Stand bis zum Absprung (Geschwindigkeit v0 am Ende). */
  const countermovement = (v0: number, depth: number) => {
    push(0.8, () => ({ hip: hipStand(ankleFlat), feet: both(footFromToe(standToe, 0)) }))
    push(0.5, (s) => ({ hip: v(hipStand(ankleFlat).x, H0 - depth * ease(s)), feet: both(footFromToe(standToe, 0)) }))
    push(0.3, (s) => {
      const phi = s < 0.5 ? 0 : PHI_TO * ((s - 0.5) / 0.5) ** 2
      return { hip: v(lerp(hipStand(ankleFlat).x, hipTO.x, s), hermite(H0 - depth, 0, hipTO.z, v0, 0.3, s)), feet: both(footFromToe(standToe, phi)) }
    })
  }

  const T0 = p.flightS[0]
  const v0 = (G * T0) / 2
  const flexOff = (off: V) => v(off.x, off.z - p.landingFlexM)
  const offTO = v(hipTO.x - toFoot.ankle.x, hipTO.z - toFoot.ankle.z)

  if (p.test === 'cmj' || p.test === 'single') {
    countermovement(v0, p.depthM)
    flight(T0, toFoot, toFoot, PHI_TO, PHI_TO, offTO, flexOff(offTO))
    const hipLd = add(toFoot.ankle, flexOff(offTO))
    landAndStand(standToe, PHI_TO, hipLd, -v0, 0.22)
  } else if (p.test === 'sj') {
    push(0.8, () => ({ hip: hipStand(ankleFlat), feet: both(footFromToe(standToe, 0)) }))
    push(0.6, (s) => ({ hip: v(hipStand(ankleFlat).x, H0 - p.depthM * ease(s)), feet: both(footFromToe(standToe, 0)) }))
    if (!p.sjNoHold) push(2.0, () => ({ hip: v(hipStand(ankleFlat).x, H0 - p.depthM), feet: both(footFromToe(standToe, 0)) }))
    if (p.sjDipM > 0) push(0.25, (s) => ({ hip: v(hipStand(ankleFlat).x, H0 - p.depthM - p.sjDipM * Math.sin(Math.PI * s)), feet: both(footFromToe(standToe, 0)) }))
    push(0.3, (s) => {
      const phi = s < 0.5 ? 0 : PHI_TO * ((s - 0.5) / 0.5) ** 2
      return { hip: v(lerp(hipStand(ankleFlat).x, hipTO.x, s), hermite(H0 - p.depthM, 0, hipTO.z, v0, 0.3, s)), feet: both(footFromToe(standToe, phi)) }
    })
    flight(T0, toFoot, toFoot, PHI_TO, PHI_TO, offTO, flexOff(offTO))
    landAndStand(standToe, PHI_TO, add(toFoot.ankle, flexOff(offTO)), -v0, 0.22)
  } else if (p.test === 'dj') {
    const boxToe = v(-0.35, p.boxM)
    const boxAnkle = footFromToe(boxToe, 0).ankle
    push(0.8, () => ({ hip: hipStand(boxAnkle), feet: both(footFromToe(boxToe, 0)) }))
    // Vom Kasten fallen: Körper starr, freier Fall, nach vorn bis über den Landepunkt
    const fall = Math.sqrt((2 * p.boxM) / G)
    const offBox = v(hipStand(boxAnkle).x - boxAnkle.x, hipStand(boxAnkle).z - boxAnkle.z)
    push(fall, (s, tau) => {
      const toe = v(lerp(boxToe.x, standToe.x, s), p.boxM - (G * tau * tau) / 2)
      const foot = footFromToe(toe, 20 * Math.min(1, tau / 0.1))
      return { hip: add(foot.ankle, offBox), feet: both(foot) }
    })
    const vTd = -G * fall
    const hipTd = add(footFromToe(standToe, 20).ankle, offBox)
    const tc = p.contactS[0]
    push(tc, (s) => {
      const phi = s < 0.4 ? lerp(20, 0, s / 0.4) : s < 0.65 ? 0 : PHI_TO * ((s - 0.65) / 0.35) ** 2
      return { hip: v(lerp(hipTd.x, hipTO.x, s), hermite(hipTd.z, vTd, hipTO.z, v0, tc, s)), feet: both(footFromToe(standToe, phi)) }
    })
    flight(T0, toFoot, toFoot, PHI_TO, PHI_TO, offTO, flexOff(offTO))
    landAndStand(standToe, PHI_TO, add(toFoot.ankle, flexOff(offTO)), -v0, 0.22)
  } else if (p.test === 'rj') {
    countermovement(v0, p.depthM * 0.6)
    for (let j = 0; j < p.flightS.length; j++) {
      const T = p.flightS[j]
      flight(T, toFoot, toFoot, PHI_TO, PHI_TO, offTO, offTO)
      const vLd = -(G * T) / 2
      if (j + 1 < p.flightS.length) {
        const tc = p.contactS[j] ?? p.contactS[p.contactS.length - 1]
        const vNext = (G * p.flightS[j + 1]) / 2
        // Kontakt auf dem Vorfuß: Ferse senkt sich halb und hebt sich wieder
        push(tc, (s) => ({ hip: v(hipTO.x, hermite(hipTO.z, vLd, hipTO.z, vNext, tc, s)), feet: both(footFromToe(standToe, PHI_TO - 25 * Math.sin(Math.PI * s))) }))
      } else landAndStand(standToe, PHI_TO, hipTO, vLd, 0.2)
    }
  } else {
    // Standweitsprung: Landung mit der Ferse voran bei distanceM vor der Absprung-Fußspitze
    countermovement(v0, p.depthM)
    const PHI_LD = -15
    const ldFoot = footFromHeel(v(standToe.x + p.distanceM, 0), PHI_LD)
    const offLd = v(-0.45, 0.88 * leg)
    flight(T0, toFoot, ldFoot, PHI_TO, PHI_LD, offTO, offLd)
    const hip0 = add(ldFoot.ankle, offLd)
    push(0.08, (s) => {
      const f = footFromHeel(ldFoot.heel, lerp(PHI_LD, 0, s))
      return { hip: v(hip0.x, hip0.z - v0 * 0.08 * s), feet: both(f) }
    })
    const flat = footFromHeel(ldFoot.heel, 0)
    const stand = hipStand(flat.ankle)
    const hip1 = v(hip0.x, hip0.z - v0 * 0.08)
    push(0.4, (s) => ({ hip: v(lerp(hip1.x, stand.x, s), hermite(hip1.z, -v0, stand.z - 0.3, 0, 0.4, s)), feet: both(flat) }))
    push(0.5, (s) => ({ hip: v(stand.x, hermite(stand.z - 0.3, 0, stand.z, 0, 0.5, s)), feet: both(flat) }))
    push(0.8, () => ({ hip: stand, feet: both(flat) }))
  }

  const duration = now
  const base = (t: number): Body => {
    const seg = segs.find((s) => t < s.to) ?? segs[segs.length - 1]
    return seg.at(t)
  }
  const at = (t: number): Body => {
    const b = base(t)
    if (p.test === 'single') {
      // Freies Bein (rechts) bleibt gebeugt hinter dem Körper in der Luft
      const toe = v(b.hip.x - 0.3, b.hip.z - 0.6)
      return { hip: b.hip, feet: { L: b.feet.L, R: footFromToe(toe, 30) } }
    }
    if (p.footLagS !== 0) {
      const lagged = base(Math.max(0, t - p.footLagS))
      return { hip: b.hip, feet: { L: b.feet.L, R: lagged.feet.R } }
    }
    return b
  }
  return { at, duration, jumpSide: p.test === 'single' ? 'L' : null }
}

/** Knie aus Hüfte und Knöchel (zwei Segmente je leg/2), Knie nach vorn (+x). */
function knee(hip: V, ankle: V, leg: number): V {
  const l = leg / 2
  const dx = ankle.x - hip.x
  const dz = ankle.z - hip.z
  const d = Math.hypot(dx, dz)
  const mid = v(hip.x + dx / 2, hip.z + dz / 2)
  if (d >= 2 * l || d === 0) return mid
  const hgt = Math.sqrt(l * l - (d / 2) ** 2)
  // Senkrechte zur Linie Hüfte→Knöchel, nach vorn
  let nx = -dz / d
  let nz = dx / d
  if (nx < 0) {
    nx = -nx
    nz = -nz
  }
  return v(mid.x + nx * hgt, mid.z + nz * hgt)
}

export function syntheticJump(params: Partial<SynthJumpParams> = {}): SynthJump {
  const p: SynthJumpParams = { ...SYNTH_DEFAULTS, ...params }
  const r = rng(p.seed)
  const { at, duration, jumpSide } = choreography(p)
  const landscape = p.test === 'slj'
  const width = landscape ? 1920 : 1080
  const height = landscape ? 1080 : 1920
  const cx = landscape ? 420 : width * 0.45
  const cy = height * 0.88
  const th = rad(p.tiltDeg)
  const toImg = (w: V) => {
    const x = w.x * Math.cos(th) - w.z * Math.sin(th)
    const z = w.x * Math.sin(th) + w.z * Math.cos(th)
    return { x: cx + p.pxPerM * x, y: cy - p.pxPerM * z }
  }

  // Wahrheit aus dem stetigen Modell (0,1 ms)
  const dt = 1e-4
  const air = (b: Body) => {
    if (p.test === 'single') return lowest(b.feet.L) > 1e-6
    return Math.min(lowest(b.feet.L), lowest(b.feet.R)) > 1e-6
  }
  // Niedersprung: der Kasten zählt als «Luft» über dem Boden
  const events: { kind: 'takeoff' | 'landing'; t: number }[] = []
  let prev = air(at(0))
  for (let t = dt; t < duration; t += dt) {
    const now = air(at(t))
    if (now !== prev) events.push({ kind: now ? 'takeoff' : 'landing', t })
    prev = now
  }

  // Bilder
  const step = 1 / p.realFps
  const tReal: number[] = []
  for (let k = 0; ; k++) {
    const t = (k + p.phase) * step + (p.jitter ? r.uniform(-p.jitter, p.jitter) * step : 0)
    if (t >= duration) break
    if (tReal.length && t <= tReal[tReal.length - 1]) continue
    tReal.push(t)
  }
  const t0 = tReal[0]
  const frames: (GaitPoint[] | null)[] = tReal.map((t) => {
    if (p.dropout > 0 && r.uniform() < p.dropout) return null
    if (p.dropWindow && t >= p.dropWindow[0] && t <= p.dropWindow[1]) return null
    const b = at(t)
    const pts: GaitPoint[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.95 }))
    const put = (i: number, w: V, vis = 0.95) => {
      const q = toImg(w)
      pts[i] = { x: q.x + r.normal() * p.noisePx, y: q.y + r.normal() * p.noisePx, v: vis }
    }
    // Rumpf neigt sich mit der Beugung (Hüfte näher am Knöchel) nach vorn
    const ankleZ = Math.min(b.feet.L.ankle.z, b.feet.R.ankle.z)
    const lean = rad(10 + 35 * Math.min(1, Math.max(0, (0.985 * p.legM - (b.hip.z - ankleZ)) / 0.4)))
    const shoulder = add(b.hip, v(0.5 * Math.sin(lean), 0.5 * Math.cos(lean)))
    const nose = add(shoulder, v(0.1, 0.2))
    put(0, nose)
    for (let i = 1; i <= 10; i++) put(i, add(nose, v(-0.03 + 0.01 * (i % 3), 0.02 * ((i % 4) - 1))))
    for (const [side, dx, vis] of [['L', 0, 0.95], ['R', 0.012, p.farVisibility]] as const) {
      const off = v(dx, 0)
      const s = side === 'L' ? 0 : 1
      const f = b.feet[side]
      const hip = add(b.hip, off)
      put(11 + s, add(shoulder, off), vis)
      put(13 + s, add(shoulder, v(dx + 0.02, -0.28)), vis)
      put(15 + s, add(shoulder, v(dx + 0.06, -0.52)), vis)
      for (const k of [17, 19, 21]) put(k + s, add(shoulder, v(dx + 0.08, -0.58)), vis)
      put(23 + s, hip, vis)
      put(25 + s, add(knee(b.hip, f.ankle, p.legM), off), vis)
      put(27 + s, add(f.ankle, off), vis)
      put(29 + s, add(f.heel, off), vis)
      put(31 + s, add(f.toe, off), vis)
    }
    return pts
  })

  // Wahrheit relativ zum ersten Bild
  const rel = events.map((e) => ({ kind: e.kind, t: e.t - t0 }))
  const flights: number[] = []
  const contacts: number[] = []
  for (let k = 0; k + 1 < rel.length; k++) {
    if (rel[k].kind === 'takeoff' && rel[k + 1].kind === 'landing') flights.push(rel[k + 1].t - rel[k].t)
    if (rel[k].kind === 'landing' && rel[k + 1].kind === 'takeoff') contacts.push(rel[k + 1].t - rel[k].t)
  }
  let distanceM: number | null = null
  if (p.test === 'slj') {
    const to = events.find((e) => e.kind === 'takeoff')!
    const ld = events.find((e) => e.kind === 'landing' && e.t > to.t)!
    const bt = at(to.t - dt)
    const bl = at(ld.t + 0.02)
    distanceM = Math.min(bl.feet.L.heel.x, bl.feet.R.heel.x) - Math.max(bt.feet.L.toe.x, bt.feet.R.toe.x)
  }
  const ca = toImg(v(0, 0))
  const cb = toImg(v(1, 0))
  return {
    t: tReal.map((t) => t * p.slowFactor),
    frames,
    truth: { events: rel, flights, contacts, distanceM, jumpSide },
    width,
    height,
    calibration: { a: { x: ca.x, y: ca.y }, b: { x: cb.x, y: cb.y }, meters: 1 },
    params: p,
  }
}
