import { getTest, type TestDefinition } from '@/data/testCatalog'
import { isEstimatedMax, missingConditions } from '@/domain/protocolMatch'
import { ageAt } from '@/domain/age'
import { compareToEntry, REFERENCES, WITHHELD_REFERENCES, withheldFor, type ReferenceComparison } from '@/data/references'
import { directionOf } from '@/data/metricDirection'
import { REFERENCE_VERSION, ruleIdOf, type ReferenceEntry, type WithheldReference } from '@/data/referenceModel'
import { referenceAt } from '@/data/referencesArchive'
import type { StoredResult } from '@/lib/store/localStore'
import type { PerformanceLevel, ScoringDirection, Sex } from '@/types/domain'
import { isOutdatedProtocol } from '@/domain/protocolRevision'
import { isVariantKey } from '@/domain/testVariants'
import { entryConflict } from '@/domain/variantCheck'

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

/**
 * Angaben, die das Profil zur HAUPTSPORTART führt. Sie gelten nur dort: wer
 * im Judo auf Eliteniveau kämpft und nebenbei läuft, ist kein Eliteläufer.
 */
export interface MainSport {
  disciplineId: string | null
  performanceLevel: PerformanceLevel | null
  /** Position oder Disziplin innerhalb der Sportart, in eigenen Worten. */
  position: string
  weightClass: string
}

export interface RatingContext {
  sex: Sex | null
  birthDate: string | null
  /** Hauptsportart zuerst, dann weitere. */
  disciplineIds: string[]
  /** Fehlt sie, gelten Niveau, Position und Gewichtsklasse als unbekannt. */
  mainSport?: MainSport
}

export interface SubjectContext {
  /** null/other: nur Referenzen ohne Geschlechtertrennung. */
  sex: Sex | null
  /** Alter am Messdatum. null: nur altersunabhängige Referenzen, nie ein Ersatzwert. */
  ageYears: number | null
  disciplineIds: string[]
  mainSport?: MainSport
  /** Wie gemessen wurde; fehlend oder null: unbekannt. */
  method?: string | null
  /** Fassung der Anleitung, nach der gemessen wurde; fehlend oder null: unbekannt. */
  protocolVersion?: string | null
  /** An der Messung ist eine Abweichung vom Protokoll oder ein Abbruch vermerkt. */
  protocolDeviated?: boolean
  /** Körpergewicht an der Messung; fehlend oder null: unbekannt. */
  bodyWeightKg?: number | null
  /** Die Eingaben der Messung; `selectReferences` trägt sie ein. */
  values?: Record<string, number>
}

/** Alles, was eine Einordnung über die Person wissen muss — Hauptsportart zuerst. */
export function ratingContextOf(profile: {
  sex: Sex | null
  birthDate: string | null
  disciplineId: string | null
  additionalDisciplineIds: string[]
  performanceLevel?: PerformanceLevel | null
  position?: string
  weightClass?: string
}): RatingContext {
  return {
    sex: profile.sex,
    birthDate: profile.birthDate,
    disciplineIds: [profile.disciplineId, ...(profile.additionalDisciplineIds ?? [])].filter(
      (id): id is string => id != null,
    ),
    mainSport: {
      disciplineId: profile.disciplineId,
      performanceLevel: profile.performanceLevel ?? null,
      position: profile.position ?? '',
      weightClass: profile.weightClass ?? '',
    },
  }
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
    mainSport: context.mainSport,
    method: isEstimatedMax(result) ? 'estimated_e1rm' : (result.protocol?.method ?? null),
    protocolVersion: result.protocol?.version ?? null,
    bodyWeightKg: result.bodyWeightKg ?? null,
    protocolDeviated: !!((result.protocol?.deviation ?? '').trim() || (result.protocol?.abortReason ?? '').trim()),
  }
}

export { ageAt, ruleIdOf }

// --- Auswahl -----------------------------------------------------------------

export type SelectionReason =
  | 'own_discipline' | 'other_discipline' | 'population'
  | 'age_match' | 'sex_match' | 'requirements_match' | 'quality_A' | 'quality_B' | 'quality_C' | 'quality_D' | 'protocol_note'
