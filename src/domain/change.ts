import { getTest } from '@/data/testCatalog'
import type { StoredResult } from '@/lib/store/localStore'
import { incomparableReason, notAborted, protocolKey, sameProtocol } from '@/domain/protocolMatch'
import { sameDevice } from '@/domain/reactionTime'
import { comparableByProtocol } from '@/domain/protocolRevision'
import { resultDay } from '@/domain/diary'
import { studentT975, studentT975At } from '@/domain/studentT'

/**
 * Ist eine Veränderung echt — oder Rauschen?
 *
 * DAS PROBLEM, DAS DIESE DATEI LÖST: «+8 % gegenüber deinem letzten Test»
 * klingt nach Fortschritt. Wenn derselbe Athlet denselben Test an zwei Tagen
 * ohne jedes Training wiederholt, unterscheiden sich die Werte trotzdem. Eine
 * App, die jede Abweichung als Entwicklung ausgibt, behauptet Fortschritt, wo
 * Messrauschen ist, und lässt einen echten Rückschritt in derselben Sprache
 * erscheinen wie einen guten Tag.
 *
 * DIE EINE REGEL (docs/entscheidungen/LEISTUNGSBEWERTUNG.md): ein Wert X gegen
 * einen Vergleichswert B, das Mittel aus k früheren Messungen. Belastbar ist
 * die Differenz erst über
 *
 *     t(0,975; df) · s · √(1 + 1/k),  mindestens über einem Ableseschritt.
 *
 *   s   Streuung EINER Messung, aus den Differenzen aufeinanderfolgender
 *       früherer Messungen: √(Σd² / 2(n−1)). Ein gleichmässiger Anstieg
 *       vergrössert sie ebenfalls (je grösser die Schritte, desto mehr), aber
 *       weniger als die Streuung um das Mittel.
 *   df  Freiheitsgrade dieser Schätzung, 2(n−1)²/(3n−4): benachbarte
 *       Differenzen teilen sich eine Messung und zählen deshalb nicht voll.
 *   t   statt 1,96, weil s selbst nur aus wenigen Werten geschätzt ist.
 *
 * Der beurteilte Wert steckt weder in B noch in s, spätere Messungen auch
 * nicht: ein Sprung hebt seine eigene Schwelle nicht an, und ein Urteil von
 * gestern ändert sich morgen nicht. Ohne wirkliche Veränderung meldet die
 * Regel in höchstens 5 % der Fälle eine (`scripts/aenderungsregelSim.ts`,
 * docs/sprint/OFFEN-AENDERUNGSREGEL.md).
 *
 * Unter {@link MIN_POINTS_FOR_ERROR} früheren Messungen gibt es kein Urteil,
 * ausser am einzelnen Ergebnis passt ein geprüfter veröffentlichter
 * Messfehler (`data/measurementError.ts`, `performanceAssessment.ts`). Eine
 * feste Prozentgrenze gibt es nirgends.
 *
 * WAS HIER NICHT PASSIERT: keine Behauptung über die Ursache. Und die Anzahl
 * der Messungen allein belegt nichts.
 */

/** Ab so vielen FRÜHEREN Messungen desselben Tests lässt sich eine Streuung schätzen. */
export const MIN_POINTS_FOR_ERROR = 4
/** Ab so vielen vergleichbaren Messungen, die aktuelle eingeschlossen, ist ein Urteil möglich. */
export const MIN_POINTS_FOR_VERDICT = MIN_POINTS_FOR_ERROR + 1
/** Vergleichswert ab der fünften Messung: das Mittel so vieler vorheriger. */
export const COMPARISON_WINDOW = 4

/**
 * 1,96 · √2: Schwelle für die Differenz zweier Messungen als Vielfaches eines
 * BEKANNTEN Messfehlers, eine Festlegung der App. Gilt nur für
 * veröffentlichte Werte; für die eigene, aus wenigen Werten geschätzte
 * Streuung steht oben die Regel.
 */
export const DETECTION_FACTOR = 1.96 * Math.SQRT2

export type ChangeVerdict =
  /** Grösser als die eigene Streuung, in die bessere Richtung. */
  | 'better'
  /** Grösser als die eigene Streuung, in die schlechtere Richtung. */
  | 'worse'
  /** Innerhalb der eigenen Streuung — kein belegter Unterschied. */
  | 'within_noise'
  /** Keine Grundlage für ein Urteil; warum, sagt `reason`. */
  | 'unknown_error'
  /** Es gibt keine Vormessung. */
  | 'first'

