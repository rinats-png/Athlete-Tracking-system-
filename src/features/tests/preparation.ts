import type { ReferenceEntry } from '@/data/references'
import type { TestDefinition } from '@/data/testCatalog'
import { ageFromBirthDate } from '@/lib/format'
import type { Sex } from '@/types/domain'

/**
 * Vor dem Test: zwei reine Fragen an den Katalog, ohne React und Speicher.
 */

/**
 * Tests, die nach ihrem eigenen Katalogtext NICHT an die Leistungsgrenze
 * gehen: Reaktion am Bildschirm, Talk-Test (erste Schwelle), submaximaler
 * Effizienztest, Herzfrequenzdrift im ruhigen Tempo.
 *
 * Die Liste ist bewusst die Ausnahme: ein neuer Test verlangt die
 * Bestätigung, bis jemand ihn hier begründet einträgt.
 */
const SUBMAXIMAL = new Set([
  'reaction_simple_tap',
  'reaction_choice_tap',
  'vt1_talk_test',
  'submax_efficiency_bike',
  'hr_drift_test',
])

/** Maximal- oder Ausbelastungstest: Start nur nach ausdrücklicher Bestätigung. */
export function needsEffortConfirmation(test: Pick<TestDefinition, 'slug'>): boolean {
  return !SUBMAXIMAL.has(test.slug)
}

export type ReferencePerson = {
  sex: Sex | null
  birthDate: string | null
  disciplineIds: string[]
}

/**
 * Die Vergleichsgruppen, die zu dieser Person am Messtag passen.
 *
 * Nie mit Ersatzwerten (VERTRAG b): ohne Alter nur Gruppen ohne
 * Altersgrenze, ohne Geschlecht nur `all`.
 */
export function matchingReferences(
  references: ReferenceEntry[],
  person: ReferencePerson,
  measuredOn: Date,
): ReferenceEntry[] {
  const age = ageFromBirthDate(person.birthDate, measuredOn)
  return references.filter((entry) => {
    if (entry.sex !== 'all' && entry.sex !== person.sex) return false
    if (age == null || !Number.isFinite(age)) {
      if (entry.ageMin > 0 || entry.ageMax < 120) return false
    } else if (age < entry.ageMin || age > entry.ageMax) return false
    return !entry.disciplineIds || entry.disciplineIds.some((id) => person.disciplineIds.includes(id))
  })
}
