import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { CAMERA_EXERCISES, type CameraExercise } from '../src/data/cameraExercises'
import { cameraVelocityLoss, counterSummary, finishCounter, startCounter, stepCounter, type CounterState, type CounterSummary, type Landmark, type Rep } from '../src/domain/repCounter'
import {
  CALIBRATION_MAX,
  CALIBRATION_PER_VIEW,
  compactWorkoutsMotion,
  compareAtLoad,
  comparableKey,
  comparePhases,
  condenseFeatures,
  fromCounterSummary,
  keepCalibrations,
  latestCalibration,
  motionChars,
  motionHistory,
  motionOverview,
  motionTrend,
  MOTION_ALGO_VERSION,
  PAST_SETS_MAX,
  pastSetsFromWorkouts,
  POSE_MODEL_IDS,
  poseModelId,
  toPastSets,
  comparableView,
  MOTION_DETAILED_SETS,
  MOTION_FEATURE_MAX,
  MOTION_REP_DETAIL_MAX,
  MOTION_WORKOUT_BUDGET_CHARS,
  POSE_MODEL_LIVE,
  sideDifferences,
  withBarPathDetail,
  withGaitProfile,
  withoutMotion,
  type MotionSetSummaryV1,
} from '../src/domain/motionRecord'
import { CALIBRATION_ALGO, type CalibrationRecordV1, type RepFeatures } from '../src/domain/biomech/types'
import { workoutFromSets, type SetLogEntry } from '../src/domain/setLog'
import { barPathEntry, type BarPathResult } from '../src/domain/barPath'
import { gaitEntry, type GaitReport } from '../src/domain/gait'
import type { GaitProfile } from '../src/domain/gaitProfile'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { compareWithHistory, currentSetMeans } from '../src/domain/feedback/history'
import type { StoredWorkout } from '../src/lib/store/localStore'

/**
 * Bewegungsdaten (R12.9): Zählergebnis → Zusammenfassung, Grenzen und
 * Verdichtung, Größen, langfristige Auswertung gegen den Messfehler,
 * Kalibrierung, erweiterte Lauf-/Hantel-/Sprungeinträge. Rein, ohne Browser.
 */

// --- Künstliche Kniebeuge von der Seite (wie tests/cameraCounter.spec.ts) ----------------

type V = { x: number; y: number }
const rot = (v: V, deg: number): V => {
  const r = (deg * Math.PI) / 180
  return { x: v.x * Math.cos(r) - v.y * Math.sin(r), y: v.x * Math.sin(r) + v.y * Math.cos(r) }
}
const add = (a: V, d: V, l: number): V => ({ x: a.x + d.x * l, y: a.y + d.y * l })
const neg = (v: V): V => ({ x: -v.x, y: -v.y })
function rng(seed = 7) {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648 - 0.5
  }
}
const lerp = (a: number, b: number, u: number) => a + (b - a) * u
/** Kniebeuge: u = 0 Stand, u = 1 Umkehrpunkt. */
function squat(u: number): Landmark[] {
  const knee = lerp(178, 50, u)
  const hip = lerp(178, 50, u)
  const A: V = { x: 0.5, y: 0.88 }
  const d1 = rot({ x: 0, y: -1 }, lerp(20, 35, u))
  const K = add(A, d1, 0.2)
  const d2 = rot(neg(d1), knee)
  const H = add(K, d2, 0.2)
  const d3 = rot(neg(d2), -hip)
  const S = add(H, d3, 0.24)
  const N = add(add(S, d3, 0.07), rot(d3, 90), 0.02)
  const d4 = rot(neg(d3), -5)
  const E = add(S, d4, 0.13)
  const W = add(E, rot(neg(d4), 170), 0.12)
  const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: N.x, y: N.y, visibility: 0.99 }))
  const set = (i: number, v: V, off = 0) => (lm[i] = { x: v.x + off, y: v.y, visibility: 0.99 })
  set(0, N)
  for (const [v, l, r] of [[S, 11, 12], [E, 13, 14], [W, 15, 16], [H, 23, 24], [K, 25, 26], [A, 27, 28]] as [V, number, number][]) {
    set(l, v)
    set(r, v, 0.012)
  }
  return lm
}
/** Satz mit festem Rauschen: je Wiederholung 1,5 s abwärts, `con` s aufwärts, 0,5 s Pause. */
function squatSet(con: number[], opt: { seed?: number; drop?: (t: number, rep: number, u: number) => boolean } = {}): CounterState {
  const r = rng(opt.seed ?? 3)
  const rule = CAMERA_EXERCISES.find((e) => e.id === 'back_squat') as CameraExercise
  let s = startCounter(rule)
  let t = 0
  const push = (u: number, rep: number) => {
    const lm = opt.drop?.(t, rep, u) ? null : squat(u).map((p) => ({ ...p, x: p.x + r() * 0.002, y: p.y + r() * 0.002 }))
    s = stepCounter(s, t, lm, 1)
    t += 1 / 30
  }
  const hold = (d: number, rep: number) => {
    const end = t + d
    while (t < end) push(0, rep)
  }
  hold(0.6, -1)
  con.forEach((c, i) => {
    let s0 = t
    while (t < s0 + 1.5) push((1 - Math.cos((Math.PI * (t - s0)) / 1.5)) / 2, i)
    s0 = t
    while (t < s0 + c) push((1 + Math.cos((Math.PI * (t - s0)) / c)) / 2, i)
    hold(0.5, i)
  })
  hold(0.6, con.length)
  return finishCounter(s)
}

const extras = (st: CounterState, over: Partial<Parameters<typeof fromCounterSummary>[1]> = {}) => ({
  id: 'm1',
  at: '2026-12-20T10:00:00.000Z',
  model: POSE_MODEL_LIVE,
  loss: cameraVelocityLoss(st),
  adjust: 0,
  setup: true,
  ...over,
})

// --- Hilfen für Bestände ----------------------------------------------------------------

const mkWorkout = (id: string, day: string, sets: { weightKg?: number; reps?: number; motion?: MotionSetSummaryV1; kind?: 'warmup' }[], exerciseKey = 'back_squat'): StoredWorkout => ({
  id,
  day,
  title: '',
  exercises: [{ id: `${id}-e`, exerciseKey, customName: '', sets: sets.map((s, k) => ({ id: `${id}-s${k}`, weightKg: s.weightKg ?? 100, reps: s.reps ?? 5, rir: null, ...(s.kind ? { kind: s.kind } : {}), ...(s.motion ? { motion: s.motion } : {}) })) }],
  durationMin: null,
  rpe: null,
  diarySessionId: null,
  note: '',
  createdAt: `${day}T10:00:00.000Z`,
  updatedAt: `${day}T10:00:00.000Z`,
})

