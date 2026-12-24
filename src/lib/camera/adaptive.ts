import type { Spread } from '@/lib/camera/telemetry'

/**
 * Adaptive Leistung der Kameraerkennung (R12.5). Rein, ohne Kamera prüfbar.
 *
 * 1. **Takt (`createRateGate`)**: entscheidet je Kamerabild, ob erkannt wird.
 *    - Im Mittel höchstens `maxFps` Erkennungen je Sekunde: Eine 60-Bilder-Kamera
 *      wird wie eine 30er behandelt, bei 40 Bildern/s fällt jedes vierte weg. Der Zähler ist auf etwa 30 Bilder/s ausgelegt
 *      und geprüft; doppelt so viele Erkennungen kosten Akku und Wärme, ohne
 *      dass die zeitbasierte Glättung mehr daraus macht.
 *    - Frisst die Erkennung den Hauptfaden (gleitendes Mittel der Rechenzeit
 *      über `maxLoad` × Bildabstand), wird jedes zweite (dritte …) Bild
 *      ausgelassen — aber nie unter `minFps`, sofern die Kamera so viele liefert
 *      (auf ein Zehntel Bildabstand genau). 24 Bilder/s ergäben halbiert nur
 *      12, dort wird deshalb nichts ausgelassen. 15 Bilder/s lassen Lücken von
 *      67 ms, weit unter dem, was der Zähler überbrückt (`MAX_TIMED_GAP_S`).
 *      Das gilt nur für den Takt: Blockiert die Erkennung den Hauptfaden länger
 *      als einen Bildabstand, fallen Bilder schon vorher weg, und es werden auf
 *      langsamen Geräten auch weniger als `minFps` (bei 80 ms etwa 12).
 *    Auf schnellen Geräten greift nur die Obergrenze; Erkennung je Kamerabild
 *    wie bisher.
 * 2. **Konfiguration (`chooseConfig`)**: aus einem kurzen Leistungstest auf
 *    dem Gerät (Prüfmodus) das Modell, die Beschleunigung und die Auflösung.
 *    Regel: «lite» ist gesetzt; «full» nur, wenn es in Echtzeit läuft **und**
 *    messbar ruhiger erkennt (keine pauschale Bevorzugung größerer Modelle).
 *    GPU oder CPU: wer schneller ist (p95 der Rechenzeit).
 * 3. **Rückfall GPU → CPU** zur Laufzeit nach `GPU_ERRORS_TO_CPU`
 *    aufeinanderfolgenden Erkennungsfehlern.
 *
 * ARBEITSWERTE ohne Quelle (technische Startwerte, mit dem Prüfmodus am Gerät
 * zu überprüfen): `RATE_DEFAULTS`, `REALTIME_LOAD`, `FULL_GAIN`, `GPU_ERRORS_TO_CPU`.
 */

export const RATE_DEFAULTS = { maxFps: 30, minFps: 15, maxLoad: 0.85 } as const

export interface RateGateState {
  /** Gleitendes Mittel der Rechenzeit je Erkennung (ms). */
  procMsEma: number | null
  /** Gleitendes Mittel des Abstands der Kamerabilder (ms). */
  cameraIntervalMs: number | null
  /** Angestrebter Abstand zwischen zwei Erkennungen (ms). */
  targetIntervalMs: number | null
  /** Bilder ausgelassen, weil die Erkennung den Hauptfaden zu sehr belegte. */
  loadSkips: number
  /** Bilder ausgelassen wegen der Obergrenze `maxFps`. */
  capSkips: number
}

export interface RateGate {
  /** Ein neues Kamerabild zum Zeitpunkt `t` (ms): erkennen (true) oder auslassen (false)? */
  offer(t: number): boolean
  /** Rechenzeit der eben gelaufenen Erkennung (ms). */
  report(procMs: number): void
  state(): RateGateState
}

