import { dueTests, type ReminderSettings } from '@/domain/reminders'
import type { StoredAssessment, StoredResult, StoredTestDay } from '@/lib/store/localStore'

/**
 * Anlässe im Plankalender: was neben den Trainingseinheiten ansteht.
 *
 * Vier Arten — der Wettkampf aus dem Profil, geplante Testtage und
 * Diagnostiktermine, und fällige Nachmessungen. Nichts davon wird erfunden:
 * jeder Anlass stammt aus etwas, das der Mensch selbst angelegt hat (ein
 * Datum, einen Termin) oder aus dem Wiederholungsabstand, den er für seine
 * Tests eingestellt hat (`reminders.ts`). Fällige Nachmessungen erscheinen
 * nur, wenn Erinnerungen an sind.
 *
 * Überfällige Nachmessungen stehen gesammelt auf dem heutigen Tag, nicht auf
 * dem Tag, der längst vorbei ist: dort könnte man sie nicht mehr anfassen.
 */

export type CalendarEventKind = 'competition' | 'test_day' | 'assessment' | 'retest' | 'benchmark_retest' | 'pathway_retest'

export interface CalendarEvent {
  kind: CalendarEventKind
  /** YYYY-MM-DD */
  date: string
  /** Kennung des verwiesenen Datensatzes; bei `retest` und `competition` leer. */
  ref: string | null
  /** Titel oder Name, wenn der Mensch einen vergeben hat. */
  label: string | null
  /** Bei `retest`: wie viele Tests fällig sind. */
  count: number
  /** Bei `retest`: schon überfällig. */
  overdue: boolean
}

export interface CalendarEventSources {
  competition: { name: string; on: string } | null
  testDays: Pick<StoredTestDay, 'id' | 'title' | 'plannedOn'>[]
  assessments: Pick<StoredAssessment, 'id' | 'title' | 'performedOn' | 'status' | 'nextAssessmentOn' | 'completedAt'>[]
  results: StoredResult[]
  settings: ReminderSettings
  benchmarkRetests?: { id: string; date: string; title: string }[]
  pathwayRetests?: { id: string; date: string; title: string }[]
}

const eventOf = (e: Partial<CalendarEvent> & Pick<CalendarEvent, 'kind' | 'date'>): CalendarEvent => ({
  ref: null,
  label: null,
  count: 1,
  overdue: false,
  ...e,
})

/**
 * Alle Anlässe zwischen `from` und `to` (beide inklusive), nach Tag gruppiert.
 * Der Wettkampftermin des Blocks (`block.eventDay`) wird vom Kalender selbst
 * gezeigt; hier steht nur der aus dem Profil, und nur wenn er davon abweicht.
 */
export function calendarEvents(src: CalendarEventSources, from: string, to: string, today: string, blockEventDay: string | null = null): Map<string, CalendarEvent[]> {
  const all: CalendarEvent[] = []

  if (src.competition && src.competition.on !== blockEventDay) {
    all.push(eventOf({ kind: 'competition', date: src.competition.on, label: src.competition.name || null }))
  }
  for (const item of src.benchmarkRetests ?? []) {
    all.push(eventOf({ kind: 'benchmark_retest', date: item.date, ref: item.id, label: item.title }))
  }
  for (const item of src.pathwayRetests ?? []) {
    all.push(eventOf({ kind: 'pathway_retest', date: item.date, ref: item.id, label: item.title }))
  }
  for (const d of src.testDays) all.push(eventOf({ kind: 'test_day', date: d.plannedOn, ref: d.id, label: d.title || null }))

  // Termine, die noch nicht abgeschlossen sind, und der bei einem abgeschlossenen
  // Termin selbst gesetzte nächste Termin (der jüngste je Termin zählt).
  const open = src.assessments.filter((a) => a.status === 'planned' || a.status === 'in_progress')
  for (const a of open) all.push(eventOf({ kind: 'assessment', date: a.performedOn, ref: a.id, label: a.title }))
  const lastDone = [...src.assessments].filter((a) => a.status === 'completed').sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))[0]
  if (lastDone?.nextAssessmentOn && !open.some((a) => a.performedOn === lastDone.nextAssessmentOn)) {
    all.push(eventOf({ kind: 'assessment', date: lastDone.nextAssessmentOn, ref: lastDone.id, label: null }))
  }

  if (src.settings.remindersEnabled) {
    const byDay = new Map<string, { n: number; overdue: boolean }>()
    for (const due of dueTests(src.results, src.settings, new Date(`${today}T12:00:00Z`))) {
      const overdue = due.dueOn < today
      const day = overdue ? today : due.dueOn
      const cur = byDay.get(day) ?? { n: 0, overdue: false }
      byDay.set(day, { n: cur.n + 1, overdue: cur.overdue || overdue })
    }
    for (const [date, v] of byDay) all.push(eventOf({ kind: 'retest', date, count: v.n, overdue: v.overdue }))
  }

  const out = new Map<string, CalendarEvent[]>()
  for (const e of all) {
    if (e.date < from || e.date > to) continue
    out.set(e.date, [...(out.get(e.date) ?? []), e])
  }
  return out
}
