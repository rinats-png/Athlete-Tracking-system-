import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { CAMERA_EXERCISES } from '../src/data/cameraExercises'
import {
  BIOMECH_FEATURES,
  BIOMECH_SOURCES,
  FEATURE_BY_ID,
  featureRelease,
  featuresForRule,
  featureStatus,
  FEATURE_FAMILIES,
  FRONT_RATIO_HIGH,
  repFeaturesFor,
  PRIORITY_EXERCISES,
  setObservations,
  startBiomech,
  TIME_ONLY_RULES,
  pushBiomechFrame,
  collectNewReps,
  type RepFeatures,
} from '../src/domain/biomech'
import { detectHints, inputFromCounter } from '../src/domain/feedback'
import { cameraVelocityLoss, counterSummary } from '../src/domain/repCounter'
import { between, standing, type Movement, type Pose } from './motionModelsSynth'
import { FRONT, MOVES, perform, reasonOf, SIDE, truthAt, valueOf, yawCam, type Cam, type Run, type Truth } from './biomechSynth'

/**
 * Biomechanik (R12.6): Merkmale gegen bekannte Wahrheit (künstliche Figur,
 * `tests/biomechSynth.ts`), Unsicherheit, Ansichtssperre, Seitenvergleich,
 * Ermüdungstrend, Abdeckung und Doku gegen Katalog.
 *
 * KEINE MESSDATEN: Stufe 3 (synthetisch geprüft). Wahrheit = Winkel in der
 * anatomischen Ebene der 3D-Figur; die Prüfung mit paralleler Kamera
 * (`distance: Infinity`) prüft die Formeln, die mit Perspektive (4 m) die
 * Robustheit — der Perspektivfehler ist systematisch und NICHT in u
 * (Doku: docs/r12/biomechanik.md).
 */

const ORTHO_SIDE: Cam = { ...SIDE, distance: Infinity }
const ORTHO_FRONT: Cam = { ...FRONT, distance: Infinity }

type Pick = (t: Truth) => number
type Agg = 'max' | 'min' | 'range' | 'absMax' | 'turn' | 'turnMinusStart'

/** Wahrheit einer Wiederholung (Bilder von startT bis endT). */
function truthOf(run: Run, i: number, agg: Agg, f: Pick): number {
  const rep = run.reps[i]
  const xs = run.frames.filter((x) => x.t >= rep.startT - 1e-9 && x.t <= rep.endT + 1e-9).map((x) => f(x.truth))
  if (agg === 'max') return Math.max(...xs)
  if (agg === 'min') return Math.min(...xs)
  if (agg === 'range') return Math.max(...xs) - Math.min(...xs)
  if (agg === 'absMax') return xs.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0)
  if (agg === 'turn') return f(truthAt(run, rep.turnT))
  return f(truthAt(run, rep.turnT)) - f(truthAt(run, rep.startT))
}

interface Check {
  id: string
  side?: 'L' | 'R'
  agg: Agg
  f: Pick
}

const L = 0
const R = 1
const chk = (id: string, agg: Agg, f: Pick, side?: 'L' | 'R'): Check => ({ id, agg, f, side })

/** Toleranz über u hinaus: Rundung und Glättung (parallele Kamera). */
const TOL: Record<string, number> = { deg: 0.4, rel: 0.004, ratio: 0.01, s: 0.001 }

function expectWithin(run: Run, checks: Check[], label: string, tol: Record<string, number> = TOL) {
  expect(run.reps.length, `${label}: gezählte Wiederholungen`).toBeGreaterThanOrEqual(3)
  for (let i = 1; i < run.reps.length - 1; i++) {
    const rf = run.features[i]
    for (const c of checks) {
      const v = valueOf(rf, c.id, c.side)
      expect(v, `${label} Wdh ${i + 1}: ${c.id}${c.side ?? ''} fehlt (${reasonOf(rf, c.id)})`).toBeDefined()
      if (!v) continue
      const truth = truthOf(run, i, c.agg, c.f)
      expect(Math.abs(v.value - truth), `${label} Wdh ${i + 1}: ${c.id}${c.side ?? ''} = ${v.value} ± ${v.u}, Wahrheit ${truth.toFixed(3)}`).toBeLessThanOrEqual(v.u + tol[v.unit])
    }
  }
}

// --- Formeln je vorrangiger Übung (parallele Kamera) ---------------------------------------

const KNEE = (t: Truth) => t.kneeFlex[L]
const HIP = (t: Truth) => t.hipFlex[L]
const ELBOW = (t: Truth) => t.elbowFlex[L]
const TRUNK = (t: Truth) => t.trunkIncl
const SHOULDER = (t: Truth) => t.shoulder[L]

const LEG_SAGITTAL = [chk('knee_flex_max', 'max', KNEE), chk('hip_flex_max', 'max', HIP), chk('trunk_incl_max', 'max', TRUNK)]

