import { readByAi } from '@/data/referencesBase'
import { REFERENCES, type ReferenceComparison } from '@/data/references'
import type { ReferenceBand, ReferenceEntry, ReferenceQuality } from '@/data/referenceModel'
import { getTest, isFormerMeasure } from '@/data/testCatalog'
import type { PublishedError } from '@/data/measurementError'
import { baselineComparisons } from '@/domain/analytics'
import { type ChangeJudgement, earlierComparable, judgeDifference, onePerDay, ownScatter, readingStep } from '@/domain/change'
import { basisOf } from '@/domain/comparisonBasis'
import { assessQuality, type QualityAssessment } from '@/domain/dataQuality'
import { shownOf, type GroupCenter, type GroupTier, type Quarter } from '@/domain/groupSize'
import { assessPerformance, type PerformanceAssessment } from '@/domain/performanceAssessment'
import {
  exclusionOf, metricKeysFor, REQUIREMENT_GAPS, selectForResult, subjectOf,
  type Candidate, type RatingContext, type RatingGap, type RatingLevel, type Selection } from '@/domain/referenceSelection'
import { gapKey } from '@/domain/gapKey'
import { attemptsDiffer, protocolDeviationKey } from '@/domain/protocolDeviation'
import { shownRank } from '@/domain/rankDisplay'
import { isModelled } from '@/domain/referenceClass'
import type { MaxAgeSettings } from '@/domain/testMaxAge'
import { goalProgress, goalVariantUnclear, type GoalProgress } from '@/domain/testGoal'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * WELCHE AUSWERTUNGEN EIN ERGEBNIS TRÄGT — der gemeinsame Einstieg aller
 * Bildschirme (docs/BEWERTUNGSARCHITEKTUR.md).
 *
 * Sechs Arten, sechs verschiedene Fragen, sechs verschiedene Bezugsgrössen:
 *
 *   `norm`         Wo liegt das Ergebnis in einer geprüften Norm?
 *   `empirical`    Wo liegt es in einem geeigneten Datensatz, etwa einem Wettkampffeld?
 *   `orientation`  Wie weit ist es von einem veröffentlichten Wert entfernt?
 *   `modelled`     Wo liegt es in Werten, die eine Quelle mit einem Modell gerechnet hat? Nie eine Norm.
 *   `development`  Was hat sich gegenüber den eigenen Messungen geändert?
 *   `goal`         Wie weit ist es bis zum selbst gesetzten Ziel?
 *
 * SIE WERDEN NIE VERRECHNET. Jede Auswertung nennt ihre Bezugsgrösse in
 * `basisKey`; nur Auswertungen mit gleichem Schlüssel dürfen in ein Diagramm
 * oder einen Mittelwert. Ein Netz über mehrere Tests geht bei Entwicklung und
 * Ziel nur mit den einheitenlosen Angaben in `net`, nie mit Rohwerten oder
 * Prozentänderungen. Fehlt eine Art, steht da warum; eine andere springt
 * nie ersatzweise ein. Eine Stufe (Schwach bis Elite) gibt es nur bei `norm`.
 *
 * Hier wird nichts neu gerechnet: Vergleich, Veränderung und Ziel kommen aus
 * `referenceSelection.ts`, `performanceAssessment.ts` und `testGoal.ts`.
 */

export { rankInterval } from '@/domain/rankDisplay'

export type EvaluationKind = 'norm' | 'empirical' | 'orientation' | 'modelled' | 'development' | 'goal'
export type ComparisonKind = Exclude<EvaluationKind, 'development' | 'goal'>
export const EVALUATION_KINDS: EvaluationKind[] = ['norm', 'empirical', 'orientation', 'modelled', 'development', 'goal']

/** Warum es eine Auswertung nicht gibt. {@link RatingGap} trägt schon eigene Texte (`gapKey`). */
export type EvaluationGap =
  | RatingGap
  /** Für diesen Test gibt es keine geprüfte Norm. */
  | 'no_norm'
  /** Für diesen Test gibt es keinen geeigneten Datensatz. */
  | 'no_dataset'
  /** Erste vergleichbare Messung. */
  | 'first'
  | 'no_goal'
  /** Der Test legt nicht fest, was der Wert zählt ({@link isUndefinedMeasure}). */
  | 'undefined_measure'

