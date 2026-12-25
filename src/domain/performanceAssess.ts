import { notAborted } from '@/domain/protocolMatch'
import type { StoredResult } from '@/lib/store/localStore'
import { type RatingContext, type RatingGap, selectForResult, type Candidate, ratable } from '@/domain/referenceSelection'
import { type PublishedError, PUBLISHED_ERRORS } from '@/data/measurementError'
import { confirmationOf, heldChange, deviceStated, onePerDay, COMPARISON_WINDOW, MIN_POINTS_FOR_VERDICT, judgeAgainst, earlierComparable, changeReport, comparisonWindow, readingStep } from '@/domain/change'
import { getTest } from '@/data/testCatalog'
import { testTrend } from '@/domain/analytics'
import { resolveMaxAge, EMPTY_MAX_AGE } from '@/domain/testMaxAge'
import { type ComparisonKey, type LiteratureGap, eligible, literatureGaps, publishedErrorFor, type PerformanceAssessment, type Stage, NO_PERSON, literatureJudge, personalJudge, type AssessmentOptions, type ComparisonOption, type UnavailableReason } from './performanceAssessment'

/** Teil von `performanceAssessment.ts`, den der Start nicht braucht. Von dort weitergereicht. */

export const COMPARISON_KEYS: ComparisonKey[] = ['previous', 'baseline', 'average', 'best', 'longterm', 'reference', 'sport', 'organisation']

/** Welche Angaben für ein Urteil mit Literaturwert noch fehlen; leer, wenn keiner in Frage kommt oder einer schon gilt. */
export function missingForLiterature(result: StoredResult, context: RatingContext, earlier: StoredResult[], entries: PublishedError[] = PUBLISHED_ERRORS): LiteratureGap[] {
  const gaps = eligible(result, earlier, entries).flatMap((e) => [literatureGaps(e, [result, ...earlier], context) ?? []]).filter((g) => g.length > 0)
  return publishedErrorFor(result, context, earlier, entries) ? [] : (gaps.sort((a, b) => a.length - b.length)[0] ?? [])
}

/**
 * Ein auffälliger Wert unter den vier Vergleichsmessungen: Test nach Dixon,
 * Grenze 0,829 für vier Werte (95 %), und die Lücke ist grösser als ein
 * Ableseschritt.
 *
 * MITTEL ODER MEDIAN: geurteilt wird immer gegen das Mittel. Der Median liegt
 * bei einem Ausreisser zwar näher am wahren Wert, macht das Urteil aber nicht
 * besser: mit derselben Streuung rechnet er gleich, mit einer robusten
 * braucht er bei vier Werten den fast zehnfachen Faktor und übersieht ohne
 * Ausreisser jede dritte Änderung, die das Mittel erkennt
 * (`scripts/aenderungsregelSim.ts`). Deshalb steht er als Hinweis daneben.
 */
const DIXON_Q95_N4 = 0.829

function outlierIn(window: StoredResult[], step: number | null): PerformanceAssessment['outlier'] {
  if (window.length !== COMPARISON_WINDOW) return null
  const s = [...window].sort((a, b) => (a.score as number) - (b.score as number))
  const v = s.map((r) => r.score as number)
  const range = v[3] - v[0]
  const [low, high] = [v[1] - v[0], v[3] - v[2]]
  const gap = Math.max(low, high)
  // Ohne bekannten Schritt müssen sich auch die übrigen drei unterscheiden: sonst entscheidet die Rundung.
  const rest = high >= low ? v[2] - v[0] : v[3] - v[1]
  if (range <= 0 || gap / range <= DIXON_Q95_N4 || (step == null ? rest === 0 : gap <= step * (1 + 1e-9))) return null
  const odd = high >= low ? s[3] : s[0]
  return { value: odd.score as number, performedAt: odd.performedAt, mean: v.reduce((a, b) => a + b, 0) / 4, median: (v[1] + v[2]) / 2 }
}

