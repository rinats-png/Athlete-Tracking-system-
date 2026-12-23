import type { TestDefinition, TestField } from '@/data/testCatalog'
import { localDay } from '@/domain/diary'
import { entryConflict } from '@/domain/variantCheck'

/**
 * Validierung der Testeingaben — eine Stelle, nicht je Formular.
 *
 * Die Grenzen stehen am Testkatalog (`fields[].min/max`). Bisher blockierte
 * das Formular nur leere Pflichtfelder; ein Tippfehler wie 1650 kg statt
 * 165 kg wurde gespeichert und hätte den Verlauf, das Radar und jede
 * Bestleistung dauerhaft verfälscht — genau der Schaden, den Validierung
 * verhindern soll.
 *
 * Bewusst zwei Stufen:
 *   error   blockiert das Speichern (physikalisch unmöglich oder ausserhalb
 *           des Testprotokolls)
 *   warning weist hin, blockiert aber nicht (plausibel, aber ungewöhnlich)
 */

export type Severity = 'error' | 'warning'

export interface ValidationIssue {
  /** Feldschlüssel, oder '*' für den Datensatz als Ganzes. */
  field: string
  severity: Severity
  /** i18n-Schlüssel plus Werte — die Meldung wird in der UI übersetzt. */
  messageKey: string
  values?: Record<string, string | number>
}

/** Ab wie vielen Wiederholungen die 1RM-Schätzung merklich streut. */
export const REPS_RELIABLE_LIMIT = 10

/** Ein vollständiges Datum aus einem Datumsfeld (YYYY-MM-DD). Ein geleertes Feld liefert ''. */
export function isDay(day: string): boolean {
  return /^(19|2\d)\d{2}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(`${day}T12:00:00Z`))
}

export function validateTestInput(
  test: TestDefinition,
  values: Record<string, number | null | undefined>,
  /** `stored`: beim Korrigieren die bisherigen Werte; was unverändert bleibt, wurde schon angenommen. */
  context: { bodyWeightKg?: number | null; performedOn?: string; equipment?: string; stored?: Record<string, number | null | undefined> } = {},
): ValidationIssue[] {
  const issues: ValidationIssue[] = []

  // Bei geräteabhängigen Messungen ist das Gerät Teil des Messwerts. Ohne es
  // liesse sich das Ergebnis später mit einem anderen Gerät vergleichen —
  // und das wäre ein Gerätevergleich, kein Leistungsvergleich.
  if (test.deviceBound === 'critical' && !(context.equipment ?? '').trim()) {
    issues.push({ field: 'equipment', severity: 'error', messageKey: 'validation.deviceRequired' })
  }

  for (const field of test.fields) {
    const raw = values[field.key]
    const present = raw != null && Number.isFinite(raw)

    if (field.required && !present) {
      issues.push({ field: field.key, severity: 'error', messageKey: 'validation.required' })
      continue
    }
    if (!present) continue

    const value = raw as number
    if (context.stored?.[field.key] !== value) issues.push(...checkRange(field, value))
  }

  // Testübergreifende Regeln.
  issues.push(...crossIssues(values))
  if (test.requiresBodyWeight && context.bodyWeightKg == null) {
    issues.push({ field: '*', severity: 'warning', messageKey: 'validation.noBodyWeight' })
  }

  // Widerspricht sich die Eingabe, wird gespeichert, aber nicht verglichen.
  const conflict = entryConflict(test.slug, values)
  if (conflict) issues.push({ field: conflict === 'rsiMismatch' ? 'rsi' : 'loadKg', severity: 'warning', messageKey: `validation.${conflict}` })

  const reps = values.reps
  if (reps != null && reps > REPS_RELIABLE_LIMIT) {
    issues.push({
      field: 'reps',
      severity: 'warning',
      messageKey: 'validation.repsUnreliable',
      values: { limit: REPS_RELIABLE_LIMIT },
    })
  }

  if (context.performedOn != null && !isDay(context.performedOn.slice(0, 10))) {
    // Ohne gültigen Tag gibt es keinen Messzeitpunkt (und `toISOString` wirft).
    issues.push({ field: 'performedOn', severity: 'error', messageKey: 'validation.date' })
  } else if (context.performedOn) {
    const day = context.performedOn.slice(0, 10)
    const today = localDay()
    if (day > today) {
      issues.push({ field: 'performedOn', severity: 'error', messageKey: 'validation.future' })
    }
  }

  return issues
}