export const COMPARISON_LIMITS = [
  'protocol_differs', 'small_sample', 'center_only', 'coarse_rank', 'outside_range',
  'competition_field', 'low_source_quality', 'machine_read',
] as const

/** Was die Aussage einschränkt. Einzelne Tatsachen, absichtlich keine gemeinsame Zahl. */
export type EvaluationLimit =
  | (typeof COMPARISON_LIMITS)[number]
  // Entwicklung und Ziel
  | 'too_few' | 'same_day' | 'equipment' | 'attempts' | 'no_scatter' | 'provisional_trend' | 'within_noise'
  | 'long_gap' | 'conditions_changed' | 'outlier' | 'literature_error'

const OWN_GAP_TEXTS = ['no_norm', 'no_dataset', 'first', 'no_goal', 'undefined_measure'] as const

/** Textschlüssel zu einem Grund (`<lang>.extra.json`, sonst die vorhandenen Texte aus {@link gapKey}). */
export const evaluationGapKey = (testSlug: string, gap: EvaluationGap): string =>
  (OWN_GAP_TEXTS as readonly string[]).includes(gap) ? `evaluation.gap.${gap}` : gapKey(testSlug, gap as RatingGap)

/**
 * Textschlüssel zu einer Einschränkung des Fremdvergleichs; null bei Entwicklung
 * und Ziel, deren Sätze schreiben die Anzeigen dieser Bereiche selbst.
 */
export const comparisonLimitKey = (limit: EvaluationLimit): string | null =>
  (COMPARISON_LIMITS as readonly string[]).includes(limit) ? `evaluation.limit.${limit}` : null

export interface EvaluationGroup {
  label: { de: string; en: string }
  cohort: ReferenceEntry['cohort']
  persons: number
  tier: Exclude<GroupTier, 'none'>
  sex: ReferenceEntry['sex']
  ageMin: number
  ageMax: number
  disciplineIds: string[]
  source: ReferenceEntry['source']
  quality: ReferenceQuality
  protocolNote: ReferenceEntry['protocolNote'] | null
  /** Textschlüssel der Hinweiszeile zum abweichenden Ablauf. Wo er steht, gehört sie sichtbar neben den Vergleich. */
  deviationKey: string | null
  /** Andere Zahl an Versuchen als in der App: ebenfalls sichtbar daneben (`evaluation.attempts`). */
  attempts: { source: string; app: number } | null
}

/** Wo der Wert in der Gruppe liegt. Leer ist, was Quelle oder Gruppengrösse nicht hergeben. */
export interface EvaluationPlace {
  /** Bereich zwischen zwei Marken der Quelle, `null` = offenes Ende («zwischen P50 und P75», «über P90»). */
  range: { from: number | null; to: number | null } | null
  /** Im Wettkampffeld und bei abgezählten Quartilen einer passenden Gruppe (`referenceClass.ts`), ab 120 Personen: ein Viertel, an einer Grenze zwei, sonst leer. */
  quarters: Quarter[]
  band: ReferenceBand | null
  center: GroupCenter | null
  /** Abstand zum Mittelpunkt in Prozent, positiv heisst besser; unter 50 Personen null. */
  percentFromCenter: number | null
  /** Der Wert liegt im 95-%-Intervall des Medians. */
  nearCenter: boolean
  percentOfAnchor: number | null
}

interface Unavailable<K extends EvaluationKind> {
  kind: K
  available: false
  reason: EvaluationGap
}

export interface ComparisonEvaluation<K extends ComparisonKind = ComparisonKind> {
  kind: K
  available: true
  basisKey: string
  ruleId: string
  metricKey: string
  /** Gruppe der eigenen Sportart, nicht die Allgemeinheit. */
  ownDiscipline: boolean
  group: EvaluationGroup
  place: EvaluationPlace
  /** Nur bei `norm`, sonst immer null. */
  level: RatingLevel | null
  limits: EvaluationLimit[]
  /** Für vorhandene Anzeigen, die den Vergleich selbst lesen. */
  comparison: ReferenceComparison
}

