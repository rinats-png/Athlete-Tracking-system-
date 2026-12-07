import { getTest } from '@/data/testCatalog'
import type { StoredResult } from '@/lib/store/localStore'
import { sameDevice } from '@/domain/reactionTime'

/**
 * Ist eine Veränderung echt — oder Rauschen?
 *
 * DAS PROBLEM, DAS DIESE DATEI LÖST: «+8 % gegenüber deinem letzten Test»
 * klingt nach Fortschritt. Wenn derselbe Athlet denselben Test an zwei Tagen
 * ohne jedes Training wiederholt, unterscheiden sich die Werte trotzdem — je
 * nach Test um 2 bis 8 %. Eine App, die jede Abweichung als Entwicklung
 * ausgibt, behauptet Fortschritt, wo Messrauschen ist, und lässt einen echten
 * Rückschritt in derselben Sprache erscheinen wie einen guten Tag.
 *
 * WIE HIER GERECHNET WIRD: nicht mit Literaturwerten, sondern mit der
 * Streuung, die dieser Athlet in diesem Test tatsächlich zeigt. Aus den
 * aufeinanderfolgenden Messungen wird die typische Abweichung von Messung zu
 * Messung bestimmt (die Streuung der Differenzen aufeinanderfolgender Werte,
 * geteilt durch √2 — der übliche Weg zum «typical error» aus
 * Wiederholungsmessungen).
 *
 * Bedeutsam ist eine Veränderung erst über {@link DETECTION_FACTOR} mal
 * dieser Abweichung. Der Faktor ist nicht gegriffen: die Differenz ZWEIER
 * Messungen streut um √2 mal so stark wie eine einzelne, und 1,96 Streuungen
 * decken das übliche 95-Prozent-Band ab — 1,96 · √2 ≈ 2,77. Mit einer
 * einfachen Streuung als Schwelle würde etwa jede dritte reine
 * Tagesschwankung als «Fortschritt» durchgehen.
 *
 * WAS HIER NICHT PASSIERT: keine Signifikanzaussage, kein Vertrauensbereich,
 * keine Behauptung über die Ursache. Die Datei sagt nur: «grösser als deine
 * eigene Streuung» oder «im Bereich deiner Streuung». Unter
 * {@link MIN_POINTS_FOR_ERROR} Messungen sagt sie gar nichts — mit zwei
 * Werten gibt es keine Streuung, nur eine Differenz.
 */

/** Ab so vielen Messungen desselben Tests lässt sich eine Streuung schätzen. */
export const MIN_POINTS_FOR_ERROR = 4

/**
 * Vielfaches der typischen Abweichung, ab dem eine Veränderung als
 * nachweisbar gilt: 1,96 · √2. Siehe die Erklärung oben.
 */
export const DETECTION_FACTOR = 1.96 * Math.SQRT2

export type ChangeVerdict =
  /** Grösser als die eigene Streuung, in die bessere Richtung. */
  | 'better'
  /** Grösser als die eigene Streuung, in die schlechtere Richtung. */
  | 'worse'
  /** Innerhalb der eigenen Streuung — kein belegter Unterschied. */
  | 'within_noise'
  /** Zu wenige Messungen, um die Streuung zu kennen. */
  | 'unknown_error'
  /** Es gibt keine Vormessung. */
  | 'first'

export interface ChangeReport {
  verdict: ChangeVerdict
  /** Änderung in Prozent, richtungsbereinigt: positiv heisst besser. */
  changePercent: number | null
  /** Die typische Abweichung dieses Athleten in diesem Test, in Prozent. */
  typicalErrorPercent: number | null
  /** Ab dieser Änderung in Prozent gilt sie als nachweisbar. */
  detectablePercent: number | null
  /** Auf wie vielen Messungen die Schätzung beruht. */
  points: number
  daysSincePrevious: number | null
  previous: StoredResult | null
  incompatibility: 'missing_device' | 'different_device' | 'different_conditions' | null
}

/** Das Urteil über eine Veränderung, ohne «erste Messung». */
export type ChangeJudgement = Exclude<ChangeVerdict, 'first'>

/**
 * DAS EINE URTEIL über eine Veränderung — besser, schlechter, im Rauschen
 * oder unklar. Jede Stelle der App, die «besser» oder «schlechter» sagt,
 * kommt hierher: der einzelne Vergleich (`changeReport`), der Verlauf über
 * mehrere Messungen (`testTrend` in analytics.ts) und der Trainernachweis
 * (`coachProof.ts`). Eine zweite Schwelle irgendwo anders hiesse, dass
 * derselbe Wert an zwei Stellen verschieden beurteilt wird.
 *
 * Ohne bekannte Streuung gibt es kein Urteil (`unknown_error`) — auch keine
 * feste Ersatzschwelle: ein erfundenes Band wäre genau die Behauptung, die
 * diese Datei verhindern soll.
 */
