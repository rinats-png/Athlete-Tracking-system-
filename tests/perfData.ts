import { deriveMetrics, primaryValue } from '../src/lib/metrics/derive'
import { getTest } from '../src/data/testCatalog'
import { EXERCISES } from '../src/data/exercises'
import { emptyData } from '../src/lib/store/schema'
import type {
  StoredAssessment,
  StoredBiometric,
  StoredData,
  StoredDiaryEntry,
  StoredResult,
  StoredWorkout,
} from '../src/lib/store/localStore'

/**
 * Synthetischer Grossbestand für Mess- und Leitplankenläufe (R11.7).
 *
 * Erzeugt einen Bestand in der ECHTEN Speicherform (`kydon.data.v1`, aktuelle
 * Schemaversion): Trainingseinheiten mit Übungen und Sätzen, ein Tagebuch mit
 * verknüpften Einheiten (sRPE), Körpergewicht und mehrjährige Testtermine mit
 * abgeleiteten Metriken (`deriveMetrics`, wie der Demobestand). Gleicher Seed,
 * gleiche Menge → byte-gleicher Bestand; Kennungen sind UUID-förmig wie die
 * von `crypto.randomUUID`, damit die Speichergrösse der echten entspricht.
 *
 * Keine Prüfung, keine Fachaussage: die Werte sind plausibel gestreut, nicht
 * physiologisch modelliert.
 */

/** Feste Pseudozufallsquelle (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Letzter Tag des erzeugten Zeitraums. Fest, damit der Bestand reproduzierbar bleibt. */
export const PERF_END_DAY = '2026-12-19'

/** Tests mit bekannten Eingabefeldern (aus dem Demobestand) und deren Grundwerten. */
const TESTS: Record<string, Record<string, number>> = {
  grip_hang_time: { durationSeconds: 62, rpe: 9 },
  pull_up_max_reps: { reps: 14, rpe: 10 },
  grip_strength: { gripKg: 52.5 },
  countermovement_jump: { jumpHeightCm: 39.4, rpe: 7 },
  sprint_10m: { durationSeconds: 1.84, rpe: 8 },
  deadlift_1rm: { loadKg: 175, reps: 1, rpe: 9 },
  cooper_12min: { distanceM: 2860, maxHeartRate: 188, rpe: 9 },
  shuttle_5_10_5: { durationSeconds: 4.92, rpe: 8 },
  special_judo_fitness_test: { throwsA: 5, throwsB: 9, throwsC: 9, hrEnd: 184, hrAfter1min: 152 },
  gi_grip_hang: { durationSeconds: 44, rpe: 9 },
}

export interface PerfSize {
  /** Trainingseinheiten (Trainingslog). */
  workouts: number
  /** Mittlere Sätze je Einheit; 10 ergibt bei 10 000 Einheiten 100 000 Sätze. */
  setsPerWorkout?: number
}

export interface PerfSummary {
  workouts: number
  sets: number
  diaryDays: number
  diarySessions: number
  results: number
  assessments: number
  biometrics: number
  spanDays: number
  bytes: number
}