export interface DevelopmentEvaluation {
  kind: 'development'
  available: true
  basisKey: string
  /**
   *   observed     nur die beobachtete Differenz, keine Deutung
   *   provisional  zusätzlich eine vorläufige Richtung der Reihe
   *   judged       gegen den Messfehler beurteilt (`assessment.reliable.verdict`),
   *                auch wenn das Urteil «innerhalb der Schwankung» lautet
   */
  strength: 'observed' | 'provisional' | 'judged'
  assessment: PerformanceAssessment
  /** Für ein Netz über mehrere Tests; null ohne Ausgangswert unter denselben Bedingungen. */
  net: DevelopmentNet | null
  limits: EvaluationLimit[]
}

/**
 * Urteil gegen den eigenen Ausgangswert (erste vergleichbare Messung), nicht zu
 * verwechseln mit `assessment.reliable`, das gegen die letzten Messungen urteilt.
 * Der Zeitraum gehört an jede Achse: er ist je Test ein anderer.
 */
export interface DevelopmentNet {
  key: 'development|own_baseline'
  verdict: ChangeJudgement
  from: string
  to: string
  days: number
}

export interface GoalNet {
  key: 'goal|own_path_share'
  /** Anteil des eigenen Wegs vom Ausgangswert zum Ziel, 0 bis 100; 100 nur, wenn erreicht. */
  percent: number
}

export interface GoalEvaluation {
  kind: 'goal'
  available: true
  basisKey: string
  progress: GoalProgress
  /** Der Test liegt in mehreren Messvarianten vor, das Ziel gilt je Test: «erreicht» nicht melden. */
  variantUnclear: boolean
  /** Für ein Netz über mehrere Tests; null, wenn es keinen Weg gibt (erste Messung, Ziel schon am Anfang erfüllt) oder die Variante offen ist. */
  net: GoalNet | null
  /**
   * Liegt der Abstand zum Ziel über der Schwankung einer Messung?
   *   clear         ja: klar erreicht oder klar noch offen
   *   within_noise  nein: eine Wiederholung könnte anders ausgehen
   *   unknown       der Messfehler ist (noch) nicht bekannt
   */
  certainty: 'clear' | 'within_noise' | 'unknown'
  /** Ab diesem Abstand zum Ziel ist er mehr als Schwankung, in der Einheit des Tests. */
  detectable: number | null
  limits: EvaluationLimit[]
}

export interface ResultEvaluation {
  /** Je Fremdvergleich alle passenden Gruppen in fester Rangfolge, oder der Grund, warum es keine gibt. */
  norm: ComparisonEvaluation<'norm'>[] | Unavailable<'norm'>
  empirical: ComparisonEvaluation<'empirical'>[] | Unavailable<'empirical'>
  orientation: ComparisonEvaluation<'orientation'>[] | Unavailable<'orientation'>
  modelled: ComparisonEvaluation<'modelled'>[] | Unavailable<'modelled'>
  development: DevelopmentEvaluation | Unavailable<'development'>
  goal: GoalEvaluation | Unavailable<'goal'>
  /** Güte der MESSUNG. Bleibt getrennt von der Güte der Quelle (`group.quality`). */
  measurement: QualityAssessment
}

export interface EvaluationOptions {
  context: RatingContext
  /** Selbst gesetzter Zielwert (`profile.testGoals[slug]`). */
  goal?: number
  maxAge?: MaxAgeSettings
  /** Nur für Prüffälle; weggelassen = die Literaturwerte der App. */
  published?: PublishedError[]
}

// --- Fremdvergleich -----------------------------------------------------------

/**
 * Zu welcher Art ein Eintrag gehört; null: er zeigt nichts. Die Art hängt an
 * Bindung und Güte der Quelle, nie an der Zahl der Personen. Die Grösse
 * bestimmt nur, wie viel davon gezeigt wird (`groupSize.ts`).
 *
 *   norm         von der Quelle als Norm erhoben und so geprüft (`normative`), passendes Protokoll, Güte A oder B
 *   empirical    Wettkampffeld oder eine Verteilung ohne diesen Anspruch
 *   modelled     Werte aus einem Modell oder simulierten Daten, auch wenn die Quelle sie Norm nennt
 *   orientation  alles Übrige: abweichendes Protokoll, nur Mittel, Median oder Bezugswert.
 *                Auch Mittel mit Streuung: daraus wird kein Rang gerechnet.
 */
