import { getTest } from '@/data/testCatalog'
import { comparableDevice, comparableResults, dailyResults, hasRatioScale, MIN_POINTS_FOR_VERDICT, readingStep, underSameConditions, type JudgedComparison, type HeldChange } from '@/domain/change'
import { studentT975, studentTTwoSided } from '@/domain/studentT'
import type { TrendPoint } from '@/types/domain'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Auswertung über die Zeit.
 *
 * Grundregel dieser Datei: keine Aussage ohne ausgewiesene Grundlage. Jede
 * Kennzahl trägt mit, auf wie vielen Messungen und welchem Zeitraum sie
 * beruht — und liefert lieber „zu wenig Daten“ als eine Zahl, die belastbar
 * aussieht und es nicht ist. Zwei Messpunkte ergeben immer eine perfekte
 * Gerade; ein Trend ist das nicht.
 */

// --- Trend -------------------------------------------------------------------

/**
 * - `improving` / `declining`: die Steigung der Geraden liegt über ihrer
 *   eigenen Unsicherheit (ab fünf Messungen).
 * - `stable`: sie liegt innerhalb — «keine klare Veränderung», nicht «gleich
 *   geblieben».
 * - `unclear`: noch keine Grundlage für ein Urteil; eine vorläufige Richtung
 *   steht in `tendency`.
 * - `insufficient`: zu wenige Messungen für eine Gerade.
 */
export type TrendLabel = 'improving' | 'stable' | 'declining' | 'unclear' | 'insufficient'

/** Vorläufige Richtung einer kurzen Reihe; `mixed`: kein klares Bild. */
export type Tendency = 'better' | 'worse' | 'mixed'

export interface Trend {
  label: TrendLabel
  /**
   * Beschreibung, kein Urteil: `better`/`worse` nur, wenn die Richtung
   * dieselbe bleibt, egal welche einzelne Messung man weglässt. Ohne jede
   * Veränderung zeigen drei Messungen trotzdem in jedem dritten Fall eine
   * Richtung (Simulation), deshalb «vorläufig».
   */
  tendency: Tendency | null
  /** Änderung in Prozent je 30 Tage, richtungsbereinigt (positiv = besser); null ohne Verhältnisskala. */
  percentPer30Days: number | null
  /** Veränderung über den Zeitraum entlang der Geraden, in der Einheit des Tests, wie gemessen. */
  changeOverSpan: number | null
  /** Bestimmtheitsmass der Regression, 0–1. Niedrig = stark streuend. */
  rSquared: number | null
  /** Veränderung entlang der Geraden über den ganzen Zeitraum, richtungsbereinigt. */
  changeOverSpanPercent: number | null
  /** Typischer Abstand einer Messung von der Geraden, in Prozent des Mittels. */
  typicalErrorPercent: number | null
  /** Ab dieser Veränderung über den Zeitraum gilt sie als nachweisbar. */
  detectablePercent: number | null
  /**
   * Wie wahrscheinlich eine so steile Gerade ohne jede Veränderung ist (zweiseitig);
   * null ohne Urteil. Für Übersichten über viele Tests: dort muss die Schwelle
   * mit der Zahl der Tests strenger werden.
   */
  chance: number | null
  points: number
  /** Die Ausgleichsgerade an den Messungen, aus denen sie gerechnet ist: die eine Linie für Diagramm und Urteil. */
  line: TrendPoint[] | null
  spanDays: number
  firstPerformedAt: string | null
  lastPerformedAt: string | null
  /**
   * Gerätegebundener Test: das Gerät, auf dessen Messungen sich Trend und
   * Messfehler beziehen (`comparableDevice`); sonst null.
   */
  device: string | null
}

/** Ab wie vielen Messungen eine Regression überhaupt etwas aussagt. */
export const MIN_TREND_POINTS = 3

const emptyTrend = (points: number): Trend => ({
  label: 'insufficient',
  tendency: null,
  percentPer30Days: null,
  changeOverSpan: null,
  rSquared: null,
  changeOverSpanPercent: null,
  typicalErrorPercent: null,
  detectablePercent: null,
  chance: null,
  points,
  line: null,
  spanDays: 0,
  firstPerformedAt: null,
  lastPerformedAt: null,
  device: null,
})

