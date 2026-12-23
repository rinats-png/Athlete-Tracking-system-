import type { PlanWeek } from '@/domain/libraryTypes'

/**
 * Was ein Bibliotheksplan je Woche wirklich verlangt, gerechnet aus den
 * Einheiten: Grundlage für den Vergleich mit dem, was sein Text verspricht.
 * Nur Zählen, keine Bewertung.
 */

const DAY = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export interface PlanItemAt {
  week: number
  /** Tag im Plan, 0 = Montag der Woche 1. */
  day: number
  item: PlanWeek['sessions'][number]['items'][number]
}

export const planItems = (weeks: PlanWeek[]): PlanItemAt[] =>
  weeks.flatMap((w) => w.sessions.flatMap((s) => s.items.map((item) => ({ week: w.week, day: (w.week - 1) * 7 + DAY.indexOf(s.day), item }))))

/** Höchste genannte Last in Prozent des 1RM («65–70 % 1RM» → 70); ohne Angabe null. */
export function percent1Rm(intensity: string | null | undefined): number | null {
  const found = /(\d+(?:[.,]\d+)?)\s*%\s*1RM/.exec(intensity ?? '')
  return found ? Number(found[1].replace(',', '.')) : null
}

const exercisesOf = (weeks: PlanWeek[], week: number) => planItems(weeks).filter((x) => x.week === week).flatMap((x) => (x.item.kind === 'exercise' ? [x.item] : []))

export const setsInWeek = (weeks: PlanWeek[], week: number) => exercisesOf(weeks, week).reduce((n, e) => n + (e.sets ?? 0), 0)

export const repsInWeek = (weeks: PlanWeek[], week: number, exerciseIds: string[]) =>
  exercisesOf(weeks, week).filter((e) => exerciseIds.includes(e.exercise_id)).reduce((n, e) => n + (e.sets ?? 0) * (parseInt(String(e.reps), 10) || 0), 0)

/** Tage zwischen der letzten Einheit mit mindestens `minPercent` und dem Ereignistag. */
export function daysSinceHeavy(weeks: PlanWeek[], exerciseId: string, minPercent: number, eventDay: number): number | null {
  const days = planItems(weeks).flatMap((x) => (x.item.kind === 'exercise' && x.item.exercise_id === exerciseId && x.day < eventDay && (percent1Rm(x.item.intensity) ?? 0) >= minPercent ? [x.day] : []))
  return days.length ? eventDay - Math.max(...days) : null
}

/** Höchstes RPE einer Woche aus Übungen und aus Zonenangaben wie «RPE 7–8». */
export function maxRpeInWeek(weeks: PlanWeek[], week: number): number {
  return Math.max(0, ...planItems(weeks).filter((x) => x.week === week).flatMap(({ item }) => {
    if (item.kind === 'exercise') return item.rpe != null ? [item.rpe] : []
    const found = /RPE\s*(\d+)(?:\s*[–-]\s*(\d+))?/.exec(item.zone ?? '')
    return found ? [Number(found[2] ?? found[1])] : []
  }))
}

/** Summe der Intervalle «6 × 800 m» bzw. «3 × 6 min» einer Woche, je Einheit. */
export function intervalsInWeek(weeks: PlanWeek[], week: number, unit: 'm' | 'min'): number {
  const pattern = new RegExp(`(\\d+)\\s*×\\s*(\\d+)\\s*${unit}(?![a-z])`)
  return planItems(weeks).filter((x) => x.week === week).reduce((n, { item }) => {
    const found = item.kind === 'conditioning' ? pattern.exec(item.description) : null
    return found ? n + Number(found[1]) * Number(found[2]) : n
  }, 0)
}
