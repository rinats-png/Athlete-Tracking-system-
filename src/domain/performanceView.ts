import { unvaluedAxis } from '@/domain/uncounted'
import { incomparableReason, notAborted } from '@/domain/protocolMatch'
import type { RatingContext } from '@/domain/referenceSelection'
import { judgedChange, type JudgedChange } from '@/domain/performanceAssessment'
import { disciplineById, coreSlugs } from '@/data/sportProfiles'
import { unratedAxesBlocking } from '@/domain/performanceScore'
import { RECENCY_FULL_DAYS } from '@/domain/analytics'
import { blockingGaps, BLOCKING_GAPS, testGaps, type GapKind, type TestGaps } from '@/domain/testGaps'
import { resolveMaxAge, type MaxAgeSettings } from '@/domain/testMaxAge'
import { EMPTY_MAX_AGE } from '@/domain/testMaxAgeEdit'
import { nextTests, type NextTestSuggestion } from '@/domain/nextTest'
import { OPEN_AXIS_MAX_SCORE, requirementGap, type RequirementRow } from '@/domain/requirementGap'
import { radarProfile } from '@/lib/scoring'
import type { StoredAthlete, StoredResult, StoredWorkout } from '@/lib/store/localStore'
import { axesByBasis } from '@/domain/comparisonBasis'
import type { AxisBasis, RadarAxis } from '@/types/domain'
import { localDay } from '@/domain/diary'
import { ratingContextOf } from '@/domain/referenceSelection'

/**
 * Heute und Performance des Athleten (Produktdoktrin §4, §8, §10, §14).
 *
 * Diese Datei sortiert und beschriftet, was die Rechenstellen schon liefern
 * (`radarProfile`, `requirementGap`, `changeReport`, `nextTests`,
 * `testGaps`). Sie rechnet keine neue Leistungszahl und urteilt nicht
 * über die Person: «Lücke» heißt immer die größte MESSBARE Lücke im
 * vorhandenen Profil, und eine Veränderung ist nur so stark wie der
 * Messfehler es erlaubt.
 */

export interface Coverage {
  /** Kerntests der Hauptsportart, die im Fenster mindestens einmal bewertet gemessen sind. */
  measured: number
  /** Kerntests der Hauptsportart insgesamt. */
  total: number
  missing: string[]
  /** Gemessen, aber älter als die Aktualitätsgrenze der App. */
  stale: string[]
}

/** Das Profil rechnet auf die letzten 18 Monate; die Abdeckung ebenso. */
export const COVERAGE_WINDOW_DAYS = 548

/**
 * Assessment Coverage als ANZAHL («6 von 8 Kerntests»), nie als Prozent
 * (KYDON-Festlegung; die Doktrin §14/§22 zeigt selbst ein Prozentbeispiel):
 * ein Prozentwert klänge wie eine Bereitschaft.
 */
export function assessmentCoverage(disciplineId: string | null | undefined, results: StoredResult[], asOf: Date = new Date()): Coverage | null {
  const discipline = disciplineId ? disciplineById(disciplineId) : undefined
  if (!discipline) return null
  const core = coreSlugs(discipline)
  if (core.length === 0) return null
  const now = asOf.getTime()
  const age = (r: StoredResult) => (now - new Date(r.performedAt).getTime()) / 86_400_000
  const missing: string[] = []
  const stale: string[] = []
  let measured = 0
  for (const slug of core) {
    const own = results.filter((r) => r.testSlug === slug && r.score != null && notAborted(r) && age(r) <= COVERAGE_WINDOW_DAYS)
    if (own.length === 0) {
      missing.push(slug)
      continue
    }
    measured++
    if (Math.min(...own.map(age)) > RECENCY_FULL_DAYS) stale.push(slug)
  }
  return { measured, total: core.length, missing, stale }
}

export interface BasisSummary {
  /** `true`: gezählt über die Kerntests der Sportart; sonst über die gemessenen Tests. */
  sport: boolean
  measured: number
  total: number
  /** Wie viele gemessene Tests die Lücke haben. */
  counts: Record<Exclude<GapKind, 'unmeasured'>, number>
  /** Je Test die Lücken; bei einer Sportart auch die ungemessenen Kerntests. */
  tests: TestGaps[]
  /** Kein Test ist frei von sperrenden Lücken: die häufigste davon; sonst `null`. */
  thinGap: GapKind | null
}