export function judgeChange(
  changePercent: number,
  typicalError: number | null,
): { verdict: ChangeJudgement; detectablePercent: number | null } {
  if (typicalError == null) return { verdict: 'unknown_error', detectablePercent: null }
  const threshold = typicalError * DETECTION_FACTOR
  const verdict: ChangeJudgement =
    Math.abs(changePercent) <= threshold ? 'within_noise' : changePercent > 0 ? 'better' : 'worse'
  return { verdict, detectablePercent: Math.round(threshold * 10) / 10 }
}

const empty = (verdict: ChangeVerdict, points: number, incompatibility: ChangeReport['incompatibility'] = null): ChangeReport => ({
  verdict,
  changePercent: null,
  typicalErrorPercent: null,
  detectablePercent: null,
  points,
  daysSincePrevious: null,
  previous: null,
  incompatibility,
})

/**
 * Typische Abweichung von Messung zu Messung, in Prozent.
 *
 * Gerechnet über die prozentualen Differenzen aufeinanderfolgender Messungen.
 * Der Faktor √2 fällt heraus, weil jede Differenz die Streuung zweier
 * Messungen enthält, gesucht ist aber die einer einzelnen.
 *
 * Die Schätzung enthält zwangsläufig auch echte Veränderung — wer zwischen
 * den Messungen besser wird, erhöht sie. Sie ist damit eher zu gross als zu
 * klein, und das ist die richtige Richtung: lieber eine Veränderung zu
 * vorsichtig als eine erfundene.
 */
export function typicalErrorPercent(results: StoredResult[], testSlug: string, device?: string | null): number | null {
  return typicalErrorOfSeries(comparableResults(results, testSlug, device).filter((r) => r.score !== 0).map((r) => r.score as number))
}

/** Geräteangabe einer Messung (`context.equipment`), leer = null. */
export const deviceOf = (r: StoredResult): string | null => {
  const d = (r.context?.equipment ?? '').trim()
  return d === '' ? null : d
}

/** Altimporte können dieselbe UTC-Zeit mit einer anderen Zeitzone notieren. */
export function compareResultChronology(a: StoredResult, b: StoredResult): number {
  return Date.parse(a.performedAt) - Date.parse(b.performedAt)
    || Date.parse(a.createdAt) - Date.parse(b.createdAt)
    || a.id.localeCompare(b.id)
}

/**
 * Das Gerät, auf das sich Vergleich und Messfehler eines gerätegebundenen
 * Tests (`deviceBound: 'critical'`, z. B. Reaktionszeit am Bildschirm)
 * beziehen: das der neuesten Messung. Fehlt die Angabe bei einem
 * gerätegebundenen Test, steht noch keine Vergleichsreihe zur Verfügung.
 */
export function comparableDevice(results: StoredResult[], testSlug: string): string | null {
  if (getTest(testSlug)?.deviceBound !== 'critical') return null
  let best: StoredResult | null = null
  for (const r of results) {
    if (r.testSlug !== testSlug || r.score == null) continue
    if (!best || compareResultChronology(r, best) > 0) best = r
  }
  return best ? deviceOf(best) : null
}

/**
 * Die Messungen eines Tests, die miteinander verglichen werden dürfen, in
 * zeitlicher Folge (nur mit Wert). Für gerätegebundene Tests nur die auf
 * einem Gerät — sonst stünde der Unterschied zweier Telefone als
 * «schneller» oder «langsamer» da (Regel 7), und der Messfehler enthielte
 * den Geräteunterschied.
 *
 * `device`: weggelassen = {@link comparableDevice}. Bei gerätegebundenen
 * Tests ist eine Geräteangabe Voraussetzung für einen Vergleich. Ein Anker
 * bindet die Bedingungen an eine gezielt betrachtete Messung.
 */
export function comparableResults(results: StoredResult[], testSlug: string, device?: string | null, anchor?: StoredResult): StoredResult[] {
  const on = device === undefined ? (anchor ? deviceOf(anchor) : comparableDevice(results, testSlug)) : (device ?? '').trim() || null
  const split = getTest(testSlug)?.deviceBound === 'critical'
  if (split && on == null) return []
  const series = results
    .filter((r) => r.testSlug === testSlug && r.score != null && (!split || sameDevice(r.context?.equipment, on)))
    .sort(compareResultChronology)
  const latest = anchor ?? series[series.length - 1]
  return latest ? series.filter((r) => measurementsComparable(latest, r)) : series
}

export function measurementsComparable(a: StoredResult, b: StoredResult): boolean {
  if (a.testSlug !== b.testSlug) return false
  if (getTest(a.testSlug)?.deviceBound === 'critical' && !sameDevice(deviceOf(a), deviceOf(b))) return false
  return compatibleLabel(a.protocol?.version, b.protocol?.version)
    && compatibleLabel(a.protocol?.method, b.protocol?.method)
    && compatibleLabel(a.context?.surface, b.context?.surface)
}