/** Eine Wiederholung, wie der Zähler sie liefert — für Fälle, die keine Bildfolge brauchen. */
function fakeRep(i: number, o: { rom?: number; dur?: number; speed?: number; timed?: boolean } = {}): Rep {
  const dur = o.dur ?? 2
  const start = i * 3
  return {
    index: i,
    bottomDeg: 50,
    topDeg: 50 + (o.rom ?? 120),
    romDeg: o.rom ?? 120,
    phase1S: dur * 0.6,
    upS: dur * 0.4,
    eccentricS: dur * 0.6,
    concentricS: dur * 0.4,
    speed: o.speed ?? 150,
    timed: o.timed ?? true,
    angles: { hip: { min: 55.123, max: 171.987 }, trunk: { min: 8.04, max: 41.96 } },
    features: { depthReached: true },
    startT: start,
    turnT: start + dur * 0.6,
    endT: start + dur,
    phases: [],
    assessment: { verdict: 'counted', reason: null, requirements: [], sequence: null, quality: { frames: 60, visibility: 0.93, view: 'side', viewShare: 0.97 }, fulfilment: 1 },
  }
}
function fakeSummary(reps: Rep[]): CounterSummary {
  return { ruleId: 'back_squat', unit: 'deg', model: { stage: 3, suitability: 'suitable' }, reps, skipped: [], unassessable: {}, rejected: {}, quality: { fps: 29.97, noiseDeg: 0.41 } }
}
const summaryWith = (id: string, at: string, reps: Rep[], over: Partial<MotionSetSummaryV1> = {}): MotionSetSummaryV1 => ({
  ...fromCounterSummary(fakeSummary(reps), { id, at, model: POSE_MODEL_LIVE, loss: null, adjust: 0, setup: true }),
  ...over,
})
const repsWith = (rom: number, n = 6, dur = 2) => Array.from({ length: n }, (_, i) => fakeRep(i + 1, { rom: rom + (i % 2 ? 0.4 : -0.4), dur: dur + (i % 2 ? 0.02 : -0.02) }))

/** Bestand mit Trainings über den Schemaweg prüfen. */
function parseWorkouts(workouts: StoredWorkout[]) {
  const d = emptyData() as any
  d.athletes[0].workouts = workouts
  return parseStoredData(d)
}

// ---------------------------------------------------------------------------------------

