import { getTest } from '@/data/testCatalog'
import { PUBLISHED_ERRORS, type PublishedError } from '@/data/measurementError'
import type { ReferenceComparison } from '@/data/references'
import { testTrend, type Tendency, type Trend } from '@/domain/analytics'
import {
  changeReport, type ChangeReport, type Confirmation, confirmationOf, deviceStated, onePerDay, comparisonWindow, COMPARISON_WINDOW, earlierComparable, judgeAgainst, MIN_POINTS_FOR_VERDICT, readingStep,
  type ChangeJudgement, type ComparisonBase, type ErrorBasis, type JudgeOptions, type NoVerdictReason } from '@/domain/change'
import { procedureKeys, statedMethod } from '@/domain/protocolMatch'
import { sameDevice } from '@/domain/reactionTime'
import { ratable, selectForResult, subjectOf, type Candidate, type RatingContext, type RatingGap, type RatingLevel } from '@/domain/referenceSelection'
import { EMPTY_MAX_AGE, resolveMaxAge, type MaxAgeSettings } from '@/domain/testMaxAge'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Die gestufte persönliche Leistungsbewertung einer Messung
 * (docs/entscheidungen/LEISTUNGSBEWERTUNG.md).
 *
 * VIER AUSSAGEN, DIE NIE VERMISCHT WERDEN:
 *   `observed`   was sich an den Zahlen geändert hat — immer ab der zweiten,
 *   `tendency`   wohin die Reihe zeigt — ab der dritten, ausdrücklich vorläufig,
 *   `reliable`   ob die Änderung mehr ist als Schwankung — nur mit Grundlage
 *                (change.ts), nie wegen der Anzahl,
 *   `comparisons` mit Referenzgruppen — der Fremdvergleich (referenceSelection.ts).
 *
 * Bewertet wird der Stand zum Zeitpunkt der Messung: spätere Messungen zählen
 * nicht mit, eine alte Auswertung bleibt deshalb, wie sie war.
 */

export type Stage = 'first' | 'second' | 'early' | 'established'

export type ComparisonKey = 'previous' | 'baseline' | 'average' | 'best' | 'longterm' | 'reference' | 'sport' | 'organisation'
export const COMPARISON_KEYS: ComparisonKey[] = ['previous', 'baseline', 'average', 'best', 'longterm', 'reference', 'sport', 'organisation']

/** Warum ein Vergleich nicht angeboten wird. */
export type UnavailableReason =
  | 'first'
  /** Wäre dieselbe Zahl wie der Vergleich mit der letzten Messung. */
  | 'same_as_previous'
  /** Ein Verlauf braucht drei Messungen an verschiedenen Tagen. */
  | 'too_few'
  /** Das Mittel der vier vorherigen gibt es ab der fünften Messung. */
  | 'needs_five'
  /** Keine passende Referenz; der genaue Grund steht in `gap`. */
  | 'no_reference'
  | 'no_sport'
  | 'no_organisation'

export interface ComparisonOption {
  key: ComparisonKey
  /** Vergleich mit eigenen Messungen, nicht mit anderen. */
  personal: boolean
  available: boolean
  reason: UnavailableReason | null
  gap: RatingGap | null
  base: ComparisonBase | null
  /** In der Einheit des Tests, Vorzeichen wie gemessen. */
  difference: number | null
  /** Richtungsbereinigt, positiv heisst besser. */
  changePercent: number | null
  /** null: dieser Vergleich trägt kein Urteil. */
  verdict: ChangeJudgement | null
  verdictReason: NoVerdictReason | null
  detectable: number | null
  detectablePercent: number | null
  /** Der Literaturwert hinter dem Urteil; null, wenn es auf der eigenen Schwankung beruht. */
  literature: PublishedError | null
  reference: ReferenceComparison | null
  level: RatingLevel | null
}

