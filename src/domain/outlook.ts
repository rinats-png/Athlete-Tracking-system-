import { getTest } from '@/data/testCatalog'
import { FOCUS_OF_DIMENSION, type TrainingFocus } from '@/data/searchFocus'
import { dueTests, type ReminderSettings } from '@/domain/reminders'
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
  intervalDays: number
  /** Selbst eingestellt; sonst gilt die KYDON-Vorgabe, die nicht belegt ist. */
  own: boolean
  /** Lokaler Termin der Erinnerung; null, wenn sie ausgeschaltet ist. */
  dueDay: string | null
  due: boolean
}

/**
 * Genau der Abstand und Termin, mit dem die Erinnerung arbeitet (`dueTests`),
 * damit Anzeige und Erinnerung übereinstimmen.
 */
export function retestFor(results: StoredResult[], result: StoredResult, settings: ReminderSettings, asOf: Date = new Date()): Retest | null {
  const test = dueTests(results, settings, asOf).find((d) => d.slug === result.testSlug)
  if (!test) return null
  const on = settings.remindersEnabled
  return {
    intervalDays: test.intervalDays,
    own: settings.reminderIntervalDays[result.testSlug] != null,
    dueDay: on ? test.dueOn : null,
    due: on && test.overdueDays >= 0,
  }
}

/** Die Trainingsthemen der Suche zu den Fähigkeiten dieses Tests, ohne Doppelte. */
export function trainingFociOf(testSlug: string): TrainingFocus[] {
  const test = getTest(testSlug)
  if (!test) return []
  const foci = Object.keys(test.dimensionMetrics).map((d) => FOCUS_OF_DIMENSION[d]).filter((f): f is TrainingFocus => f != null)
  return [...new Set(foci)]
}
