import type { TestDefinition, TestField } from '@/data/testCatalog'
import { entryHints, SERIES_MAX_FLIGHT_S } from '@/domain/entryHints'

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

/**
 * Ein einzeln erfasster Leistungswert (Kiosk, Gruppentest) gegen die Grenzen
 * seines Katalogfelds — dieselbe Regel wie im Formular. Eine abgeleitete
 * Kennzahl ohne eigenes Feld hat keine hinterlegten Grenzen.
 */
export function valueIssues(test: TestDefinition, fieldKey: string, value: number | null | undefined): ValidationIssue[] {
  const field = test.fields.find((f) => f.key === fieldKey)
  return !field || value == null || !Number.isFinite(value) ? [] : checkRange(field, value)
}

/** Regeln über mehrere Felder; gelten im Einzeltest wie im Gruppentest. */
export function crossIssues(values: Record<string, number | null | undefined>, testSlug = '', bodyWeightKg?: number | null): ValidationIssue[] {
  const hints = entryHints(testSlug, values, bodyWeightKg).map((hint): ValidationIssue => ({ ...hint, severity: 'warning' }))
  // Eine Sekunde Flug je Sprung hiesse gut 1,2 m Sprunghöhe im Mittel einer ganzen Serie: Ablesefehler.
  const { jumpCount, totalFlightTimeS } = values
  return jumpCount != null && totalFlightTimeS != null && jumpCount > 0 && totalFlightTimeS / jumpCount > SERIES_MAX_FLIGHT_S
    ? [{ field: 'totalFlightTimeS', severity: 'error', messageKey: 'validation.flightPerJump' }, ...hints]
    : hints
}

export function checkRange(field: TestField, value: number): ValidationIssue[] {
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

// Erst mit den Bildschirmen gebraucht: `inputValidation.ts` (nicht von hier weiterreichen, sonst kommt es mit dem Start).