/** Das Urteil über eine Veränderung, ohne «erste Messung». */
export type ChangeJudgement = Exclude<ChangeVerdict, 'first'>

/** Worauf ein Urteil beruht: eigene Streuung oder veröffentlichter Messfehler. */
export type ErrorBasis = 'own' | 'published'

/** Warum es (noch) kein Urteil gibt. */
export type NoVerdictReason =
  | 'too_few'
  /** Zu viele der früheren Messungen vom selben Tag: die Schwankung von Tag zu Tag ist unbekannt. */
  | 'same_day'
  /** Stark geräteabhängiger Test: anderes Gerät, oder nur bei einer der Messungen ist eines angegeben. */
  | 'equipment'
  /** Andere Zahl gültiger Versuche: der beste aus fünf liegt auch ohne Fortschritt über dem besten aus zwei. */
  | 'attempts'
  /** Bisher immer derselbe Wert, und der Ableseschritt ist nicht bekannt. */
  | 'no_scatter'

/** Der Wert, mit dem verglichen wird: eine Messung oder ein Mittel. */
export interface ComparisonBase {
  value: number
  count: number
  from: string
  to: string
}

/** Ein Vergleich gegen einen früheren Wert, mit Urteil und dessen Grundlage. */
export interface JudgedComparison {
  verdict: ChangeJudgement
  basis: ErrorBasis | null
  reason: NoVerdictReason | null
  base: ComparisonBase
  /** In der Einheit des Tests, Vorzeichen wie gemessen. */
  difference: number
  /** Richtungsbereinigt, positiv heisst besser; null, wo Prozent nichts bedeuten ({@link directedPercent}). */
  changePercent: number | null
  /** Erst eine grössere Differenz ist belastbar, in der Einheit des Tests. */
  detectable: number | null
  detectablePercent: number | null
  /** Typische Abweichung einer Messung in Prozent des Vergleichswerts. */
  typicalErrorPercent: number | null
}

export interface ChangeReport {
  verdict: ChangeVerdict
  basis: ErrorBasis | null
  reason: NoVerdictReason | null
  /**
   * Womit verglichen wird: ab der fünften Messung das Mittel der vier davor,
   * vorher die Messung davor. ALLE Zahlen dieses Berichts (`changePercent`,
   * `difference`, `detectable`) gehören zu diesem Vergleich, damit nie ein
   * «besser» neben einem Minus steht. Die Differenz zur letzten Messung steht
   * getrennt in `sincePrevious`.
   */
  comparedTo: 'average' | 'previous' | null
  base: ComparisonBase | null
  difference: number | null
  changePercent: number | null
  detectable: number | null
  detectablePercent: number | null
  typicalErrorPercent: number | null
  /** Vergleichbare Messungen bis zu dieser, sie eingeschlossen. */
  points: number
  previous: StoredResult | null
  daysSincePrevious: number | null
  /** Die beobachtete Veränderung gegenüber der Messung davor, ohne Deutung. */
  sincePrevious: { difference: number; changePercent: number | null } | null
  /** Frühere Messungen dieses Tests, die unter anderen Bedingungen entstanden und nicht verglichen werden. */
  otherProtocol: number
}

// --- Streuung und Schwelle ----------------------------------------------------

/** Streuung einer einzelnen Messung (`sd`) mit den Freiheitsgraden ihrer Schätzung. */
export interface Scatter {
  sd: number
  df: number
}

/** Aus einer Reihe in zeitlicher Folge; unter {@link MIN_POINTS_FOR_ERROR} Werten null. */
export function ownScatter(values: number[]): Scatter | null {
  const v = values.filter((x) => Number.isFinite(x))
  const n = v.length
  if (n < MIN_POINTS_FOR_ERROR) return null
  let sum = 0
  for (let i = 1; i < n; i++) sum += (v[i] - v[i - 1]) ** 2
  return { sd: Math.sqrt(sum / (2 * (n - 1))), df: (2 * (n - 1) ** 2) / (3 * n - 4) }
}

/** Standardabweichung um das Mittel. Grösser als {@link ownScatter}, wenn aufeinanderfolgende Werte zusammenhängen. */
export function plainScatter(values: number[]): Scatter {
  const mean = meanOf(values)
  return { sd: Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (values.length - 1)), df: values.length - 1 }
}