export function createRateGate(opts: Partial<typeof RATE_DEFAULTS> = {}): RateGate {
  const { maxFps, minFps, maxLoad } = { ...RATE_DEFAULTS, ...opts }
  let ema: number | null = null
  let interval: number | null = null
  let lastT: number | null = null
  let lastProcessed: number | null = null
  /** Ab hier erlaubt die Obergrenze die nächste Erkennung; läuft mit, damit das Mittel stimmt. */
  let capDue = 0
  let loadSkips = 0
  let capSkips = 0
  const target = () => {
    const cap = 1000 / maxFps
    const load = ema != null ? ema / maxLoad : 0
    return Math.min(Math.max(cap, load), 1000 / minFps)
  }
  return {
    offer(t) {
      if (lastT != null) {
        const d = t - lastT
        // Lange Pausen (Hintergrund, Kamera hängt) verfälschen den Bildabstand nicht.
        if (d > 0 && d < 500) interval = interval == null ? d : interval * 0.9 + d * 0.1
      }
      lastT = t
      const cap = 1000 / maxFps
      if (lastProcessed == null || interval == null || t < lastProcessed) {
        lastProcessed = t
        capDue = t + cap
        return true
      }
      const want = target()
      // Auf Kamerabilder gerastert: ein halbes Bild Spielraum, sonst fiele bei
      // 30 Bildern/s und Obergrenze 30 jedes zweite Bild durch Messrauschen.
      const slack = interval / 2
      const since = t - lastProcessed
      // Das nächste Bild käme für die Untergrenze zu spät.
      const lastCall = since + interval > 1000 / minFps + interval / 10
      if (t + slack >= capDue && (since + slack >= want || lastCall)) {
        lastProcessed = t
        capDue = Math.max(capDue, t - cap) + cap
        return true
      }
      if (ema != null && ema / maxLoad > 1000 / maxFps && ema / maxLoad > interval) loadSkips++
      else capSkips++
      return false
    },
    report(procMs) {
      if (!Number.isFinite(procMs) || procMs < 0) return
      ema = ema == null ? procMs : ema * 0.8 + procMs * 0.2
    },
    state() {
      return { procMsEma: ema, cameraIntervalMs: interval, targetIntervalMs: lastProcessed == null ? null : target(), loadSkips, capSkips }
    },
  }
}

/** So viele Erkennungsfehler hintereinander auf der GPU, dann rechnet die CPU. */
export const GPU_ERRORS_TO_CPU = 3

export const shouldFallBackToCpu = (consecutiveErrors: number, delegate: 'GPU' | 'CPU'): boolean => delegate === 'GPU' && consecutiveErrors >= GPU_ERRORS_TO_CPU

// ---------------------------------------------------------------------------
// Leistungstest und Wahl der Konfiguration

export type BenchModel = 'lite' | 'full'
export type BenchDelegate = 'GPU' | 'CPU'
export type BenchResolution = 480 | 720

export interface BenchCandidate {
  id: string
  model: BenchModel
  delegate: BenchDelegate
  resolution: BenchResolution
}

export interface BenchResult extends BenchCandidate {
  /** Tatsächliche Auflösung der Kamera während der Messung. */
  width: number | null
  height: number | null
  frames: number
  inferenceFps: number | null
  cameraFps: number | null
  procMs: Spread | null
  loadMs: number | null
  /** Anteil der Bilder mit erkannter Person. */
  poseShare: number | null
  /** Unruhe: Median der Bewegung der Rumpfpunkte von Bild zu Bild (Bildhöhen-Anteile) — kleiner ist ruhiger. */
  jitter: number | null
  meanVisibility: number | null
  error: string | null
}

/** Reihenfolge des Tests: zuerst die Standardeinstellung, dann die Alternativen. */
export const BENCH_CANDIDATES: readonly BenchCandidate[] = [
  { id: 'lite-gpu-480', model: 'lite', delegate: 'GPU', resolution: 480 },
  { id: 'lite-cpu-480', model: 'lite', delegate: 'CPU', resolution: 480 },
  { id: 'full-gpu-480', model: 'full', delegate: 'GPU', resolution: 480 },
  { id: 'full-cpu-480', model: 'full', delegate: 'CPU', resolution: 480 },
]

/** Echtzeit: p95 der Rechenzeit bleibt unter diesem Anteil des Bildabstands (bei höchstens 30 Bildern/s). */
export const REALTIME_LOAD = 0.85
/** «full» muss mindestens so viel ruhiger erkennen (relativ), um «lite» abzulösen. */
export const FULL_GAIN = 0.2
/** Mindestens so viele Bilder mit Person, damit Unruhe und Sichtbarkeit zählen. */
export const MIN_POSE_FRAMES = 20

export function isRealtime(r: BenchResult): boolean {
  if (r.error || !r.procMs || r.frames < 5) return false
  const fps = Math.min(r.cameraFps ?? 30, RATE_DEFAULTS.maxFps)
  return r.procMs.p95 <= REALTIME_LOAD * (1000 / fps)
}