function compatibleLabel(a: string | null | undefined, b: string | null | undefined): boolean {
  return (!a?.trim() && !b?.trim()) || sameDevice(a, b)
}

/**
 * Dieselbe Rechnung für eine beliebige Messreihe in zeitlicher Folge (z. B.
 * der beste geschätzte 1RM je Einheit im Training). Unter
 * {@link MIN_POINTS_FOR_ERROR} Werten: null.
 */
export function typicalErrorOfSeries(values: number[]): number | null {
  const series = values.filter((v) => Number.isFinite(v) && v !== 0)
  if (series.length < MIN_POINTS_FOR_ERROR) return null

  const diffs: number[] = []
  for (let i = 1; i < series.length; i++) {
    const from = series[i - 1]
    const to = series[i]
    diffs.push(((to - from) / Math.abs(from)) * 100)
  }
  const mean = diffs.reduce((sum, d) => sum + d, 0) / diffs.length
  const variance = diffs.reduce((sum, d) => sum + (d - mean) ** 2, 0) / (diffs.length - 1)
  const sd = Math.sqrt(variance)
  const typical = sd / Math.SQRT2
  return Number.isFinite(typical) ? Math.round(typical * 100) / 100 : null
}

/** Wiederholte Auffälligkeit nach der etablierten Hinweisregel. */
export function repeatedDecline(series: StoredResult[], lowerIsBetter: boolean) {
  if (series.length < MIN_POINTS_FOR_ERROR + 2) return null
  const recent = series.slice(-2)
  const before = series.slice(0, -2).map((r) => r.score as number)
  const typical = typicalErrorOfSeries(before)
  if (typical == null) return null
  const detectable = typical * DETECTION_FACTOR
  const reference = [...before].sort((a, b) => a - b)[Math.floor(before.length / 2)]
  if (!reference) return null
  const drops = recent.map((r) => (((r.score as number) - reference) / Math.abs(reference)) * (lowerIsBetter ? 100 : -100))
  if (!drops.every((drop) => drop > detectable)) return null
  return { recent, changePercent: -Math.round(Math.max(...drops) * 10) / 10, detectablePercent: Math.round(detectable * 10) / 10 }
}

/**
 * Die Einordnung einer einzelnen Messung gegenüber der Messung davor.
 *
 * `result` muss aus `results` stammen; verglichen wird mit der letzten
 * Messung desselben Tests, die davor liegt.
 */
export function changeReport(results: StoredResult[], result: StoredResult, reference: 'previous' | 'baseline' = 'previous'): ChangeReport {
  const test = getTest(result.testSlug)
  const performedAt = Date.parse(result.performedAt)
  const history = [...results.filter((r) => r.id !== result.id && Date.parse(r.performedAt) < performedAt), result]
  const series = comparableResults(history, result.testSlug, deviceOf(result), result)
  if (!test || result.score == null) return empty('unknown_error', series.length)
  if (test.deviceBound === 'critical' && deviceOf(result) == null) return empty('first', 0, 'missing_device')

  const prior = series.filter((r) => r.id !== result.id)
  const previous = reference === 'baseline' ? prior[0] : prior[prior.length - 1]
  if (!previous || previous.score == null || previous.score === 0) {
    const older = history.filter((r) => r.id !== result.id && r.testSlug === result.testSlug && r.score != null)
    if (older.length === 0 || previous) return empty('first', series.length)
    if (test.deviceBound === 'critical' && !older.some((r) => sameDevice(deviceOf(r), deviceOf(result)))) {
      return empty('first', series.length, older.some((r) => deviceOf(r) != null) ? 'different_device' : 'missing_device')
    }
    return empty('first', series.length, 'different_conditions')
  }

  const raw = ((result.score - previous.score) / Math.abs(previous.score)) * 100
  const changePercent =
    Math.round((test.direction === 'lower_is_better' ? -raw : raw) * 10) / 10
  const daysSincePrevious = Math.round(
    (new Date(result.performedAt).getTime() - new Date(previous.performedAt).getTime()) /
      86_400_000,
  )

  const typical = typicalErrorOfSeries(series.map((r) => r.score as number))
  const { verdict, detectablePercent } = judgeChange(changePercent, typical)

  return {
    verdict,
    changePercent,
    typicalErrorPercent: typical,
    detectablePercent,
    points: series.length,
    daysSincePrevious,
    previous,
    incompatibility: null,
  }
}

/**
 * Wie viele Messungen noch fehlen, bis die Streuung geschätzt werden kann.
 * Damit kann die App sagen, was sie braucht, statt nur zu schweigen.
 */
export function missingForError(results: StoredResult[], testSlug: string, device?: string | null): number {
  return Math.max(0, MIN_POINTS_FOR_ERROR - comparableResults(results, testSlug, device).length)
}
