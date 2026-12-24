import { latestStand } from '@/domain/protocolMatch'
import { getTest } from '@/data/testCatalog'
import { axisById, isPendingAxis } from '@/data/profileAxes'
import { baselineComparisons } from '@/domain/analytics'
import { changeReport, type ChangeJudgement, type ChangeReport, type HeldChange } from '@/domain/change'
import { evaluateResult, isUndefinedMeasure } from '@/domain/evaluation'
import { dueTests, type DueTest, type ReminderSettings } from '@/domain/reminders'
import type { RatingContext } from '@/domain/referenceSelection'
import { staerkenProfil, type Ruhend, type StaerkenProfil } from '@/domain/staerken'
import { goalProgress, type GoalProgress } from '@/domain/testGoal'
import { axisIdsFor } from '@/lib/scoring'
import type { StoredAthlete, StoredResult } from '@/lib/store/localStore'

/**
 * Das Leistungsprofil ohne Fremdvergleich (Betreiberentscheidung 23.12., Abschnitt 2).
 *
 * Diese Datei RECHNET NICHTS SELBST: die Entwicklung gegen den Ausgangswert
 * und das Urteil gegen den Messfehler
 * kommen aus `evaluation.ts`, was Rückschritt und offenes Ziel ist, aus `staerken.ts`, der Zielstand aus `goalProgress`, die Fälligkeit aus
 * `dueTests`. Sie ordnet das nur den Profilachsen zu.
 *
 * Drei Bezugsgrössen, nie gemischt:
 *   Ausgangswert   erste vergleichbare Messung gegen die jüngste
 *   eigenes Ziel   Anteil des Wegs vom Ausgangswert zum Ziel
 *   Stand davor    jüngste Messung gegen die früheren (nur für den Rückschritt)
 */

/** Die Achsen, auf die ein Test mit seinen vorhandenen Werten einzahlt. */
export function axesOfTest(results: StoredResult[], testSlug: string, disciplineId: string | null): string[] {
  const test = getTest(testSlug)
  if (!test) return []
  const keys = new Set(results.filter((r) => r.testSlug === testSlug).flatMap((r) => Object.keys({ ...r.values, ...r.metrics })))
  return axisIdsFor(disciplineId).filter((id) => {
    const source = axisById(id)?.source
    // Eine Achse, die KYDON noch nicht misst, trägt auch im Eigenvergleich nichts.
    if (!source || isPendingAxis(id)) return false
    if (source.kind === 'metric') return keys.has(source.metricKey)
    const metric = (test.dimensionMetrics as Record<string, string>)[source.dimension]
    return metric != null && keys.has(metric)
  })
}

export interface DevelopmentRow {
  testSlug: string
  axisIds: string[]
  /** `first`: erst eine vergleichbare Messung, also kein Ausgangswert zum Gegenüberstellen. */
  verdict: ChangeJudgement | 'first'
  /** Erste vergleichbare Messung; bei `first` die jüngste. */
  baseline: StoredResult
  current: StoredResult
  comparison: ReturnType<typeof baselineComparisons>[number] | null
}

/** Messungen ohne Rechenregel tragen hier nichts: kein Urteil, kein Rückschritt, kein Zielstand. */
const defined = (results: StoredResult[]) => results.filter((r) => !isUndefinedMeasure(r))

const measuredSlugs = (results: StoredResult[]) =>
  [...new Set(results.filter((r) => r.score != null && getTest(r.testSlug)).map((r) => r.testSlug))]

/** Die jüngste Messung, die nicht abgebrochen wurde (`latestStand`). */
const latestOf = (results: StoredResult[], testSlug: string) =>
  latestStand(results.filter((r) => r.testSlug === testSlug && r.score != null).sort((a, b) => b.performedAt.localeCompare(a.performedAt)))!

/**
 * Das Urteil gegen den Ausgangswert steht in `development.net` (`evaluation.ts`);
 * die Zahlen dazu liefert dieselbe Rechnung, `baselineComparisons`.
 */
export function developmentRows(all: StoredResult[], disciplineId: string | null, context: RatingContext): DevelopmentRow[] {
  const results = defined(all)
  const compared = new Map(baselineComparisons(results, context).map((c) => [c.testSlug, c]))
  return measuredSlugs(results).map((testSlug) => {
    const latest = latestOf(results, testSlug)
    const development = evaluateResult(results, latest, { context }).development
    const net = development.available ? development.net : null
    const comparison = net ? (compared.get(testSlug) ?? null) : null
    return {
      testSlug,
      axisIds: axesOfTest(results, testSlug, disciplineId),
      verdict: comparison && net ? net.verdict : 'first',
      baseline: comparison?.baseline ?? latest,
      current: comparison?.current ?? latest,
      comparison,
    }
  })
}

