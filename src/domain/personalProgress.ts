import { testTrend } from '@/domain/analytics'
import { comparableDevice, comparableResults, directionOf } from '@/domain/change'
import { resultDay, shiftDay } from '@/domain/diary'
import { isUndefinedMeasure } from '@/domain/evaluation'
import { judgedBetween } from '@/domain/performanceAssessment'
import { incomparableReason } from '@/domain/protocolMatch'
import { rateResult, type Rating } from '@/domain/rating'
import type { RatingContext } from '@/domain/referenceSelection'
import { dueTests, suggestedIntervalDays, type ReminderSettings } from '@/domain/reminders'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Persönliche Leistungsentwicklung eines Tests in einem Zeitraum.
 *
 * Diese Datei URTEILT NICHT SELBST: welche Messungen vergleichbar sind und ob
 * eine Veränderung mehr ist als Schwankung, sagt `change.ts` (über
 * `judgedBetween`), das Tempo kommt aus der Geraden von `testTrend`, die
 * Einordnung aus `rateResult`, der Termin aus `reminders.ts`.
 *
 * DER ZEITRAUM IST EIN ANSICHTSFILTER. Er wählt Ausgangswert und jüngsten
 * Wert; die eigene Schwankung wird weiter aus allen Messungen vor dem
 * jüngsten Wert geschätzt. 30, 90, 180 oder 365 Tage sind keine Empfehlung,
 * wann wieder zu messen ist.
 */

export type ProgressRange = '30' | '90' | '180' | '365' | 'all' | 'custom'
export const PROGRESS_RANGES: ProgressRange[] = ['30', '90', '180', '365', 'all', 'custom']

/** Kalendertage, beide eingeschlossen; null = offen. */
export interface ProgressWindow {
  from: string | null
  to: string | null
}

/**
 * Die Tage eines Zeitraums. «30 Tage» sind 30 Kalendertage, heute
 * eingeschlossen. Eigener Zeitraum: leer heisst offen; null, wenn der Anfang
 * nach dem Ende liegt.
 */
export function windowOf(range: ProgressRange, today: string, custom: { from: string; to: string } = { from: '', to: '' }): ProgressWindow | null {
  if (range === 'all') return { from: null, to: null }
  // Feste Zeiträume enden heute: eine vordatierte Messung liegt nicht in den «letzten n Tagen».
  if (range !== 'custom') return { from: shiftDay(today, 1 - Number(range)), to: today }
  if (custom.from && custom.to && custom.from > custom.to) return null
  return { from: custom.from || null, to: custom.to || null }
}

export const inWindow = (r: Pick<StoredResult, 'performedAt'>, { from, to }: ProgressWindow): boolean => {
  const day = resultDay(r.performedAt)
  return (from == null || day >= from) && (to == null || day <= to)
}

export interface ProgressRate {
  /**
   * Bezug des Tempos: 30 Tage, sobald die Messungen mindestens so weit
   * auseinanderliegen, sonst 7. So wird nie über den gemessenen Zeitraum
   * hinaus gerechnet.
   */
  perDays: 7 | 30
  /** In der Einheit des Tests, Vorzeichen wie gemessen. */
  amount: number
  /** Erst mehr als das ist eine klare Richtung; null, solange die Reihe dafür zu kurz ist. */
  limit: number | null
  direction: 'better' | 'worse' | 'unclear' | 'provisional'
  points: number
  /** So viele Kalendertage liegen zwischen erster und letzter Messung der Geraden. */
  spanDays: number
}

export interface NextMeasurement {
  dueOn: string
  intervalDays: number
  /** 0 = heute fällig, positiv = seit so vielen Tagen. */
  overdueDays: number
  /** Selbst gesetzt oder Vorgabe der App. */
  basis: 'own' | 'preset'
  /** Abstand aus dem eigenen Verlauf, nur als Vorschlag; null, wenn es keinen anderen gibt. */
  suggestion: number | null
}