function dayOffset(end: string, back: number): string {
  const d = new Date(`${end}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - back)
  return d.toISOString().slice(0, 10)
}

export function buildPerfData(size: PerfSize, seed = 20261219): { data: StoredData; summary: PerfSummary } {
  const r = rng(seed + size.workouts)
  const hex = (n: number) => {
    let s = ''
    for (let i = 0; i < n; i++) s += Math.floor(r() * 16).toString(16)
    return s
  }
  const uuid = () => `${hex(8)}-${hex(4)}-4${hex(3)}-${(8 + Math.floor(r() * 4)).toString(16)}${hex(3)}-${hex(12)}`
  const pick = <T,>(list: readonly T[]) => list[Math.floor(r() * list.length)]
  const round = (v: number, step: number) => Math.round(v / step) * step

  // Zeitraum: rund eine Einheit je Tag, höchstens zehn Jahre.
  const spanDays = Math.min(3650, Math.max(90, size.workouts))
  const setsPerWorkout = size.setsPerWorkout ?? 10
  const strength = EXERCISES.filter((e) => e.equipment === 'barbell' || e.equipment === 'dumbbell' || e.equipment === 'machine')

  const data = emptyData()
  const athlete = data.athletes[0]
  athlete.profile.firstName = 'Mess'
  athlete.profile.sex = 'male'
  athlete.profile.birthDate = '1994-03-11'
  athlete.profile.heightCm = 181
  athlete.profile.onboardingCompletedAt = '2016-01-01T00:00:00.000Z'
  athlete.profile.sportCategoryId = 'combat'
  athlete.profile.disciplineId = 'judo'
  athlete.profile.sessionsPerWeek = 5
  athlete.diaryFields = ['stress', 'soreness']

  // --- Trainingseinheiten, verteilt über den Zeitraum ------------------------
  const workouts: StoredWorkout[] = []
  const diaryByDay = new Map<string, StoredDiaryEntry>()
  let sets = 0
  for (let i = 0; i < size.workouts; i++) {
    const back = Math.floor((i / size.workouts) * spanDays)
    const day = dayOffset(PERF_END_DAY, spanDays - 1 - back)
    const exerciseCount = 3 + Math.floor(r() * 3)
    const perExercise = setsPerWorkout / 4
    const exercises = Array.from({ length: exerciseCount }, () => {
      const ex = pick(strength)
      const n = Math.max(1, Math.round(perExercise - 0.5 + r()))
      const base = round(20 + r() * 120, 2.5)
      return {
        id: uuid(),
        exerciseKey: ex.key,
        customName: '',
        sets: Array.from({ length: n }, () => {
          sets++
          return { id: uuid(), weightKg: base, reps: 3 + Math.floor(r() * 10), rir: Math.floor(r() * 4) }
        }),
      }
    })
    const durationMin = 40 + Math.floor(r() * 50)
    const rpe = 5 + Math.floor(r() * 5)
    const sessionId = uuid()
    const iso = `${day}T18:${String(10 + (i % 40)).padStart(2, '0')}:00.000Z`
    workouts.push({
      id: uuid(),
      day,
      title: pick(['Unterkörper', 'Oberkörper', 'Ganzkörper', 'Zug', 'Druck']),
      exercises,
      durationMin,
      rpe,
      diarySessionId: sessionId,
      note: '',
      createdAt: iso,
      updatedAt: iso,
    })
    let entry = diaryByDay.get(day)
    if (!entry) {
      entry = {
        id: uuid(),
        day,
        weightKg: round(80 + (r() - 0.5) * 4, 0.1),
        sleepHours: round(6 + r() * 2.5, 0.25),
        sleepQuality: null,
        energy: 2 + Math.floor(r() * 4),
        stress: 1 + Math.floor(r() * 4),
        soreness: 1 + Math.floor(r() * 4),
        steps: null,
        adherence: null,
        sessions: [],
        note: '',
        createdAt: iso,
        updatedAt: iso,
      }
      diaryByDay.set(day, entry)
    }
    if (entry.sessions.length < 6) entry.sessions.push({ id: sessionId, kind: 'strength', durationMin, rpe, note: '' })
    else workouts[workouts.length - 1].diarySessionId = null
  }
  // Einträge ohne Einheit an den übrigen Tagen (Gewicht, Schlaf), wie ein
  // Nutzer, der das Tagebuch täglich führt.
  for (let back = 0; back < spanDays; back++) {
    const day = dayOffset(PERF_END_DAY, back)
    if (diaryByDay.has(day) || r() < 0.3) continue
    const iso = `${day}T20:00:00.000Z`
    diaryByDay.set(day, {
      id: uuid(), day, weightKg: round(80 + (r() - 0.5) * 4, 0.1), sleepHours: round(6 + r() * 2.5, 0.25),
      sleepQuality: null, energy: 2 + Math.floor(r() * 4), stress: 1 + Math.floor(r() * 4), soreness: 1 + Math.floor(r() * 4),
      steps: null, adherence: null, sessions: [], note: '', createdAt: iso, updatedAt: iso,
    })
  }

  // --- Mehrjährige Diagnostik: alle acht Wochen ein Termin -------------------
  const assessments: StoredAssessment[] = []
  const results: StoredResult[] = []
  const biometrics: StoredBiometric[] = []
  for (let back = spanDays - 1, k = 0; back >= 0; back -= 56, k++) {
    const day = dayOffset(PERF_END_DAY, back)
    const bw = round(79 + r() * 4, 0.1)
    biometrics.push({ id: uuid(), measuredOn: day, bodyWeightKg: bw, bodyFatPercent: null, restingHr: 48 + Math.floor(r() * 6), createdAt: `${day}T08:00:00.000Z` })
    const assessment: StoredAssessment = {
      id: uuid(), title: null, batterySlug: 'judo_performance_check', performedOn: day, status: 'completed',
      plannedTestSlugs: Object.keys(TESTS), createdAt: `${day}T08:00:00.000Z`, readiness: null, nextAssessmentOn: null,
      completedAt: `${day}T19:00:00.000Z`,
    }
    assessments.push(assessment)
    const trend = 1 + k * 0.004
    for (const [slug, base] of Object.entries(TESTS)) {
      const test = getTest(slug)
      if (!test) continue
      const values: Record<string, number> = {}
      for (const [key, v] of Object.entries(base)) {
        values[key] = key === 'rpe' || key === 'reps' && slug === 'deadlift_1rm' ? v : round(v * trend * (0.97 + r() * 0.06), v < 10 ? 0.01 : 0.5)
      }
      const iso = `${day}T17:00:00.000Z`
      const ctx = { bodyWeightKg: bw, ageYears: Number(day.slice(0, 4)) - 1994, sex: 'male' as const }
      const metrics = deriveMetrics(test, values, ctx)
      results.push({
        id: uuid(), testSlug: slug, performedAt: iso, values, metrics, score: primaryValue(test, values, metrics),
        bodyWeightKg: bw, ageYears: ctx.ageYears, sex: 'male', assessmentId: assessment.id, attempts: [],
        attemptSelection: null,
        context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
        protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
        photo: null, createdAt: iso,
      })
    }
  }
  results.sort((a, b) => (a.performedAt < b.performedAt ? 1 : -1))
  assessments.sort((a, b) => (a.performedOn < b.performedOn ? 1 : -1))
  biometrics.sort((a, b) => (a.measuredOn < b.measuredOn ? 1 : -1))

  athlete.workouts = workouts
  athlete.diary = [...diaryByDay.values()].sort((a, b) => (a.day < b.day ? 1 : -1))
  athlete.results = results
  athlete.assessments = assessments
  athlete.biometrics = biometrics

  const bytes = JSON.stringify(data).length
  return {
    data,
    summary: {
      workouts: workouts.length,
      sets,
      diaryDays: athlete.diary.length,
      diarySessions: athlete.diary.reduce((s, e) => s + e.sessions.length, 0),
      results: results.length,
      assessments: assessments.length,
      biometrics: biometrics.length,
      spanDays,
      bytes,
    },
  }
}
