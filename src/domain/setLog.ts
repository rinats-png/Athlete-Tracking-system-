import type { SetField } from './library'
import type { StoredMotionSet, StoredPlanCompletion, StoredTrainingBlock, StoredWorkout } from '@/lib/store/localStore'

/**
 * Satz-Log des Session Players → Trainingslog.
 *
 * Der Player hält fest, was je Satz war (Parametervertrag der Übung). Die Sätze
 * gehen zusätzlich als Workout ins Trainingslog, damit Verlauf, Muskelkarte
 * und e1RM sie sehen — verbunden über `diarySessionId` mit der Tagebuch-
 * Einheit, die die Last trägt. Das Workout trägt darum weder Dauer noch RPE:
 * die Last entsteht an genau einer Stelle (Schicht S2).
 *
 * Seit Schema 45 gehen auch Zeit- und Streckensätze mit (Halten, Tragen,
 * Schlitten): ohne Wiederholungen, mit Dauer oder Strecke. Sie zählen als
 * Arbeitssatz je Muskel, aber nicht ins Volumen in kg·Wdh und nicht in den e1RM.
 */

/**
 * Ein Satz im Satz-Log. `motion` (ab Schema 49, R12.9) trägt die Bewegungsdaten,
 * wenn die Kamera gezählt hat — nur unterwegs zum Trainingslog: die
 * Plan-Erledigung speichert den Satz ohne sie (`withoutMotion`), das Training
 * mit ihnen.
 */
export type SetLogEntry = StoredPlanCompletion['sets'][number] & { motion?: StoredMotionSet }

/**
 * Höchstzahl Wiederholungen je Satz. Muss zu `workoutSetSchema.reps` passen
 * (`lib/store/schema.ts`): was darüber liegt, wird VOR dem Erfassen abgelehnt,
 * sonst verschwände der Satz beim Schreiben ins Trainingslog.
 */
export const MAX_SET_REPS = 300

/**
 * Höchstzahl Sätze je Übung und je Einheit, so wie der Bestand sie annimmt
 * (`lib/store/schema.ts` liest dieselben Werte; der Server nimmt ebenfalls 160).
 * Höher setzen heisst Schemaänderung: ältere Fassungen sortierten Sätze darüber
 * aus. An der Grenze wird nie still gekürzt: was nicht ganz passt, wird nicht
 * angelegt, und der Bildschirm sagt es.
 */
export const MAX_SETS_PER_EXERCISE = 20
export const MAX_SETS_PER_SESSION = 160

/** Wie viele Zeilen die Übung `i` haben darf: die eigene Grenze und was die anderen von der Einheit übrig lassen. */
export function maxRowsFor(rows: Record<number, readonly unknown[]>, i: number): number {
  const others = Object.entries(rows).reduce((n, [k, list]) => (Number(k) === i ? n : n + list.length), 0)
  return Math.max(0, Math.min(MAX_SETS_PER_EXERCISE, MAX_SETS_PER_SESSION - others))
}

/** Gültiger Bereich je Satzfeld; `integer`, wo der Bestand nur ganze Zahlen annimmt. */
export const SET_LIMITS: Record<SetField, { min: number; max: number; integer?: true }> = {
  weightKg: { min: 0, max: 1000 },
  reps: { min: 0, max: MAX_SET_REPS, integer: true },
  rir: { min: 0, max: 10, integer: true },
  rpe: { min: 1, max: 10 },
  durationS: { min: 0, max: 36000, integer: true },
  distanceM: { min: 0, max: 100000, integer: true },
}

/** Felder, deren Eingabe so nicht gespeichert werden kann. Leer ist gültig («nicht erfasst»). */
export function invalidSetFields(values: Partial<Record<SetField, number | null>>): SetField[] {
  return (Object.keys(SET_LIMITS) as SetField[]).filter((f) => {
    const v = values[f]
    const l = SET_LIMITS[f]
    return v != null && !(v >= l.min && v <= l.max && (!l.integer || Number.isInteger(v)))
  })
}

