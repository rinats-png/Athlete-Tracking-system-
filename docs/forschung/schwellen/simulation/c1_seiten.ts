// nr 40, Teil 2: kommt bei symmetrischer Bewegung faelschlich der Hinweis «links/rechts verschieden»?
// Ganze Kette wie im Zaehler (repFeaturesFor «nutzer», setObservations, detectHints). w=r0 entspricht einer richtigen Frontkalibrierung.
import { MOVES, perform, yawCam, truthAt, BODIES, type BodyName } from './c1_kopie/tests/biomechSynth'
import { cameraVelocityLoss } from './c1_kopie/src/domain/repCounter'
import { FEATURE_FAMILIES, repFeaturesFor, setObservations } from './c1_kopie/src/domain/biomech'
import { detectHints, inputFromCounter } from './c1_kopie/src/domain/feedback'
const B = BODIES as unknown as Record<string, { torso: number; shoulderHalf: number }>
B.dc = { ...B.mittel, shoulderHalf: 0.225 }
B.breit = { ...B.mittel, shoulderHalf: 0.265 }
for (const rule of (process.argv[2] ?? 'pull_up,lat_pulldown,shoulder_press').split(',')) {
  if (!(rule in MOVES)) { console.log(rule, 'keine kuenstliche Bewegung'); continue }
  for (const yaw of [0, 10, 20, 30]) {
    const row: string[] = []
    for (const w of [0.8, 1.06, 0]) {
      let n = 0, hint = 0, reps = 0, da = 0, ok = 0, nur = new Set<string>(); let max = 0
      for (const body of ['mittel', 'kompakt', 'dc', 'breit'] as BodyName[]) for (const s of yaw ? [90 - yaw, 90 + yaw] : [90]) {
        ;(globalThis as { __w?: number }).__w = w || (2 * B[body].shoulderHalf) / B[body].torso
        const run = perform(rule, rule as never, { body, cam: { ...yawCam(s), distance: Infinity }, n: 4 })
        const feats = repFeaturesFor(run.features, rule, 'nutzer')
        const d = detectHints({ ...inputFromCounter(run.counter, cameraVelocityLoss(run.counter)), repFeatures: feats, observations: setObservations(feats, 'setStart'), families: FEATURE_FAMILIES })
        n++
        const side = d.candidates.filter((c) => c.id === 'obs.sideDiff')
        if (side.length) hint++
        for (const c of side) nur.add(String(c.params?.feature))
        run.features.forEach((rf, i) => {
          for (const f of rf.features.filter((x) => x.id === 'elbow_flex_turn_lr')) {
            const t = truthAt(run, run.reps[i].turnT); const k = f.side === 'L' ? 0 : 1
            const tr = t.elbowFlexFront[k]
            da++; if (Math.abs(f.value - tr) <= f.u + 0.6) ok++; if (Math.abs(f.value - tr) > Math.abs(max)) max = f.value - tr
          }
          reps++
        })
      }
      row.push(`w${w || '=r0'}: Hinweis ${hint}/${n} [${[...nur]}], je Seite vorhanden ${da}/${2 * reps}, in u ${ok}/${da}, groesste Abw ${max.toFixed(1)}`)
    }
    console.log(`${rule} Drehung ${yaw}°\n   ` + row.join('\n   '))
  }
}
