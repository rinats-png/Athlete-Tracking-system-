import { MEASUREMENT_METHODS, type MeasurementMethod } from '@/data/protocolV1'
import { protocolSpecFor } from '@/data/protocolTexts'
import type { StoredResult } from '@/lib/store/localStore'
import type { ScoringDirection } from '@/types/domain'
import { ageClass, type AgeClass } from './ageClass'
import { incomparableReason, notAborted, statedMethod } from './protocolMatch'
import { ADULT_AGE } from './consent'
import { atMeasurementAge } from './measurementAge'

/**
 * Community-Kohortenvergleich (E12) — nur die Regeln, noch kein Vergleich.
 *
 * WAS DAS IST: die reine Fachlogik dafür, wann ein eigenes Ergebnis in eine
 * Community-Norm einfliessen DÜRFTE und wie ein eigener Wert später gegen
 * eine vom Server gelieferte Verteilung gelesen würde. Sie setzt die
 * Voraussetzungen der Produktdoktrin §40 um: standardisierter Test, bekannte
 * Protokollversion, bekannte Messmethode, Alters- und Geschlechtsgruppe,
 * Qualitätsfilter, ausreichend grosse und offen genannte Stichprobe.
 *
 * WAS DAS NICHT IST: es gibt keinen Server, der Beiträge sammelt, keine
 * gespeicherte Einwilligung und keine Mindest-Stichprobengrösse. Deshalb
 * zeigt die App nichts davon an. Die Mindestgrösse ist eine fachliche
 * Entscheidung und hat hier ABSICHTLICH keinen Vorgabewert — wer die
 * Lesefunktion aufruft, muss sie ausdrücklich übergeben.
 *
 * Ein Beitrag ist de-identifiziert gedacht: kein Name, keine Kennung, kein
 * Datum (nur das Jahr), kein Alter (nur die Dekade aus `ageClass`).
 * Minderjährige tragen nie bei — ihre Daten in einer öffentlichen
 * Vergleichsbasis wären mit keiner Einwilligung im Gerät sauber zu begründen.
 */

/** Was ein Ergebnis für einen Beitrag mindestens mitbringen muss. */
export type CohortSource = Pick<
  StoredResult,
  'testSlug' | 'performedAt' | 'values' | 'metrics' | 'ageYears' | 'sex' | 'protocol'
> & Partial<Pick<StoredResult, 'bodyWeightKg'>>

/** Ein de-identifizierter Beitrag zu einer Kohorte. */
export interface CohortRecord {
  testSlug: string
  metricKey: string
  protocolVersion: string
  method: MeasurementMethod
  sex: NonNullable<StoredResult['sex']>
  ageBand: AgeClass
  /** Nur das Jahr der Messung, nie das Datum. */
  year: number
  value: number
}

export type CohortExclusion =
  /** Die Person hat dem Beitrag nicht zugestimmt. */
  | 'no_consent'
  /** Kein Test mit Protokoll v1.0 — es gibt nichts Vergleichbares. */
  | 'not_standardized'
  /** Ergebnis ohne Protokollversion (vor v1.0 gemessen). */
  | 'protocol_unknown'
  /** Methode fehlt oder ist für diesen Test nicht zugelassen. */
  | 'method_unknown'
  /** Abweichung vom Protokoll oder Abbruch vermerkt. */
  | 'protocol_deviation'
  /** Für diese Kennzahl steht kein Wert am Ergebnis. */
  | 'no_value'
  /** Geschlecht nicht angegeben. */
  | 'sex_unknown'
  /** Alter nicht angegeben. */
  | 'age_unknown'
  /** Jünger als ADULT_AGE. */
  | 'minor'

export type CohortContribution =
  | { ok: true; record: CohortRecord }
  | { ok: false; reason: CohortExclusion }

function isMethod(value: string | null): value is MeasurementMethod {
  return value != null && (MEASUREMENT_METHODS as readonly string[]).includes(value)
}

/**
 * Ob und wie ein Ergebnis zu einer Kohorte beitragen dürfte.
 *
 * Die Reihenfolge der Prüfungen ist die der Antwort an die Person: zuerst
 * die Einwilligung, dann der Test, dann die Durchführung, dann die Angaben
 * zur Person. Es wird immer nur der erste Grund genannt.
 */