/**
 * Trend eines Tests über seine Historie.
 *
 * Lineare Regression über die Zeit, nicht „letzter gegen vorletzter Wert“:
 * ein einzelner schlechter Tag würde sonst einen Aufwärtstrend in einen
 * Abwärtstrend verwandeln. Das Bestimmtheitsmass wird mitgeliefert, damit
 * sichtbar bleibt, wie gut die Gerade die Punkte überhaupt beschreibt.
 *
 * DAS URTEIL vergleicht die Steigung mit ihrer eigenen Unsicherheit:
 * t(0,975; n − 2) · s/√Sxx, mit s aus den Abständen der Messungen von der
 * Geraden, und über den Zeitraum mindestens ein Ableseschritt — dieselbe
 * Sicherheit wie beim einzelnen Vergleich (change.ts), Fehlalarm rund 5 %.
 * Bis dahin galt die Schwelle für die Differenz zweier Messungen; sie meldete
 * bei vier Messungen in jedem achten Fall einen Trend, wo keiner war
 * (docs/sprint/OFFEN-AENDERUNGSREGEL.md).
 */
export function testTrend(results: StoredResult[], testSlug: string): Trend {
  const test = getTest(testSlug)
  // Gerätegebundene Tests: nur die Messungen auf einem Gerät (change.ts).
  const device = comparableDevice(results, testSlug)
  // Je Tag eine Messung: dreimal am selben Tag gemessen ist nicht dreimal belegt.
  const all = dailyResults(comparableResults(results, testSlug, device))
  // Reicht die Reihe unter den Bedingungen der jüngsten Messung für ein Urteil, gilt sie allein.
  const same = underSameConditions(all, all.at(-1))
  const series = same.length >= MIN_POINTS_FOR_VERDICT ? same : all

  if (!test || series.length < MIN_TREND_POINTS) return { ...emptyTrend(series.length), device }

  const t0 = new Date(series[0].performedAt).getTime()
  const days = series.map((r) => (new Date(r.performedAt).getTime() - t0) / 86_400_000)
  const values = series.map((r) => r.score as number)

  const spanDays = days[days.length - 1]
  // Alle Messungen am selben Tag: kein Zeitverlauf, also kein Trend.
  if (spanDays <= 0) return { ...emptyTrend(series.length), device }

  const n = days.length
  const meanX = days.reduce((a, b) => a + b, 0) / n
  const meanY = values.reduce((a, b) => a + b, 0) / n
  const sxx = days.reduce((sum, x) => sum + (x - meanX) ** 2, 0)
  const sxy = days.reduce((sum, x, i) => sum + (x - meanX) * (values[i] - meanY), 0)
  if (sxx === 0) return { ...emptyTrend(series.length), device }

  const slopePerDay = sxy / sxx
  const syy = values.reduce((sum, y) => sum + (y - meanY) ** 2, 0)
  const rSquared = syy === 0 ? 1 : Math.max(0, Math.min(1, (sxy * sxy) / (sxx * syy)))

  const lower = test.direction === 'lower_is_better'
  const change = slopePerDay * spanDays
  // Prozent des Mittelwerts, damit Sekunden und Kilogramm vergleichbar werden — nur, wo Prozent etwas bedeuten.
  const relative = meanY > 0 && hasRatioScale(testSlug)
  const percent = (v: number) => (v / meanY) * 100
  const directed = percent(lower ? -change : change)
  const percentPer30Days = relative ? Math.round(((directed * 30) / spanDays) * 100) / 100 : null
  const changeOverSpanPercent = relative ? Math.round(directed * 10) / 10 : null

  // Fünf Messungen an verschiedenen Tagen, ohne Wechsel des Geräts oder der Zahl der Versuche.
  const judgeable = same.length >= MIN_POINTS_FOR_VERDICT
  const residual = judgeable ? Math.sqrt(values.reduce((sum, y, i) => sum + (y - meanY - slopePerDay * (days[i] - meanX)) ** 2, 0) / (n - 2)) : null
  const detectable = residual == null ? null : Math.max((studentT975(n - 2) * residual * spanDays) / Math.sqrt(sxx), readingStep(testSlug) ?? 0)
  const label: TrendLabel =
    detectable == null ? 'unclear' : Math.abs(change) <= detectable * (1 + 1e-9) ? 'stable' : change > 0 !== lower ? 'improving' : 'declining'

  return {
    label,
    tendency: tendencyOf(days, values, lower),
    percentPer30Days,
    changeOverSpan: change,
    rSquared: Math.round(rSquared * 1000) / 1000,
    changeOverSpanPercent,
    typicalErrorPercent: residual == null || !relative ? null : Math.round(percent(residual) * 100) / 100,
    detectablePercent: detectable == null || !relative ? null : Math.round(percent(detectable) * 10) / 10,
    chance: residual == null ? null : change === 0 ? 1 : residual === 0 ? 0 : studentTTwoSided((slopePerDay * Math.sqrt(sxx)) / residual, n - 2),
    points: n,
    line: series.map((r, i) => ({ performedAt: r.performedAt, value: meanY + slopePerDay * (days[i] - meanX) })),
    spanDays: Math.round(spanDays),
    firstPerformedAt: series[0].performedAt,
    lastPerformedAt: series[series.length - 1].performedAt,
    device,
  }
}

