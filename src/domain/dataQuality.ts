import { incomparableReason, isEstimatedMax, missingConditions, sameProtocol } from '@/domain/protocolMatch'
import type { StoredResult } from '@/lib/store/localStore'
import { getTest } from '@/data/testCatalog'
import { ageAt } from '@/domain/age'
import { entryHints } from '@/domain/entryHints'
import { criticalSpeedFromRuns, CS_MAX_SECONDS, CS_MIN_SECONDS } from '@/domain/fieldPhysiology'
import { lowEffortIsFine, SUBMAXIMAL_RPE } from '@/domain/testEffort'

/**
 * Datenqualität je Ergebnis.
 *
 * Ein Messwert ohne Aussage über seine Belastbarkeit lädt zu Überinterpretation
 * ein. Ein 1RM aus zwölf Wiederholungen ist eine Schätzung mit erheblicher
 * Streuung, ein Test mit RPE 6 war nicht maximal — beides sind gültige Daten,
 * aber keine gleichwertigen.
 *
 * Die Bewertung ändert die Werte nicht und löscht nichts. Sie beschriftet sie.
 */

export type QualityStatus = 'valid' | 'questionable' | 'incomplete'

export interface QualityAssessment {
  status: QualityStatus
  /** i18n-Schlüssel der Begründungen. */
  reasons: string[]
}

/** Hauptwerte, die aus dem Puls am Ende und nach der Pause gerechnet sind. */
const HR_SCORED = new Set(['hrDropBpm', 'sjft_index', 'swft_index', 'dickson_index'])

/** Mindestabweichung vom eigenen Mittel, ab der ein Wert überhaupt auffällt. */
const RELATIVE_OUTLIER_FLOOR = 0.25

/** Profilangaben, die eine Lücke am Ergebnis füllen (wie `subjectOf` in `referenceSelection.ts`). */
export interface QualityPerson {
  sex: string | null
  birthDate: string | null
}

/**
 * `person`: das Profil zum Ergebnis. Das Alter zählt am Messdatum aus dem
 * Geburtsdatum, auch wenn es erst später eingetragen wurde — sonst stünde
 * «Alter fehlt» neben einem gültigen Vergleich.
 */
export function assessQuality(result: StoredResult, person?: QualityPerson): QualityAssessment {
  const test = getTest(result.testSlug)
  const reasons: string[] = []
  let status: QualityStatus = 'valid'

  if (!test) return { status: 'incomplete', reasons: ['quality.unknownTest'] }
  // Der Puls zählt nur, wo der Wert daraus gerechnet ist; beim Grappling-Zirkel steht er daneben.
  const hints = entryHints(result.testSlug, result.values, result.bodyWeightKg)
    .map((hint) => hint.messageKey)
    .filter((key) => key !== 'quality.hrRise' || HR_SCORED.has(test.primaryMetric))
  // Sicht aus storedRules: nach einer früheren Regel gespeichert.
  const old = 'formerly' in result ? ['quality.storedUnderOldRule'] : []
  if (result.score == null) {
    return { status: 'incomplete', reasons: ['quality.noScore', ...hints, ...criticalRunReasons(result), ...old] }
  }
  reasons.push(...hints, ...criticalRunReasons(result), ...old)

  // Kein veröffentlichter Messfehler passt zu zwei oder drei Lasten (docs/forschung/messfehler); die Steigung hängt an wenigen Zentimetern.
  if (result.testSlug === 'fv_profile_jump') {
    reasons.push('quality.fvUncertain')
    status = 'questionable'
  }

  // Ältere Gruppentests: Last, Bahnlänge oder Radzeit fehlt. Nachtragbar unter «Wert korrigieren».
  if (missingConditions(result).length > 0) {
    reasons.push('quality.missingCondition')
    status = 'incomplete'
  }

  if (incomparableReason(result) === 'quality.unverifiable') {
    reasons.push('quality.unverifiable')
    status = 'incomplete'
  }

  // Relativkraft ohne Körpergewicht ist schlicht nicht berechenbar.
  if (test.requiresBodyWeight && result.bodyWeightKg == null) {
    reasons.push('quality.noBodyWeight')
    status = 'incomplete'
  }

  // Perzentilvergleich braucht Geschlecht und Alter.
  const sex = result.sex ?? person?.sex ?? null
  const age = person?.birthDate ? ageAt(person.birthDate, result.performedAt) : result.ageYears
  if (sex == null || sex === 'other' || age == null) {
    reasons.push('quality.noBenchmarkContext')
    if (status === 'valid') status = 'incomplete'
  }

  const rpe = result.values.rpe
  if (rpe != null && rpe < SUBMAXIMAL_RPE && isMaximalTest(result.testSlug)) {
    reasons.push('quality.submaximal')
    status = 'questionable'
  }

  const reps = result.values.reps
  // Nur wo aus Last und Wiederholungen ein 1RM gerechnet wird. Bei Klimmzügen ist die Zahl selbst das Ergebnis. 10: Festlegung von KYDON.
  if (reps != null && reps > 10 && isEstimatedMax(result)) {
    reasons.push('quality.estimatedFromManyReps')
    status = 'questionable'
  }

  if (hints.length > 0) status = 'questionable'

  return { status, reasons }
}