const CASES: { rule: string; move: string; checks: Check[] }[] = [
  {
    rule: 'back_squat',
    move: 'back_squat',
    checks: [
      ...LEG_SAGITTAL,
      chk('shank_incl_max', 'max', (t) => t.shankIncl[L]),
      chk('depth', 'max', (t) => t.depth[L]),
      chk('hip_path_x', 'range', (t) => t.hipX[L]),
      chk('count_rom', 'range', KNEE),
    ],
  },
  { rule: 'front_squat', move: 'front_squat', checks: [...LEG_SAGITTAL, chk('shank_incl_max', 'max', (t) => t.shankIncl[L]), chk('depth', 'max', (t) => t.depth[L])] },
  {
    rule: 'deadlift',
    move: 'deadlift',
    checks: [...LEG_SAGITTAL, chk('hand_foot_x_max', 'max', (t) => t.handFoot[L]), chk('bar_path_x', 'range', (t) => t.wristX[L]), chk('hip_path_x', 'range', (t) => t.hipX[L]), chk('count_rom', 'range', HIP)],
  },
  { rule: 'hip_hinge', move: 'rdl', checks: [...LEG_SAGITTAL, chk('hand_foot_x_max', 'max', (t) => t.handFoot[L]), chk('bar_path_x', 'range', (t) => t.wristX[L])] },
  { rule: 'lunge', move: 'lunge', checks: [...LEG_SAGITTAL, chk('depth', 'max', (t) => t.depth[L]), chk('count_rom', 'range', KNEE)] },
  { rule: 'push_up', move: 'push_up', checks: [chk('elbow_flex_max', 'max', ELBOW), chk('elbow_flex_min', 'min', ELBOW), chk('body_line', 'absMax', (t) => t.bodyLine), chk('shoulder_swing', 'range', SHOULDER)] },
  {
    rule: 'pull_up',
    move: 'pull_up',
    checks: [
      chk('elbow_flex_turn_lr', 'turn', (t) => t.elbowFlexFront[L], 'L'),
      chk('elbow_flex_turn_lr', 'turn', (t) => t.elbowFlexFront[R], 'R'),
      chk('shoulder_tilt', 'turn', (t) => t.shoulderTilt),
      chk('trunk_lateral', 'absMax', (t) => t.trunkLateral),
    ],
  },
  { rule: 'bench_press', move: 'bench_press', checks: [chk('elbow_flex_max', 'max', ELBOW), chk('elbow_flex_min', 'min', ELBOW), chk('bar_path_x', 'range', (t) => t.wristX[L]), chk('shoulder_swing', 'range', SHOULDER)] },
  {
    rule: 'shoulder_press',
    move: 'shoulder_press',
    checks: [chk('elbow_flex_turn_lr', 'turn', (t) => t.elbowFlexFront[L], 'L'), chk('elbow_flex_turn_lr', 'turn', (t) => t.elbowFlexFront[R], 'R'), chk('wrist_height_diff', 'turn', (t) => t.wristDiff), chk('shoulder_tilt', 'turn', (t) => t.shoulderTilt)],
  },
  { rule: 'hip_thrust', move: 'hip_thrust', checks: [chk('hip_flex_min', 'min', HIP), chk('count_rom', 'range', HIP)] },
  {
    rule: 'kettlebell_swing',
    move: 'kettlebell_swing',
    checks: [...LEG_SAGITTAL, chk('hand_foot_x_max', 'max', (t) => t.handFoot[L]), chk('trunk_swing', 'range', TRUNK), chk('wrist_over_shoulder_max', 'max', (t) => t.wristOverShoulder[L])],
  },
  { rule: 'biceps_curl', move: 'biceps_curl', checks: [chk('elbow_flex_max', 'max', ELBOW), chk('elbow_flex_min', 'min', ELBOW), chk('shoulder_swing', 'range', SHOULDER), chk('trunk_swing', 'range', TRUNK)] },
  { rule: 'bent_over_row', move: 'bent_over_row', checks: [chk('elbow_flex_max', 'max', ELBOW), chk('trunk_incl_max', 'max', TRUNK), chk('shoulder_swing', 'range', SHOULDER), chk('trunk_swing', 'range', TRUNK)] },
  { rule: 'seated_cable_row', move: 'seated_cable_row', checks: [chk('elbow_flex_max', 'max', ELBOW), chk('shoulder_swing', 'range', SHOULDER), chk('trunk_swing', 'range', TRUNK)] },
  { rule: 'squat_jump', move: 'squat_jump', checks: LEG_SAGITTAL },
]

