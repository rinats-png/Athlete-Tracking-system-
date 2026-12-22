import type { ReferenceEntry } from '@/data/references'
import type { TestDefinition } from '@/data/testCatalog'
import { ageAt } from '@/domain/age'
import { exclusionOf, type SubjectContext } from '@/domain/referenceSelection'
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
 * Dieselbe Passregel wie `selectForResult` nach dem Speichern: was hier als
 * Einordnung angekündigt wird, gilt auch am Ergebnis. Nie mit Ersatzwerten
 * (VERTRAG b): ohne Alter nur Gruppen ohne Altersgrenze, ohne Geschlecht nur
 * `all`.
 */
export function matchingReferences(
  references: ReferenceEntry[],
  person: ReferencePerson,
  measuredOn: string,
): ReferenceEntry[] {
  const subject: SubjectContext = {
    sex: person.sex,
    ageYears: ageAt(person.birthDate, measuredOn),
    disciplineIds: person.disciplineIds,
  }
  return references.filter((entry) => exclusionOf(entry, subject) == null)
}