test.describe('Bewegungsdaten: Zählergebnis → Zusammenfassung', () => {
  test('Zeiten, Phasen, Umfang, relatives Tempo, Qualität je Wiederholung; Satzkennzahlen; Format gültig', () => {
    const st = squatSet([0.8, 0.8, 0.9, 1.0, 1.1, 1.2])
    const s = counterSummary(st)
    expect(s.reps).toHaveLength(6)
    const m = fromCounterSummary(s, extras(st))
    expect(m).toMatchObject({ v: 1, id: 'm1', rule: 'back_squat', unit: 'deg', algo: MOTION_ALGO_VERSION, model: POSE_MODEL_LIVE, counted: 6, adjust: 0, setup: true, n: 6, nt: 6, order: 'ecc-con' })
    expect(m.stage).toBe(3)
    expect(m.fps).toBeGreaterThan(25)
    expect(m.fps).toBeLessThan(35)
    // Erster Weg ≈ 1,5 s abwärts (exzentrisch), Rückweg = Konzentrik wie vorgegeben.
    for (const [k, r] of m.reps.entries()) {
      expect(r.gap).toBeUndefined()
      expect(r.p1 as number).toBeGreaterThan(1.1)
      expect(r.p1 as number).toBeLessThan(1.9)
      expect(Math.abs((r.p2 as number) - [0.8, 0.8, 0.9, 1.0, 1.1, 1.2][k])).toBeLessThan(0.35)
      expect(r.d).toBeCloseTo((r.p1 as number) + (r.p2 as number), 1)
      expect(r.rom).toBeGreaterThan(90)
      expect(r.q).toMatchObject({ view: 'side' })
      expect(r.v as number).toBeGreaterThan(0)
      expect(r.ang?.knee ?? r.ang?.hip).toBeDefined()
    }
    expect(m.reps[0].t).toBe(0)
    expect(m.reps[5].t).toBeGreaterThan(m.reps[4].t)
    // Langsamer werdende Konzentrik: schnellste vorn, langsamste hinten.
    expect(m.fast).toBeLessThanOrEqual(2)
    expect(m.slow).toBe(6)
    expect(m.dur!.min).toBeLessThan(m.dur!.max)
    expect(m.vel!.mean).toBeGreaterThan(0)
    expect(m.cv.dur).not.toBeNull()
    expect(m.rom!.sd).not.toBeNull()
    // Umfang erste gegen zweite Hälfte: gleichbleibend → nicht über dem Band.
    expect(m.romCh).toMatchObject({ k: 3, beyond: false })
    expect(m.loss).not.toBeNull()
    expect(m.qual).toMatchObject({ view: 'side' })
    // Gerundet gespeichert, keine Bild-für-Bild-Werte.
    expect(JSON.stringify(m)).not.toMatch(/\d\.\d{4,}/)
    expect(JSON.stringify(m)).not.toMatch(/"x":|"y":|"z":|"lm":/)
    // Über den Schemaweg gelesen: unverändert, nichts abgewiesen.
    const parsed = parseWorkouts([mkWorkout('w1', '2026-12-20', [{ motion: m }])])
    expect(parsed.report.rejected).toEqual([])
    expect(parsed.data!.athletes[0].workouts[0].exercises[0].sets[0].motion).toEqual(m)
  })

  test('Lücke in der Erkennung: Wiederholung zählt, Dauer und Tempo null (nie 0), Kennzeichen «gap»', () => {
    let gapStart: number | undefined
    const st = squatSet([0.8, 0.8, 0.8], { seed: 4, drop: (t, rep, u) => rep === 2 && u > 0.6 && (gapStart ??= t) + 0.8 > t })
    const m = fromCounterSummary(counterSummary(st), extras(st))
    expect(m.n).toBe(3)
    expect(m.nt).toBe(2)
    expect(m.reps[2]).toMatchObject({ gap: true, d: null, p1: null, p2: null, v: null })
    expect(m.reps[2].rom).toBeGreaterThan(0)
    // Ohne belastbare letzte Wiederholung kein Tempoverlust (der Zähler sagt null).
    expect(m.loss).toBeNull()
    // Dauerkennzahlen nur aus den beiden gemessenen.
    expect(m.cv.dur).toBeNull()
    expect(m.dur).not.toBeNull()
  })

  test('mehr Wiederholungen als Zeilen: die ersten 20 und die letzten 10, Kennzahlen über alle; Korrektur von Hand bleibt', () => {
    const reps = Array.from({ length: 40 }, (_, i) => fakeRep(i + 1, { rom: 100 + i, dur: 2 }))
    const m = fromCounterSummary(fakeSummary(reps), { id: 'long', at: '2026-12-20T10:00:00.000Z', model: null, loss: null, adjust: -2, setup: false })
    expect(m.reps).toHaveLength(MOTION_REP_DETAIL_MAX)
    expect(m.reps.map((r) => r.i)).toEqual([...Array.from({ length: 20 }, (_, i) => i + 1), ...Array.from({ length: 10 }, (_, i) => 31 + i)])
    expect(m.n).toBe(40)
    expect(m.rom).toMatchObject({ min: 100, max: 139 })
    expect(m.adjust).toBe(-2)
    expect(m.setup).toBe(false)
    expect(m.model).toBeNull()
    // Umfang steigt deutlich: erste gegen zweite Hälfte über dem Band.
    expect(m.romCh).toMatchObject({ d: 20, beyond: true, k: 20 })
    expect(parseWorkouts([mkWorkout('w', '2026-12-20', [{ motion: m }])]).report.rejected).toEqual([])
  })

  test('Merkmale je Satz verdichtet; links/rechts nur über der Unsicherheit beider Seiten', () => {
    const rf = (rep: number, l: number, r: number, u = 1.5): RepFeatures => ({
      rep,
      features: [
        { id: 'back_squat:kneeValgus', value: l, unit: 'deg', u, quality: 0.8, side: 'L' },
        { id: 'back_squat:kneeValgus', value: r, unit: 'deg', u, quality: 0.9, side: 'R' },
        { id: 'back_squat:trunkLean', value: 30 + rep / 10, unit: 'deg', u: 2, quality: 0.7 },
      ],
      unavailable: [],
    })
    const near = condenseFeatures([rf(1, 10, 11), rf(2, 10.2, 11.1), rf(3, 9.8, 10.9)])
    expect(near.map((f) => `${f.id}|${f.side ?? ''}|${f.n}`)).toEqual(['back_squat:kneeValgus|L|3', 'back_squat:kneeValgus|R|3', 'back_squat:trunkLean||3'])
    expect(near[0]).toMatchObject({ m: 10, u: 1.5, q: 0.8 })
    expect(sideDifferences(near)).toEqual([expect.objectContaining({ id: 'back_squat:kneeValgus', d: 1, beyond: false })])
    const far = condenseFeatures([rf(1, 10, 20, 0.5), rf(2, 10.1, 20.2, 0.5), rf(3, 9.9, 19.8, 0.5)])
    expect(sideDifferences(far)[0]).toMatchObject({ d: 10, beyond: true })
    // In der Zusammenfassung: verdichtet und begrenzt, ohne Werte je Wiederholung.
    const m = fromCounterSummary(fakeSummary(repsWith(120)), { id: 'f', at: '2026-12-20T10:00:00.000Z', model: null, loss: null, adjust: 0, setup: true, features: [rf(1, 10, 20, 0.5), rf(2, 10.1, 20.2, 0.5)] })
    expect(m.feat).toHaveLength(3)
    expect(m.lr).toHaveLength(1)
    const many: RepFeatures = { rep: 1, features: Array.from({ length: 60 }, (_, i) => ({ id: `f${String(i).padStart(2, '0')}`, value: i, unit: 'deg' as const, u: 1, quality: 1 })), unavailable: [] }
    expect(condenseFeatures([many])).toHaveLength(MOTION_FEATURE_MAX)
    // Unbrauchbare Messwerte (NaN) fallen weg, statt als 0 zu erscheinen.
    expect(condenseFeatures([{ rep: 1, features: [{ id: 'x', value: Number.NaN, unit: 'deg', u: 1, quality: 1 }], unavailable: [] }])).toEqual([])
  })

  test('Übergabe: das Satz-Log trägt die Bewegungsdaten ins Training, die Plan-Erledigung nicht', () => {
    const m = summaryWith('hand', '2026-12-20T10:00:00.000Z', repsWith(120))
    const sets: SetLogEntry[] = [
      { part: 0, exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', set: 1, reps: 6, weightKg: 100, rir: null, rpe: null, durationS: null, distanceM: null, motion: m },
      { part: 0, exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', set: 2, reps: 6, weightKg: 100, rir: null, rpe: null, durationS: null, distanceM: null },
    ]
    let k = 0
    const w = workoutFromSets(sets, { id: 'w', day: '2026-12-20', title: '', diarySessionId: 'd', now: '2026-12-20T10:00:00.000Z', newId: () => `id${k++}`, legacyOf: () => 'back_squat' })!
    expect(w.exercises[0].sets[0].motion).toEqual(m)
    expect('motion' in w.exercises[0].sets[1]).toBe(false)
    expect(sets.map(withoutMotion).some((s) => 'motion' in s)).toBe(false)
    expect(parseWorkouts([w]).report.rejected).toEqual([])
  })
})

test.describe('Bewegungsdaten: Grenzen, Verdichtung, Größe', () => {
  test('nur die jüngsten Sätze behalten die Zeilen je Wiederholung; updatedAt bleibt; Unverändertes bleibt dasselbe Objekt', () => {
    const workouts = Array.from({ length: 30 }, (_, i) => {
      const day = `2026-11-${String(i + 1).padStart(2, '0')}`
      return mkWorkout(`w${i}`, day, [{ motion: summaryWith(`m${i}`, `${day}T10:00:00.000Z`, repsWith(120)) }])
    })
    const plain = mkWorkout('plain', '2026-10-01', [{}])
    const all = [plain, ...workouts]
    const out = compactWorkoutsMotion(all)
    expect(out).not.toBe(all)
    const detailed = out.filter((w) => w.exercises[0].sets[0].motion?.reps.length)
    expect(detailed).toHaveLength(MOTION_DETAILED_SETS)
    // Die jüngsten 20 (Tag 11–30) behalten die Zeilen, die ältesten 10 nur die Satzkennzahlen.
    expect(detailed.map((w) => w.id)).toEqual(workouts.slice(10).map((w) => w.id))
    const old = out.find((w) => w.id === 'w0')!.exercises[0].sets[0].motion!
    expect(old).toMatchObject({ reps: [], cmp: true, n: 6 })
    expect(old.rom).toEqual(workouts[0].exercises[0].sets[0].motion!.rom)
    expect(out.find((w) => w.id === 'w0')!.updatedAt).toBe(workouts[0].updatedAt)
    expect(out[0]).toBe(plain)
    expect(out.find((w) => w.id === 'w29')).toBe(workouts[29])
    // Ein zweiter Lauf ändert nichts mehr: dieselbe Liste.
    expect(compactWorkoutsMotion(out)).toBe(out)
    expect(parseWorkouts(out).report.rejected).toEqual([])
  })

  test('Budget je Training: erst fallen die Zeilen, dann (nur bei absurd vielen Kamerasätzen) die letzten Zusammenfassungen', () => {
    const big = summaryWith('big', '2026-12-20T10:00:00.000Z', Array.from({ length: 30 }, (_, i) => fakeRep(i + 1)))
    const w = mkWorkout('w', '2026-12-20', Array.from({ length: 20 }, (_, i) => ({ motion: { ...big, id: `b${i}` } })))
    const out = compactWorkoutsMotion([w], { keepDetailed: 100, budget: 30_000 })[0]
    const chars = out.exercises[0].sets.reduce((s, x) => s + (x.motion ? motionChars(x.motion) : 0), 0)
    expect(chars).toBeLessThanOrEqual(30_000)
    expect(out.exercises[0].sets.every((s) => !s.motion || s.motion.reps.length === 0)).toBe(true)
    // Mit der echten Grenze passen 20 Sätze zu je 30 Wiederholungen nach dem Verdichten.
    const real = compactWorkoutsMotion([w], { keepDetailed: 100 })[0]
    expect(real.exercises[0].sets.filter((s) => s.motion)).toHaveLength(20)
    expect(real.exercises[0].sets.reduce((s, x) => s + (x.motion ? motionChars(x.motion) : 0), 0)).toBeLessThanOrEqual(MOTION_WORKOUT_BUDGET_CHARS)
    // Absurd: 400 Kamerasätze in einem Training — ab dem Budget ohne Zusammenfassung, das Training bleibt.
    const absurd = { ...w, exercises: Array.from({ length: 20 }, (_, e) => ({ id: `e${e}`, exerciseKey: 'back_squat', customName: '', sets: Array.from({ length: 20 }, (_, s) => ({ id: `s${e}-${s}`, weightKg: 100, reps: 5, rir: null, motion: { ...big, id: `a${e}-${s}` } })) })) }
    const cut = compactWorkoutsMotion([absurd])[0]
    const kept = cut.exercises.flatMap((e) => e.sets).filter((s) => s.motion)
    expect(kept.length).toBeGreaterThan(50)
    expect(kept.length).toBeLessThan(400)
    expect(cut.exercises.flatMap((e) => e.sets)).toHaveLength(400)
    expect(cut.exercises.flatMap((e) => e.sets).reduce((s, x) => s + (x.motion ? motionChars(x.motion) : 0), 0)).toBeLessThanOrEqual(MOTION_WORKOUT_BUDGET_CHARS)
  })

  test('Größe je Satz und je Einheit, typisch und schlimmster Fall (Zahlen für docs/r12/bewegungsdaten.md)', () => {
    const st = squatSet([0.8, 0.8, 0.9, 1.0, 1.1, 1.2, 1.2, 1.3, 1.4, 1.5])
    const typical = fromCounterSummary(counterSummary(st), extras(st))
    const typicalChars = motionChars(typical)
    const compact = motionChars({ ...typical, reps: [], cmp: true })
    // Schlimmster Fall: 30 Zeilen mit allen Winkeln und Merkmalen, 40 Merkmale, 20 Seitenvergleiche.
    const fullRep = (i: number): Rep => ({ ...fakeRep(i), angles: { knee: { min: 50.1, max: 178.2 }, hip: { min: 55.1, max: 171.9 }, elbow: { min: 150.3, max: 171.2 }, shoulder: { min: 3.1, max: 40.2 }, trunk: { min: 8.1, max: 41.9 }, wristHeight: { min: -20.4, max: 30.1 } }, features: { depthReached: true, noseAboveWrists: false, wristsOverhead: null, flight: false } })
    const feats: RepFeatures[] = [1, 2, 3].map((rep) => ({ rep, unavailable: [], features: Array.from({ length: 20 }, (_, i) => [{ id: `back_squat:feature${i}`, value: 10.123 + i, unit: 'deg' as const, u: 1.234, quality: 0.812, side: 'L' as const }, { id: `back_squat:feature${i}`, value: 11.456 + i, unit: 'deg' as const, u: 1.234, quality: 0.812, side: 'R' as const }]).flat() }))
    const worst = fromCounterSummary({ ...fakeSummary(Array.from({ length: 60 }, (_, i) => fullRep(i + 1))), rejected: { kneeAndHip: 3, hipDescends: 2 }, unassessable: { occluded: 2, view: 1 } }, { id: 'worst-case-id-0123456789', at: '2026-12-20T10:00:00.000Z', model: POSE_MODEL_LIVE, loss: { percent: 23, bandPct: 7, withinNoise: false }, adjust: 1, setup: true, features: feats })
    const worstChars = motionChars(worst)
    const worstCompact = motionChars({ ...worst, reps: [], cmp: true })
    // Einheit: 6 Übungen × 4 Sätze ohne Kamera (Bestand vor 49) gegen dieselbe mit 10 Kamerasätzen.
    const base = { ...mkWorkout('w-typisch-0123456789', '2026-12-20', Array.from({ length: 4 }, () => ({}))), exercises: Array.from({ length: 6 }, (_, e) => ({ id: `e${e}-0123456789`, exerciseKey: 'back_squat', customName: '', sets: Array.from({ length: 4 }, (_, s) => ({ id: `s${e}-${s}-0123456789`, weightKg: 100, reps: 8, rir: 2 })) })) }
    const withCam = { ...base, exercises: base.exercises.map((ex, e) => ({ ...ex, sets: ex.sets.map((s, k) => (e * 4 + k < 10 ? { ...s, motion: { ...typical, id: `m${e}${k}` } } : s)) })) }
    const sessionPlain = motionChars(base)
    const sessionCam = motionChars(withCam)
    const sessionCamCompact = motionChars(compactWorkoutsMotion([withCam], { keepDetailed: 0 })[0])
    // Für die Doku (Zeichen = UTF-16-Einheiten wie die Speichergrenze des Browsers).
    console.log(JSON.stringify({ typicalChars, compact, worstChars, worstCompact, sessionPlain, sessionCam, sessionCamCompact }))
    expect(typicalChars).toBeLessThan(4500)
    expect(compact).toBeLessThan(1500)
    expect(worst.reps).toHaveLength(MOTION_REP_DETAIL_MAX)
    expect(worstChars).toBeLessThan(20_000)
    expect(worstCompact).toBeLessThan(9_000)
    // Auch der schlimmste Fall bleibt mit dem Budget unter der Zeilengrenze des Servers (256 KB):
    // 20 solche Sätze in einem Training werden auf das Budget verdichtet, und das Budget lässt
    // Platz für eine Ausdehnung im Datenbankformat bis auf das Doppelte.
    const worstSession = mkWorkout('w', '2026-12-20', Array.from({ length: MOTION_DETAILED_SETS }, (_, i) => ({ motion: { ...worst, id: `x${i}` } })))
    const fitted = compactWorkoutsMotion([worstSession])[0]
    expect(motionChars(fitted)).toBeLessThan(MOTION_WORKOUT_BUDGET_CHARS + 5_000)
    expect(2 * (MOTION_WORKOUT_BUDGET_CHARS + 5_000)).toBeLessThan(256 * 1024)
    expect(parseWorkouts([{ ...mkWorkout('w', '2026-12-20', [{ motion: worst }]) }]).report.rejected).toEqual([])
  })
})

test.describe('Bewegungsdaten: langfristig, nur gegen den Messfehler', () => {
  const day = (i: number) => `2026-${String(9 + Math.floor(i / 28)).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`
  const series = (roms: number[], weight = 100, over: Partial<MotionSetSummaryV1> = {}) =>
    roms.map((rom, i) => mkWorkout(`w${i}`, day(i * 3), [{ weightKg: weight, motion: summaryWith(`m${i}-${weight}`, `${day(i * 3)}T10:00:00.000Z`, repsWith(rom), over) }]))

  test('Verlauf: Rauschen bleibt im Messfehler, ein echter Sprung ist «höher», unter vier Sätzen «Messfehler unbekannt»', () => {
    const noisy = series([120, 121, 119, 120.5, 119.5, 120.8])
    const key = comparableKey(noisy[0].exercises[0].sets[0].motion!)
    const flat = motionTrend(motionHistory(noisy), key, 'rom')
    expect(flat.n).toBe(6)
    expect(flat.direction).toBe('within_noise')
    expect(flat.typicalErrorPct).not.toBeNull()
    expect(flat.latest).toMatchObject({ value: 120.8, reps: 6 })
    expect(flat.latest!.band).toBeGreaterThan(0)
    const jump = motionTrend(motionHistory(series([120, 121, 119, 120.5, 119.5, 140])), key, 'rom')
    expect(jump.direction).toBe('higher')
    expect(jump.changePct).toBeGreaterThan(jump.detectablePct!)
    const drop = motionTrend(motionHistory(series([120, 121, 119, 120.5, 119.5, 100])), key, 'rom')
    expect(drop.direction).toBe('lower')
    const few = motionTrend(motionHistory(series([120, 140, 100])), key, 'rom')
    expect(few).toMatchObject({ n: 3, direction: 'unknown_error', typicalErrorPct: null })
    // Andere Fassung oder anderes Modell: nicht vergleichbar, eigene Reihe.
    const mixed = [...noisy, ...series([150], 100, { algo: '9.9.9' }).map((w) => ({ ...w, id: 'x' }))]
    expect(motionTrend(motionHistory(mixed), key, 'rom').n).toBe(6)
    // Doppelte Zusammenfassung (Satzkopie) zählt einmal.
    const dup = [...noisy, { ...noisy[5], id: 'kopie' }]
    expect(motionHistory(dup)).toHaveLength(6)
  })

  test('Vergleich bei gleicher Last; Last 0 heißt «nicht erfasst»; Aufwärmen zählt nicht', () => {
    const at100 = series([120, 121, 119, 120.5, 119.5, 120.8], 100)
    const at140 = series([110, 109, 111, 110.5], 140).map((w) => ({ ...w, id: `${w.id}-140` }))
    const noLoad = series([90], 0).map((w) => ({ ...w, id: 'none' }))
    const warm = mkWorkout('warm', '2026-12-01', [{ weightKg: 100, kind: 'warmup', motion: summaryWith('warm', '2026-12-01T10:00:00.000Z', repsWith(60)) }])
    const points = motionHistory([...at100, ...at140, ...noLoad, warm])
    const key = comparableKey(at100[0].exercises[0].sets[0].motion!)
    expect(compareAtLoad(points, key, 'rom', 100).n).toBe(6)
    expect(compareAtLoad(points, key, 'rom', 140).n).toBe(4)
    expect(compareAtLoad(points, key, 'rom', 137.5, 2.5).n).toBe(4)
    expect(compareAtLoad(points, key, 'rom', 0).n).toBe(0)
    expect(motionTrend(points, key, 'rom').n).toBe(11)
    expect(motionTrend(points, key, 'rom', { warmup: true }).n).toBe(12)
  })

  test('Zeiträume: Mittel gegen Mittel, Fehler schrumpft mit der Zahl der Sätze', () => {
    const w = series([120, 121, 119, 120, 121, 119, 126, 127, 125, 126, 127, 125])
    const points = motionHistory(w)
    const key = comparableKey(points[0].motion)
    const a = { from: day(0), to: day(15) }
    const b = { from: day(18), to: day(33) }
    const cmp = comparePhases(points, key, 'rom', a, b)
    expect(cmp.a.n).toBe(6)
    expect(cmp.b.n).toBe(6)
    expect(cmp.direction).toBe('higher')
    // Einzelvergleich mit demselben Unterschied wäre im Messfehler: die Mittel tragen.
    const single = comparePhases(points, key, 'rom', { from: day(0), to: day(0) }, { from: day(18), to: day(18) })
    expect(single.detectablePct!).toBeGreaterThan(cmp.detectablePct!)
    const none = comparePhases(points, key, 'rom', { from: '2020-01-01', to: '2020-02-01' }, b)
    expect(none).toMatchObject({ direction: 'unknown_error', changePct: null })
  })

  test('Verlauf und Überblick vergleichen nur gleiche Ansicht (R12.18, wie der Feedback-Verlauf)', () => {
    // Sechs Sätze seitlich, dann einer schräg mit kleinerem Bildwinkel: der Unterschied kommt aus der Ansicht,
    // nicht aus der Bewegung. Vorher lagen beide in einer Reihe und der schräge Satz hieß «niedriger».
    const side = series([120, 121, 119, 120.5, 119.5, 120.8])
    const oblMotion = summaryWith('obl', `${day(30)}T10:00:00.000Z`, repsWith(100).map((r) => ({ ...r, assessment: { ...r.assessment!, quality: { ...r.assessment!.quality, view: 'oblique' as const } } })))
    expect(oblMotion.qual?.view).toBe('oblique')
    const w = [...side, mkWorkout('obl-w', day(30), [{ weightKg: 100, motion: oblMotion }])]
    const points = motionHistory(w)
    const sideKey = comparableKey(side[0].exercises[0].sets[0].motion!)
    const oblKey = comparableKey(oblMotion)
    expect(oblKey).not.toBe(sideKey)
    expect(motionTrend(points, sideKey, 'rom')).toMatchObject({ n: 6, direction: 'within_noise' })
    expect(motionTrend(points, oblKey, 'rom')).toMatchObject({ n: 1, direction: 'unknown_error', changePct: null })
    // Überblick: jüngster Satz ist schräg — seine Reihe hat einen Satz, kein Urteil.
    const rows = motionOverview(w)
    expect(rows).toHaveLength(1)
    expect(rows[0].n).toBe(1)
    expect(rows[0].rom.direction).toBe('unknown_error')
    // Unbekannte Ansicht («unklar») ist eine eigene Reihe, nicht «seitlich».
    const unclear = summaryWith('u', `${day(33)}T10:00:00.000Z`, repsWith(120).map((r) => ({ ...r, assessment: { ...r.assessment!, quality: { ...r.assessment!.quality, view: 'unclear' as const } } })))
    expect(comparableKey(unclear)).not.toBe(sideKey)
    expect(comparableKey(unclear).endsWith('|-')).toBe(true)
  })

  test('Überblick je Regel: Umfang, Dauer, Schwankung, jüngste Fassung', () => {
    const w = series([120, 121, 119, 120.5])
    const rows = motionOverview(w)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ rule: 'back_squat', unit: 'deg', exerciseKey: 'back_squat', n: 4 })
    expect(rows[0].rom.latest!.value).toBe(120.5)
    expect(rows[0].duration.latest!.value).toBeCloseTo(2, 1)
    expect(rows[0].cvDuration.latest).not.toBeNull()
    expect(motionOverview([mkWorkout('p', '2026-12-01', [{}])])).toEqual([])
  })
})

