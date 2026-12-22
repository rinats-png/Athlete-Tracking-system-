import type { HrSummary } from './liveHr'

/**
 * Was der Player zusätzlich in den Zwischenstand schreibt, damit es ein
 * Neuladen übersteht: Intervalluhr und Puls. Gelesen, nicht geglaubt — der
 * Zwischenstand liegt im Gerätespeicher.
 *
 * Rein: kein React, kein Speicher, keine eigene Uhr.
 */
export interface IntervalTimer {
  /** Laufender Schritt (0-basiert). */
  step: number
  /** Restzeit in Sekunden, wenn die Uhr steht. */
  remaining: number
  /** Ende des laufenden Schritts (Wanduhr, ms); null = angehalten. */
  endAt: number | null
}

const obj = (raw: unknown): Record<string, unknown> | null => (raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null)
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function parseIntervalTimer(raw: unknown, steps: number): IntervalTimer | null {
  const o = obj(raw)
  if (!o || !num(o.step) || !Number.isInteger(o.step) || o.step < 0 || o.step >= steps) return null
  if (!num(o.remaining) || o.remaining < 0) return null
  return { step: o.step, remaining: o.remaining, endAt: num(o.endAt) ? o.endAt : null }
}

export function parseHrSummary(raw: unknown): HrSummary | null {
  const o = obj(raw)
  if (!o || !num(o.avg) || !num(o.max) || !num(o.samples) || o.samples < 1) return null
  return { avg: o.avg, max: o.max, samples: o.samples }
}

/** Puls vor und nach dem Neuladen zusammen: nach Zahl der Werte gewichtetes Mittel, höchster Höchstwert. */
export function mergeHr(before: HrSummary | null, after: HrSummary | null): HrSummary | null {
  if (!before || !after) return after ?? before
  const samples = before.samples + after.samples
  return { avg: Math.round((before.avg * before.samples + after.avg * after.samples) / samples), max: Math.max(before.max, after.max), samples }
}