type Counted = { reps?: number | null; durationS?: number | null; distanceM?: number | null }
const repsOk = (s: Counted) => s.reps != null && s.reps >= 1 && s.reps <= MAX_SET_REPS
const timeOk = (s: Counted) => s.durationS != null && s.durationS >= 1 && s.durationS <= 36000
const distOk = (s: Counted) => s.distanceM != null && s.distanceM >= 1 && s.distanceM <= 100000
/** Zählt der Satz im Trainingslog? Last oder Anstrengung allein genügen nicht. */
const counts = (s: Counted) => repsOk(s) || timeOk(s) || distOk(s)

/**
 * Was einem Satz noch fehlt, damit er zählt: die Zählfelder dieser Übung, von
 * denen eines genügt. Leer, wenn er zählt. Ohne diese Angabe verschwände ein
 * abgehakter Satz still aus dem Trainingslog.
 */
export const missingCount = (fields: readonly SetField[], values: Partial<Record<SetField, number | null>>): SetField[] =>
  counts(values) ? [] : fields.filter((f) => f === 'reps' || f === 'durationS' || f === 'distanceM')

/**
 * Eine Zahl in einem Satz ändern. Ungültiges öffnet den Satz wieder. Wird in
 * einem erledigten Satz die Wiederholungszahl gelöscht, ist er offen, bis
 * wieder eine dasteht. In der Liste (`inList`) kommt der Haken dann zurück,
 * denn gesetzt hat ihn der Athlet schon (`lapsed`). In Fokus, Vollbild und
 * Kamera nicht: dort spränge mitten im Tippen der nächste Satz ins Feld.
 *
 * Ebenso nach Ungültigem («90kg», 1500): `ticked` merkt den Haken. Berichtigt
 * steht er in der Liste wieder da; im Fokus bleibt `ticked`, und `countsAsDone`
 * nimmt den Satz mit. `text`: Unlesbares wörtlich, sonst wäre es nach dem Neuladen leer.
 */
export function withValue<R extends { done: boolean; lapsed?: boolean; short?: boolean; ticked?: boolean; text?: Partial<Record<SetField, string>>; edited?: boolean; values: Partial<Record<SetField, number | null>> }>(row: R, fields: readonly SetField[], field: SetField, value: number | null, inList: boolean, raw?: string): R {
  const { lapsed, short, ticked: held, text: before, ...rest } = row
  const values = { ...row.values, [field]: value }
  const valid = invalidSetFields(values).length === 0
  const open = missingCount(fields, values).length > 0
  const ticked = row.done || ((lapsed === true || held === true) && inList)
  const had = row.done || lapsed === true || held === true
  const text = { ...before }
  delete text[field]
  if (Number.isNaN(value) && raw) text[field] = raw.slice(0, 40)
  return {
    ...rest,
    edited: true,
    values,
    done: valid && !open && ticked,
    ...(valid && open && had ? { lapsed: true } : {}),
    ...(had && (!valid || (!open && !inList && !row.done)) && (held || !valid) ? { ticked: true } : {}),
    ...(Object.keys(text).length > 0 ? { text } : {}),
    ...(open && short ? { short: true } : {}),
  } as unknown as R
}

/** Abgehakt, oder abgehakt gewesen und inzwischen berichtigt: der Satz gehört ins Trainingslog. */
export const countsAsDone = (r: { done: boolean; ticked?: boolean; values: Partial<Record<SetField, number | null>> }): boolean =>
  r.done || (r.ticked === true && invalidSetFields(r.values).length === 0 && counts(r.values))

/** Abgehakt gewesen, aber mit Ungültigem darin: hält Speichern, Tausch und Satzform auf. */
export const brokenSet = (r: { done: boolean; ticked?: boolean; values: Partial<Record<SetField, number | null>> }): boolean => !r.done && r.ticked === true && invalidSetFields(r.values).length > 0