export interface PersonalProgress {
  /** Vergleichbare Messungen im Zeitraum, in zeitlicher Folge. */
  shown: StoredResult[]
  /** Dasselbe über alle Zeit. */
  comparable: StoredResult[]
  /** An so vielen verschiedenen Tagen gemessen. */
  days: number
  baseline: StoredResult | null
  current: StoredResult | null
  /** Beste Messung im Zeitraum; bei Gleichstand die erste. */
  best: StoredResult | null
  /** Beste Messung überhaupt, wenn sie ausserhalb liegt und besser ist. */
  bestEver: StoredResult | null
  /** Jüngster Wert gegen Ausgangswert, mit Urteil und Grenze; null unter zwei Messungen. */
  change: ReturnType<typeof judgedBetween> | null
  /** Der Test legt nicht fest, was der Wert zählt: keine Veränderung, kein Tempo, kein Bestwert. */
  undefinedMeasure: boolean
  rate: ProgressRate | null
  /** Einordnung des jüngsten Werts; ohne belegte Referenz steht in `gap`, warum. */
  rating: Rating | null
  /** Hängt an der jüngsten Messung überhaupt, nicht am Zeitraum. */
  next: NextMeasurement | null
}

const RATE_LONG = 30
const RATE_SHORT = 7

function rateOf(shown: StoredResult[], testSlug: string): ProgressRate | null {
  const trend = testTrend(shown, testSlug)
  if (trend.changePerDay == null || trend.firstPerformedAt == null || trend.lastPerformedAt == null) return null
  const span = (Date.parse(resultDay(trend.lastPerformedAt)) - Date.parse(resultDay(trend.firstPerformedAt))) / 86_400_000
  if (span < RATE_SHORT) return null
  const perDays = span >= RATE_LONG ? RATE_LONG : RATE_SHORT
  return {
    perDays,
    amount: trend.changePerDay * perDays,
    limit: trend.detectablePerDay == null ? null : trend.detectablePerDay * perDays,
    direction: ({ improving: 'better', declining: 'worse', stable: 'unclear', unclear: 'provisional', insufficient: 'provisional' } as const)[trend.label],
    points: trend.points,
    spanDays: span,
  }
}

/**
 * Wann wieder messen? Derselbe Termin wie in Erinnerungen, Kalender und Push
 * (`dueTests` mit den echten Einstellungen). Der übliche Abstand der eigenen
 * Messreihe ändert ihn nicht, er steht nur als Vorschlag daneben. Keine der
 * Zahlen stammt aus einer Studie; die Oberfläche nennt die Herkunft.
 */
export function nextMeasurement(results: StoredResult[], testSlug: string, settings: ReminderSettings, asOf: Date): NextMeasurement | null {
  const due = dueTests(results, settings, asOf).find((d) => d.slug === testSlug)
  if (!due) return null
  const suggestion = suggestedIntervalDays(results, testSlug)
  return {
    dueOn: due.dueOn,
    intervalDays: due.intervalDays,
    overdueDays: due.overdueDays,
    basis: settings.reminderIntervalDays[testSlug] != null ? 'own' : 'preset',
    suggestion: suggestion === due.intervalDays ? null : suggestion,
  }
}

export function personalProgress(
  results: StoredResult[],
  testSlug: string,
  window: ProgressWindow,
  { context, settings, asOf }: { context: RatingContext; settings: ReminderSettings; asOf: Date },
): PersonalProgress {
  // Gerätegebundene Tests: nur die Messungen auf dem Gerät der jüngsten (change.ts).
  const comparable = comparableResults(results, testSlug, comparableDevice(results, testSlug))
  const shown = comparable.filter((r) => inWindow(r, window))
  const current = shown.at(-1) ?? null
  const undefinedMeasure = current != null && isUndefinedMeasure(current)
  const lower = directionOf(testSlug) === 'lower_is_better'
  const beats = (a: StoredResult, b: StoredResult) => (lower ? (a.score as number) < (b.score as number) : (a.score as number) > (b.score as number))
  const bestOf = (list: StoredResult[]) => {
    const usable = list.filter((r) => incomparableReason(r) == null)
    return undefinedMeasure || usable.length === 0 ? null : usable.reduce((a, b) => (beats(b, a) ? b : a))
  }
  const best = bestOf(shown)
  const ever = bestOf(comparable)

  return {
    shown,
    comparable,
    days: new Set(shown.map((r) => resultDay(r.performedAt))).size,
    baseline: shown[0] ?? null,
    current,
    best,
    bestEver: best && ever && beats(ever, best) ? ever : null,
    change: current && shown.length >= 2 && !undefinedMeasure ? judgedBetween(results, current, [shown[0]], context) : null,
    undefinedMeasure,
    rate: undefinedMeasure ? null : rateOf(shown, testSlug),
    rating: current ? rateResult(current, context) : null,
    next: nextMeasurement(results, testSlug, settings, asOf),
  }
}
