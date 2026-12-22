import { getTest, type TestDefinition } from '@/data/testCatalog'
import { compareToReferences, REFERENCES, withheldFor, type ReferenceComparison } from '@/data/references'
import { directionOf } from '@/data/metricDirection'
import { REFERENCE_VERSION, type ReferenceEntry } from '@/data/referenceModel'
import type { StoredResult } from '@/lib/store/localStore'
import type { ScoringDirection, Sex } from '@/types/domain'

/**
 * Die EINE Auswahl der Referenz — für Ergebnis, Testdetail, Profil, Bericht,
 * Export und Coach. Sie hängt nicht an der Reihenfolge der Referenzdateien:
 * bei Gleichstand entscheiden belegte Rechtelage, Gruppe des eigenen
 * Geschlechts, engere Altersgruppe,
 * grössere Stichprobe und zuletzt die Regelkennung.
 */

export type RatingLevel = 'weak' | 'average' | 'good' | 'very_good' | 'elite'
export const RATING_LEVELS: RatingLevel[] = ['weak', 'average', 'good', 'very_good', 'elite']

/** Perzentil, ab dem die jeweilige Stufe beginnt. Ganzzahlige SD-Abstände. */
export const RATING_THRESHOLDS: { level: RatingLevel; minPercentile: number }[] = [
  { level: 'elite', minPercentile: 97.7 },
  { level: 'very_good', minPercentile: 84.1 },
  { level: 'good', minPercentile: 50 },
  { level: 'average', minPercentile: 15.9 },
  { level: 'weak', minPercentile: 0 },
]

export function ratingFromPercentile(percentile: number | null): RatingLevel | null {
  if (percentile == null || !Number.isFinite(percentile)) return null
  return RATING_THRESHOLDS.find((t) => percentile >= t.minPercentile)?.level ?? 'weak'
}

/**
 * Bandrang → Stufe. Die Bänder einer Quelle sind aufsteigend nach `upTo`
 * sortiert; bei «kleiner ist besser» ist das erste Band das beste, sonst das
 * letzte. Die Richtung ist die der verglichenen KENNZAHL. Der Rang vom besten
 * Band aus wird gleichmässig auf die fünf Stufen verteilt — bei drei Bändern
 * also Elite / Gut / Schwach, bei fünf eins zu eins.
 */
export function ratingFromBand(comparison: ReferenceComparison): RatingLevel | null {
  const bands = comparison.entry.bands
  if (!bands || !comparison.band) return null
  const index = bands.indexOf(comparison.band)
  if (index < 0) return null
  const { entry } = comparison
  const lower = (entry.direction ?? directionOf(entry.testSlug, entry.metricKey)) === 'lower_is_better'
  const rankFromBest = lower ? index : bands.length - 1 - index
  const steps = bands.length - 1
  if (steps <= 0) return 'good'
  return RATING_LEVELS[Math.round(((steps - rankFromBest) / steps) * (RATING_LEVELS.length - 1))]
}

/** Aus Mittelwert und Streuung gerechnet (Normalverteilung angenommen), nicht publiziert. */
export function isModelPercentile(comparison: ReferenceComparison): boolean {
  return comparison.percentile != null && comparison.entry.method === 'mean_sd'
}

/** «P82», bei einer Modellschätzung «≈P82». */
export function percentileShort(comparison: ReferenceComparison): string {
  return `${isModelPercentile(comparison) ? '≈' : ''}P${Math.round(comparison.percentile!)}`
}

// --- Person ------------------------------------------------------------------

export interface RatingContext {
  sex: Sex | null
  birthDate: string | null
  /** Hauptsportart zuerst, dann weitere. */
  disciplineIds: string[]
}

export interface SubjectContext {
  /** null/other: nur Referenzen ohne Geschlechtertrennung. */
  sex: Sex | null
  /** Alter am Messdatum. null: nur altersunabhängige Referenzen, nie ein Ersatzwert. */
  ageYears: number | null
  disciplineIds: string[]
}