/**
 * Hängen aufeinanderfolgende Werte belegbar zusammen? Test nach von Neumann:
 * mittlere quadrierte Folgedifferenz durch Varianz, ohne Zusammenhang im
 * Mittel 2. Belegt ist er, wenn das Verhältnis auf dem
 * 95-%-Niveau darunter liegt (Normalnäherung, einseitig 1,645).
 */
export function dayToDayLinked(values: number[]): boolean {
  const n = values.length
  const { sd } = plainScatter(values)
  if (n < MIN_POINTS_FOR_ERROR || !(sd > 0)) return false
  let sum = 0
  for (let i = 1; i < n; i++) sum += (values[i] - values[i - 1]) ** 2
  const ratio = sum / (n - 1) / sd ** 2
  return ratio < 2 - 1.645 * 2 * Math.sqrt((n - 2) / (n ** 2 - 1))
}

/**
 * Ab welcher Differenz zu einem Mittel aus `baseCount` Messungen ein Wert mehr
 * ist als Schwankung; mit `valueCount` ist auch er ein Mittel. `step` ist der
 * Ableseschritt des Tests: zwei auf ihn gerundete Werte können ohne jede
 * Veränderung um einen Schritt auseinanderliegen. Ohne Streuung und ohne
 * bekannten Schritt: null.
 */
export function detectionLimit(scatter: Scatter | null, baseCount: number, step: number | null = null, valueCount = 1): number | null {
  if (!scatter || !(baseCount > 0) || !(valueCount > 0)) return null
  const limit = Math.max(studentT975At(scatter.df) * scatter.sd * Math.sqrt(1 / valueCount + 1 / baseCount), step ?? 0)
  return limit > 0 ? limit : null
}

/** Ein Rest aus der Kommarechnung (2,11 − 2,10) ist keine Überschreitung. */
export const beyond = (difference: number, limit: number) => Math.abs(difference) > limit * (1 + 1e-9)

export interface JudgeInput {
  value: number
  base: number
  baseCount: number
  scatter: Scatter | null
  /** Weniger ist besser. */
  lower: boolean
  step?: number | null
  /** Veröffentlichter Messfehler in der Einheit des Tests; zählt nur ohne eigene Streuung. */
  sem?: number | null
  /** Freiheitsgrade dieses Werts (Stichprobe − 1): auch er ist nur geschätzt. Ohne Angabe 1,96. */
  semDf?: number | null
}

/**
 * DAS EINE URTEIL über eine Veränderung. Jede Stelle der App, die «besser»
 * oder «schlechter» sagt, kommt hierher: Einzelergebnis, erste gegen letzte
 * Messung, Trainernachweis, Jahresrückblick, Berichte, Trainingssätze.
 */
export function judgeDifference({ value, base, baseCount, scatter, lower, step = null, sem = null, semDf = null }: JudgeInput): { verdict: ChangeJudgement; basis: ErrorBasis | null; detectable: number | null } {
  const own = detectionLimit(scatter, baseCount, step)
  const published = scatter == null && sem != null && sem > 0 ? Math.max((semDf ? studentT975(semDf) : 1.96) * sem * Math.sqrt(1 + 1 / baseCount), step ?? 0) : null
  const detectable = own ?? published
  if (detectable == null) return { verdict: 'unknown_error', basis: null, detectable: null }
  const difference = value - base
  const verdict: ChangeJudgement = !beyond(difference, detectable) ? 'within_noise' : difference > 0 !== lower ? 'better' : 'worse'
  return { verdict, basis: own != null ? 'own' : 'published', detectable }
}

const round1 = (v: number) => Math.round(v * 10) / 10
const round2 = (v: number) => Math.round(v * 100) / 100
const meanOf = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length

/**
 * Dasselbe Urteil für eine beliebige Reihe in zeitlicher Folge (Trainingslast,
 * Kamerasätze): der letzte Wert gegen den davor. Die Streuung stammt nur aus
 * den Werten vor dem letzten.
 */