/** JSON kennt kein NaN: Felder mit wörtlich gemerktem Text sind auch nach dem Neuladen ungültig, nicht leer. */
export const withUnreadable = <R extends { text?: Partial<Record<SetField, string>>; values: Partial<Record<SetField, number | null>> }>(rows: R[]): R[] =>
  rows.map((r) => (r.text ? { ...r, values: { ...r.values, ...Object.fromEntries(Object.keys(r.text).map((f) => [f, NaN])) } } : r))

/** Ein alter Zwischenstand kann abgehakte Sätze ohne Zählangabe enthalten: sie sind offen. */
export const reopenUncounted = <R extends { done: boolean; was?: unknown; values: Partial<Record<SetField, number | null>> }>(rows: Record<number, R[]>): Record<number, R[]> =>
  Object.fromEntries(Object.entries(rows).map(([k, list]) => [k, list.map((r) => (r.done && !r.was && !counts(r.values) ? { ...r, done: false, lapsed: true } : r))]))

/** Die Sätze, wie sie im Trainingslog stehen: je Übung eine Gruppe. Ein Satz zählt mit Wiederholungen, Zeit oder Strecke (ab Schema 45). */
function setGroups(sets: SetLogEntry[]): SetLogEntry[][] {
  const groups = new Map<string, SetLogEntry[]>()
  for (const s of sets.filter(counts)) {
    const key = `${s.part}:${s.exerciseId ?? s.name}`
    groups.set(key, [...(groups.get(key) ?? []), s])
  }
  // Die zweite Grenze greift nie: ein Satz trägt eine Nummer bis MAX_SETS_PER_EXERCISE, mehr legt der Player nicht an.
  return [...groups.values()].slice(0, 20).map((list) => [...list].sort((a, b) => a.set - b.set).slice(0, MAX_SETS_PER_EXERCISE))
}

/**
 * Korrektur im Trainingslog → Sätze der Planerledigung, damit «zuletzt» und
 * Sicherung dasselbe zeigen. Übernommen wird nur, was im Log geändert wurde;
 * ein dort gelöschter Satz fällt auch hier weg.
 */
export function correctedSets(sets: SetLogEntry[], before: StoredWorkout, after: StoredWorkout): SetLogEntry[] {
  type Logged = StoredWorkout['exercises'][number]['sets'][number]
  const afterById = new Map(after.exercises.flatMap((e) => e.sets).map((x) => [x.id, x]))
  const origin = new Map<SetLogEntry, Logged>()
  setGroups(sets).forEach((list, i) => list.forEach((s, k) => {
    const logged = before.exercises[i]?.sets[k]
    if (logged) origin.set(s, logged)
  }))
  return sets.flatMap((s) => {
    const old = origin.get(s)
    if (!old) return [s]
    const now = afterById.get(old.id)
    if (!now) return []
    const next = { ...s }
    for (const f of ['weightKg', 'reps', 'durationS', 'distanceM', 'rir'] as const) if ((now[f] ?? null) !== (old[f] ?? null)) next[f] = now[f] ?? null
    return [next]
  })
}