export type ExclusionReason =
  | 'sex_unknown' | 'age_unknown' | 'sex_mismatch' | 'age_mismatch' | 'discipline_mismatch'
  // Von der Quelle verlangt (`ReferenceEntry.requires`): unbekannt schliesst aus wie abweichend.
  | 'protocol_unknown' | 'protocol_mismatch' | 'protocol_deviation' | 'method_unknown' | 'method_mismatch'
  | 'setting_unknown' | 'setting_mismatch' | 'variant_unknown' | 'variant_mismatch'
  | 'level_unknown' | 'level_mismatch' | 'position_unknown' | 'position_mismatch'
  | 'weight_class_unknown' | 'weight_class_mismatch'
/**
 * Warum es keine Stufe gibt.
 *
 *   orientation_only    nur ein Perzentil zur Orientierung (Protokoll oder Gruppe weicht ab)
 *   mean_only           die Quelle erlaubt nur den Abstand zum Gruppenmittel
 *   small_sample        30 bis 49 Personen: nur der Mittelpunkt der Gruppe (groupSize.ts)
 *   field_only          Vergleich nur innerhalb des Wettkampffelds
 *   sample_unproven     die Gruppe ist zu klein oder ihre Personenzahl nicht belegt
 *   above_range, below_range  die Leistung liegt über dem höchsten oder unter
 *                       dem niedrigsten belegten Wert der Gruppe
 *   range_only          belegt ist nur ein Bereich, kein Rang (gesperrte Stützstelle)
 *   implausible_value   der gespeicherte Wert kann kein Messwert sein
 *   age_open            die Altersgrenze der Quelle ist für dieses Alter ungeklärt
 *   comparison_locked   belegte Norm, Fremdvergleich gesperrt (Protokoll weicht ab)
 *   missing_condition   eine Pflichtvorgabe fehlt (Last, Bahnlänge …)
 *   old_protocol        nach einer früheren Anleitung gemessen (protocolRevision.ts)
 *   license_pending     belegte Norm, Nutzung nicht geklärt (etwa CC BY-NC)
 *   data_doubt       an den Ausgangsdaten der Quelle besteht ein begründeter Zweifel
 *   reference_withdrawn der frühere Vergleichswert ist zurückgezogen (Quellenprüfung)
 *   no_level …          die Quelle verlangt eine Angabe, die am Profil oder an der Messung fehlt
 *   other_method        die Norm gilt für ein anderes Messverfahren oder eine andere Anleitung
 *   protocol_deviation  an der Messung ist eine Abweichung vom Protokoll vermerkt
 *   other_setting       eine Vorgabe der Quelle ist nicht erfüllt (Einzelwiederholung, Ballgewicht)
 *   no_variant, other_variant  die Norm gilt für eine Durchführung (sitzend, Haltezeit …),
 *                       die an der Messung fehlt oder abweicht
 *   other_group         die Norm gilt für ein anderes Niveau, eine andere Position oder Gewichtsklasse
 */
export type RatingGap =
  | 'no_value' | 'no_sex' | 'no_age' | 'no_reference' | 'anchor_only' | 'median_only' | 'mean_only'
  | 'above_range' | 'below_range' | 'range_only' | 'implausible_value' | 'age_open'
  | 'orientation_only' | 'small_sample' | 'field_only' | 'sample_unproven' | 'comparison_locked' | 'license_pending' | 'old_protocol' | 'reference_withdrawn' | 'data_doubt' | 'missing_condition'
  | 'no_level' | 'no_position' | 'no_weight_class' | 'no_method' | 'other_method' | 'other_group'
  | 'protocol_deviation' | 'other_setting' | 'no_variant' | 'other_variant'

const WITHHELD_GAP: Record<WithheldReference['reason'], RatingGap> = {
  protocol: 'comparison_locked',
  license: 'license_pending',
  review: 'reference_withdrawn',
  data_doubt: 'data_doubt',
  age: 'age_open',
  sample: 'sample_unproven',
}

/**
 * Ausschlüsse von Normen, deren Sportart, Alter und Geschlecht nicht
 * widersprechen, als Grund. Behebbares zuerst: eine fehlende Angabe lässt sich
 * nachtragen.
 */
