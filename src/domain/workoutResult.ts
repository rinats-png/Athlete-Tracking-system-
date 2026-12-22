import { isTapped, normalizeClock, tapProgress, totalRounds, type ClockSpec, type ClockState } from './workoutClock'

/**
 * Ergebnis einer Einheit, das nach dem Beenden eingetragen wird
 * (docs/vollbild-workout.md, «Abschluss»): Runden, Wiederholungen, Strecke.
 *
 * Gemessenes kommt vorausgefüllt (Runden aus der Uhr, Strecke aus dem GPS),
 * alles ist korrigierbar. Leer heißt «nicht erfasst», nicht null. Es wird
 * nichts bewertet: das Ergebnis ist eine Angabe, kein Vergleich.
 *
 * Gespeichert wird an der Tagebuch-Einheit (ab Schema 46): Runden,
 * Wiederholungen gesamt, Strecke. Wiederholungen je Runde und zusätzliche
 * Wiederholungen (AMRAP «12 Runden + 5») sind nur Eingabehilfe.
 */
export interface WorkoutResult {
  rounds: number | null
  repsPerRound: number | null
  extraReps: number | null
  distanceM: number | null
}

export const RESULT_LIMITS: Record<keyof WorkoutResult, { min: number; max: number }> = {
  rounds: { min: 0, max: 1000 },
  repsPerRound: { min: 0, max: 1000 },
  extraReps: { min: 0, max: 10000 },
  distanceM: { min: 0, max: 1_000_000 },
}

export const EMPTY_RESULT: WorkoutResult = { rounds: null, repsPerRound: null, extraReps: null, distanceM: null }

const clampField = (k: keyof WorkoutResult, v: unknown): number | null => {
  if (v == null || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n)) return null
  const { min, max } = RESULT_LIMITS[k]
  return Math.round(Math.min(max, Math.max(min, n)))
}

/** Eingaben in die Grenzen bringen; Unbrauchbares wird «nicht erfasst». */
export function clampResult(r: Partial<Record<keyof WorkoutResult, unknown>>): WorkoutResult {
  return {
    rounds: clampField('rounds', r.rounds),
    repsPerRound: clampField('repsPerRound', r.repsPerRound),
    extraReps: clampField('extraReps', r.extraReps),
    distanceM: clampField('distanceM', r.distanceM),
  }
}

/** Getippte Felder, die so nicht gespeichert werden können. Leer ist gültig; Strecke in Metern darf Bruchteile haben. */
export function invalidResultFields(r: WorkoutResult): (keyof WorkoutResult)[] {
  return (Object.keys(RESULT_LIMITS) as (keyof WorkoutResult)[]).filter((k) => {
    const v = r[k]
    const { min, max } = RESULT_LIMITS[k]
    return v != null && !(v >= min && v <= max && (k === 'distanceM' || Number.isInteger(v)))
  })
}

/**
 * Wiederholungen gesamt: Runden × Wiederholungen je Runde + zusätzliche.
 * Ohne Wiederholungen je Runde zählen nur die zusätzlichen; ist beides leer,
 * ist das Ergebnis leer (nicht 0).
 */
export function totalReps(r: WorkoutResult): number | null {
  const perRound = r.repsPerRound != null && r.rounds != null ? r.rounds * r.repsPerRound : null
  if (perRound == null && r.extraReps == null) return null
  return Math.min(100000, (perRound ?? 0) + (r.extraReps ?? 0))
}

/** Die Felder, die an der Tagebuch-Einheit gespeichert werden (nur gesetzte). */
export function resultFields(r: WorkoutResult): { rounds?: number; reps?: number; distanceM?: number } {
  const reps = totalReps(r)
  return {
    ...(r.rounds != null ? { rounds: r.rounds } : {}),
    ...(reps != null ? { reps } : {}),
    ...(r.distanceM != null && r.distanceM > 0 ? { distanceM: r.distanceM } : {}),
  }
}

/** Was während der Uhr angetippt wurde. */
export interface ClockLog {
  /** Fertige Runden, Stationen oder Stufen (angetippte Formen). */
  taps?: number
  /** Abgehakte Runden mit der gebrauchten Zeit in Sekunden (EMOM, Sprints). */
  confirmed?: Record<string, number>
  /** Runden, deren Arbeit mit «Weiter» vorzeitig beendet wurde. */
  skipped?: number[]
}