/**
 * Ein einzeln erfasster Leistungswert (Kiosk, Gruppentest) gegen die Grenzen
 * seines Katalogfelds — dieselbe Regel wie im Formular. Eine abgeleitete
 * Kennzahl ohne eigenes Feld hat keine hinterlegten Grenzen.
 */
export function valueIssues(test: TestDefinition, fieldKey: string, value: number | null | undefined): ValidationIssue[] {
  const field = test.fields.find((f) => f.key === fieldKey)
  return !field || value == null || !Number.isFinite(value) ? [] : checkRange(field, value)
}

/** Ein gültiger Tag, der nicht in der Zukunft liegt. */
export const isPastDay = (day: string): boolean => isDay(day) && day <= localDay()

/** Berechnete Kennzahlen, die auch unter null liegen können. */
const SIGNED_METRICS = new Set(['hr_drift_percent', 'dickson_index', 'hrDropBpm'])

/**
 * Darf dieser LEISTUNGSWERT gespeichert werden (Tabellenimport)? Hat er ein
 * eigenes Eingabefeld, gelten dessen Grenzen. Eine berechnete Kennzahl hat
 * keine: sie darf nicht negativ sein und nicht über dem liegen, was die
 * Eingabefelder derselben Einheit zusammen hergeben. Das ist mit Absicht weit;
 * abgelehnt wird nur, was über das Formular nicht entstehen könnte.
 */
export function resultValueAllowed(test: TestDefinition, value: number): boolean {
  if (!Number.isFinite(value)) return false
  if (test.fields.some((f) => f.key === test.primaryMetric)) return !hasErrors(valueIssues(test, test.primaryMetric, value))
  if (value < 0 && !SIGNED_METRICS.has(test.primaryMetric)) return false
  // Zur Zusatzlast kommt das Körpergewicht, das in keinem Feld steht.
  if (test.primaryMetric === 'total_load_kg') return true
  const parts = test.fields.filter((f) => f.unit === test.primaryUnit && f.max != null)
  if (parts.length === 0) return true
  const reps = test.primaryMetric === 'one_rm_kg' ? (test.fields.find((f) => f.key === 'reps')?.max ?? 1) : 1
  // Epley wie in `estimate1RM`: aus der höchsten Last mit den meisten Wiederholungen.
  return value <= parts.reduce((sum, f) => sum + (f.max as number), 0) * (reps > 1 ? 1 + reps / 30 : 1)
}

/** Regeln über mehrere Felder; gelten im Einzeltest wie im Gruppentest. */
export function crossIssues(values: Record<string, number | null | undefined>): ValidationIssue[] {
  // Eine Sekunde Flug je Sprung hiesse gut 1,2 m Sprunghöhe im Mittel einer ganzen Serie: Ablesefehler.
  const { jumpCount, totalFlightTimeS } = values
  return jumpCount != null && totalFlightTimeS != null && jumpCount > 0 && totalFlightTimeS / jumpCount > 1
    ? [{ field: 'totalFlightTimeS', severity: 'error', messageKey: 'validation.flightPerJump' }]
    : []
}

function checkRange(field: TestField, value: number): ValidationIssue[] {
  const issues: ValidationIssue[] = []

  // Eine Variante ausserhalb der Auswahl hat keine Bedeutung.
  if (field.type === 'choice') {
    return field.choices?.includes(value) ? [] : [{ field: field.key, severity: 'error', messageKey: 'validation.choice' }]
  }

  if (field.type === 'integer' && !Number.isInteger(value)) {
    issues.push({ field: field.key, severity: 'error', messageKey: 'validation.integer' })
  }

  if (field.min != null && value < field.min) {
    issues.push({
      field: field.key,
      severity: 'error',
      messageKey: 'validation.min',
      values: { min: field.min, unit: field.unit ?? '' },
    })
  }

  if (field.max != null && value > field.max) {
    issues.push({
      field: field.key,
      severity: 'error',
      messageKey: 'validation.max',
      values: { max: field.max, unit: field.unit ?? '' },
    })
  }

  return issues
}

export function hasErrors(issues: ValidationIssue[]): boolean {
  return issues.some((issue) => issue.severity === 'error')
}

export function issuesFor(issues: ValidationIssue[], field: string): ValidationIssue[] {
  return issues.filter((issue) => issue.field === field)
}
