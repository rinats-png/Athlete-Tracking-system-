/**
 * Künstliche Hantelscheibe für die Prüffälle des Hantelwegs — nachgebaut nach
 * `bewegungsanalyse/bewegung/synthetik.py` (`hantel_bahn`, `kuenstliche_hantel`):
 * dieselbe Bahn (Exzentrik und Konzentrik als Kosinus, Ermüdung über längere
 * Konzentrik), dieselben Störungen (Bildrauschen, senkrechte Bewegungsunschärfe,
 * eine zweite Scheibe im Hintergrund, Person und Stange hinter der Scheibe),
 * gerendert als RGBA wie `ImageData.data`. Kein Browser nötig.
 */

export interface SynthParams {
  reps?: number
  /** Bewegungsumfang in m. */
  travel?: number
  /** Dauer der Konzentrik je Wiederholung in s (Ermüdung). */
  concentric?: number[]
  eccentric?: number
  pause?: number
  /** Seitliche Abweichung in m. */
  lateralAmp?: number
  /** Scheibendurchmesser in m. */
  plate?: number
  pxPerM?: number
  width?: number
  height?: number
  fps?: number
  /** Zeitversatz des ersten Bildes (0 … 1/fps). */
  phase?: number
  /** Schwankung der Bildzeitpunkte in ms (variable Bildrate wie bei Telefonen), gleichverteilt ±. */
  jitterMs?: number
  /** Drehung der Hantelachse zur Kamera in Grad (Ellipse). */
  tiltDeg?: number
  noise?: number
  blur?: boolean
  distractor?: boolean
  seed?: number
}

export interface SynthRep {
  startConc: number
  endConc: number
  meanVelocity: number
  peakVelocity: number
  travel: number
  lateralSpan: number
}

export interface SynthVideo {
  t: number[]
  width: number
  height: number
  /** RGBA-Bild Nummer i (wie ImageData.data). */
  frame: (i: number) => Uint8ClampedArray
  truth: { reps: SynthRep[]; centerPx: { x: number; y: number }[]; pxPerM: number; platePx: number }
  params: Required<SynthParams>
}

function rng(seed: number) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  let spare: number | null = null
  const normal = () => {
    if (spare != null) {
      const s = spare
      spare = null
      return s
    }
    const u = Math.max(1e-12, next())
    const v = next()
    const r = Math.sqrt(-2 * Math.log(u))
    spare = r * Math.sin(2 * Math.PI * v)
    return r * Math.cos(2 * Math.PI * v)
  }
  return { next, normal }
}

/** Bahn der Scheibenmitte (m, oben positiv) und Wahrheit je Wiederholung (wie `hantel_bahn`). */
export function barTrajectory(p: Required<SynthParams>, t: number[]) {
  const x = t.map(() => 0)
  const y = t.map(() => 0)
  const reps: SynthRep[] = []
  let t0 = 0.6
  const top = 1.4
  const kd = [...p.concentric]
  while (kd.length < p.reps) kd.push(kd[kd.length - 1])
  for (let k = 0; k < p.reps; k++) {
    const ta = t0
    const tb = ta + p.eccentric
    const tc = tb + kd[k]
    t.forEach((tt, i) => {
      if (tt >= ta && tt < tb) {
        const s = (tt - ta) / p.eccentric
        y[i] = (-p.travel * (1 - Math.cos(Math.PI * s))) / 2
        x[i] = p.lateralAmp * Math.sin(Math.PI * s)
      } else if (tt >= tb && tt < tc) {
        const s = (tt - tb) / kd[k]
        y[i] = (-p.travel * (1 + Math.cos(Math.PI * s))) / 2
        x[i] = -p.lateralAmp * 0.6 * Math.sin(Math.PI * s)
      }
    })
    reps.push({
      startConc: tb,
      endConc: tc,
      meanVelocity: p.travel / kd[k],
      peakVelocity: (p.travel * Math.PI) / (2 * kd[k]),
      travel: p.travel,
      lateralSpan: p.lateralAmp ? p.lateralAmp * 1.6 : 0,
    })
    t0 = tc + p.pause
  }
  return { x, y: y.map((v) => v + top), reps, end: t0 }
}