/** Abgelaufene Arbeitsphasen: nur Zeit, keine Aussage über die Arbeit. */
const elapsedRounds = (spec: ClockSpec, state: ClockState | null): number => {
  if (!state) return 0
  if (state.done) return totalRounds(spec)
  return Math.max(0, state.round - (state.phase?.kind === 'work' || state.phase?.kind === 'prep' ? 1 : 0))
}

/**
 * Geschaffte Runden einer Rundenuhr: angetippte Formen zählen Tipps, Sprints
 * und abgehakte EMOM-Minuten die Haken; sonst alle fertigen Arbeitsphasen ohne
 * die vorzeitig beendeten. Eine angebrochene Arbeitsphase zählt nicht — wer
 * sie mitzählen will, trägt sie im Abschluss ein.
 */
export function clockRoundsDone(input: ClockSpec, state: ClockState | null, taps: number, log: ClockLog = {}): number {
  const spec = normalizeClock(input)
  if (isTapped(spec.kind)) return tapProgress(spec, taps).rounds
  const ticks = Object.keys(log.confirmed ?? {}).length
  if (spec.openWork || (spec.kind === 'emom' && ticks > 0)) return ticks
  const elapsed = elapsedRounds(spec, state)
  return Math.max(0, elapsed - new Set((log.skipped ?? []).filter((r) => r <= elapsed)).size)
}

/**
 * Vorbelegung des Abschlusses. Wiederholungen nur, wo sie vorher festgelegt
 * UND angetippt wurden; sonst leer («nicht erfasst»).
 */
export function clockPrefill(input: ClockSpec, state: ClockState | null, log: ClockLog): WorkoutResult & {
  /** EMOM-Minuten ohne Haken, die schon vorbei sind (nur wenn überhaupt abgehakt wird). */
  open: number[]
} {
  const spec = normalizeClock(input)
  const rounds = clockRoundsDone(spec, state, log.taps ?? 0, log)
  const out = { ...EMPTY_RESULT, rounds, open: [] as number[] }
  if (isTapped(spec.kind) && spec.steps) {
    const p = tapProgress(spec, log.taps ?? 0)
    if (spec.kind === 'ladder') return { ...out, extraReps: p.reps }
    const perRound = tapProgress({ ...spec, kind: 'amrap' }, spec.steps.length).reps ?? 0
    return { ...out, repsPerRound: perRound, extraReps: (p.reps ?? 0) - p.rounds * perRound }
  }
  const confirmed = log.confirmed ?? {}
  if (spec.kind === 'emom' && Object.keys(confirmed).length > 0) {
    for (let r = 1; r <= elapsedRounds(spec, state); r++) if (confirmed[r] == null) out.open.push(r)
  }
  if (spec.metres && rounds > 0) out.distanceM = rounds * spec.metres
  return out
}

/**
 * Ergebnis an der Plan-Erledigung (Schema 47): dieselben Felder und Grenzen
 * wie an der Tagebuch-Einheit. Werte außerhalb werden in die Grenzen gebracht,
 * Unbrauchbares und Leeres fällt weg (leer = nicht erfasst).
 */
export function completionResultFields(r: { rounds?: unknown; reps?: unknown; distanceM?: unknown } | null | undefined): { rounds?: number; reps?: number; distanceM?: number } {
  if (!r) return {}
  const clamp = (v: unknown, max: number, int: boolean): number | null => {
    if (v == null || v === '') return null
    const n = Number(v)
    if (!Number.isFinite(n)) return null
    const c = Math.min(max, Math.max(0, n))
    return int ? Math.round(c) : c
  }
  const rounds = clamp(r.rounds, 1000, true)
  const reps = clamp(r.reps, 100000, true)
  const distanceM = clamp(r.distanceM, 1_000_000, false)
  return { ...(rounds != null ? { rounds } : {}), ...(reps != null ? { reps } : {}), ...(distanceM != null ? { distanceM } : {}) }
}
