import type { StoredResult } from '@/lib/store/localStore'
import { type ReminderSettings, type DueTest, dueTests } from './reminders'
import { daysSince, resultDay } from './diary'

/** Teil von `reminders.ts`, den der Start nicht braucht. Von dort weitergereicht. */

/**
 * Wiederholungstest planen: Abstand für diesen Test setzen und Erinnerungen
 * einschalten. `days` zählt ab der letzten Messung. Rein — das Ergebnis geht
 * unverändert in `saveProfile`, andere Tests behalten ihren Abstand.
 */
export function planRetest(slug: string, days: number, settings: ReminderSettings): ReminderSettings {
  // Grenzen wie im Schema (`reminderIntervalDays`): 1 bis 730 Tage.
  const clean = Math.round(Math.min(730, Math.max(1, days)))
  return { remindersEnabled: true, reminderIntervalDays: { ...settings.reminderIntervalDays, [slug]: clean } }
}

/** Ausdrücklich geplante Wiederholungen (eigener Abstand), frühester Termin zuerst. */
export function plannedRetests(results: StoredResult[], settings: ReminderSettings, asOf: Date = new Date()): DueTest[] {
  return dueTests(results, settings, asOf).filter((d) => settings.reminderIntervalDays[d.slug] != null)
}

export const MIN_RESULTS_FOR_SUGGESTION = 3

export const SUGGESTED_INTERVAL_BOUNDS: [number, number] = [14, 180]

/**
 * Abstand aus dem eigenen Verlauf: der Median der Abstände zwischen den
 * Messungen, auf zwei Wochen bis ein halbes Jahr begrenzt. Gezählt werden
 * Kalendertage, wie bei `dueTests`: eine Zeitumstellung verschiebt nichts.
 */
export function suggestedIntervalDays(results: StoredResult[], slug: string): number | null {
  // Je Tag eine Messung: zweimal am selben Tag ist kein Abstand von null Tagen.
  const perDay = new Map(results.filter((r) => r.testSlug === slug && r.score != null).map((r) => [resultDay(r.performedAt), r.performedAt]))
  const dates = [...perDay.values()].sort((a, b) => Date.parse(a) - Date.parse(b))
  if (dates.length < MIN_RESULTS_FOR_SUGGESTION) return null
  const gaps = dates.slice(1).map((t, i) => daysSince(dates[i], new Date(t))).sort((a, b) => a - b)
  const middle = gaps.length / 2
  const median = gaps.length % 2 === 1 ? gaps[Math.floor(middle)] : (gaps[middle - 1] + gaps[middle]) / 2
  const [min, max] = SUGGESTED_INTERVAL_BOUNDS
  return Math.round(Math.min(max, Math.max(min, median)))
}