/** Vom frühesten Ausgangstag bis zur jüngsten Messung: jede Achse hat ihren eigenen Zeitraum. */
export function periodOf(rows: DevelopmentRow[]): { from: string; to: string } | null {
  const compared = rows.filter((r) => r.comparison)
  if (compared.length === 0) return null
  return {
    from: compared.map((r) => r.baseline.performedAt).sort()[0],
    to: compared.map((r) => r.current.performedAt).sort().at(-1)!,
  }
}

export interface GoalRow {
  testSlug: string
  axisIds: string[]
  goal: number
  /** null: zu diesem Ziel gibt es noch keine Messung. */
  progress: GoalProgress | null
  /** Der Abstand zum Ziel ist kleiner als die Schwankung einer Messung: eine Wiederholung könnte anders ausgehen. */
  withinNoise: boolean
}

/** Die Sicherheit des Zielstands aus der gemeinsamen Schnittstelle (`evaluation.ts`); ohne Angaben zur Person bleibt sie offen. */
function goalWithinNoise(results: StoredResult[], testSlug: string, goal: number, context: RatingContext | undefined): boolean {
  const latest = latestOf(results, testSlug) as StoredResult | undefined
  if (!latest || !context) return false
  const evaluation = evaluateResult(results, latest, { context, goal }).goal
  return evaluation.available && evaluation.certainty === 'within_noise'
}

export function goalRows(results: StoredResult[], goals: Record<string, number>, disciplineId: string | null, context?: RatingContext): GoalRow[] {
  return Object.entries(goals)
    .filter(([slug, goal]) => getTest(slug) && Number.isFinite(goal))
    .map(([testSlug, goal]) => ({
      testSlug,
      goal,
      axisIds: axesOfTest(results, testSlug, disciplineId),
      progress: goalProgress(defined(results), testSlug, goal),
      withinNoise: goalWithinNoise(results, testSlug, goal, context),
    }))
}

/**
 * Was eine Achse im Entwicklungsnetz sagt. Kein Mittel über Tests und keine
 * Richtung aus einem Teil davon: «besser» heisst, JEDER Test der Achse ist
 * besser. Sonst wird gezählt («1 von 3 Tests besser»).
 * `mixed`: nicht einig, mit mindestens einem Rückschritt. `partial`: nicht
 * einig, ohne Rückschritt, mit mindestens einem Fortschritt.
 * `few`: gemessen, aber noch ohne zweite vergleichbare Messung. `open`: verglichen, ohne Urteil.
 */
export type AxisDevelopment = 'better' | 'worse' | 'mixed' | 'partial' | 'within_noise' | 'open' | 'few' | 'missing'

export function axisDevelopment(rows: DevelopmentRow[], axisId: string): { state: AxisDevelopment; rows: DevelopmentRow[]; better: number; worse: number; total: number } {
  const own = rows.filter((r) => r.axisIds.includes(axisId))
  const count = (v: DevelopmentRow['verdict']) => own.filter((r) => r.verdict === v).length
  const better = count('better')
  const worse = count('worse')
  const total = own.length
  const state: AxisDevelopment = total === 0 ? 'missing'
    : better === total ? 'better'
    : worse === total ? 'worse'
    : worse > 0 ? 'mixed'
    : better > 0 ? 'partial'
    : count('within_noise') === total ? 'within_noise'
    : own.every((r) => r.comparison == null) ? 'few'
    : 'open'
  return { state, rows: own, better, worse, total }
}

/**
 * Der Zielstand einer Achse: bei mehreren Zielen das am weitesten offene,
 * damit ein erreichtes Ziel ein offenes nicht verdeckt. `percent` null heisst:
 * kein Ziel, keine Messung dazu oder kein berechenbarer Anteil. `open`: ein
 * Ziel der Achse ist nicht erreicht oder noch ohne Messung.
 */
export function axisGoal(rows: GoalRow[], axisId: string): { percent: number | null; open: boolean; lead: GoalRow | null; rows: GoalRow[] } {
  const own = rows.filter((r) => r.axisIds.includes(axisId))
  const open = own.filter((r) => !r.progress?.reached)
  const pool = open.length > 0 ? open : own
  // Unter den offenen zählt der kleinste Anteil; ohne berechenbaren Anteil wird keiner erfunden.
  const lead = [...pool].sort((a, b) => (a.progress?.percent ?? 101) - (b.progress?.percent ?? 101))[0] ?? null
  return { percent: lead?.progress?.percent ?? null, open: open.length > 0, lead, rows: own }
}

