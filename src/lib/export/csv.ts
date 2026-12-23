import type { Formerly } from '@/domain/storedRules'
import { statedMethod } from '@/domain/protocolMatch'
import { testOf } from '@/data/testCatalog'
import { rateResult } from '@/domain/rating'
import { isModelled } from '@/domain/referenceClass'
import { rankShort } from '@/domain/rankDisplay'
import { isModelPercentile, ratingContextOf, subjectOf } from '@/domain/referenceSelection'
import { REFERENCE_VERSION, ruleIdOf } from '@/data/referenceModel'
import type { ReferenceComparison } from '@/data/references'
import { variantExport } from '@/domain/testVariantEntry'
import { assessQuality } from '@/domain/dataQuality'
import type { AppLocale } from '@/types/domain'
import type { AthleteData } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'

/**
 * CSV-Export der Messwerte.
 *
 * Bewusst die Rohwerte in metrischen Einheiten und mit ISO-Datum, nicht die
 * Anzeigeform: eine Exportdatei wird in Excel, R oder einer Trainingssoftware
 * weiterverarbeitet, und dort ist «240 cm» eine Zeichenkette, «2.4» eine Zahl.
 * Die Einheit steht in einer eigenen Spalte daneben.
 */

const COLUMNS = [
  'result_id',
  'assessment_id',
  'assessment_title',
  'performed_at',
  'test_slug',
  'test_name',
  'dimension',
  'primary_metric',
  'primary_value',
  'primary_unit',
  'direction',
  'percentile',
  'percentile_kind',
  'reference_group',
  'reference_rule_id',
  'reference_version',
  'quality',
  'body_weight_kg',
  'age_years',
  'sex',
  'attempt_selection',
  'attempt_count',
  'protocol_version',
  'measurement_method',
  'measurement_variant',
  'tester',
  'protocol_deviation',
  'abort_reason',
  'invalid_attempts',
  'notes',
  'quality_reasons',
  'stored_value',
  // Am Ende, damit die Spalten davor ihren Platz behalten.
  'reference_source',
] as const

/** Art des Vergleichs, wie sie am Ergebnis steht; mehrere mit Leerzeichen getrennt. */
function comparisonKind(comparison: ReferenceComparison): string {
  const { entry, percentile } = comparison
  const kinds = [
    entry.orientationOnly && 'orientation',
    isModelled(entry) && 'modelled',
    isModelPercentile(comparison) && 'model',
    entry.method === 'mean' && 'group_mean',
    entry.method === 'median' && 'group_median',
    entry.method === 'anchor' && 'anchor',
  ].filter((k): k is string => Boolean(k))
  return kinds.length ? kinds.join(' ') : percentile == null ? 'band' : 'published'
}

/**
 * Ein Feld für CSV maskieren.
 *
 * Die führende Apostrophierung bei =, +, -, @ verhindert, dass Excel den
 * Inhalt als Formel ausführt. Das Notizfeld ist Nutzereingabe, und eine
 * Exportdatei, die beim Öffnen etwas ausführt, ist ein Sicherheitsproblem —
 * nicht nur ein Anzeigefehler.
 * Auch führende Leerzeichen und die Vollbreitenzeichen ＝＋－＠ zählen: manche
 * Tabellenprogramme übergehen bzw. übersetzen sie beim Einlesen. Zahlen bleiben
 * unberührt — «-12» als Zahl ist keine Formel und soll eine Zahl bleiben.
 *
 * Ein Programm mit deutschem Gebietsschema trennt am Semikolon und beginnt dann
 * mitten im Text eine Zelle. Deshalb steht auch hinter Semikolon, Tabulator
 * und Zeilenumbruch ein Apostroph vor einem Formelzeichen. Schon vorhandene
 * Apostrophe an dieser Stelle zählen mit, damit {@link stripGuards} genau einen
 * wieder abnimmt und der eigene Import verlustfrei bleibt.
 */
/** Trenner, dann die Apostrophe, dann (nach Leerzeichen oder Anführungszeichen) ein Formelzeichen. */
const AFTER_SEPARATOR = /([;\t\r\n])('*)(?=(?:[^\S\t\r\n]|")*[=+\-@＝＋－＠])/g

/** Die Schutzzeichen von {@link escapeField} wieder abnehmen. */
export function stripGuards(text: string): string {
  const inner = text.replace(AFTER_SEPARATOR, (_, separator: string, marks: string) => separator + marks.slice(1))
  return /^'(?='*(?:[\t\r\n]|\s*[=+\-@＝＋－＠]))/.test(inner) ? inner.slice(1) : inner
}