export interface PerformanceAssessment {
  stage: Stage
  /** Vergleichbare Messungen bis zu dieser, sie eingeschlossen. */
  count: number
  otherProtocol: number
  previous: StoredResult | null
  observed: { difference: number; changePercent: number | null; days: number } | null
  tendency: { direction: Tendency; provisional: boolean; points: number; spanDays: number } | null
  reliable: {
    verdict: Exclude<ChangeJudgement, 'unknown_error'> | null
    basis: ErrorBasis | null
    reason: NoVerdictReason | 'first' | null
    /** So viele Messungen fehlen, bis sich die eigene Schwankung schätzen lässt. */
    missing: number
    comparedTo: 'average' | 'previous' | null
    base: ComparisonBase | null
    difference: number | null
    changePercent: number | null
    detectable: number | null
    literature: PublishedError | null
    /** Fehlende Angaben, ohne die ein vorhandener Literaturwert nicht gelten darf; nur ohne Urteil gefüllt. */
    literatureMissing: LiteratureGap[]
  }
  /** Ob das Urteil dieser Messung der nächsten standhält; null ohne «besser» oder «schlechter». */
  confirmation: Confirmation | null
  /** Was diese Messung aus dem Urteil über die davor macht. */
  previousConfirmation: 'confirmed' | 'not_confirmed' | null
  /** Ein Urteil bei gerätegebundenem Test ohne Geräteangabe: ein Wechsel fiele nicht auf. */
  deviceMissing: boolean
  best: { isBest: boolean; value: number; /** Bisher beste, ohne diese Messung. */ before: number; performedAt: string } | null
  comparisons: ComparisonOption[]
  /** Die vergleichbare Reihe bis zu dieser Messung, für die Kurve. */
  series: StoredResult[]
  trend: Trend | null
  /** Angegebene Bedingungen, die von der letzten Messung abweichen. */
  conditions: { field: 'surface' | 'equipment' | 'timeOfDay' | 'trainingStatus' | 'temperatureC'; now: string; before: string }[]
  /** Tage seit der letzten Messung, wenn sie älter ist als das Höchstalter dieses Tests. */
  longGapDays: number | null
  /** Auffälliger Wert unter den vier Vergleichsmessungen. */
  outlier: { value: number; performedAt: string; mean: number; median: number } | null
}

export interface AssessmentOptions {
  context?: RatingContext
  maxAge?: MaxAgeSettings
  /** Nur für Prüffälle; weggelassen = die Literaturwerte der App. */
  published?: PublishedError[]
}

const NO_PERSON: RatingContext = { sex: null, birthDate: null, disciplineIds: [] }

/** Was an Messung oder Profil fehlt, damit ein veröffentlichter Messfehler geprüft werden kann. */
export type LiteratureGap = 'method' | 'variant' | 'attempts' | 'equipment' | 'tester' | 'age' | 'sex' | 'level' | 'discipline'

/**
 * Passt der Eintrag zu diesen Messungen? null: etwas weicht ab. Sonst die
 * fehlenden Angaben; leer heisst, alles ist bekannt und entspricht der Quelle.
 */