test.describe('Formeln gegen Wahrheit (parallele Kamera)', () => {
  for (const c of CASES) {
    test(`${c.rule}: Messwerte innerhalb u`, () => {
      const cam = CAMERA_EXERCISES.find((r) => r.id === c.rule)?.view === 'front' ? ORTHO_FRONT : ORTHO_SIDE
      const run = perform(c.rule, c.move, { cam, n: 4 })
      expectWithin(run, c.checks, c.rule)
    })
  }

  test('Hip Thrust: Kniebeugung bei voller Hüftstreckung', () => {
    const run = perform('hip_thrust', 'hip_thrust', { cam: ORTHO_SIDE })
    for (let i = 1; i < run.reps.length - 1; i++) {
      const v = valueOf(run.features[i], 'knee_flex_top')
      expect(v).toBeDefined()
      // Wahrheit: Kniebeugung im Bild mit der kleinsten Hüftbeugung (oberer Halt).
      const rep = run.reps[i]
      const fr = run.frames.filter((x) => x.t >= rep.startT && x.t <= rep.endT)
      const top = fr.reduce((a, b) => (b.truth.hipFlex[L] < a.truth.hipFlex[L] ? b : a))
      expect(Math.abs((v?.value ?? NaN) - top.truth.kneeFlex[L])).toBeLessThanOrEqual((v?.u ?? 0) + 0.6)
    }
  })

  test('Fersenanhebung: bekannte Anhebung wird gemessen, ohne Anhebung kein Wert über u', () => {
    const lift = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, mods: { heelLift: 0.05 } })
    const flat = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE })
    expectWithin(lift, [chk('heel_rise', 'range', (t) => t.heelY[L])], 'Ferse gehoben')
    for (let i = 1; i < flat.reps.length - 1; i++) {
      const v = valueOf(flat.features[i], 'heel_rise')
      expect(v && v.value <= v.u + 0.004).toBeTruthy()
    }
  })
})

test.describe('Perspektive (Kamera 4 m): systematischer Fehler bleibt klein, ist nicht in u', () => {
  // Winkel in der Bildebene: Perspektivfehler unter 3°; Lagen aus Punkten gleicher Tiefe unter 0,03 Rumpflängen.
  // Lagen aus Punkten VERSCHIEDENER Tiefe (Hand vor dem Körper ↔ Fuß): bis 12 % (Doku: Grenzen).
  const DEPTH_MIXED = ['hand_foot_x_max', 'bar_path_x']
  for (const c of CASES.filter((x) => ['back_squat', 'front_squat', 'deadlift', 'hip_hinge', 'lunge', 'kettlebell_swing', 'biceps_curl', 'squat_jump'].includes(x.rule))) {
    test(`${c.rule}`, () => {
      const run = perform(c.rule, c.move, { cam: SIDE })
      expectWithin(run, c.checks.filter((k) => k.id !== 'hip_path_x' && !DEPTH_MIXED.includes(k.id)), `${c.rule} 4 m`, { deg: 3, rel: 0.03, ratio: 0.03, s: 0.001 })
      for (const k of c.checks.filter((x) => DEPTH_MIXED.includes(x.id)))
        for (let i = 1; i < run.reps.length - 1; i++) {
          const v = valueOf(run.features[i], k.id)
          const truth = truthOf(run, i, k.agg, k.f)
          expect(v, k.id).toBeDefined()
          expect(Math.abs((v?.value ?? NaN) - truth), `${c.rule} ${k.id}`).toBeLessThanOrEqual((v?.u ?? 0) + 0.12 * Math.abs(truth) + 0.01)
        }
    })
  }
})

// --- Unsicherheit ------------------------------------------------------------------------

test.describe('Unsicherheit', () => {
  test('Abdeckung: bei 20 Aufnahmen mit Rauschen liegt die Wahrheit in ≥ 90 % innerhalb u', () => {
    const ids: Check[] = [chk('knee_flex_max', 'max', KNEE), chk('hip_flex_max', 'max', HIP), chk('trunk_incl_max', 'max', TRUNK), chk('depth', 'max', (t) => t.depth[L])]
    let n = 0
    let inside = 0
    for (let seed = 1; seed <= 20; seed++) {
      const run = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, take: { noise: 0.008, seed } })
      for (let i = 0; i < run.reps.length; i++)
        for (const c of ids) {
          const v = valueOf(run.features[i], c.id)
          if (!v) continue
          n++
          if (Math.abs(v.value - truthOf(run, i, c.agg, c.f)) <= v.u) inside++
        }
    }
    expect(n).toBeGreaterThan(200)
    expect(inside / n).toBeGreaterThanOrEqual(0.9)
  })

  test('u wächst mit dem Rauschen', () => {
    const quiet = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, take: { noise: 0.002 } })
    const loud = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, take: { noise: 0.01 } })
    for (const id of ['knee_flex_max', 'trunk_incl_max', 'depth']) expect(valueOf(loud.features[1], id)?.u ?? 0).toBeGreaterThan((valueOf(quiet.features[1], id)?.u ?? Infinity) * 2)
  })

  test('u der Zeiten folgt der Bildrate', () => {
    const slow = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, take: { fps: 15 } })
    const fast = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, take: { fps: 60 } })
    expect(valueOf(slow.features[1], 'rep_s')?.u).toBeCloseTo(2 / 15, 2)
    expect(valueOf(fast.features[1], 'rep_s')?.u).toBeCloseTo(2 / 60, 2)
  })

  test('Zeiten: langsamerer Rückweg wird über u erkannt', () => {
    const a = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, take: { t2: 1 } })
    const b = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, take: { t2: 2 } })
    const ca = valueOf(a.features[1], 'concentric_s')
    const cb = valueOf(b.features[1], 'concentric_s')
    expect(ca && cb).toBeTruthy()
    if (!ca || !cb) return
    // Der Zähler zählt bei 80 % des Rückwegs: erwartete Differenz rund 0,8 · 1 s (Kosinusverlauf: ≈ 0,7 s).
    expect(cb.value - ca.value).toBeGreaterThan(Math.hypot(ca.u, cb.u))
    expect(cb.value - ca.value).toBeGreaterThan(0.6)
    expect(cb.value - ca.value).toBeLessThan(1.0)
  })

  test('Halt im Umkehrpunkt: Differenz der Haltezeit wird gemessen', () => {
    const a = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE })
    const b = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, take: { holdTurn: 0.6 } })
    const ha = valueOf(a.features[1], 'turn_hold')
    const hb = valueOf(b.features[1], 'turn_hold')
    expect(ha && hb).toBeTruthy()
    expect(Math.abs((hb?.value ?? 0) - (ha?.value ?? 0) - 0.6)).toBeLessThanOrEqual(Math.hypot(ha?.u ?? 0, hb?.u ?? 0))
  })
})