export function escapeField(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'number') return String(value)
  let text = String(value)
  // Eigene Apostrophe davor zählen mit, sonst nähme stripGuards einen davon weg.
  const leading = /^'*(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/.test(text)
  text = text.replace(AFTER_SEPARATOR, "$1'$2")
  if (leading) text = `'${text}`
  if (/["\n\r,;]/.test(text)) text = `"${text.replace(/"/g, '""')}"`
  return text
}

export function resultsToCsv(data: AthleteData, locale: AppLocale): string {
  const titles = new Map(data.assessments.map((a) => [a.id, a.title ?? a.performedOn]))

  const rows = [...data.results]
    .sort((a, b) => a.performedAt.localeCompare(b.performedAt))
    .map((result) => {
      const test = testOf(result.testSlug, result.values)
      const quality = assessQuality(result, data.profile)
      const context = ratingContextOf(data.profile)
      // Dieselbe Auswahl wie am Ergebnis (`ResultScreen`), auch wo sie nur zur Orientierung dient.
      const reference = result.score == null ? null : rateResult(result, context).comparison
      return [
        result.id,
        result.assessmentId ?? '',
        result.assessmentId ? (titles.get(result.assessmentId) ?? '') : '',
        result.performedAt,
        result.testSlug,
        pick(test?.name, locale) ?? '',
        test?.dimension ?? '',
        test?.primaryMetric ?? '',
        result.score ?? '',
        test?.primaryUnit ?? '',
        test?.direction ?? '',
        // Belegter Bereich oder Marke, nie ein gerechneter Rang.
        !reference || reference.smallSample ? '' : (rankShort(reference) ?? ''),
        reference ? comparisonKind(reference) : '',
        pick(reference?.entry.cohortLabel, locale) ?? '',
        reference ? ruleIdOf(reference.entry) : '',
        reference ? REFERENCE_VERSION : '',
        quality.status,
        result.bodyWeightKg ?? '',
        // Alter am Messdatum, wie beim Perzentil daneben.
        subjectOf(result, context).ageYears ?? '',
        result.sex ?? '',
        result.attemptSelection ?? '',
        result.attempts.length,
        // «unknown» statt leer: vor v1.0 gab es kein Protokoll am Ergebnis.
        result.protocol?.version ?? 'unknown',
        // Dieselbe Einordnung wie in der App: nie bestätigte Vorgabe = leer, gerechnetes 1RM = geschätzt.
        statedMethod(result) ?? '',
                variantExport(result),
        result.protocol?.tester ?? '',
        result.protocol?.deviation ?? '',
        result.protocol?.abortReason ?? '',
        (result.protocol?.invalidAttempts ?? []).map((a) => `${a.index + 1}:${a.reason}`).join(' '),
        result.notes ?? '',
        quality.reasons.map((r) => r.replace('quality.', '')).join(' '),
        // Nur gesetzt, wenn die heutige Regel etwas anderes ergibt als gespeichert.
        'formerly' in result ? ((result.formerly as Formerly).score ?? '') : '',
        reference?.entry.source.study ?? '',
      ].map(escapeField)
    })

  // CRLF: die Zeilenendung, die Excel unter Windows ohne Rückfrage versteht.
  return [COLUMNS.join(','), ...rows.map((r) => r.join(','))].join('\r\n')
}

/** Körperwerte als eigene Datei — andere Zeilenbedeutung, andere Tabelle. */
export function biometricsToCsv(data: AthleteData): string {
  const columns = ['measured_on', 'body_weight_kg', 'body_fat_percent', 'resting_hr']
  const rows = [...data.biometrics]
    .sort((a, b) => a.measuredOn.localeCompare(b.measuredOn))
    .map((entry) =>
      [entry.measuredOn, entry.bodyWeightKg ?? '', entry.bodyFatPercent ?? '', entry.restingHr ?? '']
        .map(escapeField)
        .join(','),
    )
  return [columns.join(','), ...rows].join('\r\n')
}

/**
 * Datei zum Download anbieten.
 *
 * Über einen Blob und nicht über eine data:-URL: Safari bricht bei längeren
 * data:-URLs ab, und ein Bestand mit einigen hundert Messungen ist schnell
 * länger, als dort zuverlässig funktioniert.
 */
export function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Der Blob bleibt sonst bis zum Neuladen im Speicher.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
