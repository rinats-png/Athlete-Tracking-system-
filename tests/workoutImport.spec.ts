import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { EXERCISES } from '../src/data/exercises'
import { searchExercises } from '../src/data/exerciseSearch'
import { EXERCISE_ALIASES } from '../src/data/exerciseAliases'
import { matchExercise, parseWorkoutExport, readWorkoutTime } from '../src/domain/workoutImport'
import { e1rm, isWorkSet, setsPerMuscle, workoutSetCount, workoutVolume } from '../src/domain/training'

/** Trainingslog aus Strong und Hevy (domain/workoutImport.ts). */

const STRONG = [
  '"Date","Workout Name","Duration","Exercise Name","Set Order","Weight","Reps","Distance","Seconds","Notes","Workout Notes","RPE"',
  '"2026-05-02 09:13:00","Push Day","1h 5m","Bench Press (Barbell)","W","40","10","0","0","","",""',
  '"2026-05-02 09:13:00","Push Day","1h 5m","Bench Press (Barbell)","1","80","8","0","0","","","8"',
  '"2026-05-02 09:13:00","Push Day","1h 5m","Bench Press (Barbell)","2","80","7","0","0","","","9"',
  '"2026-05-02 09:13:00","Push Day","1h 5m","Bench Press (Barbell)","D","60","10","0","0","","",""',
  '"2026-05-02 09:13:00","Push Day","1h 5m","Cable Fly Crossovers","1","15","12","0","0","","",""',
  '"2026-05-02 09:13:00","Push Day","1h 5m","Zercher Squat","1","60","5","0","0","","",""',
  '"2026-05-02 09:13:00","Push Day","1h 5m","Plank","1","0","0","0","60","","",""',
  '"2026-05-04 18:00:00","Pull Day","50m","Pull Up","1","0","10","0","0","","",""',
  '"2026-05-04 18:00:00","Pull Day","50m","Deadlift (Barbell)","1","140","5","0","0","","",""',
  '"kaputt","Pull Day","50m","Deadlift (Barbell)","1","140","5","0","0","","",""',
].join('\n')

const HEVY = [
  'title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_lbs,reps,distance_miles,duration_seconds,rpe',
  'Legs,"7 Jan 2024, 17:15","7 Jan 2024, 18:20",,"Squat (Barbell)",,,0,warmup,95,8,,,',
  'Legs,"7 Jan 2024, 17:15","7 Jan 2024, 18:20",,"Squat (Barbell)",,,1,normal,225,5,,,8.5',
  'Legs,"7 Jan 2024, 17:15","7 Jan 2024, 18:20",,"Squat (Barbell)",,,2,dropset,185,8,,,',
  'Legs,"7 Jan 2024, 17:15","7 Jan 2024, 18:20",,"Leg Press (Machine)",,,0,normal,300,10,,,',
  'Legs,"7 Jan 2024, 17:15","7 Jan 2024, 18:20",,"Treadmill",,,0,normal,,,1.2,600,',
].join('\n')

