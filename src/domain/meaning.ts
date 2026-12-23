import { incomparableReason } from '@/domain/protocolMatch'
import { judgedChange } from '@/domain/performanceAssessment'
import { getTest } from '@/data/testCatalog'
import { directionOf } from '@/data/metricDirection'
import { procedureFor } from '@/data/testProcedure'
import { disciplineById } from '@/data/sportProfiles'
import { MIN_POINTS_FOR_VERDICT } from '@/domain/change'
import { referencesForTest } from '@/domain/testModel'
import { nextTests } from '@/domain/nextTest'
import type { NextTestInput, NextTestSuggestion } from '@/domain/nextTest'
import type { Rating } from '@/domain/rating'
import { isModelPercentile, type RatingContext } from '@/domain/referenceSelection'
import { referenceStampStatus } from '@/domain/referenceHistory'
import { formatDuration } from '@/lib/format'
import { formatChange, formatLimit } from '@/lib/resultView'
import type { UnitSystem } from '@/lib/format'
import type { StoredResult } from '@/lib/store/localStore'
import type { AppLocale } from '@/i18n/locales'
import { pick } from '@/i18n/pick'
import { isOutdatedProtocol } from '@/domain/protocolRevision'

/**
 * Was ein Messwert bedeutet — in Sätzen statt in Fachbegriffen.
 *
 * DER GRUND, WARUM ES DAS GIBT: die App ordnete korrekt ein und sagte auch,
 * woher die Einordnung stammt («aus Perzentil 62 gegenüber Männer 20–29
 * Jahre, FRIEND-Register»). Das ist eine präzise Aussage in einer Sprache,
 * die ausserhalb der Sportwissenschaft niemand spricht. Wer sie nicht
 * übersetzt, hat zwar recht, aber nicht geholfen.
 *
 * VIER SÄTZE, IN DIESER REIHENFOLGE, WEIL SIE VIER VERSCHIEDENE FRAGEN
 * BEANTWORTEN:
 *
 *   1. Wo stehe ich gegenüber anderen?   — das Perzentil im Klartext
 *   2. Habe ich mich verändert?          — gegen die eigene Messstreuung
 *   3. Was sagt der Wert NICHT?          — die Grenze dieses Tests
 *   4. Was messe ich als Nächstes?       — kein Training, eine Messung
 *
 * Keiner dieser Sätze fügt eine Behauptung hinzu. Jeder rechnet nur aus,
 * was ohnehin im Bestand steht (§81). Und der vierte endet bewusst bei einer
 * Messung: was trainiert werden soll, entscheidet ein Trainer, nicht die App.
 */

/** Ein Satz, als Schlüssel und Werte — die Übersetzung bleibt in i18n. */
export interface MeaningLine {
  /** Ohne Präfix; die Oberfläche stellt `meaning.` davor. */
  key: string
  params?: Record<string, string | number>
  /** Vollständiger Schlüssel, wenn der Text schon an anderer Stelle steht (sonst `meaning.` + key). */
  fullKey?: string
  /** Freitext aus den Daten (Durchführungsvorschrift), schon in der Sprache. */
  text?: string
  /** Ziel eines weiterführenden Verweises, sofern der Satz einen trägt. */
  to?: string
}

export interface MeaningInput {
  /** Veröffentlichter Messfehler zu diesem Ergebnis (`performanceAssessment.ts`); gilt nur ohne eigene Streuung. */
  sem?: number | null
  /** Einheitensystem für die Zahlen in den Sätzen. */
  units?: UnitSystem
  result: StoredResult
  rating: Rating
  /** Alle Ergebnisse dieses Athleten — für Streuung und nächsten Test. */
  results: StoredResult[]
  locale: AppLocale
  nextInput: NextTestInput
  /** Person, für die der veröffentlichte Messfehler passen muss. */
  context?: RatingContext
}