export function cohortContribution(
  result: CohortSource,
  metricKey: string,
  consent: boolean,
  /** Geburtsdatum, falls bekannt: dann zählt das Alter am Messdatum, nicht das gespeicherte. */
  birthDate: string | null = null,
): CohortContribution {
  if (!consent) return { ok: false, reason: 'no_consent' }
  const spec = protocolSpecFor(result.testSlug)
  if (!spec) return { ok: false, reason: 'not_standardized' }
  const version = result.protocol?.version ?? null
  // Ein Abbruch ist eine vermerkte Abweichung (unten), nicht «unbekannt».
  if (!version || (notAborted(result) && incomparableReason(result) != null)) return { ok: false, reason: 'protocol_unknown' }
  const method = statedMethod(result)
  if (!isMethod(method) || !spec.methods.includes(method)) return { ok: false, reason: 'method_unknown' }
  if ((result.protocol?.deviation ?? '').trim() || (result.protocol?.abortReason ?? '').trim()) {
    return { ok: false, reason: 'protocol_deviation' }
  }
  const seen = atMeasurementAge(result, birthDate)
  const value = seen.metrics?.[metricKey] ?? seen.values?.[metricKey]
  if (value == null || !Number.isFinite(value)) return { ok: false, reason: 'no_value' }
  if (!result.sex) return { ok: false, reason: 'sex_unknown' }
  const band = ageClass(seen.ageYears)
  if (seen.ageYears == null || !band) return { ok: false, reason: 'age_unknown' }
  if (seen.ageYears < ADULT_AGE) return { ok: false, reason: 'minor' }
  const year = new Date(result.performedAt).getFullYear()
  if (!Number.isFinite(year)) return { ok: false, reason: 'no_value' }
  return {
    ok: true,
    record: {
      testSlug: result.testSlug,
      metricKey,
      protocolVersion: version,
      method,
      sex: result.sex,
      ageBand: band,
      year,
      value,
    },
  }
}

/** Was eine Kohorte ausmacht: nur gleiche Messungen werden zusammengezählt. */
export type CohortKey = Pick<CohortRecord, 'testSlug' | 'metricKey' | 'protocolVersion' | 'method' | 'sex' | 'ageBand'>

export function cohortKeyOf(record: CohortKey): string {
  return [record.testSlug, record.metricKey, record.protocolVersion, record.method, record.sex, record.ageBand].join('|')
}

/**
 * Eine Verteilung, wie sie ein Server liefern würde: Kohortenschlüssel,
 * Stichprobengrösse und Perzentilpunkte des Messwerts (aufsteigend nach
 * Wert, `p` zwischen 0 und 100).
 */
export interface CohortDistribution extends CohortKey {
  n: number
  quantiles: { p: number; value: number }[]
}

export type CohortStanding =
  /** Verteilung gehört zu einer anderen Messung (Test, Protokoll, Methode, Gruppe). */
  | { kind: 'mismatch' }
  /** Zu wenige Beiträge — keine Norm anzeigen (§40). n wird trotzdem genannt. */
  | { kind: 'insufficient'; n: number; minSample: number }
  /** Wert liegt ausserhalb der gelieferten Perzentilpunkte — keine Hochrechnung. */
  | { kind: 'outside'; n: number; side: 'below' | 'above'; boundary: number }
  /**
   * Anteil der Kohorte (in Prozent), dessen Ergebnis im Sinne der Leistung
   * schlechter war — bei «kleiner ist besser» also langsamer.
   */
  | { kind: 'standing'; n: number; percentile: number }

/**
 * Wo ein eigener Wert in einer Kohortenverteilung läge.
 *
 * `minSample` hat absichtlich keinen Vorgabewert (siehe Kopf der Datei);
 * eine ungültige Angabe ist ein Programmierfehler und wirft.
 */
export function cohortStanding(
  own: CohortRecord,
  distribution: CohortDistribution,
  direction: ScoringDirection,
  minSample: number,
): CohortStanding {
  if (!Number.isInteger(minSample) || minSample < 1) {
    throw new Error('cohortStanding: minSample muss ausdrücklich als positive ganze Zahl übergeben werden')
  }
  if (cohortKeyOf(own) !== cohortKeyOf(distribution)) return { kind: 'mismatch' }
  const n = distribution.n
  if (!Number.isFinite(n) || n < minSample) return { kind: 'insufficient', n: Number.isFinite(n) ? n : 0, minSample }

  const points = distribution.quantiles
    .filter((q) => Number.isFinite(q.p) && Number.isFinite(q.value) && q.p >= 0 && q.p <= 100)
    .sort((a, b) => a.value - b.value || a.p - b.p)
  if (points.length < 2) return { kind: 'insufficient', n, minSample }

  const first = points[0]!
  const last = points[points.length - 1]!
  // Unterhalb oder oberhalb der Punkte wird nicht hochgerechnet: «unter P5»
  // ist eine ehrliche Angabe, «P2» wäre erfunden.
  const better = (side: 'below' | 'above') =>
    direction === 'higher_is_better' ? side : side === 'below' ? 'above' : 'below'
  if (own.value < first.value) return { kind: 'outside', n, side: better('below'), boundary: performance(first.p, direction) }
  if (own.value > last.value) return { kind: 'outside', n, side: better('above'), boundary: performance(last.p, direction) }

  const upperIndex = points.findIndex((q) => q.value >= own.value)
  const upper = points[upperIndex]!
  const lower = points[Math.max(0, upperIndex - 1)]!
  const raw =
    upper.value === lower.value || upper.value === own.value
      ? upper.p
      : lower.p + ((own.value - lower.value) / (upper.value - lower.value)) * (upper.p - lower.p)
  return { kind: 'standing', n, percentile: performance(raw, direction) }
}

/** Perzentil des Werts in Perzentil im Sinne der Leistung. */
function performance(p: number, direction: ScoringDirection): number {
  return direction === 'higher_is_better' ? p : 100 - p
}