// --- Ansicht ---------------------------------------------------------------------------

test.describe('Ansichtssperre', () => {
  test('Kniebeuge von vorn: Seitenmerkmale nicht verfügbar mit Grund «view», Frontmerkmale da', () => {
    const run = perform('back_squat', 'back_squat', { cam: ORTHO_FRONT })
    expect(run.reps.length).toBeGreaterThanOrEqual(3)
    const rf = run.features[1]
    for (const id of ['knee_flex_max', 'hip_flex_max', 'trunk_incl_max', 'depth', 'ext_sync']) {
      expect(valueOf(rf, id)).toBeUndefined()
      expect(reasonOf(rf, id)).toBe('view')
    }
    expect(valueOf(rf, 'knee_sep')).toBeDefined()
    expect(valueOf(rf, 'pelvis_tilt')).toBeDefined()
  })

  test('Klimmzug seitlich: Frontmerkmale nicht verfügbar mit Grund «view»', () => {
    // Seitlich zählt der Zähler den Klimmzug nicht (Arme in der Frontalebene); die
    // Wiederholungen kommen aus derselben Aufnahme von vorn (gleiche Zeitachse).
    const front = perform('pull_up', 'pull_up', { cam: ORTHO_FRONT })
    const side = perform('pull_up', 'pull_up', { cam: ORTHO_SIDE })
    expect(front.reps.length).toBeGreaterThanOrEqual(3)
    let bio = startBiomech('pull_up')
    for (const f of side.frames) bio = pushBiomechFrame(bio, f.t, f.lm, null, SIDE.aspect)
    const rf = collectNewReps(bio, front.reps).features[1]
    for (const id of ['elbow_flex_turn_lr', 'elbow_flex_diff', 'shoulder_tilt', 'trunk_lateral']) expect(reasonOf(rf, id)).toBe('view')
    expect(valueOf(rf, 'rep_s')).toBeDefined()
  })

  test('schräg (30°): Wert bleibt in u um die Wahrheit, u größer als seitlich (Projektionsfehler)', () => {
    const side = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE })
    // Seit R12.2b zählt der Zähler die Kniebeuge 30° neben seitlich nicht mehr («schräg», Fall
    // unten). Geprüft wird hier der Sammler: wie beim Klimmzug kommen die Wiederholungen aus
    // derselben Aufnahme von der Seite (gleiche Zeitachse), die Bilder aus der schrägen Kamera.
    const skewCam = { ...yawCam(30), distance: Infinity }
    const filmed = perform('back_squat', 'back_squat', { cam: skewCam })
    let bio = startBiomech('back_squat')
    for (const f of filmed.frames) bio = pushBiomechFrame(bio, f.t, f.lm, null, skewCam.aspect)
    const skew: Run = { ...filmed, reps: side.reps, features: collectNewReps(bio, side.reps).features }
    expect(skew.reps.length).toBeGreaterThanOrEqual(3)
    for (const id of ['knee_flex_max', 'hip_flex_max', 'trunk_incl_max']) {
      const a = valueOf(side.features[1], id)
      const b = valueOf(skew.features[1], id)
      expect(b, `${id} schräg`).toBeDefined()
      expect((b?.u ?? 0) > (a?.u ?? Infinity), `${id}: u schräg ${b?.u} > seitlich ${a?.u}`).toBeTruthy()
    }
    expectWithin(skew, LEG_SAGITTAL, 'schräg 30°')
  })

  test('Zähler (R12.2b): 20° neben seitlich zählt, 30° gilt als «schräg» und die Kniebeuge zählt dort nicht', () => {
    const near = perform('back_squat', 'back_squat', { cam: { ...yawCam(20), distance: Infinity } })
    expect(near.reps.length).toBeGreaterThanOrEqual(3)
    const skew = perform('back_squat', 'back_squat', { cam: { ...yawCam(30), distance: Infinity } })
    expect(skew.reps).toHaveLength(0)
    expect(counterSummary(skew.counter).unassessable.oblique ?? 0).toBeGreaterThanOrEqual(3)
  })

  test('fast frontal (65°): Seitenmerkmale gesperrt', () => {
    const run = perform('back_squat', 'back_squat', { cam: { ...yawCam(65), distance: Infinity }, front: false })
    for (const rf of run.features) for (const id of ['knee_flex_max', 'trunk_incl_max']) expect(valueOf(rf, id)).toBeUndefined()
  })
})