const text = (v: string | number | null | undefined) => (v == null ? '' : String(v).trim())

function changedConditions(now: StoredResult, before: StoredResult | null): PerformanceAssessment['conditions'] {
  if (!before) return []
  return (['surface', 'equipment', 'timeOfDay', 'trainingStatus', 'temperatureC'] as const)
    .map((field) => ({ field, now: text(now.context?.[field]), before: text(before.context?.[field]) }))
    .filter((c) => c.now !== '' && c.before !== '' && c.now.toLowerCase() !== c.before.toLowerCase())
}

const stageOf = (count: number): Stage => (count <= 1 ? 'first' : count === 2 ? 'second' : count < MIN_POINTS_FOR_VERDICT ? 'early' : 'established')

/** Wie {@link judgedChange}, gegen ausgewählte frühere Messungen. */
export function judgedBetween(results: StoredResult[], result: StoredResult, base: StoredResult[], context: RatingContext = NO_PERSON, published?: PublishedError[]) {
  return judgeAgainst(results, result, base, personalJudge(results, result, context, published))
}

export function assessPerformance(results: StoredResult[], result: StoredResult, options: AssessmentOptions = {}): PerformanceAssessment {
  const context = options.context ?? NO_PERSON
  const slug = result.testSlug
  const lower = getTest(slug)?.direction === 'lower_is_better'
  const score = result.score as number
  const earlier = result.score == null ? [] : earlierComparable(results, result)
  const count = earlier.length + 1
  const literature = publishedErrorFor(result, context, earlier, options.published)
  const judge = literatureJudge(literature)
  const report = changeReport(results, result, judge)
  const previous = report.previous
  const series = [...earlier, result]
  const trend = count >= 3 ? testTrend(series, slug) : null
  const trending = trend != null && trend.label !== 'insufficient'
  const best = earlier.length ? earlier.reduce((a, b) => (lower ? (b.score as number) < (a.score as number) : (b.score as number) > (a.score as number)) ? b : a) : null
  const isBest = best != null && (lower ? score <= (best.score as number) : score >= (best.score as number))
  const window = comparisonWindow(earlier, result)
  const decided = report.verdict === 'better' || report.verdict === 'worse' || report.verdict === 'within_noise' ? report.verdict : null

  return {
    stage: stageOf(count),
    count,
    otherProtocol: report.otherProtocol,
    previous,
    observed: report.sincePrevious && { ...report.sincePrevious, days: report.daysSincePrevious ?? 0 },
    tendency: trending && trend.tendency ? { direction: trend.tendency, provisional: trend.label === 'unclear', points: trend.points, spanDays: trend.spanDays } : null,
    reliable: {
      verdict: decided,
      basis: report.basis,
      // Ein abgebrochener Versuch ist keine «erste Messung»: er wird mit nichts verglichen.
      reason: previous ? report.reason : notAborted(result) ? 'first' : 'too_few',
      missing: Math.max(0, MIN_POINTS_FOR_VERDICT - count),
      comparedTo: report.comparedTo,
      base: report.base,
      difference: report.difference,
      changePercent: report.changePercent,
      detectable: report.detectable,
      literature: report.basis === 'published' ? literature : null,
      literatureMissing: report.reason === 'too_few' ? missingForLiterature(result, context, earlier, options.published) : [],
    },
    confirmation: confirmationOf(results, result, judge),
    previousConfirmation: confirmedBefore(),
    held: heldChange(results, result),
    deviceMissing: decided != null && !deviceStated(result),
    best: best && { isBest, value: isBest ? score : (best.score as number), before: best.score as number, performedAt: isBest ? result.performedAt : best.performedAt },
    comparisons: comparisonsFor(),
    series: result.score == null ? [] : series,
    trend: trending ? trend : null,
    conditions: changedConditions(result, previous),
    longGapDays: previous && (report.daysSincePrevious ?? 0) > resolveMaxAge(slug, options.maxAge ?? EMPTY_MAX_AGE).days ? report.daysSincePrevious : null,
    outlier: outlierIn(window, readingStep(slug)),
  }

  /** Hat DIESE Messung ein Urteil über die davor bestätigt oder nicht? */
  function confirmedBefore(): PerformanceAssessment['previousConfirmation'] {
    const before = onePerDay(earlier, result).at(-1)
    const state = before && confirmationOf(results, before)
    return state === 'confirmed' || state === 'not_confirmed' ? state : null
  }

  function comparisonsFor(): ComparisonOption[] {
    const empty = (key: ComparisonKey, personal: boolean, reason: UnavailableReason, gap: RatingGap | null = null): ComparisonOption => ({
      key, personal, available: false, reason, gap, base: null, difference: null, changePercent: null, verdict: null, verdictReason: null, detectable: null, detectablePercent: null, literature: null, reference: null, level: null,
    })
    const own = (key: ComparisonKey, base: StoredResult[], judged = true): ComparisonOption => {
      const c = judgeAgainst(results, result, base, judge)
      return {
        ...empty(key, true, 'first'), available: true, reason: null, base: c.base, difference: c.difference, changePercent: c.changePercent,
        ...(judged && { verdict: c.verdict, verdictReason: c.reason, detectable: c.detectable, detectablePercent: c.detectablePercent, literature: c.basis === 'published' ? literature : null }),
      }
    }
    const missing: UnavailableReason = earlier.length === 0 ? 'first' : 'same_as_previous'
    const many = earlier.length >= 2

    const selection = result.score == null ? null : selectForResult(result, context)
    const isSport = (c: Candidate) => c.reasons.includes('own_discipline')
    const isOrganisation = (c: Candidate) => c.comparison.entry.categories?.includes('T') ?? false
    const others = selection?.all ?? []
    // Führt ein Vergleich, erklärt sein Grund (`source_band`) nicht, warum eine ANDERE Gruppe fehlt.
    const gap = selection?.primary ? null : selection?.gap
    const external = (key: ComparisonKey, match: (c: Candidate) => boolean, reason: UnavailableReason): ComparisonOption => {
      // Zuerst eine Gruppe mit Rang (Perzentil oder Band der Quelle), sonst die erste zur Orientierung.
      const hit = others.find((c) => match(c) && ratable(c.comparison)) ?? others.find(match)
      if (!hit) return empty(key, false, reason, reason === 'no_reference' ? (gap ?? 'no_reference') : null)
      return { ...empty(key, false, reason), available: true, reason: null, reference: hit.comparison, level: hit.level }
    }

    return [
      earlier.length ? own('previous', [earlier[earlier.length - 1]]) : empty('previous', true, 'first'),
      many ? own('baseline', [earlier[0]]) : empty('baseline', true, missing),
      earlier.length >= COMPARISON_WINDOW ? own('average', window) : empty('average', true, many ? 'needs_five' : missing),
      // Der beste von mehreren Werten liegt fast immer über dem üblichen Niveau: ein Urteil dagegen wäre schief.
      best ? own('best', [best], false) : empty('best', true, 'first'),
      trending
        ? {
            ...empty('longterm', true, 'too_few'), available: true, reason: null,
            difference: trend.changeOverSpan,
            changePercent: trend.changeOverSpanPercent,
            verdict: ({ improving: 'better', declining: 'worse', stable: 'within_noise', unclear: 'unknown_error', insufficient: 'unknown_error' } as const)[trend.label],
          }
        : empty('longterm', true, earlier.length === 0 ? 'first' : 'too_few'),
      external('reference', (c) => !isSport(c) && !isOrganisation(c), 'no_reference'),
      external('sport', (c) => isSport(c) && !isOrganisation(c), context.disciplineIds.length === 0 ? 'no_sport' : 'no_reference'),
      external('organisation', isOrganisation, 'no_organisation'),
    ]
  }
}
