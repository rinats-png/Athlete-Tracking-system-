/**
 * Der Timer für überall: Countdown (Satzpause, Halten) oder Stoppuhr.
 *
 * Rechnet gegen die Wanduhr, nicht gegen einen Zähler: nach Neuladen, im
 * Hintergrund oder auf einem anderen Bildschirm stimmt er weiter. Für Runden,
 * Tabata, EMOM und Intervalle gibt es die Rundenuhr (`workoutClock.ts`).
 */
export interface QuickTimer {
  kind: 'countdown' | 'stopwatch'
  /** Wanduhr in ms beim Start. */
  startedAt: number
  /** Countdown-Länge in Sekunden; bei der Stoppuhr null. */
  durationS: number | null
  /** Gesetzt, solange pausiert. */
  pausedAt: number | null
  /** Summe aller bisherigen Pausen in ms. */
  pausedMs: number
}
export const QUICK_MAX_S = 3600

export const clampS = (s: number) => Math.min(QUICK_MAX_S, Math.max(5, Math.round(s)))

export function parseQuickTimer(raw: unknown): QuickTimer | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const n = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
  if ((r.kind !== 'countdown' && r.kind !== 'stopwatch') || !n(r.startedAt) || !n(r.pausedMs)) return null
  if (r.kind === 'countdown' && !n(r.durationS)) return null
  return { kind: r.kind, startedAt: r.startedAt as number, durationS: r.kind === 'countdown' ? clampS(r.durationS as number) : null, pausedAt: n(r.pausedAt) ? (r.pausedAt as number) : null, pausedMs: r.pausedMs as number }
}

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `quickTimerRun.ts`.
export { QUICK_PRESETS_S, startCountdown, startStopwatch, elapsedS, remainingS, isDone, pause, resume, addSeconds } from './quickTimerRun'
