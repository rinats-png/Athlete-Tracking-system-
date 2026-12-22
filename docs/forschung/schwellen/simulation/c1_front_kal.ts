// nr 40: Deckung und Verfuegbarkeit der Frontmerkmale ohne Frontkalibrierung je Annahme w (Schulterbreite/Rumpf).
import { perform, valueOf, truthAt, yawCam, BODIES, type BodyName, type Truth } from './c1_kopie/tests/biomechSynth'
const B = BODIES as unknown as Record<string, { torso: number; shoulderHalf: number }>
B.dc = { ...B.mittel, shoulderHalf: 0.225 } // 0,90 (Drillis und Contini)
B.breit = { ...B.mittel, shoulderHalf: 0.265 } // 1,06 (oberes Ende)
const nur = process.argv[2]
if (nur) for (const k of Object.keys(B)) if (!nur.split(',').includes(k)) delete B[k]
const F: [string, string, string, (t: Truth) => number, number][] = [
  ['pull_up', 'pull_up', 'elbow_flex_diff', (t) => t.elbowFlex[1] - t.elbowFlex[0], 0.6],
  ['shoulder_press', 'shoulder_press', 'elbow_flex_diff', (t) => t.elbowFlexFront[1] - t.elbowFlexFront[0], 0.6],
  ['back_squat', 'back_squat', 'hip_shift', () => 0, 0.004],
  ['back_squat', 'back_squat', 'knee_sep', (t) => t.kneeSep, 0.01],
  ['back_squat', 'back_squat', 'pelvis_tilt', (t) => t.pelvisTilt, 0.4],
]
const wF = [1, 1.1, 1.2, 1.3]; const ws = [0, 1, 2, 3]
for (const [rule, move, id, f, tol] of F.slice(0, 3)) for (const asym of [false, true]) {
  if (asym && rule !== 'back_squat') continue
  console.log(`\n${rule} ${id}${asym ? ' (Hueftversatz 0.06)' : ''}  je w: vorhanden% / Wahrheit in u% / |Wert|>u % / Median u`)
  for (const yaw of [0, 10, 20, 30, 40]) {
    const row: string[] = []
    for (const w of ws) {
      ;(globalThis as { __w?: number }).__w = 0
      let n = 0, da = 0, ok = 0, fl = 0; const us: number[] = []
      for (const body of Object.keys(BODIES) as BodyName[]) for (const s of [90 - yaw, 90 + yaw]) for (const seed of [1]) {
        ;(globalThis as { __w?: number }).__w = wF[w] * 2 * B[body].shoulderHalf / B[body].torso
        const run = perform(rule, move, { body, cam: { ...yawCam(s), distance: Infinity }, take: { seed }, mods: asym ? { hipShift: 0.06 } : {} })
        for (let i = 1; i < run.reps.length - 1; i++) {
          n++
          const v = valueOf(run.features[i], id)
          if (!v) continue
          da++; us.push(v.u)
          const wahr = id === 'hip_shift' ? truthAt(run, run.reps[i].turnT).hipLateral - truthAt(run, run.reps[i].startT).hipLateral : f(truthAt(run, run.reps[i].turnT))
          if (Math.abs(v.value - wahr) <= v.u + tol) ok++
          if (Math.abs(v.value) > v.u) fl++
        }
        if (yaw === 0 && s === 90) { /* doppelt, unschaedlich */ }
      }
      us.sort((a, b) => a - b)
      const p = (a: number, b: number) => (b ? Math.round((100 * a) / b) : '-')
      row.push(`w=r0*${wF[w]}: ${p(da, n)}/${p(ok, da)}/${p(fl, da)}/${us.length ? us[us.length >> 1] : '-'}`)
    }
    console.log(`Drehung ${yaw}°  ` + row.join('   '))
  }
}
