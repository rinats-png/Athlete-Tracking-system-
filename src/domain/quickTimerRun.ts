import { type QuickTimer, clampS, QUICK_MAX_S } from './quickTimer'

/** Teil von `quickTimer.ts`, den der Start nicht braucht. Von dort weitergereicht. */

export const QUICK_PRESETS_S = [30, 60, 90, 120, 180] as const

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
