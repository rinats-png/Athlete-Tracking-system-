import type { MaxAgeSettings } from '@/domain/testMaxAge'
import { unvaluedAxis } from '@/domain/uncounted'
import { getTest, TEST_CATALOG } from '@/data/testCatalog'
import { PERFORMANCE_DIMENSIONS } from '@/types/domain'
import { coveredDimensions } from '@/domain/assessment'
import { assessQuality } from '@/domain/dataQuality'
import { staerkenProfil } from '@/domain/staerken'
import type { PerformanceDimension } from '@/types/domain'
import { suggestsFromFeedback, type PlanMode } from '@/domain/planMode'
import { emphasisConfidence, emphasisFor, type Emphasis } from '@/domain/emphasis'
import type { StoredAssessment, StoredAthlete, StoredResult } from '@/lib/store/localStore'
import { daysSince, localDay, resultDay, shiftDay } from '@/domain/diary'

/**
 * Ableitungen aus dem Profil.
 *
 * Diese Datei hält sich an drei Grenzen, und alle drei sind harte Grenzen:
 *
 * 1. KEINE MEDIZIN. Kein Befund, keine Diagnose, keine Therapie, keine
 *    Aussage über Gesundheit, Verletzungsrisiko oder Krankheit. Was hier
 *    entsteht, sind Hinweise auf die Datenlage und auf Leistungsunterschiede
 *    gegenüber den eigenen Messungen und Zielen.
 *
 * 2. KEINE ERFUNDENE WISSENSCHAFT. Jeder Hinweis nennt die Regel, aus der er
 *    entstanden ist, und die Messungen, auf denen sie fusst. Es gibt keine
 *    Aussage ohne nachvollziehbare Herleitung und keinen Verweis auf Studien,
 *    die hier nicht hinterlegt sind.
 *
 * 3. KEIN TRAININGSPLAN. KYDON misst und ordnet ein. Ein Hinweis lautet
 *    «dieser Test ist gesunken» — nicht «mach dreimal
 *    die Woche Intervalle».
 */

// Stärken und Entwicklungsmöglichkeiten: `staerken.ts`.

export type Evidence = 'strong' | 'moderate' | 'weak'

/** Nur Datenmenge, keine Belegstärke; nicht als «belegt» anzeigen. */
function evidenceFrom(measurements: number): Evidence {
  if (measurements >= 3) return 'strong'
  if (measurements === 2) return 'moderate'
  return 'weak'
}

function measurementsPerDimension(results: StoredResult[]): Map<PerformanceDimension, number> {
  const counts = new Map<PerformanceDimension, number>()
  for (const result of results) {
    if (result.score == null) continue
    const test = getTest(result.testSlug)
    if (!test) continue
    for (const dimension of Object.keys(test.dimensionMetrics) as PerformanceDimension[]) {
      counts.set(dimension, (counts.get(dimension) ?? 0) + 1)
    }
  }
  return counts
}

// --- Hinweise ----------------------------------------------------------------

export type RecommendationKind =
  | 'measure_missing_axis'
  | 'retest_stale'
  | 'deepen_axis'
  | 'address_limiter'
  | 'improve_data_quality'
  | 'add_profile_data'

export interface Recommendation {
  kind: RecommendationKind
  /** Kleiner ist wichtiger. Nur Reihenfolge, keine Bewertung. */
  priority: number
  /** Wie gut ist der Hinweis belegt? Bezieht sich auf die Datenlage. */
  evidence: Evidence
  /** Werte für die Übersetzung — die Regel wird in der UI ausformuliert. */
  values: Record<string, string | number>
  /** Konkreter Testvorschlag, sofern die Regel einen nennt. */
  suggestedTestSlugs: string[]
  /** Betroffene Achse, sofern es eine gibt. */
  dimension: PerformanceDimension | null
  /**
   * Trainingsschwerpunkt (§30) — nur bei Hinweisen zu einer schwächeren
   * Achse. Ausdrücklich eine Performance-Empfehlung und keine
   * trainingsplanerische oder medizinische Beratung: benannt werden die
   * Qualitäten, die die Achse ausmachen, ein Umfang als Bandbreite und die
   * Tests, mit denen sich der Fortschritt nachprüfen lässt. Keine Übungen,
   * keine Sätze, keine Wiederholungen — die App kennt weder Vorgeschichte
   * noch Belastbarkeit des Athleten.
   */
  emphasis: Emphasis | null
  /** Belastbarkeit des Schwerpunkts, geerbt von der Achse. */
  emphasisConfidence: 'high' | 'medium' | 'low' | null
}