test.describe('Bewegungsdaten: frühere Sätze für das Feedback (R12.8)', () => {
  test('toPastSets: gleiche Regel und Messung, neueste zuerst, begrenzt; je Wiederholung wie der laufende Satz gerechnet', () => {
    // Echte Zählung (künstliche Kniebeuge) → gespeicherte Zusammenfassung → PastSet.
    const st = squatSet([0.8, 0.9, 1.0, 1.1, 1.2])
    const live = counterSummary(st)
    const stored = fromCounterSummary(live, extras(st, { id: 'p0', at: '2026-12-01T10:00:00.000Z' }))
    const [past] = toPastSets([stored], 'back_squat')
    expect(past).toMatchObject({ date: '2026-12-01T10:00:00.000Z', ruleId: 'back_squat', unit: 'deg', view: 'side' })
    expect(past.reps).toHaveLength(live.reps.length)
    // Satzmittel aus den gespeicherten Zeilen = Satzmittel des laufenden Satzes (bis auf die Rundung).
    const now = currentSetMeans(live.reps)
    const mean = (xs: (number | null)[]) => xs.filter((x): x is number => x != null).reduce((a, b, _, all) => a + b / all.length, 0)
    expect(mean(past.reps.map((r) => r.durationS))).toBeCloseTo(now.duration.value!, 1)
    expect(mean(past.reps.map((r) => r.rom))).toBeCloseTo(now.rom.value!, 1)
    expect(mean(past.reps.map((r) => r.speed))).toBeCloseTo(now.speed.value!, 0)

    // Auswahl: andere Regel, andere Zählfassung, anderes Modell, verdichtet, doppelt, zu spät — alles fällt heraus.
    const at = (k: number) => `2026-11-${String(10 + k).padStart(2, '0')}T10:00:00.000Z`
    const many = Array.from({ length: 15 }, (_, k) => summaryWith(`s${k}`, at(k), repsWith(120 + k)))
    const noise = [
      summaryWith('other-rule', at(20), repsWith(120), { rule: 'front_squat' }),
      summaryWith('old-algo', at(20), repsWith(120), { algo: '0.9.0' }),
      summaryWith('other-model', at(20), repsWith(120), { model: 'pose_landmarker_full/0000000' }),
      { ...summaryWith('compact', at(20), repsWith(120)), reps: [], cmp: true as const },
      many[3],
    ]
    const list = toPastSets([...many, ...noise], 'back_squat')
    expect(list).toHaveLength(PAST_SETS_MAX)
    expect(list[0].date).toBe(at(14))
    expect(list.map((p) => p.date)).toEqual([...list.map((p) => p.date)].sort().reverse())
    expect(toPastSets(many, 'back_squat', { limit: 3, before: at(10) }).map((p) => p.date)).toEqual([at(9), at(8), at(7)])
    expect(toPastSets(noise, 'back_squat', { algo: '0.9.0' }).map((p) => p.date)).toEqual([at(20)])
    // Kameramodus mit «full» (R12.5): verglichen wird nur mit Sätzen desselben geladenen Modells.
    const full = summaryWith('full-1', at(21), repsWith(120), { model: poseModelId('full') })
    expect(toPastSets([...many, full], 'back_squat', { model: POSE_MODEL_IDS.full }).map((p) => p.date)).toEqual([at(21)])
    expect(toPastSets([full], 'back_squat')).toEqual([])

    // Unsichere Wiederholung (Sichtbarkeit unter der Mindestqualität) fehlt; Lücke: Dauer und Tempo null, Umfang bleibt.
    const reps = repsWith(120, 4)
    reps[0] = { ...reps[0], assessment: { ...reps[0].assessment!, quality: { ...reps[0].assessment!.quality, visibility: 0.4 } } }
    reps[1] = { ...reps[1], timed: false }
    const [mixed] = toPastSets([summaryWith('mix', at(1), reps)], 'back_squat')
    expect(mixed.reps).toHaveLength(3)
    expect(mixed.reps[0]).toEqual({ durationS: null, rom: 120.4, speed: null })

    // Aus dem Trainingslog: Aufwärmsätze zählen nicht.
    const w = [mkWorkout('w1', '2026-11-20', [{ motion: many[0], kind: 'warmup' }, { motion: many[1] }])]
    expect(pastSetsFromWorkouts(w, 'back_squat').map((p) => p.date)).toEqual([at(1)])

    // Durchgereicht an den Vergleich der Engine: Verlauf über vier Sätze, eingeordnet gegen den Messfehler.
    const series = [0.8, 0.82, 0.79, 0.81].map((c, k) => {
      const s = squatSet([c, c, c, c], { seed: 11 + k })
      return fromCounterSummary(counterSummary(s), extras(s, { id: `h${k}`, at: `2026-12-0${k + 1}T10:00:00.000Z` }))
    })
    const cur = counterSummary(squatSet([0.8, 0.8, 0.8, 0.8], { seed: 31 }))
    const cmp = compareWithHistory({ ruleId: 'back_squat', unit: 'deg', view: 'side', date: '2026-12-10T10:00:00.000Z', reps: cur.reps }, toPastSets(series, 'back_squat'))
    expect(cmp.sets).toBe(4)
    for (const line of cmp.lines) expect(['higher', 'lower', 'within_noise']).toContain(line.verdict)
    expect(cmp.lines.find((l) => l.metric === 'rom')!.verdict).toBe('within_noise')
  })
  test('schräge Aufstellung (R12.2b): Ansicht wird gespeichert, verglichen wird nur mit gleicher Ansicht', () => {
    const at = (k: number) => `2026-11-${String(10 + k).padStart(2, '0')}T10:00:00.000Z`
    const schraeg = repsWith(120, 4).map((r) => ({ ...r, assessment: { ...r.assessment!, quality: { ...r.assessment!.quality, view: 'oblique' as const } } }))
    const obl = summaryWith('obl', at(1), schraeg)
    expect(obl.qual?.view).toBe('oblique')
    expect(obl.reps.every((r) => r.q?.view === 'oblique')).toBe(true)
    // Schema 49 nimmt «schräg» an: nichts abgewiesen, Ansicht bleibt erhalten.
    const parsed = parseWorkouts([mkWorkout('w-obl', '2026-11-11', [{ motion: obl }])])
    expect(parsed.report.rejected).toEqual([])
    expect(parsed.data!.athletes[0].workouts[0].exercises[0].sets[0].motion?.qual?.view).toBe('oblique')
    // Für den Vergleich: schräg bleibt schräg, «unklar» ergibt keine Ansicht.
    expect(toPastSets([obl], 'back_squat')[0].view).toBe('oblique')
    expect(comparableView('oblique')).toBe('oblique')
    expect(comparableView('unclear')).toBeUndefined()
    expect(comparableView(null)).toBeUndefined()
    // Ein seitlicher Satz wird nicht mit einem schrägen verglichen (andere Winkel im Bild).
    const seitlich = summaryWith('side', at(2), repsWith(120, 4))
    const past = toPastSets([obl, seitlich], 'back_squat')
    const cur = repsWith(120, 4)
    expect(compareWithHistory({ ruleId: 'back_squat', unit: 'deg', view: 'side', date: at(5), reps: cur }, past).sets).toBe(1)
    expect(compareWithHistory({ ruleId: 'back_squat', unit: 'deg', view: 'oblique', date: at(5), reps: cur }, past).sets).toBe(1)
  })
})

