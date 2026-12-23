import { getTest } from '@/data/testCatalog'
import { localDay } from '@/domain/diary'
import { DEFAULT_RETEST_DAYS } from '@/domain/nextTest'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Erinnerungen an fällige Tests (Konzept §24).
 *
 * Lokal und ohne Server: die App weiss, wann zuletzt gemessen wurde und
 * welchen Abstand jemand eingestellt hat. Daraus entsteht «SJFT wurde seit
 * sechs Wochen nicht mehr getestet» — nicht mehr, nicht weniger.
 *
 * Der vorgeschlagene Abstand kommt aus dem eigenen Verlauf: wer einen Test
 * bisher alle acht Wochen wiederholt hat, bekommt acht Wochen vorgeschlagen.
 * Unter drei Messungen gibt es keinen Vorschlag, weil ein Abstand aus einem
 * einzigen Intervall keiner ist.
 */

export interface DueTest {
  slug: string
  lastPerformedAt: string
  intervalDays: number
  dueOn: string
  /** Positiv = überfällig, negativ = noch Zeit. */
  overdueDays: number
}

export interface ReminderSettings {
  remindersEnabled: boolean
  reminderIntervalDays: Record<string, number>
}

export const DAY = 86_400_000

export function intervalFor(slug: string, settings: ReminderSettings): number {
  return settings.reminderIntervalDays[slug] ?? DEFAULT_RETEST_DAYS
}

/** Alle gemessenen Tests mit ihrem Fälligkeitstermin, überfällige zuerst. */
export function dueTests(
  results: StoredResult[],
  settings: ReminderSettings,
  asOf: Date = new Date(),
): DueTest[] {
  const latest = new Map<string, StoredResult>()
  for (const result of results) {
    if (result.score == null || !getTest(result.testSlug)) continue
    const current = latest.get(result.testSlug)
    if (!current || result.performedAt > current.performedAt) latest.set(result.testSlug, result)
  }
  return [...latest.values()]
    .map((result) => {
      const intervalDays = intervalFor(result.testSlug, settings)
      const due = new Date(new Date(result.performedAt).getTime() + intervalDays * DAY)
      return {
        slug: result.testSlug,
        lastPerformedAt: result.performedAt,
        intervalDays,
        dueOn: localDay(due),
        overdueDays: Math.floor((asOf.getTime() - due.getTime()) / DAY),
      }
    })
    .sort((a, b) => b.overdueDays - a.overdueDays)
}

/** Nur die überfälligen — und nur, wenn Erinnerungen eingeschaltet sind. */
export function overdueTests(
  results: StoredResult[],
  settings: ReminderSettings,
  asOf: Date = new Date(),
): DueTest[] {
  if (!settings.remindersEnabled) return []
  return dueTests(results, settings, asOf).filter((d) => d.overdueDays >= 0)
}

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `retestPlan.ts`.
export { planRetest, plannedRetests, MIN_RESULTS_FOR_SUGGESTION, SUGGESTED_INTERVAL_BOUNDS, suggestedIntervalDays } from './retestPlan'