function literatureGaps({ procedure, group }: PublishedError, measured: StoredResult[], context: RatingContext): LiteratureGap[] | null {
  const { method, variant, bestOf } = procedure
  if (variant == null) return null
  const missing = new Set<LiteratureGap>()
  /** false: weicht ab. Unbekanntes wird vermerkt, nie angenommen. */
  const fits = <T,>(gap: LiteratureGap, value: T | null | undefined, ok: (v: T) => boolean): boolean => {
    if (value != null) return ok(value)
    missing.add(gap)
    return true
  }
  const device = (r: StoredResult) => (r.context?.equipment ?? '').trim() || null
  const tester = (r: StoredResult) => (r.protocol?.tester ?? '').trim() || null
  const deviceBound = (getTest(measured[0].testSlug)?.deviceBound ?? 'none') !== 'none'
  const level = context.mainSport?.performanceLevel
  const matches = measured.every((r) => {
    const person = subjectOf(r, context)
    // Eine Angabe, die der Test führt und die Quelle nicht nennt, passt nicht.
    if (person.protocolDeviated || procedureKeys(r.testSlug).some((key) => variant[key] == null)) return false
    const invalid = new Set((r.protocol?.invalidAttempts ?? []).map((a) => a.index))
    const valid = r.attemptSelection == null && r.attempts.length === 0 ? null : r.attempts.filter((_, i) => !invalid.has(i)).length
    return (
      fits('method', statedMethod(r), (v) => v === method) &&
      Object.keys(variant).every((key) => fits('variant', r.values[key], (v) => v === variant[key])) &&
      (bestOf > 1 ? fits('attempts', valid, (v) => r.attemptSelection === 'best' && v >= bestOf) : valid == null || valid === 1) &&
      // Das Gerät steht als freier Text da: verlangt ist, dass es bekannt und überall dasselbe ist.
      (!deviceBound || fits('equipment', device(r), (v) => device(measured[0]) == null || sameDevice(v, device(measured[0])))) &&
      // Auch wer gemessen hat, muss bekannt und überall dieselbe Person sein (Entscheidung 24 des Betreibers, 23.12.2026).
      fits('tester', tester(r), (v) => tester(measured[0]) == null || sameDevice(v, tester(measured[0]))) &&
      fits('age', person.ageYears, (v) => v >= group.ageMin && v <= group.ageMax) &&
      (!group.sex || fits('sex', person.sex, (v) => v === group.sex)) &&
      (!group.levels || fits('level', level, (v) => group.levels!.includes(v))) &&
      (!group.disciplineIds || fits('discipline', person.disciplineIds[0], (v) => group.disciplineIds!.includes(v)))
    )
  })
  return matches ? [...missing] : null
}

/** Einträge, die für diesen Test nach Prüfstatus und Eingewöhnung in Frage kommen. */
const eligible = (result: StoredResult, earlier: StoredResult[], entries: PublishedError[]) =>
  entries.filter((e) => e.testSlug === result.testSlug && e.review !== 'einfach_gelesen' && earlier.length >= e.minEarlier)

/**
 * Der veröffentlichte Messfehler, der zu dieser Messung passt, oder keiner.
 * Messverfahren, Variante, Gerät, Prüfperson und Gruppe müssen bekannt sein und der
 * Quelle entsprechen, auch bei jeder früheren Messung des Vergleichs.
 */
export function publishedErrorFor(result: StoredResult, context: RatingContext, earlier: StoredResult[], entries: PublishedError[] = PUBLISHED_ERRORS): PublishedError | null {
  return eligible(result, earlier, entries).find((e) => literatureGaps(e, [result, ...earlier], context)?.length === 0) ?? null
}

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

/** `result` muss einen Wert haben und aus `results` stammen. */
/**
 * DAS Änderungsurteil der App: gegen die eigene Schwankung, und wo diese noch
 * fehlt, gegen den veröffentlichten Messfehler, sofern Verfahren, Gruppe und
 * Abstand geprüft passen. Verlauf, Ergebnis, Bericht und Hinweise urteilen
 * alle hierüber, damit derselbe Vergleich überall dasselbe heisst.
 */
export function judgedChange(results: StoredResult[], result: StoredResult, context: RatingContext = NO_PERSON, published?: PublishedError[]): ChangeReport {
  return changeReport(results, result, personalJudge(results, result, context, published))
}

/** Wie {@link judgedChange}, gegen ausgewählte frühere Messungen. */
export function judgedBetween(results: StoredResult[], result: StoredResult, base: StoredResult[], context: RatingContext = NO_PERSON, published?: PublishedError[]) {
  return judgeAgainst(results, result, base, personalJudge(results, result, context, published))
}

function personalJudge(results: StoredResult[], result: StoredResult, context: RatingContext, published?: PublishedError[]) {
  const earlier = result.score == null ? [] : earlierComparable(results, result)
  return literatureJudge(publishedErrorFor(result, context, earlier, published))
}

/** Der Literaturwert mit seinen Grenzen: Freiheitsgrade der Stichprobe und längster Abstand der Termine. */
const literatureJudge = (e: PublishedError | null): JudgeOptions => (e ? { sem: e.sem, semDf: e.sample - 1, semMaxDays: e.retestDays[1] } : {})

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
      reason: !previous ? 'first' : report.reason,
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
