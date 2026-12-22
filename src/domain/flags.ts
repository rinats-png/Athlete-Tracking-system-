import { getTest } from '@/data/testCatalog'
import { changeReport } from '@/domain/change'
import { assessQuality, isOutlier, type QualityPerson } from '@/domain/dataQuality'
import { isPersonalBest } from '@/lib/scoring'
import type { StoredResult } from '@/lib/store/localStore'
import { sameProtocolAs } from '@/domain/protocolRevision'

/**
 * Automatische Markierungen je Ergebnis (§70, §71, §72).
 *
 * Jede Markierung ist eine Beobachtung mit Beleg, keine Bewertung. Und
 * bewusst zurückhaltend formuliert: eine Verschlechterung wird genauso
 * neutral benannt wie eine Verbesserung, weil ein Athlet, der nach einer
 * Krankheit misst, keine Ermahnung braucht, sondern eine Zahl.
 *
 * Ausdrücklich KEINE Gamification: kein Konfetti, keine Abzeichen, keine
 * Serien. Eine Bestleistung wird genannt, weil sie eine Information ist.
 */

export type FlagKind =
  | 'personal_best'
  | 'significant_improvement'
  | 'significant_regression'
  | 'insufficient_data'
  | 'submaximal_effort'
  | 'missing_context'
  | 'outlier'
  | 'efficiency_gain'

export interface Flag {
  kind: FlagKind
  /** Werte für die Übersetzung — der Beleg zur Beobachtung. */
  values: Record<string, string | number>
}

/*
 * Ab wann eine Veränderung als bedeutsam gilt, entscheidet NICHT diese Datei,
 * sondern `changeReport` aus `src/domain/change.ts` (Regel 7): nur was über
 * der eigenen Messstreuung des Athleten in diesem Test liegt (1,96 · √2 ×
 * typische Abweichung, Hopkins 2000, PMID 10907753), heisst «Verbesserung»
 * oder «Verschlechterung». Unter vier Messungen ist die Streuung unbekannt —
 * dann wird gar nichts bewertet.
 *
 * Bis R11.4 stand hier eine feste Schwelle von 5 % ohne Quelle. Sie war für
 * Sprints (typische Abweichung etwa 1–2 %) viel zu grob und für Sprung- oder
 * Ausdauertests mit grösserer Streuung zu fein: eine Tagesschwankung konnte
 * als «deutliche Verschlechterung» erscheinen.
 */

/** Unterhalb dieses RPE gilt ein Maximaltest als nicht ausbelastet. */
export const SUBMAXIMAL_RPE = 8

export function flagsFor(result: StoredResult, history: StoredResult[], person?: QualityPerson): Flag[] {
  const test = getTest(result.testSlug)
  const flags: Flag[] = []
  if (!test || result.score == null) return flags

  history = sameProtocolAs(history, result)
  const earlier = history
    .filter(
      (r) =>
        r.testSlug === result.testSlug &&
        r.id !== result.id &&
        r.score != null &&
        r.performedAt < result.performedAt,
    )
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt))

  const previous = earlier[0] ?? null

  if (isPersonalBest(history, result)) {
    flags.push({
      kind: 'personal_best',
      values: previous
        ? {
            previous: previous.score as number,
            changePercent: signedChange(test.direction, previous.score as number, result.score),
          }
        : {},
    })
  }

  if (previous && previous.score !== 0) {
    const report = changeReport(history, result)
    const change = report.changePercent
    if (report.verdict === 'better' && change != null) {
      flags.push({
        kind: 'significant_improvement',
        values: { changePercent: change, detectablePercent: report.detectablePercent ?? 0 },
      })
    } else if (report.verdict === 'worse' && change != null) {
      flags.push({
        kind: 'significant_regression',
        values: { changePercent: change, detectablePercent: report.detectablePercent ?? 0 },
      })
    }

    // §26: Leistung und empfundene Anstrengung zusammen lesen. Mehr Leistung
    // bei geringerem RPE ist die aussagekräftigste Einzelbeobachtung, die
    // sich aus diesen beiden Zahlen machen lässt — «mehr Leistung» aber nur,
    // wenn sie über der eigenen Streuung liegt (Regel 7).
    const rpe = result.values.rpe
    const previousRpe = previous.values.rpe
    if (
      report.verdict === 'better' &&
      change != null &&
      typeof rpe === 'number' &&
      typeof previousRpe === 'number' &&
      rpe < previousRpe
    ) {
      flags.push({
        kind: 'efficiency_gain',
        values: { changePercent: change, rpeDelta: previousRpe - rpe },
      })
    }
  }

  if (earlier.length === 0) {
    flags.push({ kind: 'insufficient_data', values: {} })
  }

  const rpe = result.values.rpe
  if (typeof rpe === 'number' && rpe < SUBMAXIMAL_RPE) {
    flags.push({ kind: 'submaximal_effort', values: { rpe } })
  }

  if (assessQuality(result, person).status === 'incomplete') {
    flags.push({ kind: 'missing_context', values: {} })
  }

  if (isOutlier(result, history)) {
    flags.push({ kind: 'outlier', values: {} })
  }

  return flags
}

/** Richtungsbereinigte Veränderung in Prozent: positiv heisst besser. */
function signedChange(
  direction: 'higher_is_better' | 'lower_is_better',
  from: number,
  to: number,
): number {
  if (from === 0) return 0
  const raw = ((to - from) / Math.abs(from)) * 100
  return Math.round((direction === 'lower_is_better' ? -raw : raw) * 10) / 10
}

/**
 * Die grösste Verschlechterung im Bestand (§71).
 *
 * Regression wird genauso prominent behandelt wie Fortschritt — der Auftrag
 * verlangt das ausdrücklich, und eine App, die nur Verbesserungen zeigt,
 * ist ein Motivationswerkzeug und keine Diagnostik.
 */
export interface RegressionNotice {
  result: StoredResult
  previous: StoredResult
  changePercent: number
}

export function largestRegression(results: StoredResult[]): RegressionNotice | null {
  let worst: RegressionNotice | null = null

  for (const result of results) {
    if (result.score == null || !getTest(result.testSlug)) continue
    // Nur was über der eigenen Messstreuung liegt, ist eine Verschlechterung
    // (Regel 7, `change.ts`) — eine Tagesschwankung gehört nicht hierher.
    const report = changeReport(results, result)
    if (report.verdict !== 'worse' || report.previous == null || report.changePercent == null) {
      continue
    }
    if (!worst || report.changePercent < worst.changePercent) {
      worst = { result, previous: report.previous, changePercent: report.changePercent }
    }
  }

  return worst
}