export function kindOfEntry(entry: ReferenceEntry): ComparisonKind | null {
  if (!shownOf(entry)) return null
  if (isModelled(entry)) return 'modelled'
  if (entry.method !== 'percentiles' && entry.method !== 'bands') return 'orientation'
  if (entry.fieldRanking) return 'empirical'
  if (entry.orientationOnly) return 'orientation'
  return entry.normative && (entry.quality === 'A' || entry.quality === 'B') ? 'norm' : 'empirical'
}

/** Die Einträge des Bestands, die für einen Test in Frage kommen. */
export function entriesForTest(testSlug: string): ReferenceEntry[] {
  const test = getTest(testSlug)
  if (!test) return []
  const keys = metricKeysFor(test)
  return REFERENCES.filter((e) => (e.testSlug === testSlug || e.testSlug === '*') && keys.includes(e.metricKey))
}

/** Welche Fremdvergleiche der Bestand für einen Test überhaupt hergibt, unabhängig von der Person. */
export function comparisonKindsOf(testSlug: string): ComparisonKind[] {
  const found = new Set(entriesForTest(testSlug).map(kindOfEntry))
  return (['norm', 'empirical', 'orientation', 'modelled'] as const).filter((k) => found.has(k))
}

/** Welche Sorte Zahl die Auswertung zeigt. Verschiedene Sorten sind nie vergleichbar. */
function numberKind(c: ReferenceComparison): string {
  const { percentiles, bands, center } = c.shown!
  if (percentiles.length) return 'rank'
  if (bands.length) return 'band'
  if (c.percentOfAnchor != null) return 'anchor'
  // Unter 50 Personen steht nur der Mittelpunkt da, kein Abstand.
  return `${c.shown!.tier === 'orientation' ? 'center' : 'distance'}_${center?.kind ?? 'none'}`
}

/**
 * Bezugsgrösse eines Fremdvergleichs: Art, Studie, Geschlecht, Alter,
 * Gewichtsklasse, Sorte der Zahl und benannte Gruppe. Platz und Klasse zweier
 * Tests in derselben Gruppe dürfen nebeneinander stehen. Bei Abstand, Mitte und
 * Bezugswert gehört der Test dazu: 5 % beim Sprint und 5 % beim Sprung sind
 * nicht dasselbe.
 */
function comparisonKey(kind: ComparisonKind, c: ReferenceComparison, testSlug: string, metricKey: string): string {
  const { entry } = c
  const weight = entry.requires?.bodyWeightKg
  const number = numberKind(c)
  const ownTest = number === 'rank' || number === 'band' ? '' : `${testSlug}.${metricKey}`
  return [
    kind, number, ownTest, entry.source.study, entry.sex, `${entry.ageMin}-${entry.ageMax}`,
    weight ? `${weight.above ?? ''}-${weight.upTo ?? ''}` : '', basisOf(c).key,
  ].join('|')
}

function comparisonEvaluation<K extends ComparisonKind>(kind: K, testSlug: string, { comparison: c, ruleId, metricKey, level, reasons }: Candidate): ComparisonEvaluation<K> {
  const { entry } = c
  const shown = c.shown!
  const { range, quarters } = shownRank(c)
  const limits: EvaluationLimit[] = []
  if (entry.orientationOnly && !entry.fieldRanking && entry.method !== 'mean') limits.push('protocol_differs')
  if (entry.fieldRanking) limits.push('competition_field')
  if (shown.tier === 'orientation') limits.push('small_sample')
  // Unter 50 Personen steht nicht einmal der Abstand da; das sagt schon `small_sample`.
  else if (!shown.percentiles.length && !shown.bands.length) limits.push('center_only')
  if (shown.tier === 'quartiles' && shown.percentiles.length) limits.push('coarse_rank')
  if (range && (range.from == null || range.to == null) && shown.tier !== 'quartiles') limits.push('outside_range')
  if (entry.quality === 'C' || entry.quality === 'D') limits.push('low_source_quality')
  if (readByAi(entry)) limits.push('machine_read')

  return {
    kind, available: true, ruleId, metricKey,
    basisKey: comparisonKey(kind, c, testSlug, metricKey),
    ownDiscipline: reasons.includes('own_discipline'),
    group: {
      label: entry.cohortLabel, cohort: entry.cohort, persons: shown.persons, tier: shown.tier, sex: entry.sex, ageMin: entry.ageMin, ageMax: entry.ageMax,
      disciplineIds: entry.disciplineIds ?? [], source: entry.source, quality: entry.quality, protocolNote: entry.protocolNote ?? null, deviationKey: protocolDeviationKey(entry), attempts: attemptsDiffer(entry),
    },
    place: {
      range,
      quarters,
      band: c.band,
      center: shown.center,
      percentFromCenter: c.percentFromMedian ?? c.percentFromMean ?? null,
      nearCenter: c.nearCenter ?? false,
      percentOfAnchor: c.percentOfAnchor,
    },
    level: kind === 'norm' ? level : null,
    limits,
    comparison: c,
  }
}

