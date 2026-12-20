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
  /**
   * Bewegung perspektivisch verkürzen wie die Scheibe (R12.11): Steht die
   * Hantelachse um `tiltDeg` schräg, erscheint die Bewegung in der
   * Scheibenebene in Richtung der kleinen Halbachse um cos(tiltDeg) kürzer.
   * Aus (Standard) wie `synthetik.py`: dort ist nur die Scheibe gedreht.
   */
  foreshorten?: boolean
  /** Um welche Achse die Hantel gedreht ist: senkrecht (Kamera seitlich versetzt) oder waagrecht (Kamera zu hoch/tief). */
  tiltAxis?: 'vertical' | 'horizontal'
  /** Pause am unteren Umkehrpunkt in s (Standard 0: sofortige Umkehr). */
  bottomPause?: number
  /**
   * Geschwindigkeitsminimum in der Konzentrik: Einbruch des Tempos um
   * `depth` (Anteil) bei `at` (Anteil der Phasendauer), Breite `width`
   * (Anteil der Phasendauer). Weg und Dauer bleiben gleich.
   */
  stickingDip?: { at: number; depth: number; width: number } | null
  /** Zeitabschnitte (s), in denen eine Fläche die Scheibe ganz verdeckt (Arm, Person, Gegenstand). */
  occlusions?: { from: number; to: number }[]
  /** Ein Kopf als dunkler Kreis über der Scheibe, der sich mit der Hantel bewegt (Kniebeuge). */
  head?: boolean
}