const REQUIREMENT_GAPS: [ExclusionReason, RatingGap][] = [
  ['level_unknown', 'no_level'],
  ['position_unknown', 'no_position'],
  ['weight_class_unknown', 'no_weight_class'],
  ['method_unknown', 'no_method'],
  ['protocol_unknown', 'no_method'],
  ['variant_unknown', 'no_variant'],
  ['protocol_deviation', 'protocol_deviation'],
  ['setting_unknown', 'other_setting'],
  ['setting_mismatch', 'other_setting'],
  ['variant_mismatch', 'other_variant'],
  ['method_mismatch', 'other_method'],
  ['protocol_mismatch', 'other_method'],
  ['level_mismatch', 'other_group'],
  ['position_mismatch', 'other_group'],
  ['weight_class_mismatch', 'other_group'],
]

/** Was die Quelle hergibt, wenn daraus keine Stufe folgt. */
function gapOfComparison({ entry, percentileRange, shown }: ReferenceComparison): RatingGap {
  if (shown?.tier === 'orientation') return 'small_sample'
  if (entry.fieldRanking) return 'field_only'
  if (entry.orientationOnly) return 'orientation_only'
  if (percentileRange) return percentileRange.to == null ? 'above_range' : percentileRange.from == null ? 'below_range' : 'range_only'
  return shown?.center?.kind === 'median' ? 'median_only' : shown?.center ? 'mean_only' : 'anchor_only'
}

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

/** Kennzahlen eines Tests in der Reihenfolge, in der eine Referenz gesucht wird. */
export function metricKeysFor(test: TestDefinition): string[] {
  const keys = [test.primaryMetric, ...Object.values(test.dimensionMetrics), ...test.derivedMetrics, ...(test.referenceMetrics ?? [])]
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
  else if (c.percentFromMedian != null || c.percentFromMean != null || c.nearCenter) score += 2
  return score
}

function compareCandidates(keys: string[], disciplineIds: string[]) {
  return (a: Candidate, b: Candidate): number => {
    const x = a.comparison.entry
    const y = b.comparison.entry
    return (
      rank(b.comparison, disciplineIds) - rank(a.comparison, disciplineIds) ||
      keys.indexOf(a.metricKey) - keys.indexOf(b.metricKey) ||
      // Bei gleicher Güte die engere Gruppe: sie verlangt mehr, und alles davon passt.
      Object.keys(y.requires ?? {}).length - Object.keys(x.requires ?? {}).length ||
      Number(x.source.license === 'unclear') - Number(y.source.license === 'unclear') ||
      Number(x.sex === 'all') - Number(y.sex === 'all') ||
      x.ageMax - x.ageMin - (y.ageMax - y.ageMin) ||
      (y.source.n ?? 0) - (x.source.n ?? 0) ||
      (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0)
    )
  }
}

const plain = (value: string | null | undefined) =>
  (value ?? '').trim().toLowerCase().replace(/[−–]/g, '-').replace(/\s+/g, ' ')
/** «-73 kg» und «−73» sind dieselbe Klasse; «73» ohne Vorzeichen bleibt eine andere Angabe. */
const plainClass = (value: string | null | undefined) => plain(value).replace(/kg$/, '').replace(/\s/g, '')

/** Code «Kniebandagen oder Stützanzug» aus `VARIANT_CODES.liftGear`. */
const LIFT_GEAR_SUPPORTED = 2

/**
 * Weitere Merkmale, die die Quelle verlangt und die fehlen oder abweichen.
 * Freitext zählt nur bei gleicher Angabe: ein ähnlich klingendes Wort ist
 * keine Bestätigung.
 */