export function judgeSeries(values: number[], { lower = false, step = null }: { lower?: boolean; step?: number | null } = {}): {
  verdict: ChangeJudgement
  changePercent: number | null
  detectablePercent: number | null
  typicalErrorPercent: number | null
  /** Fehlende Werte bis zu einem Urteil. */
  missing: number
} {
  const earlier = values.slice(0, -1)
  const missing = Math.max(0, MIN_POINTS_FOR_VERDICT - values.length)
  const base = earlier.at(-1)
  if (base == null) return { verdict: 'unknown_error', changePercent: null, detectablePercent: null, typicalErrorPercent: null, missing }
  const value = values[values.length - 1]
  const scatter = ownScatter(earlier)
  const { verdict, detectable } = judgeDifference({ value, base, baseCount: 1, scatter, lower, step })
  const ratio = base > 0 && value >= 0
  const percent = ((value - base) / Math.abs(base)) * 100
  return {
    verdict,
    changePercent: ratio ? round1(lower ? -percent : percent) : null,
    detectablePercent: ratio && detectable != null ? round1((detectable / base) * 100) : null,
    typicalErrorPercent: ratio && scatter ? round2((scatter.sd / base) * 100) : null,
    missing,
  }
}

// --- Test, Richtung, Prozent --------------------------------------------------

/** Richtung eines Tests: die eine Quelle für «mehr» oder «weniger ist besser». */
export const directionOf = (testSlug: string) => getTest(testSlug)?.direction ?? null

/**
 * Einheiten ohne Verhältnis: Stufen, Punkte und zusammengesetzte Indizes haben
 * keinen Nullpunkt, der «nichts» bedeutet, Prozentwerte und Pulsdifferenzen
 * können null oder negativ sein. «+20 %» wäre dort eine Zahl ohne Bedeutung;
 * gezeigt wird nur die Differenz.
 */
const NO_RATIO_UNITS = new Set(['Level', 'Index', 'Punkte', '%', 'bpm'])
export const hasRatioScale = (testSlug: string): boolean => !NO_RATIO_UNITS.has(getTest(testSlug)?.primaryUnit ?? '')

/**
 * Prozentänderung in Testrichtung: positiv heisst in Richtung «besser», bei
 * «weniger ist besser» also ein gesunkener Wert. null, wo sie mathematisch
 * nichts bedeutet: von null aus, bei negativen Werten (Vorzeichenwechsel) und
 * ohne Verhältnisskala. Ob die Änderung belegt ist, sagt {@link judgeDifference}.
 */
export function directedPercent(testSlug: string, from: number, to: number): number | null {
  if (!(from > 0) || !(to >= 0) || !hasRatioScale(testSlug)) return null
  const raw = ((to - from) / from) * 100
  return directionOf(testSlug) === 'lower_is_better' ? -raw : raw
}

/** Kleinster Schritt, in dem der Test erfasst wird; null bei gerechneten Kennzahlen. */
export function readingStep(testSlug: string): number | null {
  const test = getTest(testSlug)
  const field = test?.fields.find((f) => f.key === test.primaryMetric)
  if (!field) return null
  return field.step ?? (field.type === 'integer' || field.type === 'duration' ? 1 : null)
}

/**
 * Typische Abweichung einer Messung in Prozent des Mittels der Reihe. null
 * unter {@link MIN_POINTS_FOR_ERROR} Messungen und ohne Verhältnisskala.
 */
export function typicalErrorPercent(results: StoredResult[], testSlug: string, device?: string | null, like?: StoredResult): number | null {
  if (!hasRatioScale(testSlug)) return null
  return typicalErrorOfSeries(comparableResults(results, testSlug, device, like).map((r) => r.score as number))
}

/** Geräteangabe einer Messung (`context.equipment`), leer = null. */
const deviceOf = (r: StoredResult): string | null => {
  const d = (r.context?.equipment ?? '').trim()
  return d === '' ? null : d
}

/**
 * Steht fest, auf welchem Gerät ein gerätegebundener Test gemessen wurde?
 * Beratungshinweise und Übersichten für Trainer sprechen nur dann von
 * besser oder schlechter; am einzelnen Ergebnis steht das Urteil mit Hinweis.
 */
export const deviceStated = (r: StoredResult): boolean => (getTest(r.testSlug)?.deviceBound ?? 'none') === 'none' || deviceOf(r) != null

/** Zahl der gültigen Versuche hinter dem Wert; null, wenn keine einzelnen Versuche erfasst sind. */
const validAttempts = (r: StoredResult): number | null => {
  if (!r.attempts?.length) return null
  const invalid = new Set((r.protocol?.invalidAttempts ?? []).map((a) => a.index))
  return r.attempts.filter((_, i) => !invalid.has(i)).length
}

