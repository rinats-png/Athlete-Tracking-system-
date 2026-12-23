import { getTest } from '@/data/testCatalog'
import { PUBLISHED_ERRORS, type PublishedError } from '@/data/measurementError'
import type { ReferenceComparison } from '@/data/references'
import { type Tendency, type Trend } from '@/domain/analytics'
import { changeReport, heldChange, type HeldChange, type ChangeReport, type Confirmation, earlierComparable, type ChangeJudgement, type ComparisonBase, type ErrorBasis, type JudgeOptions, type NoVerdictReason } from '@/domain/change'
import { VARIANT_ASKED_WHEN } from '@/data/testVariants'
import { procedureKeys, statedMethod } from '@/domain/protocolMatch'
import { sameDevice } from '@/domain/reactionTime'
import { subjectOf, type RatingContext, type RatingGap, type RatingLevel } from '@/domain/referenceSelection'
import { type MaxAgeSettings } from '@/domain/testMaxAge'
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
  /** Eine frühere Meldung, die bis zu dieser Messung anhält (`heldChange` in change.ts). */
  held: HeldChange | null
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

export const NO_PERSON: RatingContext = { sex: null, birthDate: null, disciplineIds: [] }

/** Was an Messung oder Profil fehlt, damit ein veröffentlichter Messfehler geprüft werden kann. */
export type LiteratureGap = 'method' | 'variant' | 'attempts' | 'equipment' | 'tester' | 'age' | 'sex' | 'level' | 'discipline'

/**
 * Passt der Eintrag zu diesen Messungen? null: etwas weicht ab. Sonst die
 * fehlenden Angaben; leer heisst, alles ist bekannt und entspricht der Quelle.
 */
export function literatureGaps({ procedure, group }: PublishedError, measured: StoredResult[], context: RatingContext): LiteratureGap[] | null {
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
    if (person.protocolDeviated || procedureKeys(r.testSlug).some((key) => variant[key] == null && VARIANT_ASKED_WHEN[key]?.(variant) !== false)) return false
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
export const eligible = (result: StoredResult, earlier: StoredResult[], entries: PublishedError[]) =>
  entries.filter((e) => e.testSlug === result.testSlug && e.review !== 'einfach_gelesen' && earlier.length >= e.minEarlier)

/**
 * Der veröffentlichte Messfehler, der zu dieser Messung passt, oder keiner.
 * Messverfahren, Variante, Gerät, Prüfperson und Gruppe müssen bekannt sein und der
 * Quelle entsprechen, auch bei jeder früheren Messung des Vergleichs.
 */
export function publishedErrorFor(result: StoredResult, context: RatingContext, earlier: StoredResult[], entries: PublishedError[] = PUBLISHED_ERRORS): PublishedError | null {
  return eligible(result, earlier, entries).find((e) => literatureGaps(e, [result, ...earlier], context)?.length === 0) ?? null
}

/** Das Urteil und daneben, ob eine frühere Meldung anhält. */
export type JudgedChange = ChangeReport & { held: HeldChange | null }

/** `result` muss einen Wert haben und aus `results` stammen. */
/**
 * DAS Änderungsurteil der App: gegen die eigene Schwankung, und wo diese noch
 * fehlt, gegen den veröffentlichten Messfehler, sofern Verfahren, Gruppe und
 * Abstand geprüft passen. Verlauf, Ergebnis, Bericht und Hinweise urteilen
 * alle hierüber, damit derselbe Vergleich überall dasselbe heisst.
 */
export function judgedChange(results: StoredResult[], result: StoredResult, context: RatingContext = NO_PERSON, published?: PublishedError[]): JudgedChange {
  return { ...changeReport(results, result, personalJudge(results, result, context, published)), held: heldChange(results, result) }
}

export function personalJudge(results: StoredResult[], result: StoredResult, context: RatingContext, published?: PublishedError[]) {
  const earlier = result.score == null ? [] : earlierComparable(results, result)
  return literatureJudge(publishedErrorFor(result, context, earlier, published))
}

/** Der Literaturwert mit seinen Grenzen: Freiheitsgrade der Stichprobe und längster Abstand der Termine. */
export const literatureJudge = (e: PublishedError | null): JudgeOptions => (e ? { sem: e.sem, semDf: e.sample - 1, semMaxDays: e.retestDays[1] } : {})

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `performanceAssess.ts`.
export { COMPARISON_KEYS, missingForLiterature, judgedBetween, assessPerformance } from './performanceAssess'