// --- Seitenvergleich --------------------------------------------------------------------

const PRESS_START = { upper: { e: 85, phi: 35 }, fore: { e: 178, phi: 0 } }
const PRESS_TOP = { upper: { e: 172, phi: 20 }, fore: { e: 176, phi: 20 } }

test.describe('Seitenvergleich', () => {
  test('Schulterdrücken: rechter Arm drückt weniger hoch — Unterschied über dem Messfehler', () => {
    const asym: Movement = {
      pose: between(standing({ arms: [PRESS_START, PRESS_START] } as Partial<Pose>), standing({ arms: [PRESS_TOP, { upper: { e: 140, phi: 20 }, fore: { e: 150, phi: 20 } }] } as Partial<Pose>)),
      anchor: { kind: 'feet' },
    }
    const run = perform('shoulder_press', asym, { cam: ORTHO_FRONT })
    expect(run.reps.length).toBeGreaterThanOrEqual(3)
    for (let i = 1; i < run.reps.length - 1; i++) {
      const d = valueOf(run.features[i], 'elbow_flex_diff')
      const truth = truthOf(run, i, 'turn', (t) => t.elbowFlexFront[R] - t.elbowFlexFront[L])
      expect(d).toBeDefined()
      expect(Math.abs((d?.value ?? NaN) - truth)).toBeLessThanOrEqual((d?.u ?? 0) + 0.6)
      expect(Math.abs(d?.value ?? 0)).toBeGreaterThan(d?.u ?? Infinity)
      const w = valueOf(run.features[i], 'wrist_height_diff')
      expect(w && w.value < -w.u, 'rechte Hand tiefer').toBeTruthy()
    }
    const sym = perform('shoulder_press', 'shoulder_press', { cam: ORTHO_FRONT })
    for (let i = 1; i < sym.reps.length - 1; i++) {
      const d = valueOf(sym.features[i], 'elbow_flex_diff')
      expect(d && Math.abs(d.value) <= d.u, 'symmetrisch: kein Unterschied über u').toBeTruthy()
    }
  })

  test('Kniebeuge von vorn: Knie zur Mitte und Hüftverschiebung', () => {
    const mods = { kneeIn: [0.05, 0.05] as [number, number], hipShift: 0.06 }
    const run = perform('back_squat', 'back_squat', { cam: ORTHO_FRONT, mods })
    expectWithin(run, [chk('knee_sep', 'turn', (t) => t.kneeSep), chk('pelvis_tilt', 'turn', (t) => t.pelvisTilt)], 'Front, Knie innen')
    // Hüftverschiebung: ohne eigene Schulterbreite kein Wert (nr 40); gegen die
    // Wahrheit geprüft wird sie mit Frontkalibrierung (biomechCalibration.spec.ts)
    expect(reasonOf(run.features[1], 'hip_shift')).toBe('view')
    const plain = perform('back_squat', 'back_squat', { cam: ORTHO_FRONT })
    const a = valueOf(plain.features[1], 'knee_sep')
    const b = valueOf(run.features[1], 'knee_sep')
    expect(a && b && a.value - b.value > Math.hypot(a.u, b.u)).toBeTruthy()
  })

  test('Projektionswinkel ohne Frontkalibrierung: kein Wert, Grund «calibration»', () => {
    const run = perform('back_squat', 'back_squat', { cam: ORTHO_FRONT })
    expect(reasonOf(run.features[1], 'knee_fppa')).toBe('calibration')
    expect(reasonOf(run.features[1], 'knee_fppa_diff')).toBe('calibration')
  })
})

// --- Frontansicht schräg (Schwellen nr 40) -----------------------------------------------

