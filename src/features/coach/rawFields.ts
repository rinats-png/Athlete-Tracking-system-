import { crossIssues, valueIssues, type ValidationIssue } from '@/domain/validation'
import type { TestDefinition } from '@/data/testCatalog'

/**
 * Pflichtfelder, wenn der Leitwert errechnet wird oder ohne weitere Angaben
 * nichts bedeutet (Last, Strecke, Radzeit …); sonst `null` (Leitwert direkt).
 * Ohne diese Angaben gälten zwei verschiedene Lasten als dieselbe Messung.
 */
export function rawFieldsOf(test: TestDefinition) {
  const needed = test.fields.filter((f) => f.type !== 'choice' && (f.required || EITHER[test.slug]?.includes(f.key)))
  return needed.length === 1 && needed[0].key === test.primaryMetric ? null : needed
}

/** Wahlfelder, von denen eines gebraucht wird, weil sonst kein Leitwert entsteht. */
const EITHER: Record<string, string[]> = { drop_jump_rsi: ['flightTimeMs', 'reboundHeightCm'] }

/** Fehler einer Zeile mit Rohwerten. Angefangen und nicht fertig sperrt: sonst ginge die Person still leer aus. */
export function rawIssues(test: TestDefinition, fields: TestDefinition['fields'], values: (number | null)[]): ValidationIssue[] {
  if (values.every((v) => v == null)) return []
  const got = Object.fromEntries(fields.map((f, i) => [f.key, values[i]]))
  const either = EITHER[test.slug] ?? []
  const none = !either.some((key) => got[key] != null)
  return [
    ...fields.flatMap((f, i) =>
      values[i] != null ? valueIssues(test, f.key, values[i])
        : f.required || (none && f.key === either[0]) ? [{ field: f.key, severity: 'error' as const, messageKey: 'validation.required' }] : [],
    ),
    ...crossIssues(got, test.slug),
  ]
}
