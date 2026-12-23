import type { TestDefinition } from '@/data/testCatalog'
import { entryConflict } from '@/domain/variantCheck'
import { isEstimatedMax, CONDITION_FIELDS, variantFixesConditions } from '@/domain/protocolMatch'
import { localDay } from '@/domain/diary'
import { type ValidationIssue, checkRange, crossIssues } from './validation'

/** Teil von `validation.ts`, den der Start nicht braucht. Hier direkt einbinden. */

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

    // Die Strecke ist erst seit dem 23.12. Pflicht: die feste Vorschrift des Tragetests nennt sie selbst, und wer
    // sie an einer alten Messung nie angegeben hat, darf anderes korrigieren, ohne eine zu erfinden.
    const waived =
      field.key === 'distanceM' &&
      !!CONDITION_FIELDS[test.slug]?.includes('loadKg') &&
      (variantFixesConditions({ testSlug: test.slug, values: values as Record<string, number> }) || (context.stored != null && context.stored.distanceM == null))

    if (field.required && !present && !waived) {
      issues.push({ field: field.key, severity: 'error', messageKey: 'validation.required' })
      continue
    }
    if (!present) continue

    const value = raw as number
    if (context.stored?.[field.key] !== value) issues.push(...checkRange(field, value))
  }

  // Testübergreifende Regeln.
  issues.push(...crossIssues(values, test.slug, context.bodyWeightKg))
  if (test.requiresBodyWeight && context.bodyWeightKg == null) {
    issues.push({ field: '*', severity: 'warning', messageKey: 'validation.noBodyWeight' })
  }

  // Widerspricht sich die Eingabe, wird gespeichert, aber nicht verglichen.
  const conflict = entryConflict(test.slug, values)
  if (conflict) issues.push({ field: conflict === 'rsiMismatch' ? 'rsi' : 'loadKg', severity: 'warning', messageKey: `validation.${conflict}` })

  const reps = values.reps
  // Nur wo aus Last und Wiederholungen ein 1RM gerechnet wird; bei Klimmzügen ist die Zahl das Ergebnis.
  if (reps != null && reps > REPS_RELIABLE_LIMIT && isEstimatedMax({ testSlug: test.slug, values: { reps } })) {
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

/** Ein gültiger Tag, der nicht in der Zukunft liegt. */
export const isPastDay = (day: string): boolean => isDay(day) && day <= localDay()

export function issuesFor(issues: ValidationIssue[], field: string): ValidationIssue[] {
  return issues.filter((issue) => issue.field === field)
}
