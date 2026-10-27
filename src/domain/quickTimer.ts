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

export const QUICK_PRESETS_S = [30, 60, 90, 120, 180] as const
export const QUICK_MAX_S = 3600

const clampS = (s: number) => Math.min(QUICK_MAX_S, Math.max(5, Math.round(s)))

export const startCountdown = (durationS: number, now: number): QuickTimer => ({ kind: 'countdown', startedAt: now, durationS: clampS(durationS), pausedAt: null, pausedMs: 0 })
export const startStopwatch = (now: number): QuickTimer => ({ kind: 'stopwatch', startedAt: now, durationS: null, pausedAt: null, pausedMs: 0 })

/** Gelaufene Sekunden ohne Pausen. */
export function elapsedS(t: QuickTimer, now: number): number {
  const end = t.pausedAt ?? now
  return Math.max(0, (end - t.startedAt - t.pausedMs) / 1000)
}

/** Restzeit beim Countdown, sonst null. Nie unter null. */
export function remainingS(t: QuickTimer, now: number): number | null {
  return t.durationS == null ? null : Math.max(0, t.durationS - elapsedS(t, now))
}

export const isDone = (t: QuickTimer, now: number): boolean => t.kind === 'countdown' && remainingS(t, now) === 0

export const pause = (t: QuickTimer, now: number): QuickTimer => (t.pausedAt != null ? t : { ...t, pausedAt: now })
export const resume = (t: QuickTimer, now: number): QuickTimer => (t.pausedAt == null ? t : { ...t, pausedMs: t.pausedMs + (now - t.pausedAt), pausedAt: null })

/** Countdown verlängern oder kürzen (±15 s); nie unter die schon gelaufene Zeit. */
export function addSeconds(t: QuickTimer, delta: number, now: number): QuickTimer {
  if (t.durationS == null) return t
  const next = Math.min(QUICK_MAX_S, Math.max(Math.ceil(elapsedS(t, now)), t.durationS + delta))
  return { ...t, durationS: next }
}

export function parseQuickTimer(raw: unknown): QuickTimer | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const n = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
  if ((r.kind !== 'countdown' && r.kind !== 'stopwatch') || !n(r.startedAt) || !n(r.pausedMs)) return null
  if (r.kind === 'countdown' && !n(r.durationS)) return null
  return { kind: r.kind, startedAt: r.startedAt as number, durationS: r.kind === 'countdown' ? clampS(r.durationS as number) : null, pausedAt: n(r.pausedAt) ? (r.pausedAt as number) : null, pausedMs: r.pausedMs as number }
}
