import type { StoredDiaryEntry } from '@/lib/store/localStore'
import { window, dayLoad, documentedDays, isRpeMissing, loadDiary, closedEnd, fullLoadMean, rollingMean, shiftDay } from './diary'

/** Teil von `diary.ts`, den der Start nicht braucht. Von dort weitergereicht. */

/** Summe der Tageslasten über die letzten `days` Tage. */
export function loadSum(entries: StoredDiaryEntry[], endDay: string, days = 7): number {
  return window(entries, endDay, days).reduce((sum, { entry }) => sum + (entry ? dayLoad(entry) : 0), 0)
}

/**
 * Lastsumme eines Fensters mit dem, was ihr fehlt. `load` ist null, wenn nichts
 * Bewertetes eine 0 trüge: kein belegter Tag, oder nur Einheiten ohne RPE neben
 * Nullen. `unrated` zählt die Einheiten, die nicht in der Summe stehen.
 */
export function windowLoad(entries: StoredDiaryEntry[], endDay: string, days = 7, busy?: ReadonlySet<string>): { load: number | null; unrated: number; known: number } {
  const unrated = window(entries, endDay, days).reduce((n, { entry }) => n + (entry?.sessions.filter(isRpeMissing).length ?? 0), 0)
  const known = documentedDays(entries, endDay, days, busy)
  const sum = loadSum(entries, endDay, days)
  return { load: sum === 0 && (unrated > 0 || known === 0) ? null : sum, unrated, known }
}

/** Alle belegten Ruhetage: ausdrücklich erklärt und ohne Training (`loadDiary`). */
export function documentedRestDays(entries: StoredDiaryEntry[], busy?: ReadonlySet<string>): Set<string> {
  return new Set(loadDiary(entries, busy).flatMap((e) => (e.sessions.length === 0 ? [e.day] : [])))
}

/**
 * Belastungsverhältnis: 7-Tage-Mittel zu 28-Tage-Mittel der Tageslast.
 *
 * Bewusst nur als Zahl, ohne «Korridor». Die Literatur zum acute:chronic
 * workload ratio ist umstritten; als Vorhersage von Verletzungen taugt er
 * nicht. Als Beschreibung — «diese Woche war das 1,4-fache deiner letzten
 * vier» — ist er ehrlich und nützlich. Gerechnet wird nur, wenn alle 28 Tage
 * bis zum letzten abgeschlossenen Tag bekannt sind (`closedEnd`,
 * `knownDayLoad`): ein Ruhetag zählt nur, wenn er erklärt ist.
 */
export const CHRONIC_DAYS = 28

export const ACUTE_DAYS = 7

export function acuteChronic(all: StoredDiaryEntry[], endDay: string, busy?: ReadonlySet<string>): number | null {
  const entries = loadDiary(all, busy)
  const end = closedEnd(entries, endDay)
  const chronic = fullLoadMean(entries, end, CHRONIC_DAYS)
  if (chronic == null || chronic <= 0) return null
  return fullLoadMean(entries, end, ACUTE_DAYS)! / chronic
}

/**
 * Gewichtstrend: Mittel der letzten sieben Tage gegen das Mittel der sieben
 * davor, in kg. Tagesgewichte schwanken um ein bis zwei Kilo durch Wasser
 * und Glykogen — deshalb Mittel gegen Mittel, nie Tag gegen Tag. Null,
 * solange nicht in beiden Fenstern mindestens drei Wägungen liegen.
 */
export const TREND_MIN_POINTS = 3

export function weightTrend(entries: StoredDiaryEntry[], endDay: string): number | null {
  const recent = rollingMean(entries, 'weightKg', endDay, 7)
  const before = rollingMean(entries, 'weightKg', shiftDay(endDay, -7), 7)
  if (recent.n < TREND_MIN_POINTS || before.n < TREND_MIN_POINTS) return null
  if (recent.mean == null || before.mean == null) return null
  return recent.mean - before.mean
}
