import { getTest } from '@/data/testCatalog'
import type { StoredResult } from '@/lib/store/localStore'
import { protocolKey, sameProtocol } from '@/domain/protocolMatch'
import { sameDevice } from '@/domain/reactionTime'
import { comparableByProtocol } from '@/domain/protocolRevision'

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
  /** Frühere Messungen dieses Tests, die unter anderen Bedingungen entstanden und nicht verglichen werden. */
  otherProtocol: number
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

/** Richtung eines Tests: die eine Quelle für «mehr» oder «weniger ist besser». */
export const directionOf = (testSlug: string) => getTest(testSlug)?.direction ?? null

/**
 * Prozentänderung in Testrichtung: positiv heisst in Richtung «besser», bei
 * «weniger ist besser» also ein gesunkener Wert. Ob das belegt ist, sagt erst
 * {@link judgeChange}. Von null aus gibt es keine Prozentangabe.
 */
export function directedPercent(testSlug: string, from: number, to: number): number | null {
  if (from === 0) return null
  const raw = ((to - from) / Math.abs(from)) * 100
  return directionOf(testSlug) === 'lower_is_better' ? -raw : raw
}

const empty = (verdict: ChangeVerdict, points: number, otherProtocol = 0): ChangeReport => ({
  verdict,
  changePercent: null,
  typicalErrorPercent: null,
  detectablePercent: null,
  points,
  daysSincePrevious: null,
  previous: null,
  otherProtocol,
})

/**
 * Typische Abweichung von Messung zu Messung, in Prozent.
 *
 * Gerechnet über die prozentualen Differenzen aufeinanderfolgender Messungen.
 * Der Faktor √2 fällt heraus, weil jede Differenz die Streuung zweier
 * Messungen enthält, gesucht ist aber die einer einzelnen.
 *
 * WIE ECHTE VERÄNDERUNG EINGEHT: Ein einzelner Sprung vergrössert die
 * Schätzung — bei vier Messungen so stark, dass er seine eigene Schwelle nie
 * übertrifft. Ein gleichmässiger Anstieg vergrössert sie nicht, denn der
 * Mittelwert der Differenzen wird abgezogen. «Eher zu gross, also vorsichtig»
 * gilt deshalb nur für den Vergleich mit der Messung davor. Aus wenigen
 * Messungen fällt die Schätzung im Einzelfall auch zu klein aus; erste gegen
 * letzte Messung meldet dann zu oft eine Veränderung (bei vier Messungen in
 * rund 14 statt 5 %). Zahlen und Varianten zur Entscheidung:
 * docs/sprint/OFFEN-AENDERUNGSREGEL.md.
 */
export function typicalErrorPercent(results: StoredResult[], testSlug: string, device?: string | null, like?: StoredResult): number | null {
  return typicalErrorOfSeries(comparableResults(results, testSlug, device, like).filter((r) => r.score !== 0).map((r) => r.score as number))
}

/** Geräteangabe einer Messung (`context.equipment`), leer = null. */
const deviceOf = (r: StoredResult): string | null => {
  const d = (r.context?.equipment ?? '').trim()
  return d === '' ? null : d
}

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
 * `like`: die Messung, deren Protokoll gilt; weggelassen = die jüngste.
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
  if (!like) results = comparableByProtocol(results)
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

/**
 * Die Einordnung einer einzelnen Messung gegenüber der Messung davor.
 *
 * `result` muss aus `results` stammen; verglichen wird mit der letzten
 * Messung desselben Tests unter demselben Protokoll, die davor liegt.
 */
export function changeReport(results: StoredResult[], result: StoredResult): ChangeReport {
  const test = getTest(result.testSlug)
  // Verglichen wird nur, was unter demselben Protokoll entstand — bei
  // gerätegebundenen Tests auf demselben Gerät. Auch der Messfehler stammt nur
  // von dort. Eine andere Methode, Last oder Strecke ist eine andere Messung,
  // kein Fortschritt und kein Rückschritt.
  const series = comparableResults(results, result.testSlug, undefined, result)
  if (!test || result.score == null) return empty('unknown_error', series.length)

  const earlier = (r: StoredResult) => r.id !== result.id && r.performedAt < result.performedAt
  const previous = [...series].reverse().find(earlier)
  const otherProtocol =
    results.filter((r) => r.testSlug === result.testSlug && r.score != null && earlier(r)).length - series.filter(earlier).length
  if (!previous || previous.score == null) return empty('first', series.length, otherProtocol)

  const daysSincePrevious = Math.round(
    (new Date(result.performedAt).getTime() - new Date(previous.performedAt).getTime()) /
      86_400_000,
  )
  // Von null aus gibt es keine Prozentangabe — eine Vormessung aber schon.
  if (previous.score === 0) {
    return { ...empty('unknown_error', series.length, otherProtocol), previous, daysSincePrevious }
  }

  const changePercent = Math.round(directedPercent(result.testSlug, previous.score, result.score)! * 10) / 10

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
    otherProtocol,
  }
}

/**
 * Wie viele Messungen noch fehlen, bis die Streuung geschätzt werden kann.
 * Damit kann die App sagen, was sie braucht, statt nur zu schweigen.
 */
export function missingForError(results: StoredResult[], testSlug: string, device?: string | null, like?: StoredResult): number {
  return Math.max(0, MIN_POINTS_FOR_ERROR - comparableResults(results, testSlug, device, like).length)
}