export function workoutFromSets(
  sets: SetLogEntry[],
  ctx: { id: string; day: string; title: string; diarySessionId: string; now: string; newId: () => string; legacyOf: (exerciseId: string) => string | undefined },
): StoredWorkout | null {
  const groups = setGroups(sets)
  if (groups.length === 0) return null
  const exercises = groups.map((list) => {
    const first = list[0]
    const legacy = first.exerciseId ? ctx.legacyOf(first.exerciseId) : undefined
    return {
      id: ctx.newId(),
      exerciseKey: legacy ?? 'custom',
      customName: legacy ? '' : first.name.slice(0, 80),
      sets: list.map((s) => ({ id: ctx.newId(), weightKg: s.weightKg ?? null, reps: repsOk(s) ? (s.reps as number) : null, ...(!repsOk(s) && timeOk(s) ? { durationS: Math.round(s.durationS as number) } : {}), ...(!repsOk(s) && distOk(s) ? { distanceM: Math.round(s.distanceM as number) } : {}), rir: s.rir != null && s.rir <= 5 ? s.rir : null, ...(s.rir != null && s.rir > 5 ? { rirOver5: true } : {}), ...(s.kind ? { kind: s.kind } : {}), ...(s.motion ? { motion: s.motion } : {}) })),
    }
  })
  return { id: ctx.id, day: ctx.day, title: ctx.title.slice(0, 60), exercises, durationMin: null, rpe: null, diarySessionId: ctx.diarySessionId, note: '', createdAt: ctx.now, updatedAt: ctx.now }
}

/**
 * Was beim letzten Mal war: die Sätze der jüngsten erledigten Einheit mit
 * dieser Übung (alle Blöcke). Nur Anzeige — der Player schlägt nichts vor,
 * was nicht im Plan steht.
 */
export function lastSetsFor(exerciseId: string, blocks: StoredTrainingBlock[]): { day: string; sets: SetLogEntry[] } | null {
  let best: { day: string; sets: SetLogEntry[] } | null = null
  for (const b of blocks) {
    for (const c of b.completions) {
      const sets = (c.sets ?? []).filter((s) => s.exerciseId === exerciseId)
      if (sets.length > 0 && (!best || c.day > best.day)) best = { day: c.day, sets }
    }
  }
  return best
}

/** Volumen eines Satz-Logs: Summe Gewicht × Wiederholungen (nur Arbeitssätze mit beidem; Aufwärmen zählt nicht). */
export const setVolumeKg = (sets: SetLogEntry[]): number => Math.round(sets.reduce((sum, s) => sum + (s.kind !== 'warmup' && s.weightKg != null && s.reps != null ? s.weightKg * s.reps : 0), 0))

/**
 * Was beim letzten Mal war — aus allen Quellen (docs/training-starten.md, A7):
 * erledigte Planeinheiten UND das Trainingslog (freies Training, ältere
 * Einträge). Im Trainingslog steht eine Übung unter ihrer alten Kennung oder,
 * ohne Gegenstück, als eigene Übung mit Namen. Ein leeres Gewicht ist «nicht
 * erfasst»; eine 0 aus Beständen vor Version 50 kann dasselbe heissen und
 * wird darum nicht als 0 kg übernommen.
 */
export function lastSetsAnywhere(
  exerciseId: string,
  name: string,
  blocks: StoredTrainingBlock[],
  workouts: StoredWorkout[],
  legacyOf: (exerciseId: string) => string | undefined,
): { day: string; sets: SetLogEntry[] } | null {
  let best = lastSetsFor(exerciseId, blocks)
  const legacy = legacyOf(exerciseId)
  const plain = name.trim().toLowerCase()
  for (const w of workouts) {
    if (best && w.day <= best.day) continue
    const ex = w.exercises.find((e) => (legacy != null && e.exerciseKey === legacy) || e.exerciseKey === exerciseId || (e.exerciseKey === 'custom' && plain !== '' && e.customName.trim().toLowerCase() === plain))
    if (!ex || ex.sets.length === 0) continue
    best = {
      day: w.day,
      sets: ex.sets.map((s, n) => ({ part: 0, exerciseId, name, set: n + 1, reps: s.reps ?? null, weightKg: (s.weightKg ?? 0) > 0 ? s.weightKg : null, rir: s.rir ?? null, rpe: null, durationS: s.durationS ?? null, distanceM: s.distanceM ?? null, ...(s.kind ? { kind: s.kind } : {}) })),
    }
  }
  return best
}