test.describe('Schräge Frontaufnahme ohne Kalibrierung (Schwellen nr 40)', () => {
  const PULLS = ['pull_up', 'lat_pulldown']
  const ELBOW = ['elbow_flex_turn_lr', 'elbow_flex_diff']

  test('Annahme Schulterbreite/Rumpf: oberes Ende der Spanne der künstlichen Körper', () => {
    expect(FRONT_RATIO_HIGH).toBe(1.06)
  })

  test('Klimmzug und Latzug symmetrisch, gedreht aufgenommen: kein Hinweis «links und rechts verschieden»', () => {
    const falsch: string[] = []
    for (const ex of PULLS)
      for (const body of ['mittel', 'langbeinig', 'kompakt'] as const)
        for (const yaw of [70, 100, 110, 120]) {
          const run = perform(ex, ex, { body, cam: { ...yawCam(yaw), distance: Infinity }, n: 6 })
          expect(run.reps.length, `${ex} ${body} ${yaw}`).toBeGreaterThanOrEqual(3)
          const shown = repFeaturesFor(run.features, ex, 'nutzer')
          const d = detectHints({ ...inputFromCounter(run.counter, cameraVelocityLoss(run.counter)), repFeatures: shown, observations: setObservations(shown, 'setStart'), families: FEATURE_FAMILIES })
          if (d.candidates.some((c) => c.id === 'obs.sideDiff')) falsch.push(`${ex} ${body} ${yaw}`)
        }
    expect(falsch).toEqual([])
  })

  // Oben nicht ganz gestreckt, Ellbogen vor dem Körper: beide Arme gleich.
  test('Schulterdrücken: symmetrisch, nicht durchgestreckt, schräg gefilmt — kein Hinweis auf einen Seitenunterschied', () => {
    const falsch: string[] = []
    for (const [name, upper] of [['fast gestreckt', { e: 158, phi: 60 }], ['Ellbogen vorn', { e: 140, phi: 75 }]] as const)
      for (const body of ['mittel', 'langbeinig', 'kompakt'] as const)
        for (const yaw of [65, 70, 110, 115]) {
          const top = { upper, fore: { e: 178, phi: 20 } }
          const move: Movement = { ...MOVES.shoulder_press, pose: between(standing({ arms: [PRESS_START, PRESS_START] } as Partial<Pose>), standing({ arms: [top, top] } as Partial<Pose>)) }
          const run = perform('shoulder_press', move, { body, cam: { ...yawCam(yaw), distance: Infinity } })
          expect(run.reps.length, `${name} ${body} ${yaw}`).toBeGreaterThanOrEqual(3)
          const shown = repFeaturesFor(run.features, 'shoulder_press', 'nutzer')
          const d = detectHints({ ...inputFromCounter(run.counter, cameraVelocityLoss(run.counter)), repFeatures: shown, observations: setObservations(shown, 'setStart'), families: FEATURE_FAMILIES })
          if (d.candidates.some((c) => c.id === 'obs.sideDiff')) falsch.push(`${name} ${body} ${yaw}`)
        }
    expect(falsch).toEqual([])
  })

  test('Seitenvergleich am Ellbogen gesperrt: nur Prüfmodus, ohne erfundene Abweichungszahl', () => {
    for (const ex of [...PULLS, 'shoulder_press'])
      for (const id of [...ELBOW, 'elbow_flex_diff.cal']) {
        expect(featureStatus(id, ex), `${ex} ${id}`).toBe('nurPruefmodus')
        expect(featureRelease(id.replace('.cal', ''), ex)).toBeNull()
      }
    const run = perform('pull_up', 'pull_up', { cam: ORTHO_FRONT })
    // Wert oder Auslassungsgrund: im Prüfmodus beides, in der Nutzeransicht keines
    const ids = (a: 'nutzer' | 'pruefmodus') => {
      const r = repFeaturesFor(run.features, 'pull_up', a)[1]
      return [...r.features, ...r.unavailable].map((f) => f.id)
    }
    for (const id of ELBOW) {
      expect(ids('pruefmodus')).toContain(id)
      expect(ids('nutzer')).not.toContain(id)
    }
  })

  test('gemeinsamer Hinweis zur eigenen Regel in allen 8 Sprachen', () => {
    for (const lang of ['de', 'en', 'es', 'fr', 'nl', 'sv', 'da', 'nb']) {
      const d = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8'))
      expect(d.feedback.sum.ruleNote, lang).toContain('KYDON')
    }
    expect(readFileSync('src/features/workout/feedback/SetFeedbackSummary.tsx', 'utf8')).toContain("t('feedback.sum.ruleNote')")
  })
})

// --- Ermüdung im Satz ------------------------------------------------------------------