/** Critical-Speed-Test: warum ein Lauf nicht zählt oder kein Wert entsteht. */
function criticalRunReasons(result: StoredResult): string[] {
  if (result.testSlug !== 'critical_speed_run') return []
  const runs = [1, 2, 3].flatMap((i) => {
    const meters = result.values[`run${i}DistanceM`]
    const seconds = result.values[`run${i}Seconds`]
    return seconds == null ? [] : [{ meters: meters ?? 0, seconds }]
  })
  const inside = runs.filter((r) => r.seconds >= CS_MIN_SECONDS && r.seconds <= CS_MAX_SECONDS)
  const reasons = inside.length < runs.length ? ['quality.runOutside'] : []
  if (inside.length >= 2 && !criticalSpeedFromRuns(inside)) reasons.push('quality.csImplausible')
  return reasons
}

/** Tests, die per Protokoll bis zur Ausbelastung gehen. */
function isMaximalTest(slug: string): boolean {
  const test = getTest(slug)
  if (!test || lowEffortIsFine(slug)) return false
  return test.category === 'max_strength' || test.protocol.mode === 'attempts' || test.category === 'endurance'
}

/**
 * Ausreisser gegen die eigene Historie.
 *
 * Bewusst konservativ und nur mit mindestens drei Vorwerten: bei zwei Punkten
 * ist jede Abweichung „ungewöhnlich“. Es wird nichts gelöscht, nur zum Prüfen
 * markiert — ein echter Leistungssprung sieht statistisch aus wie ein Tippfehler.
 */
export function isOutlier(result: StoredResult, history: StoredResult[]): boolean {
  const previous = history
    .filter((r) => r.id !== result.id && r.score != null && sameProtocol(r, result))
    .map((r) => r.score as number)

  if (previous.length < 3 || result.score == null) return false

  const mean = previous.reduce((a, b) => a + b, 0) / previous.length
  const variance = previous.reduce((sum, v) => sum + (v - mean) ** 2, 0) / previous.length
  const sd = Math.sqrt(variance)
  const deviation = Math.abs(result.score - mean)

  // Zwei Bedingungen, nicht eine. Wer sehr konstant testet, hat eine winzige
  // Streuung: bei 180/182/185/184 kg liegen drei Sigma bei knapp 6 kg, und
  // eine echte Bestleistung von 190 kg wäre „Ausreisser“. Deshalb zusätzlich
  // ein absoluter Boden — ein Tippfehler liegt um Grössenordnungen daneben,
  // eine Bestleistung um wenige Prozent.
  if (deviation <= Math.abs(mean) * RELATIVE_OUTLIER_FLOOR) return false
  if (sd === 0) return true

  return deviation > 3 * sd
}