/**
 * Was an der Durchführung zweier vergleichbarer Messungen so verschieden ist,
 * dass ihr Unterschied kein Urteil trägt. Unbekannt ist nur sich selbst
 * gleich, wie beim Messverfahren (`protocolMatch.ts`): ein angegebenes gegen
 * ein nicht angegebenes Gerät ist kein «gleiches Gerät», zwei Messungen ohne
 * Angabe bleiben vergleichbar.
 */
export function conditionConflict(a: StoredResult, b: StoredResult): 'equipment' | 'attempts' | null {
  const [x, y] = [deviceOf(a), deviceOf(b)]
  if (getTest(a.testSlug)?.deviceBound === 'high' && (x != null || y != null) && !sameDevice(x, y)) return 'equipment'
  return validAttempts(a) === validAttempts(b) ? null : 'attempts'
}

/** Aus einer vergleichbaren Reihe nur, was unter denselben Bedingungen entstand wie `like` ({@link conditionConflict}). */
export const underSameConditions = (series: StoredResult[], like: StoredResult | undefined): StoredResult[] =>
  like ? series.filter((r) => conditionConflict(r, like) == null) : series

/** Je Tag die letzte Messung einer zeitlich geordneten Reihe: Wiederholungen an einem Tag sind kein zusätzlicher Beleg. */
export const lastPerDay = <T,>(series: T[], day: (item: T) => string): T[] => {
  const byDay = new Map<string, T>()
  for (const item of series) byDay.set(day(item), item)
  return [...byDay.values()]
}

/** {@link lastPerDay} für Ergebnisse. */
export const dailyResults = (series: StoredResult[]) => lastPerDay(series, dayOf)

/**
 * Das Gerät, auf das sich Vergleich und Messfehler eines gerätegebundenen
 * Tests (`deviceBound: 'critical'`, z. B. Reaktionszeit am Bildschirm)
 * beziehen: das der jüngsten Messung mit Geräteangabe. Andere Tests und
 * Messreihen ganz ohne Geräteangabe: null (keine Trennung).
 */
export function comparableDevice(results: StoredResult[], testSlug: string): string | null {
  if (getTest(testSlug)?.deviceBound !== 'critical') return null
  let best: StoredResult | null = null
  for (const r of results) {
    if (r.testSlug !== testSlug || r.score == null || deviceOf(r) == null) continue
    if (!best || r.performedAt > best.performedAt) best = r
  }
  return best ? deviceOf(best) : null
}

/**
 * Die Messungen eines Tests, die miteinander verglichen werden dürfen, in
 * zeitlicher Folge (nur mit Wert). Für gerätegebundene Tests nur die auf
 * einem Gerät — sonst stünde der Unterschied zweier Telefone als
 * «schneller» oder «langsamer» da (Regel 7), und der Messfehler enthielte
 * den Geräteunterschied. Für alle Tests nur die unter EINEM Protokoll
 * (`protocolMatch.ts`): Methode, Vorgaben und Zählweise müssen gleich sein.
 *
 * `like`: die Messung, deren Protokoll gilt; weggelassen = die jüngste vergleichbare.
 * `device`: weggelassen = {@link comparableDevice}; `null` oder leer = keine
 * Trennung (Messung ohne Geräteangabe, wie vor der Geräteangabe).
 */
export function comparableResults(results: StoredResult[], testSlug: string, device?: string | null, like?: StoredResult): StoredResult[] {
  if (like && device === undefined) {
    return results
      .filter((r) => r.testSlug === testSlug && r.score != null && (r.id === like.id || sameProtocol(r, like)))
      .sort((a, b) => a.performedAt.localeCompare(b.performedAt))
  }
  // Berichtigte Anleitung: neue Messungen verdrängen ältere, auch wenn eine ältere später datiert ist.
  if (!like) {
    results = comparableByProtocol(results)
    // Eine jüngste ohne Last nähme sonst alle mit Last weg. Gibt es nur solche, bleibt die jüngste sichtbar.
    const usable = results.filter((r) => r.testSlug === testSlug && r.score != null && incomparableReason(r) == null)
    if (usable.length > 0) results = usable
  }
  const on = device === undefined ? comparableDevice(results, testSlug) : (device ?? '').trim() || null
  const split = on != null && getTest(testSlug)?.deviceBound === 'critical'
  const series = results
    .filter((r) => r.testSlug === testSlug && r.score != null && (!split || sameDevice(r.context?.equipment, on)))
    .sort((a, b) => a.performedAt.localeCompare(b.performedAt))
  const reference = like ?? series[series.length - 1]
  if (!reference) return series
  const key = protocolKey(reference)
  return series.filter((r) => protocolKey(r) === key)
}