/**
 * Der Anteil unterhalb, als ganze Menschen.
 *
 * «62 von 100» statt «Perzentil 62»: dieselbe Tatsache, aber sie lässt sich
 * jemandem am Spielfeldrand vorlesen.
 */
function ofHundred(percentile: number): number {
  return Math.round(Math.min(99, Math.max(1, percentile)))
}

const isSwimTest = (slug: string) => slug.startsWith('swim_') || slug === 'tethered_swim_30s'

/** Tests, die gelaufen werden — für Schwimmer kein «nächster Schritt». */
const isRunningTest = (slug: string) =>
  /(^|_)(run|sprint|cooper|beep|shuttle|yo_yo|agility)(_|$)/.test(slug) && !/bike|swim/.test(slug)

export interface PaceFigure {
  /** «4:45» */
  pace: string
  /** Einheit ohne Übersetzungsbedarf. */
  unit: 'min/km' | 'min/500 m' | 'min/100 m'
}

/**
 * Das Tempo, das in einer Zeit oder Strecke steckt (5 km in 23:45 sind
 * 4:45 min/km). Nur Rechnung aus dem Gemessenen, keine Bewertung.
 */
export function paceFigure(result: StoredResult): PaceFigure | null {
  const test = getTest(result.testSlug)
  if (!test) return null
  const figure = (seconds: number | undefined, unit: PaceFigure['unit']) =>
    seconds != null && Number.isFinite(seconds) && seconds > 0 ? { pace: formatDuration(Math.round(seconds)), unit } : null
  const distance = test.protocol.targetDistanceM
  if (isSwimTest(test.slug)) {
    const { durationSeconds } = result.values
    return distance && durationSeconds != null ? figure((durationSeconds / distance) * 100, 'min/100 m') : null
  }
  return figure(result.metrics.avg_pace_s_per_km, 'min/km') ?? figure(result.metrics.avg_pace_s_per_500m, 'min/500 m')
}

/**
 * Der nächste sinnvolle Test nach diesem Ergebnis — nie derselbe, und für
 * Schwimmer (Sportart oder Schwimmtest) kein Lauftest.
 */
export function nextStep(input: NextTestInput, currentSlug: string): NextTestSuggestion | null {
  const swimmer = isSwimTest(currentSlug) || disciplineById(input.disciplineId)?.categoryId === 'swimming'
  return nextTests(input).find((s) => s.slug !== currentSlug && !(swimmer && isRunningTest(s.slug))) ?? null
}

export type Reclassification = 'recalculated' | 'withdrawn' | null

/**
 * Gilt noch die Regel, nach der beim Speichern eingeordnet wurde? Ohne
 * Stempel (Altbestand) lässt sich das nicht sagen — dann kein Hinweis.
 * Das Urteil selbst fällt an einer Stelle: `referenceStampStatus`.
 */
export function reclassification(result: StoredResult, context: RatingContext): Reclassification {
  // Frühere Anleitung: das sagt der Protokollhinweis, keine «zurückgezogene Regel».
  if (isOutdatedProtocol(result)) return null
  const status = referenceStampStatus(result, context)
  return status === 'current' ? null : status
}

/**
 * Warum es keine Stufe gibt, als i18n-Schlüssel. «Keine Referenz» gilt nur,
 * wenn für den Test wirklich keine hinterlegt ist — passt bloss keine Gruppe
 * zu Sportart, Alter oder Geschlecht, steht das da.
 */
export function gapKey(testSlug: string, gap: Rating['gap']): string {
  const test = getTest(testSlug)
  if ((gap ?? 'no_reference') === 'no_reference' && test && referencesForTest(test).length > 0) return 'prep.selfNoMatch'
  return `rating.gap.${gap ?? 'no_reference'}`
}