/** Die Datenlage als zählbare Angaben, ohne Stufe und ohne Mischzahl (docs/sprint/BELASTBARKEIT.md). */
export function basisSummary(
  disciplineId: string | null | undefined,
  results: StoredResult[],
  context: RatingContext,
  asOf: Date = new Date(),
  maxAge: MaxAgeSettings = EMPTY_MAX_AGE,
): BasisSummary {
  const coverage = assessmentCoverage(disciplineId, results, asOf)
  const slugs = coverage
    ? coreSlugs(disciplineById(disciplineId!)!)
    : [...new Set(results.filter((r) => r.score != null).map((r) => r.testSlug))]
  const unmeasured = new Set(coverage?.missing ?? [])
  const tests = slugs.map((slug) => testGaps(unmeasured.has(slug) ? [] : results, slug, context, resolveMaxAge(slug, maxAge).days, asOf))
  const measured = tests.filter((t) => !t.gaps.includes('unmeasured'))
  const count = (kind: GapKind) => tests.filter((t) => t.gaps.includes(kind)).length
  const thin = measured.every((t) => blockingGaps(t).length > 0)
  return {
    sport: coverage != null,
    measured: measured.length,
    total: slugs.length,
    counts: { unusable: count('unusable'), otherProcedure: count('otherProcedure'), noRepeat: count('noRepeat'), stale: count('stale'), noScatter: count('noScatter'), noGroup: count('noGroup') },
    tests,
    thinGap: thin ? [...BLOCKING_GAPS].sort((a, b) => count(b) - count(a))[0] ?? null : null,
  }
}

/** Dieselben Angaben als flache Zahlen für Fakten (Ask KYDON, Montagsbrief). */
export const basisFacts = (b: BasisSummary) => ({ sport: b.sport ? 1 : 0, measured: b.measured, total: b.total, ...b.counts })

export interface RecentChange {
  slug: string
  result: StoredResult
  report: JudgedChange
}

/**
 * Die jüngste Veränderung je Test, mit Urteil gegen den Messfehler.
 * Belegte Veränderungen («besser», «schlechter») stehen vor «im Rauschen»;
 * Erstmessungen erscheinen nicht, weil es nichts zu vergleichen gibt.
 */
export function recentChanges(results: StoredResult[], limit = 3, context?: RatingContext): RecentChange[] {
  const latest = new Map<string, StoredResult>()
  for (const r of results) {
    if (r.score == null || incomparableReason(r)) continue
    const cur = latest.get(r.testSlug)
    if (!cur || r.performedAt > cur.performedAt) latest.set(r.testSlug, r)
  }
  const all = [...latest.entries()]
    .map(([slug, result]) => ({ slug, result, report: judgedChange(results, result, context) }))
    .filter((c) => c.report.verdict !== 'first')
  const rank = (c: RecentChange) => (c.report.verdict === 'better' || c.report.verdict === 'worse' ? 0 : 1)
  return all.sort((a, b) => rank(a) - rank(b) || b.result.performedAt.localeCompare(a.result.performedAt)).slice(0, limit)
}

/** In wie vielen Tests die jüngste Messung besser oder schlechter ist, von wie vielen beurteilten. */
export function changeCounts(changes: RecentChange[]): { better: number; worse: number; count: number } {
  const of = (verdict: string) => changes.filter((c) => c.report.verdict === verdict).length
  const [better, worse] = [of('better'), of('worse')]
  return { better, worse, count: better + worse + of('within_noise') }
}

export type ReferenceStatus = 'referenced' | 'noReference' | 'unvalued' | 'unmeasured'

export interface DimensionRow {
  axisId: string
  /** Perzentil gegenüber der Referenz, nur bei `referenced`. */
  score: number | null
  status: ReferenceStatus
  testCount: number
  latestPerformedAt: string | null
  /** Die Vergleichsgruppe des Perzentils. */
  basis: AxisBasis | null
  /** Prozent der eigenen Bestleistung — auch ohne Referenz; null vor der zweiten gleichen Messung. */
  personal: number | null
  ageDays: number | null
  /** Ob die Achse als offen gilt (hohe Anforderung, Perzentil unter der Referenzmitte). */
  open: boolean
}

/** Die Achsen des Profils mit dem, was zu ihrer Belastbarkeit gehört. */
export function dimensionRows(axes: RadarAxis[], gapRows: RequirementRow[], asOf: Date = new Date(), personalAxes: RadarAxis[] = []): DimensionRow[] {
  const personal = new Map(personalAxes.map((a) => [a.axisId, a.score]))
  const open = new Set(gapRows.filter((r) => r.open).map((r) => r.axisId))
  return axes.map((a) => ({
    axisId: a.axisId,
    score: a.score,
    status: a.score != null ? 'referenced' : a.hasData ? 'noReference' : 'unmeasured',
    testCount: a.testCount,
    latestPerformedAt: a.latestPerformedAt,
    basis: a.basis ?? null,
    personal: personal.get(a.axisId) ?? null,
    ageDays: a.latestPerformedAt ? Math.max(0, Math.round((asOf.getTime() - new Date(a.latestPerformedAt).getTime()) / 86_400_000)) : null,
    open: open.has(a.axisId),
  }))
}

