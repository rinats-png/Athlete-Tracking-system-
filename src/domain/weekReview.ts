import type { RatingContext } from '@/domain/referenceSelection'
import { judgedChange } from '@/domain/performanceAssessment'
import { checkinsOf } from '@/domain/checkin'
import { type ChangeReport } from '@/domain/change'
import { busyDays, fullLoadMean, knownDayLoad, loadDiary, loadSum, localDay, window as diaryWindow } from '@/domain/diary'
import { overdueTests, type DueTest, type ReminderSettings } from '@/domain/reminders'
import type { StoredDiaryEntry, StoredResult } from '@/lib/store/localStore'

/**
 * Der Wochenrückblick (Produktdoktrin §19): was in den letzten sieben Tagen
 * war, in fünf Zeilen. Nur Beschreibung: keine Streaks, keine Abzeichen, kein
 * «gut gemacht». Die Belastung steht neben dem Mittel der vier Wochen davor,
 * ohne Korridor und ohne Wertung (siehe `diary.acuteChronic`).
 */

export interface WeekReview {
  /** Erster und letzter Tag des Fensters (sieben Tage bis heute). */
  from: string
  to: string
  load: { week: number; previousWeeklyMean: number | null }
  checkinDays: number
  results: number
  /** Die größte belegte Verbesserung unter den letzten Messungen dieses Fensters (über der Messschwankung). */
  win: { slug: string; report: ChangeReport } | null
  /** Tests dieses Fensters, je die letzte Messung: besser, schlechter, beurteilt. */
  counts: { better: number; worse: number; count: number }
  overdue: DueTest[]
}

const DAY = 86_400_000
/** Ortstag des Geräts, nicht der UTC-Tag (R11.5). */
const dayOf = (d: Date) => localDay(d)

const shift = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)

export function weekReview(
  input: {
    diary: StoredDiaryEntry[]
    results: StoredResult[]
    reminders: ReminderSettings
    activities?: readonly { day: string }[]
    workouts?: readonly { day: string }[]
    context?: RatingContext
  },
  asOf: Date = new Date(),
): WeekReview {
  const to = dayOf(asOf)
  const from = shift(to, -6)
  const week = loadSum(input.diary, to, 7)
  // Mittel nur, wenn die vier Wochen davor ganz bekannt sind und in diesem Fenster
  // höchstens der noch offene heutige Tag fehlt — ein fehlender Tag ist nicht 0.
  const trusted = loadDiary(input.diary, busyDays(input.activities, input.workouts))
  const weekKnown = diaryWindow(trusted, to, 7).every((d) => d.day === to || knownDayLoad(d.entry) != null)
  const priorMean = weekKnown ? fullLoadMean(trusted, shift(from, -1), 28) : null
  const previousWeeklyMean = priorMean == null ? null : Math.round(priorMean * 70) / 10

  const inWindow = input.results.filter((r) => r.score != null && localDay(new Date(r.performedAt)) >= from && localDay(new Date(r.performedAt)) <= to)
  const latest = [...new Map([...inWindow].sort((a, b) => a.performedAt.localeCompare(b.performedAt)).map((r) => [r.testSlug, r])).values()]
  const judged = latest.map((r) => ({ slug: r.testSlug, report: judgedChange(input.results, r, input.context) }))
  const of = (verdict: string) => judged.filter((c) => c.report.verdict === verdict).length
  const wins = judged
    .filter((c) => c.report.verdict === 'better')
    .sort((a, b) => (b.report.changePercent ?? 0) - (a.report.changePercent ?? 0))

  return {
    from,
    to,
    load: { week, previousWeeklyMean },
    checkinDays: new Set(checkinsOf(input.diary).filter((c) => c.day >= from && c.day <= to).map((c) => c.day)).size,
    results: inWindow.length,
    win: wins[0] ?? null,
    counts: { better: of('better'), worse: of('worse'), count: of('better') + of('worse') + of('within_noise') },
    overdue: overdueTests(input.results, input.reminders, asOf),
  }
}