/** Ab wann eine Messung als veraltet gilt und wiederholt werden sollte. */
export const RETEST_AFTER_DAYS = 120

/**
 * Hinweise aus dem Bestand.
 *
 * Jeder Hinweis ist eine Regel, keine Empfehlung im Sinne einer
 * Trainingsberatung. Die Reihenfolge folgt dem Nutzen für die Aussagekraft
 * des Profils: erst was fehlt, dann was veraltet ist, dann was dünn belegt
 * ist, erst danach die inhaltliche Beobachtung.
 *
 * Diese Reihenfolge ist Absicht. Ein Hinweis auf eine schwache Achse ist nur
 * so viel wert wie die Messung dahinter — deshalb kommt die Datenlage zuerst.
 */
export function recommendations(
  results: StoredResult[],
  profile: InsightProfile,
  asOf: Date = new Date(),
  /** Der Schwerpunkt ist eine ungeprüfte Trainingsempfehlung: nur in der Vorschau (Regel 11). */
  mode: PlanMode = 'off',
  /** Eingestelltes Höchstalter; ohne gilt die Vorgabe. */
  maxAge?: MaxAgeSettings,
): Recommendation[] {
  const out: Recommendation[] = []
  const scored = results.filter((r) => r.score != null)

  // 1. Fehlender Vergleichskontext — ohne ihn gibt es keine Perzentile.
  if (profile.sex == null || profile.sex === 'other' || profile.birthDate == null) {
    out.push({
      kind: 'add_profile_data',
      priority: 0,
      evidence: 'strong',
      values: {},
      suggestedTestSlugs: [],
      dimension: null,
      emphasis: null,
      emphasisConfidence: null,
    })
  }

  // 2. Ungemessene Achsen.
  const covered = new Set(coveredDimensions(scored))
  for (const dimension of PERFORMANCE_DIMENSIONS) {
    if (covered.has(dimension)) continue
    out.push({
      kind: 'measure_missing_axis',
      priority: 1,
      evidence: 'strong',
      values: unvaluedAxis(results, dimension) ? { context: 'unvalued' } : {},
      suggestedTestSlugs: testsForDimension(dimension).slice(0, 2),
      dimension,
      emphasis: null,
      emphasisConfidence: null,
    })
  }

  // 3. Veraltete Messungen je Test.
  const latestPerTest = new Map<string, StoredResult>()
  for (const result of scored) {
    const current = latestPerTest.get(result.testSlug)
    if (!current || result.performedAt > current.performedAt) {
      latestPerTest.set(result.testSlug, result)
    }
  }
  for (const [testSlug, result] of latestPerTest) {
    const ageDays = daysSince(result.performedAt, asOf)
    if (ageDays < RETEST_AFTER_DAYS) continue
    out.push({
      kind: 'retest_stale',
      priority: 2,
      evidence: 'strong',
      values: { days: ageDays, measurements: scored.filter((r) => r.testSlug === testSlug).length },
      suggestedTestSlugs: [testSlug],
      dimension: getTest(testSlug)?.dimension ?? null,
      emphasis: null,
      emphasisConfidence: null,
    })
  }

  // 4. Achsen mit nur einer Messung — ein Schnappschuss, kein Profil.
  const counts = measurementsPerDimension(scored)
  for (const [dimension, count] of counts) {
    if (count !== 1) continue
    out.push({
      kind: 'deepen_axis',
      priority: 3,
      evidence: 'moderate',
      values: {},
      suggestedTestSlugs: testsForDimension(dimension).slice(0, 2),
      dimension,
      emphasis: null,
      emphasisConfidence: null,
    })
  }

  // 5. Messungen mit Vorbehalt.
  const questionable = scored.filter((r) => assessQuality(r, profile).status !== 'valid').length
  if (questionable > 0 && scored.length > 0) {
    out.push({
      kind: 'improve_data_quality',
      priority: 4,
      evidence: 'strong',
      values: { count: questionable, total: scored.length },
      suggestedTestSlugs: [],
      dimension: null,
      emphasis: null,
      emphasisConfidence: null,
    })
  }

  // 6. Erst zuletzt die inhaltliche Beobachtung: eine belegte Entwicklungsmöglichkeit je Test.
  const seen = new Set<string>()
  const profil = staerkenProfil({ profile: profile as StoredAthlete['profile'], results }, asOf, maxAge)
  // Ein offenes Ziel behält seinen Schwerpunkt, auch wenn für den Test zuerst der Rückgang steht.
  const offeneZiele = new Set(profil.moeglichkeiten.flatMap((a) => (a.grundlage === 'ziel' ? [a.testSlug] : [])))
  for (const aussage of profil.moeglichkeiten) {
    if (aussage.grundlage === 'anforderung' || seen.has(aussage.testSlug)) continue
    seen.add(aussage.testSlug)
    const dimension = getTest(aussage.testSlug)?.dimension ?? null
    const evidence = evidenceFrom(scored.filter((r) => r.testSlug === aussage.testSlug).length)
    out.push({
      kind: 'address_limiter',
      priority: 5,
      evidence,
      // `context` wählt den Wortlaut: aus einer Messung folgt nur Wiederholen.
      values: { grundlage: aussage.grundlage, context: aussage.grundlage },
      suggestedTestSlugs: [aussage.testSlug],
      dimension,
      // Nur hier: der Schwerpunkt gehört zur inhaltlichen Beobachtung, nicht
      // zu den Hinweisen auf die Datenlage.
      emphasis: offeneZiele.has(aussage.testSlug) && suggestsFromFeedback(mode) && dimension ? emphasisFor(dimension) : null,
      emphasisConfidence: emphasisConfidence(evidence),
    })
  }

  return out.sort((a, b) => a.priority - b.priority)
}