export interface Regression {
  testSlug: string
  result: StoredResult
  report: ChangeReport
}

export interface FocusWithoutComparison {
  /** Entwicklungsmöglichkeiten «Entwicklung» aus `staerken.ts`, neueste zuerst. */
  regressions: Regression[]
  /** Ein gemeldeter Rückgang, der anhält (`staerken.ts`, «gehalten»). */
  held: { testSlug: string; held: HeldChange }[]
  /** Entwicklungsmöglichkeiten «Ziel» aus `staerken.ts`, der grösste Anteil des Wegs offen zuerst. */
  openGoals: GoalRow[]
  /** Ziele ohne Messung: kein Abstand bekannt. */
  goalsWithoutMeasurement: GoalRow[]
  /** Nach dem Wiederholungsabstand fällig, am längsten her zuerst. */
  due: DueTest[]
  /** Offene Ziele und Rückschritte, die heute nicht gewertet werden (`staerken.ts`). */
  ruhend: Ruhend[]
}

/** Ohne Angaben zur Person: gilt nur, wo kein fertiges Stärkenprofil mitgegeben wird. */
const ohnePerson = (goals: Record<string, number>, disciplineId: string | null) =>
  ({ sex: null, birthDate: null, disciplineId, additionalDisciplineIds: [], testGoals: goals }) as unknown as StoredAthlete['profile']

/**
 * Drei getrennte Listen, KEINE Gesamtrangfolge: ein Rückschritt, ein offenes
 * Ziel und eine alte Messung sind keine vergleichbaren Grössen. Sortiert wird
 * nur innerhalb einer Liste nach einer Grösse, die dort dieselbe Bedeutung hat.
 *
 * WAS Rückschritt und offenes Ziel ist, entscheidet allein `staerken.ts`; hier
 * kommen nur die Zahlen zur Anzeige dazu.
 */
export function focusWithoutComparison(
  results: StoredResult[],
  goals: Record<string, number>,
  disciplineId: string | null,
  reminders: ReminderSettings,
  asOf: Date = new Date(),
  profil: StaerkenProfil = staerkenProfil({ profile: ohnePerson(goals, disciplineId), results }, asOf),
): FocusWithoutComparison {
  const usable = defined(results)
  const regressions = profil.moeglichkeiten.flatMap((a) => {
    if (a.grundlage !== 'entwicklung') return []
    const result = latestOf(usable, a.testSlug)
    return [{ testSlug: a.testSlug, result, report: changeReport(usable, result) }]
  })
  const openGoals = profil.moeglichkeiten.flatMap((a) =>
    a.grundlage !== 'ziel' ? [] : [{ testSlug: a.testSlug, goal: a.progress.goal, axisIds: axesOfTest(results, a.testSlug, disciplineId), progress: a.progress, withinNoise: a.knapp }],
  )
  return {
    regressions,
    held: profil.verlauf.flatMap((a) => (a.grundlage === 'entwicklung' && a.art === 'gehalten' && a.held.verdict === 'worse' ? [{ testSlug: a.testSlug, held: a.held }] : [])),
    // Ohne Anteil (Ausgangswert gleich Ziel) lässt sich nichts einreihen: ans Ende.
    openGoals: openGoals.sort((a, b) => (a.progress.percent ?? 101) - (b.progress.percent ?? 101)),
    goalsWithoutMeasurement: goalRows(results, goals, disciplineId).filter((r) => !r.progress),
    due: dueTests(results, reminders, asOf).filter((d) => d.overdueDays >= 0),
    ruhend: profil.ruhend,
  }
}

export interface GroupCount {
  /** Wie viele auf dieser Achse eine Aussage haben (Nenner). */
  judged: number
  /** Davon: mit Rückschritt bzw. mit erreichtem Ziel. */
  hit: number
}

/** Spaltenfuss der Gruppenansicht, Entwicklung: eine Zählung, kein Gruppenwert. */
export function countWorse(states: AxisDevelopment[]): GroupCount {
  const judged = states.filter((s) => s !== 'open' && s !== 'few' && s !== 'missing')
  return { judged: judged.length, hit: judged.filter((s) => s === 'worse' || s === 'mixed').length }
}

/** Spaltenfuss der Gruppenansicht, Ziele: erreicht ist eine Achse, wenn auch ihr fernstes Ziel erreicht ist. Ein offenes ohne Anteil zählt als nicht erreicht. */
export function countReached(cells: { percent: number | null; open: boolean }[]): GroupCount {
  const judged = cells.filter((c) => c.open || c.percent != null)
  return { judged: judged.length, hit: judged.filter((c) => !c.open && c.percent! >= 100).length }
}