/** Messungen mit Wert, die der Vergleich auslässt, weil sie anders entstanden sind. */
export function otherProtocolCount(results: StoredResult[], testSlug: string, comparable: StoredResult[]): number {
  return results.filter((r) => r.testSlug === testSlug && r.score != null).length - comparable.length
}

/** Dasselbe für eine beliebige Reihe in zeitlicher Folge. */
export function typicalErrorOfSeries(values: number[]): number | null {
  const scatter = ownScatter(values)
  const mean = values.length ? meanOf(values) : 0
  return scatter && mean > 0 ? round2((scatter.sd / mean) * 100) : null
}

// --- Vergleiche zwischen Messungen --------------------------------------------

const DAY = 86_400_000
/** Ganze Tage zwischen zwei Messungen. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)
const dayOf = (r: StoredResult) => resultDay(r.performedAt)
/** Früher gemessen; ohne die Messung selbst. */
const isBefore = (result: StoredResult) => (r: StoredResult) => r.id !== result.id && r.performedAt < result.performedAt

/** Die mit `result` vergleichbaren Messungen davor, in zeitlicher Folge. */
export function earlierComparable(results: StoredResult[], result: StoredResult): StoredResult[] {
  return comparableResults(results, result.testSlug, undefined, result).filter(isBefore(result))
}

/**
 * Je Tag eine Messung, die letzte, ohne den Tag von `result`. Mehrere
 * Versuche an einem Tag schwanken weniger als Messungen an verschiedenen
 * Tagen; die Streuung fiele sonst zu klein aus.
 */
export function onePerDay(earlier: StoredResult[], result: StoredResult): StoredResult[] {
  return dailyResults(earlier).filter((r) => dayOf(r) !== dayOf(result))
}

/** Die früheren Messungen unter den Bedingungen von `result`, sobald sie für ein Urteil reichen; sonst alle. */
function basisFor(earlier: StoredResult[], result: StoredResult): StoredResult[] {
  const same = underSameConditions(earlier, result)
  return onePerDay(same, result).length >= MIN_POINTS_FOR_ERROR ? same : earlier
}

/** Vergleichswert ab der fünften Messung: die vier davor, je Tag eine; sonst, was da ist. */
export function comparisonWindow(earlier: StoredResult[], result: StoredResult): StoredResult[] {
  const basis = basisFor(earlier, result)
  const daily = onePerDay(basis, result)
  return (daily.length >= COMPARISON_WINDOW ? daily : basis).slice(-COMPARISON_WINDOW)
}

export interface JudgeOptions {
  /**
   * Veröffentlichter Messfehler einer Messung, der zu Person und Verfahren
   * passt. Wer ihn übergibt, muss ihn als Literaturwert kennzeichnen.
   */
  sem?: number | null
  /** Freiheitsgrade und grösster Terminabstand der Quelle: über längere Zeit schwankt ein Wert stärker. */
  semDf?: number | null
  semMaxDays?: number | null
}

/**
 * `result` gegen das Mittel der Messungen `base`. Verglichen werden dürfen nur
 * Messungen aus {@link earlierComparable}; wer andere übergibt, vergleicht
 * verschiedene Protokolle. Die Streuung stammt aus ALLEN vergleichbaren
 * Messungen vor `result`, nicht nur aus `base`.
 */
