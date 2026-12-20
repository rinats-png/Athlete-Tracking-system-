// R12.12 – Monte-Carlo-Prüfung der Sprungerkennung am künstlichen Springer (tests/jumpSynthetic.ts).
// Liefert die Tabelle in docs/r12/sprungdiagnostik.md §6 (Fehler in Bildintervallen, + = später als die Wahrheit).
// Nur Prüfwerkzeug, keine Messung; nicht Teil des App-Baus.
//
// Aufruf (Werte wie in der Doku):
//   npx esbuild scripts/r12/jumpMonteCarlo.ts --bundle --platform=node --format=esm \
//     --tsconfig=tsconfig.app.json --outfile=/tmp/jmc.mjs
//   N=20 FPS=120,240 NOISE=1,2,3,5 node /tmp/jmc.mjs
import { syntheticJump } from '@/../tests/jumpSynthetic'
import { jumpClip, detectJumpEvents, jumpReport, type JumpTest } from '@/domain/jump'
const tests: [JumpTest, any][] = [
  ['cmj', {}], ['sj', {}], ['dj', {}], ['rj', { flightS: [0.4, 0.42, 0.38, 0.41], contactS: [0.2, 0.22, 0.21] }], ['single', { flightS: [0.35] }], ['slj', { flightS: [0.55], pxPerM: 350 }],
]
const fpsList = (process.env.FPS ?? '120,240').split(',').map(Number)
const noises = (process.env.NOISE ?? '1,2,3').split(',').map(Number)
const N = Number(process.env.N ?? 15)
for (const [test, extra] of tests) for (const fps of fpsList) for (const noise of noises) {
  const errs: Record<string, number[]> = { takeoff: [], landing: [] }
  let fails = 0, out = 0, tot = 0, flightOut = 0, flightTot = 0, omitted = 0
  for (let s = 1; s <= N; s++) {
    const d = syntheticJump({ test, ...extra, realFps: fps, noisePx: noise, seed: s * 7 + 3, phase: (s * 0.618) % 1 })
    const clip = jumpClip({ test, t: d.t, frames: d.frames, timing: 'frame', slowFactor: 1 })
    const det = detectJumpEvents(clip)
    if (!det.ok || det.events.length !== d.truth.events.length) { fails++; continue }
    det.events.forEach((e, k) => {
      const tr = d.truth.events[k].t
      const err = (e.t - tr) * fps
      errs[e.kind].push(err)
      tot++
      if (Math.abs(e.t - tr) > e.u) out++
    })
    const rep = jumpReport(clip, det.events, { calibration: d.calibration, imageSize: { width: d.width, height: d.height }, extraFlights: det.extraFlights })
    rep.reps.forEach((r, k) => {
      if (!r.flightMs.shown) { omitted++; return }
      flightTot++
      const tf = d.truth.flights[k] * 1000
      if (tf < r.flightMs.lo || tf > r.flightMs.hi) flightOut++
    })
  }
  const st = (a: number[]) => a.length ? `mean ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2)} min ${Math.min(...a).toFixed(2)} max ${Math.max(...a).toFixed(2)}` : '-'
  console.log(test.padEnd(6), fps, 'n', noise, 'fails', fails, 'evOut', `${out}/${tot}`, 'flOut', `${flightOut}/${flightTot}`, 'omit', omitted, '| to', st(errs.takeoff), '| ld', st(errs.landing))
}