function requirementsNotMet(entry: ReferenceEntry, subject: SubjectContext): ExclusionReason[] {
  const requires = entry.requires ?? {}
  const reasons: ExclusionReason[] = []
  // Jede Quelle meint den vollständigen Ablauf: vermerkte Abweichung und Abbruch sperren immer.
  if (subject.protocolDeviated) reasons.push('protocol_deviation')
  if (requires.protocolVersions) {
    if (!subject.protocolVersion) reasons.push('protocol_unknown')
    else if (!requires.protocolVersions.includes(subject.protocolVersion)) reasons.push('protocol_mismatch')
  }
  if (requires.methods) {
    if (!subject.method) reasons.push('method_unknown')
    else if (!(requires.methods as string[]).includes(subject.method)) reasons.push('method_mismatch')
  }
  for (const [key, wanted] of Object.entries(requires.values ?? {})) {
    const value = subject.values?.[key]
    const kind = isVariantKey(entry.testSlug, key) ? 'variant' : 'setting'
    if (value == null) reasons.push(`${kind}_unknown`)
    else if (value !== wanted) reasons.push(`${kind}_mismatch`)
  }
  // Alle Vergleichswerte zur Maximalkraft sind ohne Stützausrüstung gehoben; ohne Angabe bleibt es beim Hinweis der Gruppe.
  if (subject.values?.liftGear === LIFT_GEAR_SUPPORTED && requires.values?.liftGear == null) reasons.push('variant_mismatch')
  if (entryConflict(entry.testSlug, subject.values)) reasons.push('setting_mismatch')
  if (requires.bodyWeightKg) {
    const { above, upTo } = requires.bodyWeightKg
    const weight = subject.bodyWeightKg
    if (weight == null) reasons.push('setting_unknown')
    else if (weight <= above || (upTo != null && weight > upTo)) reasons.push('setting_mismatch')
  }
  const main = subject.mainSport
  const own = !entry.disciplineIds || (main?.disciplineId != null && entry.disciplineIds.includes(main.disciplineId))
  if (requires.performanceLevels) {
    if (!own || !main?.performanceLevel) reasons.push('level_unknown')
    else if (!requires.performanceLevels.includes(main.performanceLevel)) reasons.push('level_mismatch')
  }
  // Das Profil hat für Position und Disziplin ein Feld; verlangt die Quelle beides, passt es nie.
  for (const wanted of [requires.event, requires.position]) {
    if (!wanted) continue
    if (!own || !plain(main?.position)) reasons.push('position_unknown')
    else if (plain(main?.position) !== plain(wanted)) reasons.push('position_mismatch')
  }
  if (requires.weightClass) {
    if (!own || !plainClass(main?.weightClass)) reasons.push('weight_class_unknown')
    else if (plainClass(main?.weightClass) !== plainClass(requires.weightClass)) reasons.push('weight_class_mismatch')
  }
  return reasons
}

/**
 * Warum eine Referenz nicht zur Person passt; null: sie passt.
 *
 * Eine Abweichung geht vor einer fehlenden Angabe: passt schon das Alter
 * nicht, ändert ein nachgetragenes Geschlecht nichts, und niemand soll dazu
 * aufgefordert werden.
 */
export function exclusionOf(entry: ReferenceEntry, subject: SubjectContext): ExclusionReason | null {
  if (entry.disciplineIds && !subject.disciplineIds.some((id) => entry.disciplineIds!.includes(id))) {
    return 'discipline_mismatch'
  }
  const reasons: ExclusionReason[] = []
  if (entry.sex !== 'all' && entry.sex !== subject.sex) {
    reasons.push(subject.sex === 'male' || subject.sex === 'female' ? 'sex_mismatch' : 'sex_unknown')
  }
  if (subject.ageYears == null) {
    if (entry.ageMin > 0 || entry.ageMax < 120) reasons.push('age_unknown')
  } else if (subject.ageYears < entry.ageMin || subject.ageYears > entry.ageMax) reasons.push('age_mismatch')
  reasons.push(...requirementsNotMet(entry, subject))
  return reasons.find((reason) => !reason.endsWith('_unknown')) ?? reasons[0] ?? null
}

/**
 * Die Messvarianten, für die es einen Vergleich mit Stufe oder Rang gibt; mit
 * Person nur die, deren Gruppe ihr nicht widerspricht. Die Oberfläche schlägt
 * sie vor, vorbelegt wird nichts.
 */
export function referencedChoices(testSlug: string, key: string, person?: SubjectContext): number[] {
  const fits = (entry: ReferenceEntry) => {
    const reason = person && exclusionOf(entry, { ...person, values: entry.requires?.values })
    return !reason || reason.endsWith('_unknown')
  }
  const wanted = REFERENCES.flatMap((e) =>
    e.testSlug === testSlug && !e.orientationOnly && e.requires?.values?.[key] != null && fits(e) ? [e.requires.values[key]] : [],
  )
  return [...new Set(wanted)]
}

function candidateOf(comparison: ReferenceComparison, metricKey: string, direction: ScoringDirection, reasons: SelectionReason[]): Candidate {
  const { entry } = comparison
  return {
    ruleId: ruleIdOf(entry),
    metricKey,
    direction: entry.direction ?? direction,
    comparison,
    level: !ratable(comparison)
      ? null
      : comparison.percentile != null
        ? ratingFromPercentile(comparison.percentile)
        : ratingFromBand(comparison),
    reasons,
  }
}