/**
 * Der Satz vom letzten Mal, der zum heutigen gehört: Aufwärmsätze zu
 * Aufwärmsätzen, Arbeitssätze der Reihe nach (`ordinal` = wievielter seiner
 * Art heute, ab 0). Ein Aufwärm- oder Drop-Gewicht wird so nicht zur
 * Vorbelegung eines Arbeitssatzes, solange es Arbeitssätze gab.
 */
export function previousSet(last: SetLogEntry[] | undefined, ordinal: number, warmup = false): SetLogEntry | undefined {
  if (!last) return undefined
  const work = last.filter((s) => !s.kind)
  const pool = warmup ? last.filter((s) => s.kind === 'warmup') : work.length > 0 ? work : last.filter((s) => s.kind !== 'warmup')
  return pool[ordinal] ?? pool[pool.length - 1]
}

/** Übung, mit der ein Satz gemacht wurde. */
export interface LoggedExercise {
  id: string | null
  name: string
}

/**
 * Übung einer Position getauscht: Erledigte Sätze bleiben bei der Übung, mit
 * der sie gemacht wurden (`was`); für die neue Übung kommen offene Sätze bis
 * zur geplanten Zahl dazu, mindestens einer. Zurückgetauscht gehören die
 * Sätze wieder zur gezeigten Übung.
 */
export function rowsAfterSwap<R extends { done: boolean; was?: LoggedExercise }>(old: R[], before: LoggedExercise, after: LoggedExercise, fresh: R[]): R[] {
  const kept = old.filter((r) => r.done).map((r): R => {
    const was = r.was ?? before
    return { ...r, was: was.id === after.id ? undefined : was }
  })
  if (kept.length === 0) return fresh
  // Sind schon alle Plätze mit Erledigtem belegt, kommt keine offene Zeile dazu; der Player nennt die Grenze.
  return [...kept, ...fresh.slice(0, Math.max(1, fresh.length - kept.length))].slice(0, MAX_SETS_PER_EXERCISE)
}

/**
 * Die Übungsdatenbank ist nachgeladen und die Felder haben gewechselt: offene
 * Sätze bekommen die Felder der Übung samt Planvorgabe. Erledigtes und
 * Eingetragenes bleibt.
 */
export function rowsWithFields<R extends { done: boolean; edited?: boolean; fmt?: string; values: Partial<Record<SetField, number | null>> }>(old: R[], fresh: R[]): R[] {
  return old.map((r, i) => {
    if (r.done) return r
    const planned: R['values'] = (fresh[i] ?? fresh[fresh.length - 1])?.values ?? {}
    // Eine Satzform hat eigene Ziele, auch «offen»: der Plan füllt sie nicht.
    const kept = r.edited || r.fmt ? r.values : (Object.fromEntries(Object.entries(r.values).filter(([k, v]) => k in planned && v != null)) as R['values'])
    return { ...r, values: { ...planned, ...kept } }
  })
}

/**
 * Nach einem erledigten Satz übernehmen die offenen Folgesätze derselben
 * Übung Gewicht und Wiederholungen dieses Satzes (A7: «vom letzten Satz
 * dieser Übung, sonst Plan») — außer, sie wurden von Hand geändert. Ein
 * Aufwärmsatz gibt nichts weiter.
 */
export function carryForward<R extends { done: boolean; edited?: boolean; kind?: string; values: Partial<Record<'weightKg' | 'reps', number | null>> }>(rows: R[], doneIndex: number): R[] {
  const from = rows[doneIndex]
  if (!from || !from.done || from.kind === 'warmup') return rows
  return rows.map((r, k) => {
    if (k <= doneIndex || r.done || r.edited) return r
    const values = { ...r.values }
    if ('weightKg' in values && from.values.weightKg != null) values.weightKg = from.values.weightKg
    if ('reps' in values && from.values.reps != null) values.reps = from.values.reps
    return { ...r, values }
  })
}