export function judgeAgainst(results: StoredResult[], result: StoredResult, base: StoredResult[], options: JudgeOptions = {}): JudgedComparison {
  const slug = result.testSlug
  const value = result.score as number
  const mean = meanOf(base.map((r) => r.score as number))
  const ordered = [...base].sort((a, b) => a.performedAt.localeCompare(b.performedAt))
  const earlier = earlierComparable(results, result)
  const daily = onePerDay(basisFor(earlier, result), result)
  const scatter = ownScatter(daily.map((r) => r.score as number))
  const tooOld = options.semMaxDays != null && base.some((r) => daysBetween(r.performedAt, result.performedAt) > options.semMaxDays!)
  const sem = tooOld ? null : (options.sem ?? null)

  const conflicts = base.map((r) => conditionConflict(r, result))
  const conflict = conflicts.find((c) => c === 'equipment') ?? conflicts.find((c) => c != null) ?? null
  const sameDay = base.some((r) => dayOf(r) === dayOf(result)) || (scatter == null && sem == null && earlier.length >= MIN_POINTS_FOR_ERROR)

  const judged = judgeDifference({ value, base: mean, baseCount: base.length, scatter, lower: directionOf(slug) === 'lower_is_better', step: readingStep(slug), sem, semDf: options.semDf })
  const reason: NoVerdictReason | null = conflict ?? (sameDay ? 'same_day' : judged.verdict !== 'unknown_error' ? null : scatter ? 'no_scatter' : 'too_few')
  const percent = directedPercent(slug, mean, value)
  const relative = percent != null

  return {
    verdict: reason ? 'unknown_error' : judged.verdict,
    basis: reason ? null : judged.basis,
    reason,
    base: { value: mean, count: base.length, from: ordered[0].performedAt, to: ordered[ordered.length - 1].performedAt },
    difference: value - mean,
    changePercent: percent == null ? null : round1(percent),
    detectable: reason ? null : judged.detectable,
    detectablePercent: relative && !reason && judged.detectable != null ? round1((judged.detectable / mean) * 100) : null,
    typicalErrorPercent: relative && !reason && scatter ? round2((scatter.sd / mean) * 100) : null,
  }
}

/**
 * Die Einordnung einer einzelnen Messung. `result` muss aus `results` stammen;
 * verglichen wird nur mit früheren Messungen desselben Tests unter demselben
 * Protokoll. Eine andere Methode, Last oder Strecke ist eine andere Messung,
 * kein Fortschritt und kein Rückschritt.
 */
export function changeReport(results: StoredResult[], result: StoredResult, options: JudgeOptions = {}): ChangeReport {
  const earlier = result.score == null || !getTest(result.testSlug) ? [] : earlierComparable(results, result)
  const previous = earlier[earlier.length - 1] ?? null
  const otherProtocol = results.filter((r) => r.testSlug === result.testSlug && r.score != null && notAborted(r) && isBefore(result)(r)).length - earlier.length
  if (!previous) {
    return {
      verdict: result.score == null || !getTest(result.testSlug) ? 'unknown_error' : 'first',
      basis: null, reason: null, comparedTo: null, base: null, difference: null, changePercent: null,
      detectable: null, detectablePercent: null, typicalErrorPercent: null,
      points: 1, previous: null, daysSincePrevious: null, sincePrevious: null, otherProtocol,
    }
  }
  const single = judgeAgainst(results, result, [previous], options)
  const average = earlier.length >= COMPARISON_WINDOW ? judgeAgainst(results, result, comparisonWindow(earlier, result), options) : null
  // Trägt das Mittel kein Urteil (etwa nach einem Gerätewechsel), gilt der Vergleich mit der letzten Messung.
  const useAverage = average != null && average.reason == null
  return {
    ...(useAverage ? average : single),
    comparedTo: useAverage ? 'average' : 'previous',
    points: earlier.length + 1,
    previous,
    daysSincePrevious: daysBetween(previous.performedAt, result.performedAt),
    sincePrevious: { difference: single.difference, changePercent: single.changePercent },
    otherProtocol,
  }
}

/**
 * - `pending`: über der üblichen Schwankung, aber noch keine weitere Messung.
 * - `confirmed`: auch die nächste Messung liegt für sich allein in derselben
 *   Richtung über der ganzen Grenze der ersten Meldung (Regel 7: Aussagen über
 *   eine Veränderung nur gegen den Messfehler).
 * - `not_confirmed`: sie tut es nicht.
 * Auch von den Meldungen aus reinem Zufall erfüllen das 13 bis 21 %: Die Texte
 * beschreiben deshalb, wo die nächste Messung liegt, und behaupten keinen Beweis.
 */
export type Confirmation = 'pending' | 'confirmed' | 'not_confirmed'

/**
 * Hält ein «besser» oder «schlechter» der nächsten Messung stand? null ohne
 * ein solches Urteil. Genommen wird die erste vergleichbare Messung an einem
 * späteren Tag, wie sie kommt: Wer eine spätere aussuchen dürfte, fände immer
 * eine passende. Die Streuung stammt nur aus der Zeit vor `result`. Was die
 * Regel an echten Änderungen übersieht, steht in
 * docs/sprint/ENTWICKLUNG-BEHEBUNG.md.
 */