/**
 * Bei OpenPowerlifting stehen dieselben Personen in ihrer Gewichtsklasse und in
 * der Gruppe über alle Klassen: ein Beleg, kein zweiter. Gezeigt wird der erste
 * in der Rangfolge — die Gewichtsklasse, sonst alle Klassen zusammen.
 */
const SAME_DATASET = /^opl-/

function oncePerDataset(ranked: Candidate[]): Candidate[] {
  const first = ranked.find((c) => SAME_DATASET.test(c.ruleId))
  return ranked.filter((c) => c === first || !SAME_DATASET.test(c.ruleId))
}

/**
 * Alle Vergleiche zu einem Ergebnis, in fester Rangfolge. `metricKeys`
 * schränkt auf bestimmte Kennzahlen ein (eine Profilachse).
 */
export function selectReferences(
  testSlug: string,
  values: Record<string, number>,
  person: SubjectContext,
  metricKeys?: string[],
): Selection {
  const subject: SubjectContext = { ...person, values }
  const test = getTest(testSlug)
  const keys = (metricKeys ?? (test ? metricKeysFor(test) : [])).filter((key) => Number.isFinite(values[key]))
  const excluded: Selection['excluded'] = {}
  const found: Candidate[] = []

  for (const key of keys) {
    const metricDirection = directionOf(testSlug, key)
    for (const entry of REFERENCES) {
      if (entry.metricKey !== key || (entry.testSlug !== '*' && entry.testSlug !== testSlug)) continue
      const reason = exclusionOf(entry, subject)
      if (reason) {
        excluded[reason] = (excluded[reason] ?? 0) + 1
        continue
      }
      const own = entry.disciplineIds?.includes(subject.disciplineIds[0] ?? '')
      const comparison = compareToEntry(entry, values[key], metricDirection)
      // Zu kleine Gruppe: im Bestand schon ausgeschieden, hier nur zur Sicherheit.
      if (!comparison.shown) continue
      found.push(
        candidateOf(comparison, key, metricDirection, [
          entry.cohort === 'population' ? 'population' : own ? 'own_discipline' : 'other_discipline',
          'age_match',
          ...(entry.sex === 'all' ? [] : (['sex_match'] as const)),
          ...(entry.requires ? (['requirements_match'] as const) : []),
          `quality_${entry.quality}` as const,
          ...(entry.protocolNote ? (['protocol_note'] as const) : []),
        ]),
      )
    }
  }

  const all = oncePerDataset(found.sort(compareCandidates(keys, subject.disciplineIds)))
  const primary = all.find((c) => ratable(c.comparison)) ?? null
  let gap: RatingGap | null = null
  const missing = REQUIREMENT_GAPS.find(([reason]) => excluded[reason])
  const withheld = !primary && !all.length && keys.length ? withheldOf(testSlug, keys, subject) : null
  if (!primary) {
    if (all.length) gap = gapOfComparison(all[0].comparison)
    else if (!keys.length) gap = 'no_value'
    else if (missing?.[0].endsWith('_unknown')) gap = missing[1]
    // Fehlt nur Geschlecht oder Alter, passt sonst alles: das geht jeder Norm vor, die nicht passt oder gesperrt ist.
    else if (excluded.sex_unknown) gap = 'no_sex'
    else if (excluded.age_unknown) gap = 'no_age'
    else if (missing) gap = missing[1]
    else if (withheld) gap = WITHHELD_GAP[withheld.reason]
    else gap = 'no_reference'
  }
  return { primary, percentile: primary?.comparison.percentile != null ? primary : null, all, excluded, gap }
}

/**
 * Die gesperrte Norm, die auf diese Messung passt — über alle Kennzahlen und
 * Sportarten. Fehlt Alter oder Geschlecht, passt keine: ob sie die Person
 * beträfe, ist offen, und vergleichen dürfte sie ohnehin nicht. Es bleibt bei
 * «keine Referenz» — das stimmt mit und ohne die Angabe, «Geschlecht fehlt»
 * verspräche dagegen einen Vergleich, den es nicht gibt.
 */
function withheldOf(testSlug: string, keys: string[], subject: SubjectContext) {
  for (const key of keys) {
    for (const disciplineId of subject.disciplineIds.length ? subject.disciplineIds : [null]) {
      const hit = withheldFor(testSlug, key, subject.sex, subject.ageYears, disciplineId)
      if (hit) return hit
    }
  }
  return null
}