test.describe('Bewegungsdaten: Kalibrierung, Lauf, Hantel, Sprung, Modell', () => {
  const cal = (id: string, view: CalibrationRecordV1['view'], createdAt: string): CalibrationRecordV1 => ({ v: 1, id, createdAt, algo: CALIBRATION_ALGO, view, distance: 0.31, segments: { thigh: 1.02, shank: 0.98 }, neutral: { knee: 176.2 }, rom: { 'back_squat:knee': { min: 52, max: 177 } }, sideDiff: { 'back_squat:knee': 1.4 }, tempo: { back_squat: 2.1 }, quality: 0.86 })

  test('Kalibrierung: je Ansicht die jüngsten drei, höchstens zwölf, jüngste je Ansicht; gültig im Bestand', () => {
    let list: ReturnType<typeof keepCalibrations> = []
    for (let i = 0; i < 6; i++) list = keepCalibrations(list, cal(`s${i}`, 'side', `2026-12-0${i + 1}T10:00:00.000Z`))
    for (let i = 0; i < 2; i++) list = keepCalibrations(list, cal(`f${i}`, 'front', `2026-12-1${i}T10:00:00.000Z`))
    expect(list.filter((c) => c.view === 'side').map((c) => c.id)).toEqual(['s5', 's4', 's3'])
    expect(list).toHaveLength(CALIBRATION_PER_VIEW + 2)
    expect(latestCalibration(list, 'side')!.id).toBe('s5')
    expect(latestCalibration(list, 'oblique')).toBeNull()
    // Gleiche Kennung ersetzt.
    expect(keepCalibrations(list, { ...cal('s5', 'side', '2026-12-30T10:00:00.000Z'), quality: 0.5 }).filter((c) => c.id === 's5')).toHaveLength(1)
    expect(CALIBRATION_MAX).toBeGreaterThanOrEqual(3 * CALIBRATION_PER_VIEW)
    const d = emptyData() as any
    d.athletes[0].calibrations = list
    const parsed = parseStoredData(d)
    expect(parsed.report.rejected).toEqual([])
    expect(parsed.data!.athletes[0].calibrations).toEqual(list)
    // Zu große Tabelle: der Eintrag wird abgewiesen (mit Rohwert in der Quarantäne), die übrigen bleiben.
    const huge = { ...cal('h', 'side', '2026-12-31T10:00:00.000Z'), segments: Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`seg${i}`, 1])) }
    d.athletes[0].calibrations = [...list, huge]
    const bad = parseStoredData(d)
    expect(bad.report.rejected.map((r) => r.kind)).toContain('calibrations')
    expect(bad.data!.athletes[0].calibrations).toHaveLength(list.length)
  })

  test('Hantel (Schema 49): je Wiederholung Grund, Phasen, Minimum, seitlich; Last und Stufe; Felder von 48 unverändert', () => {
    const rep = (index: number, o: Record<string, unknown> = {}) => ({ index, startS: index, endS: index + 0.7, velocityOk: true, omit: null, coverage: 1, maxGapS: 0, travelM: 0.6, meanVelocity: 0.857, peakVelocity: 1.2, lateralSpanCm: 2, lateralMaxCm: 1, lateralRelPct: 3.33, relativePct: 100, vsFastest: null, errRel95: 0.06, concentricS: 0.7, eccentricS: 1.234, bottomPauseS: 0.12, repDurationS: 2.05, bottomS: index - 0.1, velocityDip: { atS: index + 0.3, relPos: 0.456, firstPeak: 0.9, min: 0.7, dropPct: 22.22 }, ...o })
    const result = {
      reps: [rep(1), rep(2, { velocityOk: false, omit: 'gap', meanVelocity: Number.NaN, relativePct: Number.NaN, velocityDip: null, eccentricS: null, bottomPauseS: null, repDurationS: null }), rep(3, { relativePct: 80.04, meanVelocity: 0.69 })],
      velocityLoss: { percent: 19.96, bandPct: 7.2, withinNoise: false },
      fps: 59.94,
    } as unknown as BarPathResult
    const ctx = { id: 'h1', now: '2026-12-20T10:00:00.000Z', exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', plateCm: 45 }
    const base = barPathEntry(result, { ...ctx, withAbsolute: true })
    const e = withBarPathDetail(base, result, { loadKg: 102.5, stage: 3, withAbsolute: true })
    // Was Schema 48 schreibt, bleibt Feld für Feld gleich (bei einer Lücke leer wie bisher).
    expect({ ...e.barPath, repDetail: undefined, loadKg: undefined, stage: undefined }).toEqual({ ...base.barPath, repDetail: undefined, loadKg: undefined, stage: undefined })
    expect(e.barPath.relativePct).toEqual([])
    expect(e.barPath).toMatchObject({ loadKg: 102.5, stage: 3 })
    expect(e.barPath.repDetail).toEqual([
      { i: 1, omit: null, rel: 100, mv: 0.86, ecc: 1.23, pause: 0.12, con: 0.7, dur: 2.05, dip: { pos: 0.46, drop: 22.2 }, lat: 3.3 },
      { i: 2, omit: 'gap', rel: null, mv: null, ecc: null, pause: null, con: 0.7, dur: null, dip: null, lat: 3.3 },
      { i: 3, omit: null, rel: 80, mv: 0.69, ecc: 1.23, pause: 0.12, con: 0.7, dur: 2.05, dip: { pos: 0.46, drop: 22.2 }, lat: 3.3 },
    ])
    // Ohne Freigabe kein m/s, auch nicht je Wiederholung; ohne Last null.
    const hidden = withBarPathDetail(barPathEntry(result, { ...ctx, withAbsolute: false }), result, { loadKg: null, stage: 3, withAbsolute: false })
    expect(hidden.barPath.repDetail!.every((r) => r.mv === null)).toBe(true)
    expect(hidden.barPath.loadKg).toBeNull()
    const d = emptyData() as any
    d.athletes[0].motionEntries = [e, hidden, base]
    const parsed = parseStoredData(d)
    expect(parsed.report.rejected).toEqual([])
    expect(parsed.data!.athletes[0].motionEntries[0]).toEqual(e)
    // Ein Eintrag von Schema 48 (ohne die neuen Felder) bleibt, wie er war.
    expect(parsed.data!.athletes[0].motionEntries[2]).toEqual(base)
  })

  test('Lauf (Schema 49): Perspektive, Umgebung, Kennzahlen mit Band oder Grund, Seiten, Hälften; keine Kurven', () => {
    const report: GaitReport = {
      frameRate: 119.88,
      duration: 8.04,
      cadence: { shown: true, value: 172.44, band: 0.61, contacts: 24 },
      contactTime: { shown: true, valueMs: 231.6, bandMs: 11.2, n: 10 },
      footStrike: { shown: true, angle: 6.43, band: 3.18, stepBand: 7.3, n: 10, cls: null, between: ['midfoot', 'rearfoot'] },
      stepLength: { shown: false, reason: 'no_speed' },
      warnings: ['short'],
      nearSide: 'L',
    }
    const profile = {
      view: 'side',
      fps: 119.88,
      metrics: {
        cadence: { shown: true, value: 172.44, band: 0.61, n: 24, unit: 'spm' },
        kneeSwingMax: { shown: true, value: 103.456, band: 4.21, n: 6, unit: 'deg' },
        stepSd: { shown: true, value: 3.1, band: 0, n: 22, unit: 'ms', belowFloor: true },
        pelvicObliquity: { shown: false, reason: 'view', unit: 'deg' },
      },
      sides: { afterMs: { L: 351.2, R: 348.9 }, asymPct: 0.66, bandPct: 2.4, beyondError: false },
      curves: { knee: { mean: new Float64Array(51), sd: new Float64Array(51), n: new Float64Array(51) } },
      toeOffPct: 38,
      sections: [{ metric: 'trunkMean', unit: 'deg', first: { mean: 8.12, n: 5 }, second: { mean: 9.34, n: 5 }, diff: 1.22, threshold: 2.5, beyondError: false }],
    } as unknown as GaitProfile
    const base = gaitEntry(report, { id: 'g1', now: '2026-12-20T09:00:00.000Z', speedKmh: 12 })
    const e = withGaitProfile(base, profile, 'treadmill')
    expect({ ...e.gait, pro: undefined }).toEqual({ ...base.gait, pro: undefined })
    expect(e.gait.pro).toEqual({
      view: 'side',
      setting: 'treadmill',
      fps: 119.9,
      metrics: [
        { id: 'cadence', unit: 'spm', value: 172.4, band: 0.61, n: 24, reason: null },
        { id: 'kneeSwingMax', unit: 'deg', value: 103.5, band: 4.21, n: 6, reason: null },
        { id: 'stepSd', unit: 'ms', value: 3.1, band: 0, n: 22, floor: true, reason: null },
        { id: 'pelvicObliquity', unit: 'deg', value: null, band: null, n: null, reason: 'view' },
      ],
      sides: { lMs: 351.2, rMs: 348.9, asymPct: 0.7, bandPct: 2.4, beyond: false },
      sections: [{ metric: 'trunkMean', unit: 'deg', first: { mean: 8.12, n: 5 }, second: { mean: 9.34, n: 5 }, diff: 1.22, threshold: 2.5, beyond: false }],
    })
    expect(JSON.stringify(e)).not.toContain('curves')
    const d = emptyData() as any
    d.athletes[0].motionEntries = [e, base]
    const parsed = parseStoredData(d)
    expect(parsed.report.rejected).toEqual([])
    expect(parsed.data!.athletes[0].motionEntries).toEqual([e, base])
  })

  test('Sprung (Schema 49): Art «jump» nach dem Vorschlag aus R12.12; Unbekanntes wird abgewiesen, nicht verschluckt', () => {
    const jump = {
      id: 'j1',
      kind: 'jump',
      measuredAt: '2026-12-20T11:00:00.000Z',
      unvalidated: true,
      analysisVersion: '0.1.0',
      createdAt: '2026-12-20T11:00:00.000Z',
      jump: {
        test: 'cmj',
        realFps: 240,
        slowFactor: 8,
        manual: false,
        timebase: 'consistent',
        reps: [{ flightMs: { value: 512, lo: 504, hi: 520 }, heightCm: { value: 32.1, lo: 31.1, hi: 33.2 }, contactMs: null, rsi: null }],
      },
    }
    const d = emptyData() as any
    d.athletes[0].motionEntries = [jump, { ...jump, id: 'j2', jump: { ...jump.jump, test: 'quatsch' } }]
    const parsed = parseStoredData(d)
    expect(parsed.data!.athletes[0].motionEntries).toEqual([{ ...jump, jump: { ...jump.jump, dropHeightCm: null, distanceCm: null, jumpSide: null, warnings: [] } }])
    expect(parsed.report.rejected).toEqual([expect.objectContaining({ kind: 'motionEntries', id: 'athlete-1/j2' })])
  })

  test('Posenmodell: die Kennung passt zur Prüfsumme der ausgelieferten Datei', () => {
    // Seit R12.5 lädt pose.ts «lite» oder «full» über `/models/pose_landmarker_${model}.task`;
    // jedes ladbare Modell braucht eine Kennung mit der Prüfsumme genau dieser Datei.
    const pose = readFileSync('src/lib/pose.ts', 'utf8')
    expect(pose).toContain('`/models/pose_landmarker_${model}.task`')
    const union = pose.match(/export type PoseModel = ([^\n]+)/)?.[1] ?? ''
    expect(union.split('|').map((x) => x.trim().replace(/'/g, '')).sort()).toEqual(Object.keys(POSE_MODEL_IDS).sort())
    for (const [m, id] of Object.entries(POSE_MODEL_IDS)) {
      const sha = createHash('sha256').update(readFileSync(`public/models/pose_landmarker_${m}.task`)).digest('hex')
      expect(id).toBe(`pose_landmarker_${m}/${sha.slice(0, 8)}`)
      expect(poseModelId(m)).toBe(id)
    }
    expect(POSE_MODEL_LIVE).toBe(POSE_MODEL_IDS.lite)
    expect(poseModelId(null)).toBeNull()
    expect(poseModelId('heavy')).toBeNull()
  })
})
