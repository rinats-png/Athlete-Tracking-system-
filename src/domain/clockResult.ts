import { isTapped, normalizeClock, tapProgress, totalRounds, type ClockSpec, type ClockState } from './workoutClock'
import { EMPTY_RESULT, type WorkoutResult } from './workoutResult'

// Eigene Datei: `workoutResult.ts` steht im Startpaket, die Uhr wird nachgeladen.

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
  // Lauf und Station: ein fertiger Lauf zählt, auch wenn seine Station offen blieb.
  const runs = spec.legs ? Math.ceil(Math.min(spec.rounds * 2, log.taps ?? 0) / 2) : rounds
  if (spec.metres && runs > 0) out.distanceM = runs * spec.metres
  return out
}