test.describe('Strong/Hevy: Lesen', () => {
  test('Strong: Einheiten, Satzarten, RPE → RIR, Zuordnung, Zeit- und kaputte Zeilen', () => {
    const r = parseWorkoutExport(STRONG)!
    expect(r.source).toBe('strong')
    expect(r.workouts).toHaveLength(2)
    expect(r.firstDay).toBe('2026-05-02')
    expect(r.lastDay).toBe('2026-05-04')
    const push = r.workouts[0]
    expect(push).toMatchObject({ day: '2026-05-02', title: 'Push Day', origin: 'strong', durationMin: null, rpe: null })
    const bench = push.exercises.find((e) => e.exerciseKey === 'bench_press')!
    expect(bench.sets.map((s) => [s.weightKg, s.reps, s.rir, s.kind])).toEqual([
      [40, 10, null, 'warmup'],
      [80, 8, 2, undefined],
      [80, 7, 1, undefined],
      [60, 10, null, 'drop'],
    ])
    // Kein Katalogname: freie Übung mit Originalnamen, nicht geraten.
    expect(push.exercises.find((e) => e.customName === 'Zercher Squat')?.exerciseKey).toBe('custom')
    expect(push.exercises.find((e) => e.exerciseKey === 'cable_fly')).toBeTruthy()
    expect(r.unmatched).toEqual(['Zercher Squat'])
    // Plank 60 s: ab Schema 45 ein Satz auf Zeit, ohne Wiederholungen.
    expect(push.exercises.find((e) => e.exerciseKey === 'plank')?.sets.map((s) => [s.reps, s.durationS])).toEqual([[null, 60]])
    expect(r.skippedNoReps).toBe(0)
    expect(r.skippedInvalid).toBe(1)
    expect(r.workouts[1].exercises.map((e) => e.exerciseKey)).toEqual(['pull_up', 'deadlift'])
  })

  test('Hevy: Pfund → kg, Aufwärm- und Drop-Satz, Laufband mit Zeit und Strecke (Meilen → m)', () => {
    const r = parseWorkoutExport(HEVY)!
    expect(r.source).toBe('hevy')
    expect(r.fromPounds).toBe(true)
    expect(r.workouts).toHaveLength(1)
    const w = r.workouts[0]
    expect(w.day).toBe('2024-01-07')
    const squat = w.exercises.find((e) => e.exerciseKey === 'back_squat')!
    expect(squat.sets.map((s) => [s.weightKg, s.kind])).toEqual([
      [43.09, 'warmup'],
      [102.06, undefined],
      [83.91, 'drop'],
    ])
    // RPE 8,5 → RIR 2 (gerundet aus 1,5).
    expect(squat.sets[1].rir).toBe(2)
    expect(w.exercises.map((e) => e.exerciseKey)).toEqual(['back_squat', 'leg_press', 'treadmill'])
    expect(w.exercises[2].sets.map((s) => [s.reps, s.durationS, s.distanceM])).toEqual([[null, 600, 1931]])
    expect(r.skippedNoReps).toBe(0)
  })

  test('derselbe Export zweimal ergibt dieselben Kennungen', () => {
    expect(parseWorkoutExport(STRONG)!.workouts.map((w) => w.id)).toEqual(parseWorkoutExport(STRONG)!.workouts.map((w) => w.id))
  })

  test('fremde Datei: kein Strong, kein Hevy', () => {
    expect(parseWorkoutExport('Datum;Gewicht\n2026-01-01;80')).toBeNull()
    expect(parseWorkoutExport('')).toBeNull()
  })

  test('Datumsformate', () => {
    expect(readWorkoutTime('2026-05-02 09:13:00')).toEqual({ day: '2026-05-02', time: '09:13' })
    expect(readWorkoutTime('7 Jan 2024, 17:15')).toEqual({ day: '2024-01-07', time: '17:15' })
    expect(readWorkoutTime('2026-02-30 10:00')).toBeNull()
  })
})

test.describe('Namen der Übungen', () => {
  test('jede Kennung in der Namenstabelle gibt es im Katalog; kein Name zeigt auf zwei Übungen', () => {
    const keys = new Set(EXERCISES.map((e) => e.key))
    const seen = new Map<string, string>()
    for (const [key, names] of Object.entries(EXERCISE_ALIASES)) {
      expect(keys.has(key), key).toBe(true)
      for (const n of names) {
        const k = n.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
        expect(seen.get(k) ?? key, `«${n}» bei ${key} und ${seen.get(k)}`).toBe(key)
        seen.set(k, key)
      }
    }
  })

  test('Zuordnung: Gross-/Kleinschreibung, Satzzeichen, deutsche Namen', () => {
    expect(matchExercise('bench press (barbell)')).toBe('bench_press')
    expect(matchExercise('Bankdrücken (Langhantel)')).toBe('bench_press')
    expect(matchExercise('Triceps Pushdown (Cable - Straight Bar)')).toBe('triceps_pushdown')
    expect(matchExercise('Curl')).toBeNull()
    // Dieselben Namen in der Übungssuche des Trainingslogs.
    expect(searchExercises('rdl').map((e) => e.key)).toEqual(['romanian_deadlift'])
    expect(searchExercises('military press').map((e) => e.key)).toContain('overhead_press')
    expect(matchExercise('Row')).toBeNull()
  })
})

test.describe('Satzarten im Trainingslog', () => {
  const workout = {
    exercises: [
      {
        id: 'e',
        exerciseKey: 'bench_press',
        customName: '',
        sets: [
          { id: 'a', weightKg: 40, reps: 10, rir: null, kind: 'warmup' as const },
          { id: 'b', weightKg: 80, reps: 8, rir: 2 },
          { id: 'c', weightKg: 60, reps: 10, rir: null, kind: 'drop' as const },
        ],
      },
    ],
  }
  test('Aufwärmsätze zählen weder ins Volumen noch als Satz; Drop-Sätze schon', () => {
    expect(isWorkSet({ kind: 'warmup' })).toBe(false)
    expect(isWorkSet({ kind: 'drop' })).toBe(true)
    expect(isWorkSet({})).toBe(true)
    expect(workoutVolume(workout)).toBe(80 * 8 + 60 * 10)
    expect(workoutSetCount(workout)).toBe(2)
    const sets = setsPerMuscle([{ ...workout, id: 'w', day: '2026-05-02', title: '', durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: '', updatedAt: '' }], '2026-05-03', 7)
    expect(sets.chest).toBe(2)
    expect(e1rm({ weightKg: 80, reps: 8, rir: 2 })).toBeCloseTo(80 * (1 + 10 / 30))
  })
})