/** Richtung der Geraden, wenn sie ohne jede einzelne Messung dieselbe bleibt. */
function tendencyOf(days: number[], values: number[], lower: boolean): Tendency {
  const sign = (skip: number) => {
    const keep = days.map((_, i) => i).filter((i) => i !== skip)
    const mean = (xs: number[]) => keep.reduce((sum, i) => sum + xs[i], 0) / keep.length
    const [mx, my] = [mean(days), mean(values)]
    const sxy = keep.reduce((sum, i) => sum + (days[i] - mx) * (values[i] - my), 0)
    return Math.abs(sxy) < 1e-9 ? 0 : Math.sign(sxy)
  }
  const all = sign(-1)
  if (all === 0 || days.some((_, i) => sign(i) !== all)) return 'mixed'
  return all > 0 !== lower ? 'better' : 'worse'
}

// --- Baseline gegen aktuell --------------------------------------------------

export interface BaselineComparison {
  testSlug: string
  baseline: StoredResult
  current: StoredResult
  /** Richtungsbereinigt: positiv heisst besser geworden. */
  changePercent: number | null
  /** Urteil und Schwelle (change.ts). */
  judged: JudgedComparison
  /** Eine Meldung, die bis zur letzten Messung anhält; keine Aussage über den Anfang. */
  held: HeldChange | null
  daysBetween: number
  /** Gerätegebundener Test: nur Messungen auf diesem Gerät (change.ts); sonst null. */
  device: string | null
}

// --- Terminvergleich ---------------------------------------------------------

export interface AssessmentComparisonRow {
  testSlug: string
  before: StoredResult | null
  after: StoredResult | null
  changePercent: number | null
  /** Nur in einem der beiden Termine gemessen — nicht vergleichbar. */
  onlyIn: 'before' | 'after' | null
  /** Gerätegebundener Test auf zwei verschiedenen Geräten gemessen — nicht vergleichbar. */
  otherDevice: boolean
  /** Unter verschiedenen Protokollen gemessen (Methode, Last, Strecke …) — nicht vergleichbar. */
  otherProtocol: boolean
  /** Urteil und Schwelle (change.ts); null, wenn nicht verglichen wird. */
  judged: JudgedComparison | null
}

/** Ab wann eine Messung als veraltet gilt (Monate). */
export const RECENCY_FULL_DAYS = 90
export const RECENCY_ZERO_DAYS = 540


// --- Ausgewogenheit ----------------------------------------------------------

export interface BalanceReport {
  /** 0–100. 100 = alle belegten Achsen gleich stark. */
  balance: number | null
  strongest: { axisId: string; score: number } | null
  weakest: { axisId: string; score: number } | null
  /** Abstand zwischen stärkster und schwächster Achse in Punkten. */
  spread: number | null
  /** Achsen ohne Daten — sie gehen NICHT in die Balance ein. */
  unmeasured: string[]
}

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `analyticsCompare.ts`.
export { baselineComparisons, compareAssessments, latestComparablePair, performanceBalance, resultPercentile } from './analyticsCompare'
