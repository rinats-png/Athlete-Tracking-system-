import { getTest } from '@/data/testCatalog'
import { FOCUS_OF_DIMENSION, type TrainingFocus } from '@/data/searchFocus'
import { comparableResults } from '@/domain/change'
import { localDay } from '@/domain/diary'
import { intervalFor, type ReminderSettings } from '@/domain/reminders'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Wie es nach einem Ergebnis weitergeht: wann wieder messen, und wo man selbst
 * nach Training suchen kann.
 *
 * KEINE TRAININGSEMPFEHLUNG: aus einem Testergebnis folgt hier weder Umfang
 * noch Belastung noch eine Übung (Betreiberentscheidung 10, Regel 11). Die
 * Themen sagen nur, welche Fähigkeit der Test misst — so, wie die Einordnung
 * im Katalog sie führt. Gewählt und eingestellt wird von Hand.
 */

export interface Retest {
  /** Lokaler Kalendertag, ab dem wieder gemessen werden soll. */
  dueDay: string
  intervalDays: number
  /** Eigener Abstand gesetzt; sonst die Voreinstellung der App, kein belegtes Intervall. */
  own: boolean
  due: boolean
}

const DAY = 86_400_000

/** Termin nach der jüngsten vergleichbaren Messung dieser Variante; null ohne Messung. */
export function retestFor(results: StoredResult[], result: StoredResult, settings: ReminderSettings, asOf: Date = new Date()): Retest | null {
  const latest = comparableResults(results, result.testSlug, undefined, result).at(-1)
  if (!latest) return null
  const intervalDays = intervalFor(result.testSlug, settings)
  const dueDay = localDay(new Date(new Date(latest.performedAt).getTime() + intervalDays * DAY))
  return { dueDay, intervalDays, own: settings.reminderIntervalDays[result.testSlug] != null, due: dueDay <= localDay(asOf) }
}

/** Die Trainingsthemen der Suche zu den Fähigkeiten dieses Tests, ohne Doppelte. */
export function trainingFociOf(testSlug: string): TrainingFocus[] {
  const test = getTest(testSlug)
  if (!test) return []
  const foci = Object.keys(test.dimensionMetrics).map((d) => FOCUS_OF_DIMENSION[d]).filter((f): f is TrainingFocus => f != null)
  return [...new Set(foci)]
}