test.describe('Ermüdungstrend gegen Satzbeginn', () => {
  const squatAt = (rep: number): Movement => ({
    pose: between(standing({ arms: [{ upper: { e: 55, phi: -20 }, fore: { e: 160, phi: 40 } }, { upper: { e: 55, phi: -20 }, fore: { e: 160, phi: 40 } }] } as Partial<Pose>), {
      trunk: 40 + 4 * rep,
      legs: [
        { thigh: 100 - 6 * rep, shin: -35 },
        { thigh: 100 - 6 * rep, shin: -35 },
      ],
      arms: [{ upper: { e: 55, phi: -20 }, fore: { e: 160, phi: 40 } }, { upper: { e: 55, phi: -20 }, fore: { e: 160, phi: 40 } }],
    } as Pose),
    anchor: { kind: 'feet' },
  })

  test('mehr Rumpfneigung und weniger Tiefe zum Satzende: über dem Messfehler', () => {
    const run = perform('back_squat', MOVES.back_squat, { cam: ORTHO_SIDE, n: 6, perRep: squatAt })
    expect(run.reps.length).toBe(6)
    const obs = setObservations(run.features, 'setStart')
    const trunk = obs.find((o) => o.featureId === 'trunk_incl_max')
    const knee = obs.find((o) => o.featureId === 'knee_flex_max')
    const depth = obs.find((o) => o.featureId === 'depth')
    expect(trunk?.beyondError).toBe(true)
    expect(trunk?.delta ?? 0).toBeGreaterThan(10)
    expect(knee?.beyondError).toBe(true)
    expect(knee?.delta ?? 0).toBeLessThan(-10)
    expect(depth?.beyondError).toBe(true)
    expect(trunk?.reps).toContain(6)
    expect(trunk?.reference).toBe('setStart')
  })

  test('gleiche Wiederholungen: höchstens 5 % Fehlalarme über 10 Aufnahmen', () => {
    let n = 0
    let alarms = 0
    for (let seed = 1; seed <= 10; seed++) {
      const run = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, n: 6, take: { noise: 0.006, seed } })
      for (const o of setObservations(run.features, 'setStart')) {
        n++
        if (o.beyondError) alarms++
      }
    }
    expect(n).toBeGreaterThan(100)
    expect(alarms / n).toBeLessThanOrEqual(0.05)
  })

  test('frühere Einheit: gleiche Bewegung ohne Abweichung, tiefere Beuge mit Abweichung', () => {
    const before = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, take: { seed: 11 } })
    const same = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, take: { seed: 12 } })
    const shallow = perform('back_squat', 'half_squat', { cam: ORTHO_SIDE, take: { seed: 12 } })
    const a = setObservations(same.features, { kind: 'previousSession', reps: before.features }).find((o) => o.featureId === 'knee_flex_max')
    const b = setObservations(shallow.features, { kind: 'previousSession', reps: before.features }).find((o) => o.featureId === 'knee_flex_max')
    expect(a?.beyondError).toBe(false)
    expect(b?.beyondError).toBe(true)
    expect(b?.reference).toBe('previousSession')
  })
})

// --- Sammler: Datensparsamkeit, Lücken, Fehler -------------------------------------------

test.describe('Sammler', () => {
  test('nur Messwerte je Wiederholung, Bildpuffer wird geleert', () => {
    const run = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE })
    for (const rf of run.features) {
      expect(Object.keys(rf).sort()).toEqual(['features', 'rep', 'unavailable'])
      for (const f of rf.features) expect(Object.keys(f).every((k) => ['id', 'value', 'unit', 'u', 'quality', 'side'].includes(k))).toBe(true)
      expect(JSON.stringify(rf).length).toBeLessThan(4000)
    }
    // Puffer: nach collectNewReps keine Bilder vor dem Ende der letzten Wiederholung.
    let bio = startBiomech('back_squat')
    const fr = run.frames
    for (const f of fr) bio = pushBiomechFrame(bio, f.t, f.lm, null, SIDE.aspect)
    const before = bio.buf.length
    const x = collectNewReps(bio, run.reps)
    expect(x.state.buf.length).toBeLessThan(before)
    expect(x.state.buf.every((s) => s.t > run.reps[run.reps.length - 1].endT)).toBe(true)
    expect(x.state.closed).toBe(run.reps.length)
  })

  test('Fersenpunkt verdeckt: Fersenanhebung nicht verfügbar, übrige Merkmale bleiben', () => {
    const run = perform('back_squat', 'back_squat', {
      cam: ORTHO_SIDE,
      take: { edit: (lm) => lm.map((p, i) => (i === 29 || i === 30 ? { ...p, visibility: 0.1 } : p)) },
    })
    expect(['occluded', 'fewFrames']).toContain(reasonOf(run.features[1], 'heel_rise'))
    expect(valueOf(run.features[1], 'knee_flex_max')).toBeDefined()
  })

  test('unbekannte Regel wird abgewiesen', () => {
    expect(() => startBiomech('gibt_es_nicht')).toThrow()
  })

  test('Werte nur mit u ≤ Grenze des Katalogs', () => {
    const runs = [perform('back_squat', 'back_squat', { take: { noise: 0.02 } }), perform('push_up', 'push_up'), perform('pull_up', 'pull_up')]
    for (const run of runs)
      for (const rf of run.features)
        for (const f of rf.features) {
          const base = FEATURE_BY_ID[f.id.replace(/\.(rel|cal)$/, '')]
          expect(base, f.id).toBeDefined()
          if (f.id === base.id) expect(f.u, f.id).toBeLessThanOrEqual(base.maxU)
        }
  })
})