const hasPose = (r: BenchResult) => r.jitter != null && r.poseShare != null && r.poseShare * r.frames >= MIN_POSE_FRAMES

/** Messbar ruhiger: Unruhe um mindestens FULL_GAIN kleiner, Sichtbarkeit nicht schlechter. */
export function clearlyBetter(a: BenchResult, b: BenchResult): boolean {
  if (!hasPose(a) || !hasPose(b)) return false
  const visOk = (a.meanVisibility ?? 0) >= (b.meanVisibility ?? 0) - 0.02
  return a.jitter! <= b.jitter! * (1 - FULL_GAIN) && visOk
}

export type ChoiceReason = 'gpuFaster' | 'cpuFaster' | 'gpuFailed' | 'noneRealtime' | 'fullBetter' | 'fullNoGain' | 'fullSlow' | 'noPerson' | 'hdBetter'

export interface ConfigChoice {
  model: BenchModel
  delegate: BenchDelegate
  resolution: BenchResolution
  /** Begründung in der Reihenfolge der Entscheidungen. */
  reasons: ChoiceReason[]
}

/** Hat die Kamera wirklich mehr Bildpunkte geliefert? Kann sie 720 nicht, misst der Durchgang noch einmal dasselbe Bild. */
const sharper = (a: BenchResult, b: BenchResult) => (a.width ?? 0) * (a.height ?? 0) > (b.width ?? 0) * (b.height ?? 0)

/** Wählt aus den Messungen. Ohne brauchbare Messung: Standard (lite, GPU, 480). */
export function chooseConfig(results: readonly BenchResult[]): ConfigChoice {
  const reasons: ChoiceReason[] = []
  const pick = (model: BenchModel, res: BenchResolution) => results.filter((r) => r.model === model && r.resolution === res && !r.error && r.procMs)
  const faster = (list: BenchResult[]) => [...list].sort((a, b) => a.procMs!.p95 - b.procMs!.p95)[0]
  const lite = pick('lite', 480)
  if (lite.length === 0) return { model: 'lite', delegate: 'GPU', resolution: 480, reasons: ['noneRealtime'] }
  const liteRt = lite.filter(isRealtime)
  const baseLite = faster(liteRt.length > 0 ? liteRt : lite)
  if (liteRt.length === 0) reasons.push('noneRealtime')
  if (results.some((r) => r.model === 'lite' && r.delegate === 'GPU' && r.error)) reasons.push('gpuFailed')
  else if (lite.length > 1) reasons.push(baseLite.delegate === 'GPU' ? 'gpuFaster' : 'cpuFaster')
  let best = baseLite
  const full = pick('full', 480).filter((r) => r.delegate === baseLite.delegate)[0] ?? faster(pick('full', 480))
  if (full) {
    if (!hasPose(baseLite) || !hasPose(full)) reasons.push('noPerson')
    else if (!isRealtime(full)) reasons.push('fullSlow')
    else if (clearlyBetter(full, baseLite)) {
      best = full
      reasons.push('fullBetter')
    } else reasons.push('fullNoGain')
  }
  let resolution: BenchResolution = 480
  const hd = results.find((r) => r.resolution === 720 && r.model === best.model && r.delegate === best.delegate && !r.error)
  if (hd && isRealtime(hd) && sharper(hd, best) && clearlyBetter(hd, best)) {
    resolution = 720
    reasons.push('hdBetter')
  }
  return { model: best.model, delegate: best.delegate, resolution, reasons }
}

/** Unruhe der Rumpfpunkte (Schultern, Hüften) von Bild zu Bild; x mit dem Seitenverhältnis auf Bildhöhen umgerechnet. */
export function torsoJitter(frames: readonly ({ x: number; y: number; visibility?: number }[] | null)[], aspect: number): number | null {
  const idx = [11, 12, 23, 24]
  const steps: number[] = []
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1]
    const b = frames[i]
    if (!a || !b) continue
    let sum = 0
    let n = 0
    for (const k of idx) {
      const p = a[k]
      const q = b[k]
      if (!p || !q || (p.visibility ?? 1) < 0.5 || (q.visibility ?? 1) < 0.5) continue
      sum += Math.hypot((q.x - p.x) * aspect, q.y - p.y)
      n++
    }
    if (n >= 2) steps.push(sum / n)
  }
  if (steps.length < 5) return null
  steps.sort((x, y) => x - y)
  const m = steps.length >> 1
  return steps.length % 2 ? steps[m] : (steps[m - 1] + steps[m]) / 2
}
