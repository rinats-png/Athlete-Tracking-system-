/**
 * R12.19e – Laufwinkel ab 3 und ab 7 Doppelschritten (docs/r12/performance.md §12.4).
 *
 * Frage: Wie groß ist der Fehler der Winkel der Laufanalyse (Mittel des
 * kameranahen Beins über die Doppelschritte), wenn ein Video nur wenige
 * Doppelschritte zeigt, und deckt das gezeigte Band (95 %) ihn dann noch ab?
 *
 * Verfahren: künstlicher Läufer wie im Fehlerband (`randomRunner`, breite
 * Bereiche, Rauschen 3 px), aber mit kurzer Dauer, sodass das kameranahe Bein
 * 2 bis 12 vollständige Doppelschritte zeigt. Je Durchlauf die ganze Kette
 * (`analyzeGait` → `gaitKinematics`) gegen die Wahrheit (`truthKinematics`).
 * Ausgewertet je tatsächlich gemessener Zahl n der Doppelschritte (`summary.n`):
 *
 *  - err95: Schranke für den Fehler eines weiteren Videos (`bound95`)
 *  - sdErr: Streuung des Fehlers über die Durchläufe
 *  - sdVideo: Median der Streuung der Werte im Video (je Doppelschritt)
 *  - Abdeckung des Bandes, wie es der Bildschirm zeigt:
 *      «heute»  = hypot(Kettenband, 1,96 · sd / √n)  (gaitProfile `meanBand`)
 *      «t»      = hypot(Kettenband, t(0,975; n−1) · sd / √n)
 *    Kettenband = `errorBandForVideo` mit 24 Durchläufen wie im Bildschirm
 *    (Läufer 8 s, also rund 10 Doppelschritte).
 *
 * Aufruf:
 *   npx esbuild scripts/r12/gaitCyclesBench.ts --bundle --platform=node --format=esm \
 *     --alias:@=./src --outfile=/tmp/gcb.mjs && RUNS=1500 FPS=60 node /tmp/gcb.mjs > out.json
 */
import { analyzeGait } from '../../src/domain/gait'
import { CYCLE_METRICS, gaitKinematics, kinematicsInput, type CycleMetric } from '../../src/domain/gaitKinematics'
import { BAND_RUNS, bound95, errorBandForVideo, randomRunner, rng, syntheticRunner, truthKinematics } from '../../src/domain/gaitSynthetic'
import { studentT975 } from '../../src/domain/gaitProfile'

const RUNS = Number(process.env.RUNS ?? 1500)
const FPS = Number(process.env.FPS ?? 60)
const NOISE = Number(process.env.NOISE ?? 3)
const SEED = Number(process.env.SEED ?? 1219)

type Row = { n: number; err: number; sd: number }
const rows: Record<CycleMetric, Row[]> = Object.fromEntries(CYCLE_METRICS.map((m) => [m, []])) as unknown as Record<CycleMetric, Row[]>

const t0 = performance.now()
const r = rng(SEED)
let ok = 0
let noiseRel: number[] = []
for (let k = 0; k < RUNS; k++) {
  const p0 = randomRunner(r, FPS, NOISE)
  const stride = 120 / p0.stepsPerMin
  // 2,2 bis 13 Doppelschritte Dauer: das kameranahe Bein zeigt dann 1 bis 12 ganze.
  const p = { ...p0, duration: stride * r.uniform(2.2, 13) }
  const d = syntheticRunner(p)
  const e = analyzeGait(d.t, d.frames)
  if (!e.ok) continue
  ok++
  noiseRel.push(e.noiseFootPx / e.legLengthPx)
  const kin = gaitKinematics(d.t, d.frames, kinematicsInput(e))
  const truth = truthKinematics(p)
  const tSide = e.nearSide === 'L' ? truth.near : truth.far
  for (const m of CYCLE_METRICS) {
    const s = kin.near.summary[m]
    const err = s.mean - tSide.summary[m].mean
    if (Number.isFinite(err) && s.n >= 1) rows[m].push({ n: s.n, err, sd: s.sd })
  }
}
const median = (xs: number[]) => {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b)
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN
}
const sdOf = (xs: number[]) => {
  const m = xs.reduce((s, v) => s + v, 0) / xs.length
  return Math.sqrt(xs.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, xs.length - 1))
}
const r2 = (x: number) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : null)

// Kettenband wie im Bildschirm (8-s-Läufer, 24 Durchläufe) für das typische Rauschen dieser Reihe.
const band = await errorBandForVideo(FPS, median(noiseRel), { runs: BAND_RUNS, kinematics: true })

const BINS: [string, (n: number) => boolean][] = [
  ['2', (n) => n === 2],
  ['3', (n) => n === 3],
  ['4', (n) => n === 4],
  ['5', (n) => n === 5],
  ['6', (n) => n === 6],
  ['7', (n) => n === 7],
  ['8', (n) => n === 8],
  ['9-10', (n) => n >= 9 && n <= 10],
  ['11+', (n) => n >= 11],
  ['3-6', (n) => n >= 3 && n <= 6],
  ['ab 3', (n) => n >= 3],
  ['ab 7', (n) => n >= 7],
]

const result: Record<string, unknown> = {}
for (const m of CYCLE_METRICS) {
  const chain = band.kin?.[m] ?? NaN
  const per: Record<string, unknown> = { kettenband: r2(chain) }
  for (const [name, inBin] of BINS) {
    const xs = rows[m].filter((x) => inBin(x.n))
    if (xs.length < 10) continue
    const bandOf = (q: (n: number) => number) => (x: Row) => Math.hypot(chain, x.n >= 2 && Number.isFinite(x.sd) ? (q(x.n) * x.sd) / Math.sqrt(x.n) : 0)
    const cover = (q: (n: number) => number) => xs.filter((x) => Math.abs(x.err) <= bandOf(q)(x)).length / xs.length
    per[name] = {
      anzahl: xs.length,
      err95: r2(bound95(xs.map((x) => x.err))),
      sdErr: r2(sdOf(xs.map((x) => x.err))),
      sdVideo: r2(median(xs.map((x) => x.sd))),
      abdeckungHeute: r2(cover(() => 1.96)),
      abdeckungT: r2(cover((n) => studentT975(n - 1))),
      bandHeuteMedian: r2(median(xs.map(bandOf(() => 1.96)))),
      bandTMedian: r2(median(xs.map(bandOf((n) => studentT975(n - 1))))),
    }
  }
  result[m] = per
}

console.log(
  JSON.stringify(
    {
      verfahren: 'scripts/r12/gaitCyclesBench.ts',
      node: process.version,
      fps: FPS,
      rauschenPx: NOISE,
      saat: SEED,
      durchlaeufe: RUNS,
      auswertbar: ok,
      rauschenRelMedian: r2(1000 * median(noiseRel)) ,
      kettenbandDurchlaeufe: BAND_RUNS,
      sekunden: Math.round((performance.now() - t0) / 1000),
      kennzahlen: result,
    },
    null,
    1,
  ),
)