/** Gründe, die für jede Gruppe gelten: der Wert selbst lässt keinen Fremdvergleich zu. */
const ABOUT_THE_VALUE: RatingGap[] = ['old_protocol', 'implausible_value', 'no_value']
/** Es gibt eine Quelle, sie darf nicht vergleichen. */
const WITHHELD: RatingGap[] = ['comparison_locked', 'license_pending', 'reference_withdrawn', 'data_doubt', 'age_open', 'sample_unproven']

/**
 * Warum es zu dieser Art keinen Vergleich gibt. Eine fehlende Angabe wird nur
 * genannt, wenn mit ihr wirklich ein Vergleich DIESER Art möglich würde.
 */
function comparisonGap(kind: ComparisonKind, result: StoredResult, context: RatingContext, { gap, all }: Selection): EvaluationGap {
  if (gap && ABOUT_THE_VALUE.includes(gap)) return gap
  const subject = { ...subjectOf(result, context), values: { ...result.values, ...result.metrics } }
  const excluded = new Set(entriesForTest(result.testSlug).filter((e) => kindOfEntry(e) === kind).map((e) => exclusionOf(e, subject)))
  const required = REQUIREMENT_GAPS.filter(([reason]) => excluded.has(reason))
  const open = required.find(([reason]) => reason.endsWith('_unknown'))
  if (open) return open[1]
  if (excluded.has('sex_unknown')) return subject.sex === 'other' ? 'sex_other' : 'no_sex'
  if (excluded.has('age_unknown')) return 'no_age'
  if (required.length) return required[0][1]
  if (excluded.size) return 'no_reference'
  if (kind === 'empirical' || kind === 'modelled') return 'no_dataset'
  if (gap && WITHHELD.includes(gap)) return gap
  if (kind === 'norm') return all.length && gap ? gap : 'no_norm'
  return 'no_reference'
}

// --- Entwicklung und Ziel -----------------------------------------------------

/**
 * Messungen, deren Zahl keine Rechenregel hat (heute nur alte Punktwerte des
 * TAAA-Tests): Zwei Ergebnisse sind nicht nachweislich dieselbe Grösse, also
 * auch kein Vergleich mit sich selbst. Der gemessene Wert bleibt sichtbar.
 */
export const isUndefinedMeasure = (result: Pick<StoredResult, 'testSlug' | 'values'>): boolean => isFormerMeasure(result.testSlug, result.values)

/** Dasselbe Urteil wie im Profil (`baselineComparisons`), Stand dieser Messung. */
function developmentNet(results: StoredResult[], result: StoredResult, context: RatingContext): DevelopmentNet | null {
  const found = baselineComparisons([...earlierComparable(results, result), result], context).find((c) => c.current === result)
  if (!found) return null
  return { key: 'development|own_baseline', verdict: found.judged.verdict, from: found.baseline.performedAt, to: result.performedAt, days: found.daysBetween }
}

function developmentOf(results: StoredResult[], result: StoredResult, assessment: PerformanceAssessment, context: RatingContext): ResultEvaluation['development'] {
  if (isUndefinedMeasure(result)) return { kind: 'development', available: false, reason: 'undefined_measure' }
  if (result.score == null) return { kind: 'development', available: false, reason: 'no_value' }
  if (!assessment.observed) return { kind: 'development', available: false, reason: 'first' }
  const { reliable, tendency } = assessment
  const limits: EvaluationLimit[] = []
  if (reliable.reason && reliable.reason !== 'first') limits.push(reliable.reason)
  if (reliable.verdict === 'within_noise') limits.push('within_noise')
  if (reliable.literature) limits.push('literature_error')
  if (tendency?.provisional) limits.push('provisional_trend')
  if (assessment.longGapDays != null) limits.push('long_gap')
  if (assessment.conditions.length) limits.push('conditions_changed')
  if (assessment.outlier) limits.push('outlier')
  return {
    kind: 'development', available: true,
    basisKey: `development|${result.testSlug}|${reliable.comparedTo ?? 'previous'}`,
    strength: reliable.verdict ? 'judged' : tendency ? 'provisional' : 'observed',
    assessment, net: developmentNet(results, result, context), limits,
  }
}

