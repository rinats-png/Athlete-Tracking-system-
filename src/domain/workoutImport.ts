import { EXERCISES } from '@/data/exercises'
import { EXERCISE_ALIASES } from '@/data/exerciseAliases'
import { parseCsv } from '@/lib/csvImport'
import { MAX_SET_REPS } from '@/domain/setLog'
import type { StoredWorkout } from '@/lib/store/localStore'

/**
 * Krafttraining aus Strong oder Hevy übernehmen (Trainingslog, Schicht S2).
 * Rein: kein Speicher, keine Oberfläche, kein Netz.
 *
 * Wer von einer anderen App kommt, bringt Jahre an Sätzen mit. Ohne Import
 * heisst der Wechsel «bei null anfangen», und dann wechselt niemand. Der
 * Import liest den CSV-Export, zeigt, was erkannt wurde, und übernimmt erst
 * auf Bestätigung (wie beim Läufe-Import).
 *
 * NICHTS WIRD GERATEN:
 *  - Eine Übung wird nur einer Katalogübung zugeordnet, wenn ihr Name dort
 *    eindeutig steht (`data/exerciseAliases.ts`). Sonst bleibt sie eine freie
 *    Übung mit dem Originalnamen; sie zählt dann in keiner Muskelsumme.
 *  - Sätze ohne Wiederholungen (Zeit, Strecke) gehen nicht ins Log, das nur
 *    Gewicht × Wiederholungen kennt; sie werden gezählt und genannt.
 *  - Pfund werden in Kilogramm umgerechnet (×0,45359237), wenn die Datei
 *    es sagt (Spaltenname oder Einheitenspalte).
 *
 * Aufwärm- und Drop-Sätze werden als solche übernommen (Strong: Satz «W»/«D»,
 * Hevy: `set_type`). Aufwärmsätze zählen in KYDON weder ins Volumen noch in
 * den e1RM (`domain/training.ts`).
 *
 * Grenzen wie im Schema: höchstens 20 Übungen je Einheit, 20 Sätze je Übung,
 * Gewicht bis 1000 kg, 1 bis 300 Wiederholungen, RIR 0 bis 5. Überzählige
 * Sätze und Übungen werden gekürzt und gezählt, Sätze mit unmöglichen Werten
 * als ungültig gezählt, nie still verworfen. Ein leeres Gewicht bleibt leer.
 *
 * Vorbild für Spalten und Formate: GymCoach (MIT), lib/import/{strong,hevy}-csv.ts.
 */

export type WorkoutSource = 'strong' | 'hevy'
export type ImportedWorkout = Omit<StoredWorkout, 'createdAt' | 'updatedAt'>

export interface WorkoutImportReport {
  source: WorkoutSource
  workouts: ImportedWorkout[]
  firstDay: string | null
  lastDay: string | null
  setCount: number
  /** Übungen, die einer Katalogübung zugeordnet wurden, und solche, die frei bleiben. */
  matched: { name: string; key: string }[]
  unmatched: string[]
  /** Sätze ohne Wiederholungen (Zeit, Strecke): nicht übernommen. */
  skippedNoReps: number
  /** Zeilen ohne lesbares Datum oder mit unmöglichen Werten. */
  skippedInvalid: number
  /** Sätze oder Übungen über den Grenzen des Logs. */
  trimmed: number
  /** Gewichte wurden aus Pfund umgerechnet. */
  fromPounds: boolean
}

const LB = 0.45359237
const MAX_ROWS = 200_000

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Name → Katalogkennung, aus deutschen und englischen Namen und den weiteren Namen. */
const NAME_INDEX: Map<string, string> = (() => {
  const m = new Map<string, string>()
  const add = (name: string, key: string) => {
    const k = fold(name)
    // Ein Name, der zu zwei Übungen gehört, wird keiner zugeordnet.
    if (m.has(k) && m.get(k) !== key) m.set(k, '')
    else m.set(k, key)
  }
  for (const e of EXERCISES) {
    add(e.name.de, e.key)
    add(e.name.en, e.key)
  }
  for (const [key, names] of Object.entries(EXERCISE_ALIASES)) for (const n of names) add(n, key)
  return m
})()