export interface AthleteToday {
  hasData: boolean
  basis: BasisSummary
  coverage: Coverage | null
  changes: RecentChange[]
  /** Der jüngste Test, bei dem eine Veränderung anhält, auch wenn er nicht unter `changes` steht. */
  held: RecentChange | null
  changeCounts: ReturnType<typeof changeCounts>
  /** Die einzige offene Achse; bei mehreren wird keine vorgewählt (`openGaps`). */
  gap: RequirementRow | null
  /** Gemessene Achsen ohne Einstufung, solange keine Achse eingestuft ist: der Grund für leere Karten. */
  unrated: number
  /** Mindestens eine Achse ist eingestuft. Ohne sie ist «keine Lücke» keine Aussage. */
  anyRated: boolean
  openGaps: RequirementRow[]
  /** Höchstes Perzentil INNERHALB der Gruppe, gegen die die meisten Achsen stehen; ohne zweite Achse dort kein Vergleich. */
  strongest: (RequirementRow & { basis: AxisBasis | null }) | null
  nextTest: NextTestSuggestion | null
  event: { name: string; on: string; daysLeft: number } | null
  workoutToday: StoredWorkout | null
  dimensions: DimensionRow[]
}

/** Ortstag des Geräts, nicht der UTC-Tag (R11.5). */
const dayOf = (d: Date) => localDay(d)

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000

export function athleteToday(athlete: Pick<StoredAthlete, 'profile' | 'results' | 'workouts'>, asOf: Date = new Date(), maxAge?: MaxAgeSettings): AthleteToday {
  const { profile, results } = athlete
  const scored = results.filter((r) => r.score != null)
  const axes = radarProfile(scored, 'population', asOf, profile.disciplineId, ratingContextOf(profile))
  const gapAll = requirementGap(axes, profile.disciplineId)
  const openGaps = gapAll.ranked.filter((r) => r.open)
  const gap = openGaps.length === 1 ? openGaps[0] : null
  const group = axesByBasis(axes.filter((a) => gapAll.ranked.some((r) => r.axisId === a.axisId)))[0] ?? []
  const highest = group.length >= 2 ? [...group].sort((a, b) => b.score - a.score)[0] : null
  // Unter der Referenzmitte ist auch der höchste Stand keine Stärke.
  const top = highest && highest.score >= OPEN_AXIS_MAX_SCORE ? highest : null
  const topRow = top ? gapAll.ranked.find((r) => r.axisId === top.axisId) : null
  const strongest = top && topRow ? { ...topRow, basis: top.basis ?? null } : null
  const today = dayOf(asOf)
  const comp = profile.competition
  const event = comp && comp.on >= today ? { name: comp.name, on: comp.on, daysLeft: Math.round(dayNumber(comp.on) - dayNumber(today)) } : null
  const suggestions = nextTests(
    {
      disciplineId: profile.disciplineId,
      additionalDisciplineIds: profile.additionalDisciplineIds,
      goalKey: profile.goalKey,
      sex: profile.sex,
      birthDate: profile.birthDate,
      reminderIntervalDays: profile.reminderIntervalDays,
      results,
    },
    asOf,
  )
  const changes = recentChanges(results, Infinity, ratingContextOf(profile))
  return {
    hasData: scored.length > 0,
    basis: basisSummary(profile.disciplineId, results, ratingContextOf(profile), asOf, maxAge),
    coverage: assessmentCoverage(profile.disciplineId, results, asOf),
    changes: changes.slice(0, 3),
    held: changes.find((c) => c.report.held) ?? null,
    changeCounts: changeCounts(changes),
    gap,
    openGaps,
    strongest,
    nextTest: suggestions[0] ?? null,
    event,
    workoutToday: athlete.workouts.find((w) => w.day === today) ?? null,
    unrated: unratedAxesBlocking(axes, 1),
    anyRated: axes.some((a) => a.score != null),
    dimensions: dimensionRows(axes, [...gapAll.ranked, ...gapAll.unmeasured, ...gapAll.unweighted], asOf, radarProfile(scored, 'personal_best', asOf, profile.disciplineId)).map((row) =>
      row.status === 'unmeasured' && unvaluedAxis(athlete.results, row.axisId) ? { ...row, status: 'unvalued' as const } : row,
    ),
  }
}