/** Alles, was eine Einordnung über die Person wissen muss — Hauptsportart zuerst. */
export function ratingContextOf(profile: {
  sex: Sex | null
  birthDate: string | null
  disciplineId: string | null
  additionalDisciplineIds: string[]
}): RatingContext {
  return {
    sex: profile.sex,
    birthDate: profile.birthDate,
    disciplineIds: [profile.disciplineId, ...(profile.additionalDisciplineIds ?? [])].filter(
      (id): id is string => id != null,
    ),
  }
}

/**
 * Vollendete Jahre an einem Stichtag. Null bei fehlendem, unvollständigem oder
 * unmöglichem Geburtsdatum (auch: Stichtag vor der Geburt). Wer am 29. Februar
 * geboren ist, wird ausserhalb eines Schaltjahrs am 1. März ein Jahr älter.
 */
export function ageAt(birthDate: string | null, at: string | Date): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthDate ?? '')
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const born = new Date(Date.UTC(year, month - 1, day))
  if (born.getUTCMonth() !== month - 1 || born.getUTCDate() !== day) return null
  const now = new Date(at)
  if (Number.isNaN(now.getTime())) return null
  let age = now.getFullYear() - year
  if (now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day)) age -= 1
  return age >= 0 && age <= 120 ? age : null
}

/**
 * Die Person zum Zeitpunkt der Messung. Mit Geburtsdatum zählt das Alter am
 * Messdatum; ohne gilt das am Ergebnis festgehaltene. Gespeichertes wird nie
 * umgeschrieben.
 */
export function subjectOf(result: StoredResult, context: RatingContext): SubjectContext {
  return {
    sex: result.sex ?? context.sex,
    ageYears: context.birthDate ? ageAt(context.birthDate, result.performedAt) : (result.ageYears ?? null),
    disciplineIds: context.disciplineIds,
  }
}

// --- Auswahl -----------------------------------------------------------------

export type SelectionReason =
  | 'own_discipline' | 'other_discipline' | 'population'
  | 'age_match' | 'sex_match' | 'quality_A' | 'quality_B' | 'quality_C' | 'quality_D' | 'protocol_note'
export type ExclusionReason = 'sex_unknown' | 'age_unknown' | 'sex_mismatch' | 'age_mismatch' | 'discipline_mismatch'
/**
 * Warum es keine Stufe gibt.
 *
 *   orientation_only    nur ein Perzentil zur Orientierung (Protokoll weicht ab)
 *   comparison_locked   belegte Norm, Fremdvergleich gesperrt (Protokoll weicht ab)
 *   license_pending     belegte Norm, Nutzung nicht geklärt (etwa CC BY-NC)
 */
export type RatingGap =
  | 'no_value' | 'no_sex' | 'no_age' | 'no_reference' | 'anchor_only' | 'median_only'
  | 'orientation_only' | 'comparison_locked' | 'license_pending'

export interface Candidate {
  ruleId: string
  metricKey: string
  direction: ScoringDirection
  comparison: ReferenceComparison
  level: RatingLevel | null
  reasons: SelectionReason[]
}

export interface Selection {
  /** Trägt die Stufe: erster bewertbarer Kandidat in der Rangfolge. */
  primary: Candidate | null
  /** `primary`, wenn er ein Perzentil hat — nie ersatzweise eine nachrangige Gruppe. */
  percentile: Candidate | null
  all: Candidate[]
  excluded: Partial<Record<ExclusionReason, number>>
  gap: RatingGap | null
}

/**
 * Regelkennung am Ergebnis. Einträge der Referenzbasis tragen ihre stabile
 * Kennung; die übrigen werden über ihre Felder benannt.
 */
export function ruleIdOf(entry: ReferenceEntry): string {
  if (entry.id) return entry.id
  return [
    entry.testSlug,
    entry.metricKey,
    entry.cohort,
    (entry.disciplineIds ?? []).join('+'),
    entry.sex,
    `${entry.ageMin}-${entry.ageMax}`,
    entry.method,
    entry.source.study,
    entry.cohortLabel.en,
  ].join('|')
}

/** Kennzahlen eines Tests in der Reihenfolge, in der eine Referenz gesucht wird. */
export function metricKeysFor(test: TestDefinition): string[] {
  const keys = [test.primaryMetric, ...Object.values(test.dimensionMetrics), ...test.derivedMetrics]
  return keys.filter((key, index) => keys.indexOf(key) === index)
}

