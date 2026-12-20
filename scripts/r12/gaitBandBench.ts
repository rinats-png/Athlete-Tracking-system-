/**
 * R12.16 – Rechenlast des Fehlerbands der Laufanalyse (docs/r12/performance.md §5).
 *
 * Misst `errorBandForVideo` (Seitenansicht, mit Kinematik, 24 Durchläufe wie der
 * Bildschirm) in Node, ungedrosselt: Gesamtzeit und die Dauer jedes Stücks
 * zwischen zwei Rückgaben an die Oberfläche (`onProgress`). Ein Stück ist im
 * Browser ein Long Task. Zusätzlich die Bestandteile eines Durchlaufs.
 *
 * Aufruf:
 *   npx esbuild scripts/r12/gaitBandBench.ts --bundle --platform=node --format=esm \
 *     --alias:@=./src --outfile=/tmp/gbb.mjs && FPS=120,240 node /tmp/gbb.mjs
 */
import { analyzeGait } from '../../src/domain/gait'
import { gaitKinematics, kinematicsInput } from '../../src/domain/gaitKinematics'
import { BAND_RUNS, errorBandForVideo, randomRunner, rng, syntheticRunner, truthKinematics } from '../../src/domain/gaitSynthetic'

const FPS = (process.env.FPS ?? '120,240').split(',').map(Number)
const REPEAT = Number(process.env.REPEAT ?? 2)
const r0 = (x: number) => Math.round(x)
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}

const out: Record<string, unknown> = { node: process.version, runs: BAND_RUNS }
for (const fps of FPS) {
  const totals: number[] = []
  let pieces: number[] = []
  for (let i = 0; i < REPEAT; i++) {
    const marks: number[] = []
    const t0 = performance.now()
    let last = t0
    await errorBandForVideo(fps, 0.004, {
      runs: BAND_RUNS,
      kinematics: true,
      conditions: { dropShare: 0, jitter: 0, lowVisShare: 0 },
      onProgress: async () => {
        const now = performance.now()
        marks.push(now - last)
        await new Promise<void>((r) => setTimeout(r, 0))
        last = performance.now()
      },
    })
    marks.push(performance.now() - last)
    totals.push(performance.now() - t0)
    pieces = marks
  }
  // Bestandteile eines Durchlaufs (dieselben Aufrufe wie `checkChain`)
  const r = rng(99)
  const parts = { synth: [] as number[], analyze: [] as number[], kin: [] as number[], truth: [] as number[] }
  for (let k = 0; k < 6; k++) {
    const p = randomRunner(r, fps, 3)
    let t = performance.now()
    const d = syntheticRunner(p)
    parts.synth.push(performance.now() - t)
    t = performance.now()
    const e = analyzeGait(d.t, d.frames)
    parts.analyze.push(performance.now() - t)
    if (!e.ok) continue
    t = performance.now()
    gaitKinematics(d.t, d.frames, kinematicsInput(e))
    parts.kin.push(performance.now() - t)
    t = performance.now()
    truthKinematics(p)
    parts.truth.push(performance.now() - t)
  }
  out[`fps${fps}`] = {
    gesamtMs: totals.map(r0),
    stuecke: pieces.length,
    stueckMedianMs: r0(median(pieces)),
    stueckMaxMs: r0(Math.max(...pieces)),
    stueckeMs: pieces.map(r0),
    durchlaufTeileMedianMs: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, r0(median(v))])),
  }
}
console.log(JSON.stringify(out, null, 1))