// --- Katalog, Abdeckung, Doku ---------------------------------------------------------

test.describe('Katalog', () => {
  test('jedes Merkmal: Quelle mit DOI und PMID, Grenzen, Fehlerquellen, Voraussetzungen, Stufe ≤ 3', () => {
    const ids = new Set<string>()
    for (const f of BIOMECH_FEATURES) {
      expect(ids.has(f.id), `doppelt: ${f.id}`).toBe(false)
      ids.add(f.id)
      expect(f.sources.length, f.id).toBeGreaterThan(0)
      for (const s of f.sources) {
        const src = BIOMECH_SOURCES[s]
        expect(src, `${f.id}: Quelle ${s}`).toBeDefined()
        expect(src.doi).toMatch(/^10\.\d{4,}\/\S+$/)
        expect(src.pmid).toMatch(/^\d{6,9}$/)
      }
      expect(f.limits.length, f.id).toBeGreaterThan(40)
      expect(f.limits).toContain('kein Idealwert')
      expect(f.errors.length, f.id).toBeGreaterThan(0)
      expect(f.requires.length, f.id).toBeGreaterThan(0)
      if (f.plane !== 'time') expect(f.points.length, f.id).toBeGreaterThan(0)
      expect(f.views.length, f.id).toBeGreaterThan(0)
      expect(f.formula.length, f.id).toBeGreaterThan(10)
      expect(f.stage, f.id).toBeLessThanOrEqual(3)
      expect(['no', 'benefits', 'required']).toContain(f.needsCalibration)
      if (f.needsCalibration !== 'no') expect(f.calibration, `${f.id}: Art der Kalibrierung`).toBeDefined()
      for (const r of f.rules) expect(CAMERA_EXERCISES.some((c) => c.id === r), `${f.id}: Regel ${r}`).toBe(true)
    }
  })

  test('keine Idealwinkel oder Grenzwerte in den Texten', () => {
    for (const f of BIOMECH_FEATURES) {
      const text = [f.name, f.formula, ...f.requires].join(' ')
      expect(text, f.id).not.toMatch(/ideal|optimal|richtig|falsch|gefährlich|Risiko/i)
    }
  })

  test('Abdeckung: alle 15 vorrangigen Übungen mit Gelenkmerkmalen; jede Kamera-Regel mit Merkmalen oder Grund', () => {
    expect(PRIORITY_EXERCISES.length).toBe(15)
    for (const p of PRIORITY_EXERCISES) {
      const joint = featuresForRule(p.rule).filter((f) => f.plane !== 'time')
      expect(joint.length, p.name).toBeGreaterThanOrEqual(3)
    }
    for (const r of CAMERA_EXERCISES) {
      const joint = featuresForRule(r.id).filter((f) => f.plane !== 'time')
      expect(joint.length > 0 || TIME_ONLY_RULES[r.id] != null, r.id).toBe(true)
    }
  })

  test('Doku biomechanik.md: jede Zeile passt zum Katalog (Stufe, Kalibrierung, DOI)', () => {
    const doc = readFileSync('docs/r12/biomechanik.md', 'utf8')
    for (const f of BIOMECH_FEATURES) {
      const row = doc.split('\n').find((l) => l.startsWith(`| \`${f.id}\` |`))
      expect(row, `Zeile für ${f.id}`).toBeDefined()
      if (!row) continue
      expect(row, `${f.id}: Stufe`).toContain(`| ${f.stage} |`)
      expect(row, `${f.id}: Kalibrierung`).toContain(`| ${f.needsCalibration} |`)
      for (const s of f.sources) expect(row, `${f.id}: DOI ${s}`).toContain(BIOMECH_SOURCES[s].doi)
      for (const r of f.rules) expect(row, `${f.id}: Regel ${r}`).toContain(r)
    }
    for (const src of Object.values(BIOMECH_SOURCES)) expect(doc, src.id).toContain(src.doi)
    for (const p of PRIORITY_EXERCISES) expect(doc, p.name).toContain(p.name)
  })

  test('Doku kalibrierung.md: alle Merkmale mit Kalibrierungsnutzen und das Speicherformat', () => {
    const doc = readFileSync('docs/r12/kalibrierung.md', 'utf8')
    expect(doc).toContain('CalibrationRecordV1')
    for (const f of BIOMECH_FEATURES.filter((x) => x.needsCalibration !== 'no')) expect(doc, f.id).toContain(`\`${f.id}\``)
  })
})

// Typen der Hilfen bleiben benutzt (Vorlage für weitere Prüfungen).
void ((x: RepFeatures) => x)