/**
 * Ein Median sagt mehr als ein Bezugswert, beide tragen keine Stufe. Ein
 * Eintrag nur zur Orientierung trägt ebenfalls keine — sein Perzentil steht
 * in `orientationPercentile`, nicht in `percentile`.
 */
const ratable = (c: ReferenceComparison) => !c.entry.orientationOnly && (c.percentile != null || c.band != null)

/** Athletenkohorte der eigenen Sportart vor Bevölkerung, dann Datenqualität, dann Methode. */
function rank(c: ReferenceComparison, disciplineIds: string[]): number {
  const entry = c.entry
  let score = 0
  if (entry.cohort === 'athlete') {
    const position = entry.disciplineIds
      ? disciplineIds.findIndex((id) => entry.disciplineIds!.includes(id))
      : -1
    score += position === 0 ? 100 : position > 0 ? 80 : 60
  }
  score += { A: 30, B: 20, C: 10, D: 0 }[entry.quality]
  if (ratable(c)) score += 5
  else if (entry.method === 'median') score += 2
  return score
}

function compareCandidates(keys: string[], disciplineIds: string[]) {
  return (a: Candidate, b: Candidate): number => {
    const x = a.comparison.entry
    const y = b.comparison.entry
    return (
      rank(b.comparison, disciplineIds) - rank(a.comparison, disciplineIds) ||
      keys.indexOf(a.metricKey) - keys.indexOf(b.metricKey) ||
      Number(x.source.license === 'unclear') - Number(y.source.license === 'unclear') ||
      Number(x.sex === 'all') - Number(y.sex === 'all') ||
      x.ageMax - x.ageMin - (y.ageMax - y.ageMin) ||
      (y.source.n ?? 0) - (x.source.n ?? 0) ||
      (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0)
    )
  }
}

function exclusionOf(entry: ReferenceEntry, subject: SubjectContext): ExclusionReason | null {
  if (entry.disciplineIds && !subject.disciplineIds.some((id) => entry.disciplineIds!.includes(id))) {
    return 'discipline_mismatch'
  }
  if (entry.sex !== 'all' && entry.sex !== subject.sex) {
    return subject.sex === 'male' || subject.sex === 'female' ? 'sex_mismatch' : 'sex_unknown'
  }
  if (subject.ageYears == null) return entry.ageMin <= 0 && entry.ageMax >= 120 ? null : 'age_unknown'
  return subject.ageYears < entry.ageMin || subject.ageYears > entry.ageMax ? 'age_mismatch' : null
}

/**
 * Alle Vergleiche zu einem Ergebnis, in fester Rangfolge. `metricKeys`
 * schränkt auf bestimmte Kennzahlen ein (eine Profilachse).
 */
export function selectReferences(
  testSlug: string,
  values: Record<string, number>,
  subject: SubjectContext,
  metricKeys?: string[],
): Selection {
  const test = getTest(testSlug)
  const keys = (metricKeys ?? (test ? metricKeysFor(test) : [])).filter((key) => Number.isFinite(values[key]))
  const excluded: Selection['excluded'] = {}
  const found = new Map<ReferenceEntry, Candidate>()

  for (const key of keys) {
    const metricDirection = directionOf(testSlug, key)
    for (const entry of REFERENCES) {
      if (entry.metricKey !== key || (entry.testSlug !== '*' && entry.testSlug !== testSlug)) continue
      const reason = exclusionOf(entry, subject)
      if (reason) excluded[reason] = (excluded[reason] ?? 0) + 1
    }
    for (const disciplineId of subject.disciplineIds.length ? subject.disciplineIds : [null]) {
      for (const comparison of compareToReferences(
        testSlug, key, values[key], metricDirection, subject.sex, subject.ageYears, disciplineId,
      )) {
        const { entry } = comparison
        if (found.has(entry)) continue
        const own = entry.disciplineIds?.includes(subject.disciplineIds[0] ?? '')
        found.set(entry, {
          ruleId: ruleIdOf(entry),
          metricKey: key,
          direction: entry.direction ?? metricDirection,
          comparison,
          level: !ratable(comparison)
            ? null
            : comparison.percentile != null
              ? ratingFromPercentile(comparison.percentile)
              : ratingFromBand(comparison),
          reasons: [
            entry.cohort === 'population' ? 'population' : own ? 'own_discipline' : 'other_discipline',
            'age_match',
            entry.sex === 'all' ? null : ('sex_match' as const),
            `quality_${entry.quality}` as const,
            entry.protocolNote ? ('protocol_note' as const) : null,
          ].filter((r): r is SelectionReason => r != null),
        })
      }
    }
  }

  const all = [...found.values()].sort(compareCandidates(keys, subject.disciplineIds))
  const primary = all.find((c) => ratable(c.comparison)) ?? null
  let gap: RatingGap | null = null
  const withheld = !primary && !all.length && keys.length ? withheldOf(testSlug, keys, subject) : null
  if (!primary) {
    if (all.some((c) => c.comparison.entry.orientationOnly)) gap = 'orientation_only'
    else if (all.length) gap = all[0].comparison.entry.method === 'median' ? 'median_only' : 'anchor_only'
    else if (!keys.length) gap = 'no_value'
    else if (withheld) gap = withheld.reason === 'protocol' ? 'comparison_locked' : 'license_pending'
    else if (excluded.sex_unknown) gap = 'no_sex'
    else if (excluded.age_unknown) gap = 'no_age'
    else gap = 'no_reference'
  }
  return { primary, percentile: primary?.comparison.percentile != null ? primary : null, all, excluded, gap }
}