/**
 * Darunter gilt ein SJFT-Index als Eingabefehler. FESTLEGUNG DER APP, nicht der
 * Quelle: vier Standardabweichungen unter dem Mittel der Senioren, beides aus
 * den Klassengrenzen P20 und P80 der Metaanalyse zurückgerechnet
 * ((11,68 + 14,22) / 2 − 4 · 2,54 / 1,683). Die oberste Klasse ist nach unten
 * offen; ohne diese Grenze ergäbe jeder Tippfehler die höchste Stufe.
 */
export const SJFT_INDEX_MIN = 6.9

/**
 * Kann das Gespeicherte ein Messwert sein? Formular, Kiosk und CSV-Übernahme
 * prüfen die Grenzen des Katalogfelds beim Speichern; eine Sicherung, ein
 * Abgleich oder ein alter Bestand kommt ungeprüft herein. Für abgeleitete
 * Kennzahlen gibt es keine Feldgrenze — aber null oder weniger ist bei keiner
 * verglichenen Grösse (kg, m, Würfe, Schläge je Wurf) ein Messwert, und bei
 * «kleiner ist besser» ergäbe es die höchste Stufe.
 */
function isImplausible(result: StoredResult): boolean {
  const test = getTest(result.testSlug)
  if (!test) return false
  const all = { ...result.values, ...result.metrics }
  return (
    test.fields.some(({ key, min, max }) => all[key] != null && ((min != null && all[key] < min) || (max != null && all[key] > max))) ||
    REFERENCES.some((entry) => (entry.testSlug === '*' || entry.testSlug === test.slug) && all[entry.metricKey] <= 0) ||
    (test.slug === 'special_judo_fitness_test' && all.sjft_index < SJFT_INDEX_MIN)
  )
}

/** Auswahl für ein gespeichertes Ergebnis — der gemeinsame Einstieg aller Oberflächen. */
export function selectForResult(result: StoredResult, context: RatingContext, metricKeys?: string[]): Selection {
  // Anders durchgeführt als die Referenzen: keine Einordnung, kein Perzentil.
  if (isOutdatedProtocol(result)) return { primary: null, percentile: null, all: [], excluded: {}, gap: 'old_protocol' }
  if (missingConditions(result).length > 0) return { primary: null, percentile: null, all: [], excluded: {}, gap: 'missing_condition' }
  if (isImplausible(result)) return { primary: null, percentile: null, all: [], excluded: {}, gap: 'implausible_value' }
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
 * Die Einordnung, wie sie beim Speichern galt — mit der damaligen Fassung der
 * Regel aus dem Archiv, nicht mit der heutigen Auswahl. Die Regel legt Gruppe,
 * Werte und Kennzahl fest; ein seither geändertes Profil spielt keine Rolle.
 *
 * null: kein Nachweis gespeichert, oder die Fassung steht nicht mehr mit
 * Werten im Bestand (`referencesArchive.ts`). Dann wird nichts geraten.
 */
export function formerRatingOf(result: StoredResult): Candidate | null {
  const stamp = result.reference
  if (!stamp || typeof stamp.ruleId !== 'string' || typeof stamp.referenceVersion !== 'string') return null
  // Trägt die Gruppe heute keinen Fremdvergleich mehr (zu klein, Personen mehrfach), wird auch der frühere nicht wiederholt.
  if (WITHHELD_REFERENCES.some((w) => w.reason === 'sample' && w.basisId === stamp.ruleId)) return null
  const entry = referenceAt(stamp.ruleId, stamp.referenceVersion, REFERENCES)
  const value = entry ? (result.metrics[entry.metricKey] ?? result.values[entry.metricKey]) : undefined
  if (!entry || value == null || !Number.isFinite(value)) return null
  const direction = directionOf(result.testSlug, entry.metricKey)
  // Wie viele Personen die Gruppe zählt, ist oft erst später belegt worden; die Regel der Gruppengrössen gilt auch rückwirkend.
  const persons = REFERENCES.find((e) => ruleIdOf(e) === stamp.ruleId)?.persons ?? entry.persons ?? entry.source.n
  const comparison = compareToEntry(persons == null ? entry : { ...entry, persons }, value, direction)
  return comparison.shown ? candidateOf(comparison, entry.metricKey, direction, []) : null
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