export function confirmationOf(results: StoredResult[], result: StoredResult, options: JudgeOptions = {}): Confirmation | null {
  const report = changeReport(results, result, options)
  if ((report.verdict !== 'better' && report.verdict !== 'worse') || !report.base) return null
  const next = comparableResults(results, result.testSlug, undefined, result).find(
    (r) => r.performedAt > result.performedAt && dayOf(r) !== dayOf(result) && conditionConflict(r, result) == null,
  )
  if (!next) return 'pending'
  if (report.basis !== 'own' && options.semMaxDays != null && daysBetween(report.base.from, next.performedAt) > options.semMaxDays) return 'pending'
  const alone = ((next.score as number) - report.base.value) * Math.sign(report.difference as number)
  return alone > 0 && beyond(alone, report.detectable as number) ? 'confirmed' : 'not_confirmed'
}

/** Eine frühere Meldung, die bis zur beurteilten Messung anhält. */
export interface HeldChange {
  /** Zeitpunkt der Messung, die gemeldet wurde. */
  since: string
  /** Zeitpunkt der Messung, bis zu der gerechnet wurde. Danach kann es neuere geben, darum steht dieses Ende immer im Satz. */
  until: string
  /** Vergleichswert dieser Meldung: das Mittel der `count` Messungen davor. */
  base: ComparisonBase
  verdict: 'better' | 'worse'
  /** Die Werte liegen über dem Vergleichswert. Bei «weniger ist besser» heisst das schlechter. */
  above: boolean
}

/**
 * «Veränderung hält an»: eine Angabe NEBEN dem Urteil, kein eigenes Urteil.
 * Nach einem Sprung hebt der neue Wert Vergleichswert und Streuung an, und
 * das Urteil heisst bei der nächsten gleichen Messung «innerhalb». Die Angabe
 * sagt dann, dass die Messungen weiter dort liegen.
 *
 * Eine der vier Messungen vor `result` (je Tag eine, gleiche Bedingungen) war
 * nach der EIGENEN Streuung besser oder schlechter, und jede seither, `result`
 * eingeschlossen, liegt für sich allein in derselben Richtung über der Grenze
 * jener Meldung. Zeigt das heutige Urteil in die Gegenrichtung, entfällt sie.
 *
 * KYDON-Regel ohne wissenschaftliche Quelle, mit Zufallszahlen geprüft
 * (docs/sprint/GESTUETZTE-VERAENDERUNG-GEGENPRUEFUNG.md). Sie sagt nichts über
 * den Vergleich mit der ersten Messung und zählt dort nicht mit. Ihr Fehlen
 * heisst nicht «keine Veränderung».
 */
export function heldChange(results: StoredResult[], result: StoredResult): HeldChange | null {
  if (result.score == null || !getTest(result.testSlug)) return null
  // Je Tag gilt die letzte Messung. Gibt es an diesem Tag eine spätere, trägt nur sie die Angabe.
  const like = underSameConditions(comparableResults(results, result.testSlug, undefined, result), result)
  if (like.some((r) => r.performedAt > result.performedAt && dayOf(r) === dayOf(result))) return null
  const before = onePerDay(underSameConditions(earlierComparable(results, result), result), result).slice(-COMPARISON_WINDOW)
  for (let i = before.length - 1; i >= 0; i--) {
    const { verdict, basis, base, difference, detectable } = changeReport(results, before[i])
    if ((verdict !== 'better' && verdict !== 'worse') || basis !== 'own' || !base || difference == null || detectable == null) continue
    const above = difference > 0
    const holds = [...before.slice(i + 1), result].every((r) => {
      const alone = (r.score as number) - base.value
      return alone > 0 === above && beyond(alone, detectable)
    })
    if (!holds) continue
    const today = changeReport(results, result).verdict
    return today === (verdict === 'better' ? 'worse' : 'better') ? null : { since: before[i].performedAt, until: result.performedAt, base, verdict, above }
  }
  return null
}

/** Textschlüssel der Angabe. Bei «weniger ist besser» sagt der Satz dazu, was die Seite bedeutet. */
export const heldKey = (testSlug: string, held: Pick<HeldChange, 'above'>): string =>
  `change.held.${held.above ? 'above' : 'below'}${directionOf(testSlug) === 'lower_is_better' ? 'Lower' : ''}`

/** Wie viele Messungen noch fehlen, bis ein Urteil möglich ist — damit die App sagt, was sie braucht. */
export function missingForError(results: StoredResult[], testSlug: string, device?: string | null, like?: StoredResult): number {
  return Math.max(0, MIN_POINTS_FOR_VERDICT - comparableResults(results, testSlug, device, like).length)
}