/** Die gesperrte Norm, die auf diese Messung passt — über alle Kennzahlen und Sportarten. */
function withheldOf(testSlug: string, keys: string[], subject: SubjectContext) {
  for (const key of keys) {
    for (const disciplineId of subject.disciplineIds.length ? subject.disciplineIds : [null]) {
      const hit = withheldFor(testSlug, key, subject.sex, subject.ageYears, disciplineId)
      if (hit) return hit
    }
  }
  return null
}

/** Auswahl für ein gespeichertes Ergebnis — der gemeinsame Einstieg aller Oberflächen. */
export function selectForResult(result: StoredResult, context: RatingContext, metricKeys?: string[]): Selection {
  return selectReferences(
    result.testSlug,
    { ...result.values, ...result.metrics },
    subjectOf(result, context),
    metricKeys,
  )
}

/** Was ein neues Ergebnis als Nachweis seiner Einordnung mitspeichern kann. */
export function referenceStampOf(
  result: StoredResult,
  context: RatingContext,
): { ruleId: string; referenceVersion: string } | null {
  const rule = selectForResult(result, context).primary
  return rule ? { ruleId: rule.ruleId, referenceVersion: REFERENCE_VERSION } : null
}

// --- Gespeicherte Regelkennungen ---------------------------------------------

const BY_RULE_ID = new Map<string, ReferenceEntry>()
for (const entry of REFERENCES) BY_RULE_ID.set(ruleIdOf(entry), entry)

/** Der Eintrag zu einer gespeicherten Regelkennung — null, wenn es ihn nicht mehr gibt. */
export function ruleById(ruleId: string): ReferenceEntry | null {
  return BY_RULE_ID.get(ruleId) ?? null
}

/**
 * Wie die gespeicherte Einordnung zur heutigen steht.
 *
 *   current       dieselbe Regel, derselbe Referenzstand
 *   recalculated  heute gilt eine andere Regel oder ein anderer Stand
 *   withdrawn     die gespeicherte Regel gibt es nicht mehr («Regel zurückgezogen»)
 *   null          kein Nachweis gespeichert (ältere Ergebnisse)
 *
 * Wirft nie: eine unbekannte oder verstümmelte Kennung ist «zurückgezogen»,
 * kein Fehler — das Ergebnis selbst bleibt gültig und wird neu eingeordnet.
 */
export type ReferenceStampStatus = 'current' | 'recalculated' | 'withdrawn' | null

export function referenceStampStatus(result: StoredResult, context: RatingContext): ReferenceStampStatus {
  const stamp = result.reference
  if (!stamp || typeof stamp.ruleId !== 'string') return null
  if (!BY_RULE_ID.has(stamp.ruleId)) return 'withdrawn'
  const now = referenceStampOf(result, context)
  return now && now.ruleId === stamp.ruleId && now.referenceVersion === stamp.referenceVersion ? 'current' : 'recalculated'
}