export function synthBarVideo(params: SynthParams = {}): SynthVideo {
  const p: Required<SynthParams> = {
    reps: 4,
    travel: 0.55,
    concentric: [0.7, 0.8, 0.95, 1.15],
    eccentric: 1.2,
    pause: 0.5,
    lateralAmp: 0.03,
    plate: 0.45,
    pxPerM: 150,
    width: 640,
    height: 360,
    fps: 60,
    phase: 0,
    jitterMs: 0,
    tiltDeg: 15,
    noise: 6,
    blur: true,
    distractor: true,
    seed: 0,
    ...params,
  }
  const R = rng(p.seed)
  const { end } = barTrajectory(p, [0])
  const n = Math.floor((end + 0.5) * p.fps)
  const t = Array.from({ length: n }, (_, i) => p.phase + i / p.fps + (i > 0 ? (R.next() * 2 - 1) * p.jitterMs * 1e-3 : 0))
  const traj = barTrajectory(p, t)
  const W = p.width
  const H = p.height
  const s = p.pxPerM
  const k = s / 300 // Größen wie in synthetik.py (dort 300 px/m)
  const cx = traj.x.map((v) => W * 0.5 + s * v)
  const cy = traj.y.map((v) => H * 0.95 - s * v)
  const r = 0.5 * p.plate * s
  const ab = Math.cos((p.tiltDeg * Math.PI) / 180)

  // Hintergrund: senkrechter Verlauf, Boden, Störkreis.
  const bg = new Float32Array(W * H)
  for (let y = 0; y < H; y++) {
    const v = 90 + (70 * y) / (H - 1)
    for (let x = 0; x < W; x++) bg[y * W + x] = v
  }
  fillRect(bg, W, H, 0, Math.floor(H * 0.97), W, H, 70)
  if (p.distractor) {
    fillEllipse(bg, W, H, W * 0.12, H * 0.75, r * 0.7, r * 0.7, 40)
    fillEllipse(bg, W, H, W * 0.12, H * 0.75, r * 0.12, r * 0.12, 160)
  }

  const frame = (i: number) => {
    const img = new Float32Array(bg)
    const px = cx[i]
    const py = cy[i]
    // Person als grobe Fläche hinter der Scheibe, Stange nach links.
    fillRect(img, W, H, px - 60 * k, py - 40 * k, px + 60 * k, H * 0.97, 87)
    fillRect(img, W, H, px - 400 * k, py - 3 * k, px + 10 * k, py + 3 * k, 180)
    fillEllipse(img, W, H, px, py, r * ab, r, 30)
    strokeEllipse(img, W, H, px, py, r * 0.92 * ab, r * 0.92, Math.max(1, 3 * k), 55)
    fillEllipse(img, W, H, px, py, r * 0.12 * ab, r * 0.12, 190)
    let out: Float32Array = img
    if (p.blur && i > 0 && i < n - 1) {
      const v = (Math.abs(cy[i + 1] - cy[i - 1]) / 2) * 0.5 // halbe Belichtung
      const kk = Math.max(1, Math.round(v))
      if (kk > 1) out = verticalBox(img, W, H, kk)
    }
    const rgba = new Uint8ClampedArray(W * H * 4)
    for (let j = 0; j < W * H; j++) {
      const g = out[j] + R.normal() * p.noise
      rgba[4 * j] = g
      rgba[4 * j + 1] = g
      rgba[4 * j + 2] = g
      rgba[4 * j + 3] = 255
    }
    return rgba
  }
  return {
    t,
    width: W,
    height: H,
    frame,
    truth: { reps: traj.reps, centerPx: cx.map((x, i) => ({ x, y: cy[i] })), pxPerM: s, platePx: 2 * r },
    params: p,
  }
}

function fillRect(img: Float32Array, W: number, H: number, x0: number, y0: number, x1: number, y1: number, v: number) {
  for (let y = Math.max(0, Math.round(y0)); y < Math.min(H, Math.round(y1)); y++)
    for (let x = Math.max(0, Math.round(x0)); x < Math.min(W, Math.round(x1)); x++) img[y * W + x] = v
}

/** Geglätteter Rand: Deckung aus dem genäherten Abstand zum Rand. */
function ellipseDistance(dx: number, dy: number, a: number, b: number): number {
  const rho = Math.hypot(dx / a, dy / b)
  const d = Math.hypot(dx, dy)
  if (rho < 1e-9) return Math.min(a, b)
  return d / rho - d // > 0 innen
}

function fillEllipse(img: Float32Array, W: number, H: number, cx: number, cy: number, a: number, b: number, v: number) {
  for (let y = Math.max(0, Math.floor(cy - b - 2)); y <= Math.min(H - 1, Math.ceil(cy + b + 2)); y++)
    for (let x = Math.max(0, Math.floor(cx - a - 2)); x <= Math.min(W - 1, Math.ceil(cx + a + 2)); x++) {
      const c = Math.min(1, Math.max(0, ellipseDistance(x - cx, y - cy, a, b) + 0.5))
      if (c > 0) img[y * W + x] = img[y * W + x] * (1 - c) + v * c
    }
}

function strokeEllipse(img: Float32Array, W: number, H: number, cx: number, cy: number, a: number, b: number, thick: number, v: number) {
  for (let y = Math.max(0, Math.floor(cy - b - thick)); y <= Math.min(H - 1, Math.ceil(cy + b + thick)); y++)
    for (let x = Math.max(0, Math.floor(cx - a - thick)); x <= Math.min(W - 1, Math.ceil(cx + a + thick)); x++) {
      const d = Math.abs(ellipseDistance(x - cx, y - cy, a, b))
      const c = Math.min(1, Math.max(0, thick / 2 + 0.5 - d))
      if (c > 0) img[y * W + x] = img[y * W + x] * (1 - c) + v * c
    }
}

function verticalBox(img: Float32Array, W: number, H: number, k: number): Float32Array {
  const out = new Float32Array(W * H)
  const lo = -Math.floor(k / 2)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let s = 0
      for (let j = 0; j < k; j++) {
        const yy = Math.min(H - 1, Math.max(0, y + lo + j))
        s += img[yy * W + x]
      }
      out[y * W + x] = s / k
    }
  return out
}