export function meaningLines(input: MeaningInput): MeaningLine[] {
  const { result, rating, results, locale, nextInput } = input
  const test = getTest(result.testSlug)
  if (!test) return []

  const lines: MeaningLine[] = []

  // --- 1. Gegenüber anderen ------------------------------------------------
  const primary = rating.comparison
  if (primary?.percentile != null) {
    // Bei Zeiten liegen die Schwächeren ÜBER dem eigenen Wert.
    const lower =
      (primary.entry.direction ?? directionOf(result.testSlug, rating.metricKey ?? primary.entry.metricKey)) === 'lower_is_better'
    const model = isModelPercentile(primary)
    lines.push({
      // Aus Mittelwert und Streuung gerechnet: als Schätzung kenntlich (≈).
      key: `${model ? 'percentileModel' : 'percentile'}${lower ? 'Lower' : ''}`,
      params: {
        // Wie viele schwächer, wie viele besser liegen.
        [lower ? 'above' : 'below']: ofHundred(primary.percentile),
        [lower ? 'below' : 'above']: 100 - ofHundred(primary.percentile),
        group: pick(primary.entry.cohortLabel, locale),
      },
    })
  } else if (primary?.band) {
    lines.push({
      key: 'band',
      params: { band: pick(primary.band.label, locale), group: pick(primary.entry.cohortLabel, locale) },
    })
  } else {
    // Keine Referenz ist auch eine Auskunft — und die häufigste. Gibt es eine,
    // die nur keine Stufe trägt (Orientierung, gesperrte Norm, fehlende
    // Profilangabe), steht dieser Grund da statt «es gibt keine».
    const reason = gapKey(result.testSlug, rating.gap)
    lines.push(reason === 'rating.gap.no_reference' ? { key: 'noReference' } : { key: 'noLevel', fullKey: reason })
  }

  // --- 2. Gegenüber der eigenen Vorgeschichte ------------------------------
  const change = judgedChange(results, result, input.context)
  if (change.verdict === 'first') {
    // Mit nichts vergleichbar: kein «Ausgangspunkt». Der Grund steht unter «Deine Entwicklung» und bei der Datenqualität.
    if (!incomparableReason(result)) lines.push({ key: change.otherProtocol > 0 ? 'changeFirstProtocol' : 'changeFirst' })
  } else if (change.verdict === 'unknown_error') {
    lines.push(change.points < MIN_POINTS_FOR_VERDICT ? { key: 'changeUnknown', params: { points: change.points } } : { key: 'changeNoBasis' })
  } else {
    lines.push({
      key: `${change.verdict === 'within_noise' ? 'changeNoise' : change.verdict === 'better' ? 'changeBetter' : 'changeWorse'}${change.basis === 'published' ? 'Published' : ''}`,
      params: {
        change: formatChange(result.testSlug, change, locale, { signed: false, units: input.units }),
        // Dieselbe Grenze wie unter «Deine Entwicklung».
        limit: formatLimit(result.testSlug, change, locale, input.units),
      },
    })
  }

  // --- 3. Was der Wert nicht sagt -----------------------------------------
  // Der erste Satz aus «Was gleich bleiben muss» ist genau die Einschränkung,
  // unter der dieser Wert überhaupt gilt. Er steht schon geschrieben — er
  // stand nur nie dort, wo das Ergebnis gelesen wird.
  const { procedure, source } = procedureFor(test)
  const limit = procedure.standardise[0]
  if (limit) {
    // Die allgemeine Vorschrift spricht von Schuhen und Untergrund — im Becken falsch.
    if (source === 'generic' && isSwimTest(test.slug)) lines.push({ key: 'limitSwim' })
    else lines.push({ key: source === 'specific' ? 'limit' : 'limitGeneric', text: pick(limit, locale) })
  }

  // --- 4. Was als Nächstes zu messen ist -----------------------------------
  const next = nextStep(nextInput, result.testSlug)
  const nextTest = next ? getTest(next.slug) : undefined
  if (next && nextTest) {
    lines.push({
      key: 'next',
      params: { test: pick(nextTest.name, locale) },
      to: `/tests/${next.slug}`,
    })
  }

  return lines
}