test.describe('Strong/Hevy: Bildschirm', () => {
  test('Export wählen → Vorschau mit Zuordnung → Übernehmen; zweimal legt nichts doppelt an', async ({ page }) => {
    await openGuest(page)
    await page.goto('/training', { waitUntil: 'domcontentloaded' })
    const choose = () => page.getByTestId('workout-import-file').setInputFiles({ name: 'strong.csv', mimeType: 'text/csv', buffer: Buffer.from(STRONG) })
    await choose()
    await expect(page.getByTestId('workout-import-summary')).toContainText('Strong: 2 Einheiten')
    await expect(page.getByTestId('workout-import-unmatched')).toContainText('1 Übung bleibt frei')
    await page.getByTestId('workout-import-apply').click()
    await expect(page.getByTestId('workout-import-added')).toContainText('2 Einheiten übernommen')
    await choose()
    await page.getByTestId('workout-import-apply').click()
    await expect(page.getByTestId('workout-import-added')).toContainText('Nichts Neues')
  })
})

test.describe('Sätze auf Zeit oder Strecke (Schema 45)', () => {
  test('Satz-Log → Trainingslog: Halten und Tragen gehen mit, ohne Volumen und ohne e1RM, zählen aber als Satz', async () => {
    const { workoutFromSets } = await import('../src/domain/setLog')
    const { workoutVolume, workoutSetCount, hasLoad, isTimedSet, exerciseSummary } = await import('../src/domain/training')
    const base = { rir: null, rpe: null, reps: null, durationS: null, distanceM: null, weightKg: null }
    let n = 0
    const w = workoutFromSets(
      [
        { ...base, part: 0, exerciseId: 'EX_A', name: 'Unterarmstütz', set: 1, durationS: 60 },
        { ...base, part: 1, exerciseId: 'EX_B', name: 'Farmers Walk', set: 1, weightKg: 32, distanceM: 40 },
        { ...base, part: 2, exerciseId: 'EX_C', name: 'Kniebeuge', set: 1, weightKg: 100, reps: 5 },
        { ...base, part: 3, exerciseId: 'EX_D', name: 'Leer', set: 1 },
      ],
      { id: 'w', day: '2026-10-27', title: 'Mix', diarySessionId: 'd', now: '2026-10-27T10:00:00Z', newId: () => `i${n++}`, legacyOf: () => undefined },
    )!
    expect(w.exercises.map((e) => e.sets.map((s) => [s.reps, s.durationS ?? null, s.distanceM ?? null]))).toEqual([[[null, 60, null]], [[null, null, 40]], [[5, null, null]]])
    expect(workoutVolume(w)).toBe(500)
    expect(workoutSetCount(w)).toBe(3)
    expect(w.exercises[1].sets.every((s) => !hasLoad(s) && isTimedSet(s))).toBe(true)
    // Bestwerte nur aus Sätzen mit Last UND Wiederholungen.
    expect(exerciseSummary([w]).map((e) => e.customName)).toEqual(['Kniebeuge'])
  })

  test('Schema 45: Bestand aus 44 lädt; ein Satz auf Zeit ist gültig', async () => {
    const { parseStoredData, emptyData, CURRENT_SCHEMA_VERSION } = await import('../src/lib/store/schema')
    const r = parseStoredData({ ...emptyData(), version: 44 } as never)
    expect(r.report.migratedFrom).toBe(44)
    expect(r.data?.version).toBe(CURRENT_SCHEMA_VERSION)
    const data = emptyData() as never as { athletes: { workouts: unknown[] }[] }
    data.athletes[0].workouts = [{ id: 'w', day: '2026-10-27', title: 'Halten', exercises: [{ id: 'e', exerciseKey: 'plank', customName: '', sets: [{ id: 's', weightKg: 0, reps: null, durationS: 60, rir: null }] }], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: '2026-10-27T10:00:00.000Z', updatedAt: '2026-10-27T10:00:00.000Z' }]
    const parsed = parseStoredData(data as never)
    expect(parsed.data?.athletes[0].workouts[0].exercises[0].sets[0]).toMatchObject({ reps: null, durationS: 60 })
  })

  test('Editor: Satz auf Zeit umstellen und speichern', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/start', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('start-log').click()
    await page.getByTestId('workout-editor').waitFor()
    await page.getByRole('searchbox').first().fill('Plank')
    await page.getByRole('option').first().click()
    await page.getByTestId('set-mode-time').first().click()
    await page.getByTestId('set-time').first().fill('75')
    await expect(page.getByTestId('set-time').first()).toHaveValue('75')
    await expect(page.getByTestId('set-mode-time').first()).toHaveAttribute('aria-checked', 'true')
  })
})