/** Tests, die auf eine Achse einzahlen — nach Katalogreihenfolge. */
export function testsForDimension(dimension: PerformanceDimension): string[] {
  return TEST_CATALOG.filter((test) => dimension in test.dimensionMetrics)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((test) => test.slug)
}

// --- Nächster Termin ---------------------------------------------------------

export interface NextAssessmentSuggestion {
  /** ISO-Tag. Null, wenn es noch keine Grundlage gibt. */
  date: string | null
  /** Auf welchen Abstand sich der Vorschlag stützt. */
  intervalDays: number
  /** Woraus der Termin stammt. `planned` = vom Nutzer festgelegt. */
  basis: 'planned' | 'last_assessment' | 'last_result' | 'none'
  /** Liegt der Termin bereits in der Vergangenheit? */
  overdue: boolean
}

/** Voreinstellung dieser App, keine Quelle. Ob sich in 90 Tagen etwas über den Messfehler hinaus ändert, ist nicht geprüft. */
export const DEFAULT_RETEST_INTERVAL_DAYS = 90

export function nextAssessment(
  assessments: StoredAssessment[],
  results: StoredResult[],
  asOf: Date = new Date(),
  intervalDays: number = DEFAULT_RETEST_INTERVAL_DAYS,
): NextAssessmentSuggestion {
  const today = localDay(asOf)


  // Eine Festlegung des Nutzers schlägt jeden gerechneten Vorschlag. Wer
  // seinen Termin verschoben hat, will ihn wiederfinden und nicht die
  // Voreinstellung der App.
  const planned = assessments
    .filter((a) => a.nextAssessmentOn != null)
    .sort((a, b) => (b.nextAssessmentOn as string).localeCompare(a.nextAssessmentOn as string))[0]

  if (planned?.nextAssessmentOn) {
    return {
      date: planned.nextAssessmentOn,
      intervalDays,
      basis: 'planned',
      overdue: planned.nextAssessmentOn < today,
    }
  }

  const lastCompleted = assessments
    .filter((a) => a.status === 'completed')
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn))[0]

  const lastResult = results
    .filter((r) => r.score != null)
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0]

  const anchor = lastCompleted?.performedOn ?? (lastResult ? resultDay(lastResult.performedAt) : null)
  const basis: NextAssessmentSuggestion['basis'] = lastCompleted
    ? 'last_assessment'
    : lastResult
      ? 'last_result'
      : 'none'

  if (!anchor) return { date: null, intervalDays, basis: 'none', overdue: false }

  const iso = shiftDay(anchor, intervalDays)

  return { date: iso, intervalDays, basis, overdue: iso < today }
}

// --- Gesamtbild --------------------------------------------------------------

export type InsightProfile = { sex: string | null; birthDate: string | null } & Partial<Omit<StoredAthlete['profile'], 'sex' | 'birthDate'>>

export interface InsightReport {
  recommendations: Recommendation[]
  next: NextAssessmentSuggestion
}

export function buildInsights(
  results: StoredResult[],
  assessments: StoredAssessment[],
  profile: InsightProfile,
  asOf: Date = new Date(),
  mode: PlanMode = 'off',
  maxAge?: MaxAgeSettings,
): InsightReport {
  return {
    recommendations: recommendations(results, profile, asOf, mode, maxAge),
    next: nextAssessment(assessments, results, asOf),
  }
}