/** Katalogkennung zu einem Übungsnamen, oder null, wenn der Name nicht eindeutig im Katalog steht. */
export function matchExercise(name: string): string | null {
  return NAME_INDEX.get(fold(name)) || null
}

const num = (raw: string | undefined): number | null => {
  if (raw == null) return null
  const t = raw.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }

/** «2026-05-02 09:13:00», «2026-05-02T09:13» oder Hevys «7 Jan 2024, 17:15». Tag und Uhrzeit wie geschrieben (Ortszeit). */
export function readWorkoutTime(raw: string | undefined): { day: string; time: string } | null {
  const t = (raw ?? '').trim()
  let y: number, mo: number, d: number, h = 0, mi = 0
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(t)
  if (m) [y, mo, d, h, mi] = [+m[1], +m[2], +m[3], +(m[4] ?? 0), +(m[5] ?? 0)]
  else {
    m = /^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4}),? (\d{1,2}):(\d{2})/.exec(t)
    if (!m || !MONTHS[m[2].toLowerCase()]) return null
    ;[y, mo, d, h, mi] = [+m[3], MONTHS[m[2].toLowerCase()], +m[1], +m[4], +m[5]]
  }
  const date = new Date(Date.UTC(y, mo - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d || h > 23 || mi > 59) return null
  const p = (n: number) => String(n).padStart(2, '0')
  return { day: `${y}-${p(mo)}-${p(d)}`, time: `${p(h)}:${p(mi)}` }
}

interface Row {
  day: string
  time: string
  title: string
  exercise: string
  order: number
  weightKg: number | null
  reps: number | null
  durationS: number | null
  distanceM: number | null
  rir: number | null
  kind: 'warmup' | 'drop' | undefined
}

const headerIndex = (headers: string[]) => {
  const keys = headers.map((h) => h.trim().toLowerCase())
  return (...names: string[]) => {
    for (const n of names) {
      const i = keys.indexOf(n)
      if (i >= 0) return i
    }
    return -1
  }
}

/** RPE 5–10 → 10 − RPE. Darunter mehr als 5 in Reserve: die 6 steht dafür und wird beim Übernehmen zu `rirOver5`. */
// 9,5 heisst «keine weitere Wiederholung, aber mehr Last wäre gegangen»: Reserve 0, nicht gerundet 1.
const rirFromRpe = (rpe: number | null): number | null => (rpe == null || rpe < 1 || rpe > 10 ? null : rpe < 5 ? 6 : rpe === 9.5 ? 0 : Math.round(10 - rpe))

/** Strong oder Hevy an der Kopfzeile erkennen. */
export function detectWorkoutSource(headers: string[]): WorkoutSource | null {
  const find = headerIndex(headers)
  if (find('exercise_title') >= 0 && find('start_time') >= 0) return 'hevy'
  if (find('exercise name') >= 0 && find('set order') >= 0 && find('date') >= 0) return 'strong'
  return null
}