function goalOf(results: StoredResult[], result: StoredResult, goal: number | undefined, assessment: PerformanceAssessment, context: RatingContext): ResultEvaluation['goal'] {
  if (isUndefinedMeasure(result)) return { kind: 'goal', available: false, reason: 'undefined_measure' }
  // Eine abgebrochene Messung hat keinen Wert, an dem sich ein Ziel messen liesse.
  if (result.score == null || result.protocol?.abortReason?.trim()) return { kind: 'goal', available: false, reason: 'no_value' }
  const earlier = earlierComparable(results, result)
  // Stand der Messung: spätere zählen nicht mit.
  const progress = goalProgress([...earlier, result], result.testSlug, goal, context)
  if (!progress) return { kind: 'goal', available: false, reason: 'no_goal' }
  // Das Ziel ist eine feste Zahl ohne Messfehler, deshalb schwankt nur die eine Seite.
  const judged = judgeDifference({
    value: result.score, base: progress.goal, baseCount: Infinity,
    scatter: ownScatter(onePerDay(earlier, result).map((r) => r.score as number)),
    lower: getTest(result.testSlug)?.direction === 'lower_is_better',
    step: readingStep(result.testSlug), sem: assessment.reliable.literature?.sem ?? null,
    semDf: assessment.reliable.literature && assessment.reliable.literature.sample - 1,
  })
  const otherDevice = assessment.reliable.reason === 'equipment'
  const certainty = otherDevice || judged.verdict === 'unknown_error' ? 'unknown' : judged.verdict === 'within_noise' ? 'within_noise' : 'clear'
  const limits: EvaluationLimit[] = []
  if (otherDevice) limits.push('equipment')
  else if (certainty === 'unknown') {
    const { reason } = assessment.reliable
    limits.push(reason === 'same_day' || reason === 'no_scatter' ? reason : 'too_few')
  }
  if (certainty === 'within_noise') limits.push('within_noise')
  if (judged.basis === 'published') limits.push('literature_error')
  // Ohne zweite Messung oder mit schon erfülltem Ziel gibt es keinen Weg, dessen Anteil man nennen könnte.
  const metAtStart = getTest(result.testSlug)?.direction === 'lower_is_better' ? progress.start <= progress.goal : progress.start >= progress.goal
  const variantUnclear = goalVariantUnclear(results, result)
  const net: GoalNet | null = variantUnclear || !earlier.length || metAtStart || progress.percent == null ? null
    : { key: 'goal|own_path_share', percent: progress.reached ? 100 : Math.min(99, progress.percent) }
  return {
    kind: 'goal', available: true, basisKey: `goal|${result.testSlug}|${progress.goal}`,
    progress, variantUnclear, net, certainty, detectable: certainty === 'unknown' ? null : judged.detectable, limits,
  }
}

// --- Einstieg -----------------------------------------------------------------

/** Alle sechs Auswertungen zu einem Ergebnis. `result` muss aus `results` stammen. */
export function evaluateResult(results: StoredResult[], result: StoredResult, { context, goal, maxAge, published }: EvaluationOptions): ResultEvaluation {
  const selection = selectForResult(result, context)
  const assessment = assessPerformance(results, result, { context, maxAge, published })
  const compared = <K extends ComparisonKind>(kind: K): ComparisonEvaluation<K>[] | Unavailable<K> => {
    const hits = selection.all.filter((c) => kindOfEntry(c.comparison.entry) === kind)
    return hits.length ? hits.map((c) => comparisonEvaluation(kind, result.testSlug, c)) : { kind, available: false, reason: comparisonGap(kind, result, context, selection) }
  }
  return {
    norm: compared('norm'),
    empirical: compared('empirical'),
    orientation: compared('orientation'),
    modelled: compared('modelled'),
    development: developmentOf(results, result, assessment, context),
    goal: goalOf(results, result, goal, assessment, context),
    measurement: assessQuality(result, context),
  }
}