export interface SynthRep {
  startConc: number
  endConc: number
  meanVelocity: number
  peakVelocity: number
  travel: number
  lateralSpan: number
  /** Beginn und Ende der Exzentrik (s), Dauer der Pause unten (s). */
  startEcc: number
  endEcc: number
  bottomPause: number
  /** Geschwindigkeitsminimum (nur mit `stickingDip`): Zeit, Anteil des Weges, Einbruch gegen den ersten Höchstwert. */
  dip: { t: number; relPos: number; dropPct: number } | null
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

/**
 * Konzentrisches Profil 0..1 (Anteil des Weges) über s ∈ [0, 1]. Ohne
 * Einbruch der Kosinus wie `hantel_bahn`; mit Einbruch das Integral von
 * sin(πs)·(1 − depth·exp(−((s − at)/width)²)), auf den Weg normiert.
 */
function concentricProfile(dip: SynthParams['stickingDip']) {
  if (!dip) return { pos: (s: number) => (1 - Math.cos(Math.PI * s)) / 2, vel: (s: number) => (Math.PI / 2) * Math.sin(Math.PI * s) }
  const N = 4000
  const raw = (s: number) => Math.sin(Math.PI * s) * (1 - dip.depth * Math.exp(-(((s - dip.at) / dip.width) ** 2)))
  const cum = new Float64Array(N + 1)
  for (let i = 1; i <= N; i++) cum[i] = cum[i - 1] + (raw((i - 0.5) / N) * 1) / N
  const total = cum[N]
  return {
    pos: (s: number) => {
      const x = Math.min(N, Math.max(0, s * N))
      const i = Math.floor(x)
      return i >= N ? 1 : (cum[i] + (cum[i + 1] - cum[i]) * (x - i)) / total
    },
    vel: (s: number) => raw(s) / total,
  }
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
  const prof = concentricProfile(p.stickingDip)
  for (let k = 0; k < p.reps; k++) {
    const ta = t0
    const tb = ta + p.eccentric
    const tp = tb + p.bottomPause
    const tc = tp + kd[k]
    t.forEach((tt, i) => {
      if (tt >= ta && tt < tb) {
        const s = (tt - ta) / p.eccentric
        y[i] = (-p.travel * (1 - Math.cos(Math.PI * s))) / 2
        x[i] = p.lateralAmp * Math.sin(Math.PI * s)
      } else if (tt >= tb && tt < tp) {
        y[i] = -p.travel
        x[i] = 0
      } else if (tt >= tp && tt < tc) {
        const s = (tt - tp) / kd[k]
        y[i] = -p.travel * (1 - prof.pos(s))
        x[i] = -p.lateralAmp * 0.6 * Math.sin(Math.PI * s)
      }
    })
    let dip: SynthRep['dip'] = null
    if (p.stickingDip) {
      // Wahres Minimum: erster Höchstwert, danach das erste Minimum der Geschwindigkeit.
      const M = 2000
      const v = Array.from({ length: M + 1 }, (_, i) => prof.vel(i / M))
      let i1 = 1
      while (i1 < M && !(v[i1] >= v[i1 - 1] && v[i1] > v[i1 + 1])) i1++
      let i2 = i1 + 1
      while (i2 < M && !(v[i2] <= v[i2 - 1] && v[i2] < v[i2 + 1])) i2++
      if (i2 < M) dip = { t: tp + (i2 / M) * kd[k], relPos: prof.pos(i2 / M), dropPct: 100 * (1 - v[i2] / v[i1]) }
    }
    let peakVel = 0
    for (let i = 0; i <= 400; i++) peakVel = Math.max(peakVel, prof.vel(i / 400))
    reps.push({
      startConc: tp,
      endConc: tc,
      meanVelocity: p.travel / kd[k],
      peakVelocity: (p.travel * peakVel) / kd[k],
      travel: p.travel,
      lateralSpan: p.lateralAmp ? p.lateralAmp * 1.6 : 0,
      startEcc: ta,
      endEcc: tb,
      bottomPause: p.bottomPause,
      dip,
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
    foreshorten: false,
    tiltAxis: 'vertical',
    bottomPause: 0,
    stickingDip: null,
    occlusions: [],
    head: false,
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
  const ab = Math.cos((p.tiltDeg * Math.PI) / 180)
  // Perspektivische Verkürzung der Bewegung (nur mit `foreshorten`), bezogen auf die Lage oben.
  const fx = p.foreshorten && p.tiltAxis === 'vertical' ? ab : 1
  const fy = p.foreshorten && p.tiltAxis === 'horizontal' ? ab : 1
  const yTop = Math.max(...traj.y)
  const cx = traj.x.map((v) => W * 0.5 + s * v * fx)
  const cy = traj.y.map((v) => H * 0.95 - s * (yTop - (yTop - v) * fy))
  const r = 0.5 * p.plate * s
  // Halbachsen der Scheibe: waagrecht und senkrecht.
  const ra = p.tiltAxis === 'horizontal' ? 1 : ab
  const rb = p.tiltAxis === 'horizontal' ? ab : 1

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
    // Kopf: 0,2 m Durchmesser, 0,4 m über der Hantel, dunkel (Haare) — ein sauberer Kreis, der sich mitbewegt.
    if (p.head) fillEllipse(img, W, H, px, py - 0.4 * s, 0.1 * s, 0.1 * s, 45)
    fillEllipse(img, W, H, px, py, r * ra, r * rb, 30)
    strokeEllipse(img, W, H, px, py, r * 0.92 * ra, r * 0.92 * rb, Math.max(1, 3 * k), 55)
    fillEllipse(img, W, H, px, py, r * 0.12 * ra, r * 0.12 * rb, 190)
    // Verdeckung: eine Fläche in Grautönen der Person über der ganzen Scheibe.
    if (p.occlusions.some((o) => t[i] >= o.from && t[i] < o.to)) fillRect(img, W, H, px - 1.6 * r, py - 1.6 * r, px + 1.6 * r, py + 1.6 * r, 95)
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

/**
 * Senkrechte Bewegungsunschärfe über `k` Pixel, MITTIG um die Lage zum
 * Bildzeitpunkt (die Belichtung liegt um ihn herum). Gerade `k` als
 * Trapez (halbes Gewicht an beiden Enden, Länge k + 1): ein gerader Kasten
 * verschöbe das Bild um ½ px, und jeder Wechsel der Kastenlänge erschiene
 * als Ruck der Geschwindigkeit (gefunden in der Messreihe R12.11: falsche
 * Geschwindigkeitsminima bei 30 B/s genau dort, wo k von 1 auf 2 sprang).
 */
function verticalBox(img: Float32Array, W: number, H: number, k: number): Float32Array {
  const out = new Float32Array(W * H)
  const half = Math.floor(k / 2)
  const w = Array.from({ length: 2 * half + 1 }, (_, j) => (k % 2 === 0 && (j === 0 || j === 2 * half) ? 0.5 : 1))
  const sum = w.reduce((a, b) => a + b, 0)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let s = 0
      for (let j = 0; j < w.length; j++) {
        const yy = Math.min(H - 1, Math.max(0, y - half + j))
        s += w[j] * img[yy * W + x]
      }
      out[y * W + x] = s / sum
    }
  return out
}