/** Eine Strong- oder Hevy-Exportdatei lesen. Null, wenn die Datei keines von beiden ist. */
export function parseWorkoutExport(text: string): WorkoutImportReport | null {
  const table = parseCsv(text)
  if (!table) return null
  const source = detectWorkoutSource(table.headers)
  if (!source) return null
  const find = headerIndex(table.headers)
  const rows: Row[] = []
  let skippedNoReps = 0
  let skippedInvalid = 0
  let fromPounds = false

  if (source === 'strong') {
    const col = {
      date: find('date'),
      title: find('workout name'),
      exercise: find('exercise name'),
      order: find('set order'),
      weight: find('weight', 'weight (kg)', 'weight (lbs)', 'weight (lb)'),
      unit: find('weight unit'),
      reps: find('reps'),
      rpe: find('rpe'),
      // Strong: «Seconds» ist eindeutig. «Distance» trägt die Einheit des Nutzers ohne eigene Spalte — nicht übernommen.
      seconds: find('seconds'),
    }
    const header = col.weight >= 0 ? table.headers[col.weight].toLowerCase() : ''
    for (const r of table.rows.slice(0, MAX_ROWS)) {
      const when = readWorkoutTime(r[col.date])
      const exercise = (r[col.exercise] ?? '').trim()
      if (!when || !exercise) {
        skippedInvalid++
        continue
      }
      const orderRaw = (r[col.order] ?? '').trim().toUpperCase()
      const kind = orderRaw === 'W' ? 'warmup' : orderRaw === 'D' ? 'drop' : undefined
      const lbs = header.includes('lb') || (col.unit >= 0 && /^lbs?$/i.test((r[col.unit] ?? '').trim()))
      if (lbs) fromPounds = true
      const w = num(r[col.weight])
      const rpe = col.rpe >= 0 ? num(r[col.rpe]) : null
      rows.push({
        day: when.day,
        time: when.time,
        title: (r[col.title] ?? '').trim(),
        exercise,
        order: num(orderRaw) ?? 0,
        weightKg: w != null && lbs ? w * LB : w,
        reps: num(r[col.reps]),
        durationS: col.seconds >= 0 ? num(r[col.seconds]) : null,
        distanceM: null,
        // RIR-basierte RPE-Skala (Zourdos et al. 2016, J Strength Cond Res 30:267–275):
        // RPE 10 = 0 Wiederholungen in Reserve, RPE 9 = 1 … Unter RPE 5 nennt die Skala keine Zahl: KYDON führt das als «mehr als 5 in Reserve».
        rir: rirFromRpe(rpe),
        kind,
      })
    }
  } else {
    const col = {
      start: find('start_time'),
      title: find('title'),
      exercise: find('exercise_title'),
      order: find('set_index'),
      kg: find('weight_kg'),
      lbs: find('weight_lbs', 'weight_lb'),
      reps: find('reps'),
      rpe: find('rpe'),
      type: find('set_type'),
      seconds: find('duration_seconds'),
      km: find('distance_km'),
      miles: find('distance_miles', 'distance_mi'),
    }
    for (const r of table.rows.slice(0, MAX_ROWS)) {
      const when = readWorkoutTime(r[col.start])
      const exercise = (r[col.exercise] ?? '').trim()
      if (!when || !exercise) {
        skippedInvalid++
        continue
      }
      const type = (r[col.type] ?? '').trim().toLowerCase()
      const kg = col.kg >= 0 ? num(r[col.kg]) : null
      const lb = kg == null && col.lbs >= 0 ? num(r[col.lbs]) : null
      if (lb != null) fromPounds = true
      const rpe = col.rpe >= 0 ? num(r[col.rpe]) : null
      rows.push({
        day: when.day,
        time: when.time,
        title: (r[col.title] ?? '').trim(),
        exercise,
        order: num(r[col.order]) ?? 0,
        weightKg: kg ?? (lb != null ? lb * LB : null),
        reps: num(r[col.reps]),
        durationS: col.seconds >= 0 ? num(r[col.seconds]) : null,
        distanceM: col.km >= 0 && num(r[col.km]) != null ? (num(r[col.km]) as number) * 1000 : col.miles >= 0 && num(r[col.miles]) != null ? (num(r[col.miles]) as number) * 1609.344 : null,
        rir: rirFromRpe(rpe),
        kind: type === 'warmup' ? 'warmup' : type === 'dropset' ? 'drop' : undefined,
      })
    }
  }

  // Einheiten: gleicher Tag, gleiche Startzeit, gleicher Titel.
  const groups = new Map<string, Row[]>()
  for (const row of rows) {
    // Ein Satz trägt Wiederholungen, Zeit oder Strecke (ab Schema 45).
    const hasReps = row.reps != null && row.reps >= 1
    const hasTime = row.durationS != null && row.durationS >= 1 && row.durationS <= 36000
    const hasDist = row.distanceM != null && row.distanceM >= 1 && row.distanceM <= 100000
    if (!hasReps && !hasTime && !hasDist) {
      skippedNoReps++
      continue
    }
    if ((row.reps != null && row.reps > MAX_SET_REPS) || (row.weightKg != null && (row.weightKg < 0 || row.weightKg > 1000))) {
      skippedInvalid++
      continue
    }
    const key = `${row.day}|${row.time}|${row.title}`
    groups.set(key, [...(groups.get(key) ?? []), row])
  }

  let trimmed = 0
  let setCount = 0
  const matched = new Map<string, string>()
  const unmatched = new Set<string>()
  const workouts: ImportedWorkout[] = []
  for (const [key, list] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const [day, time, title] = key.split('|')
    // Gleiche Einheit, gleiche Kennung: ein zweiter Import derselben Datei legt nichts doppelt an.
    const id = `${source}:${day}:${time}:${fold(title).slice(0, 40)}`
    const byExercise = new Map<string, Row[]>()
    for (const row of list) byExercise.set(row.exercise, [...(byExercise.get(row.exercise) ?? []), row])
    const exerciseNames = [...byExercise.keys()]
    if (exerciseNames.length > 20) trimmed += exerciseNames.length - 20
    const exercises = exerciseNames.slice(0, 20).map((name, i) => {
      const sets = byExercise.get(name)!
      if (sets.length > 20) trimmed += sets.length - 20
      const keyOf = matchExercise(name)
      if (keyOf) matched.set(name, keyOf)
      else unmatched.add(name)
      return {
        id: `${id}:${i}`,
        exerciseKey: keyOf ?? 'custom',
        customName: keyOf ? '' : name.slice(0, 80),
        sets: sets.slice(0, 20).map((s, j) => {
          setCount++
          return {
            id: `${id}:${i}:${j}`,
            weightKg: s.weightKg == null ? null : Math.round(s.weightKg * 100) / 100,
            reps: s.reps != null && s.reps >= 1 ? Math.round(s.reps) : null,
            // Zeit und Strecke nur bei Sätzen ohne Wiederholungen; beide, wenn beide da sind (Laufband: 1,2 mi in 600 s).
            ...(!(s.reps != null && s.reps >= 1) && s.durationS != null && s.durationS >= 1 && s.durationS <= 36000 ? { durationS: Math.round(s.durationS) } : {}),
            ...(!(s.reps != null && s.reps >= 1) && s.distanceM != null && s.distanceM >= 1 && s.distanceM <= 100000 ? { distanceM: Math.round(s.distanceM) } : {}),
            rir: s.rir != null && s.rir >= 0 && s.rir <= 5 ? s.rir : null,
            ...(s.rir != null && s.rir > 5 ? { rirOver5: true } : {}),
            ...(s.kind ? { kind: s.kind } : {}),
          }
        }),
      }
    })
    workouts.push({
      id,
      day,
      title: title.slice(0, 60),
      exercises,
      durationMin: null,
      rpe: null,
      diarySessionId: null,
      note: '',
      origin: source,
    })
  }

  return {
    source,
    workouts,
    firstDay: workouts[0]?.day ?? null,
    lastDay: workouts[workouts.length - 1]?.day ?? null,
    setCount,
    matched: [...matched.entries()].map(([name, key]) => ({ name, key })).sort((a, b) => a.name.localeCompare(b.name)),
    unmatched: [...unmatched].sort((a, b) => a.localeCompare(b)),
    skippedNoReps,
    skippedInvalid,
    trimmed,
    fromPounds,
  }
}
