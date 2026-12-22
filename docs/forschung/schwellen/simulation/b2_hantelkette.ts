// nr 39: dieselbe Frage an der echten Messkette (gerenderte Scheibe -> PlateTracker -> analyzeBarPath).
// Annahmen: alle Wiederholungen gleich schnell (0,6 / 0,8 s), 640x360, 150 px/m, Bildrauschen 6,
// Bildphase zufaellig, Pausen zufaellig (sonst liegen Phasen fest zum Bildraster). Rechenlast begrenzt n.
import { synthBarVideo } from '@R/tests/barPathSynth'
import { analyzeBarPath, chooseAnchor, defaultRadiusRange, findPlates, PlateTracker, toGray } from '@/domain/barPath'
const hard = process.argv[5] === 'hard' // 'hard': kleine Scheibe (95 px/m), Bildrauschen 25, Zeitstempel +-5 ms
const [w, W, runs] = process.argv.slice(2, 5).map(Number)
const g = (v: any, i: number) => toGray(v.frame(i), v.width, v.height)
for (let k = w; k < runs; k += W) {
  const fps = k % 2 ? 60 : 30
  const c = k % 4 < 2 ? 0.6 : 0.8
  const u = (a: number) => (Math.sin(k * 12.9898 + a) * 43758.5453) % 1
  const reps = 8
  const v = synthBarVideo({ ...(hard ? { noise: 25, pxPerM: 95, jitterMs: 5 } : {}), seed: 1000 + k, fps, reps, concentric: [c], eccentric: 0.8 + 0.1 * Math.abs(u(1)), pause: 0.3 + 0.1 * Math.abs(u(2)), phase: Math.abs(u(3)) / fps })
  const [a, b] = defaultRadiusRange(v.width, v.height)
  const s = [] as any[]
  for (let q = 0; q < 10; q++) { const i = Math.floor((q * (v.t.length - 1)) / 9); s.push({ t: v.t[i], fits: findPlates(g(v, i), a, b) }) }
  const tr = new PlateTracker({ anchor: chooseAnchor(s), plateM: v.params.plate })
  for (let i = 0; i < v.t.length; i++) tr.step(v.t[i], g(v, i))
  const r = analyzeBarPath(tr.finish())
  const m = r.reps.filter((x) => x.velocityOk)
  console.log(JSON.stringify({ k, fps, c, n: m.length, loss: r.velocityLoss, noise: r.noisePx, err: m.map((x) => +(100 * (x.meanVelocity / (0.55 / c) - 1)).toFixed(2)), any: m.map((x) => x.vsFastest && [x.vsFastest.percent, x.vsFastest.bandPct]) }))
}
