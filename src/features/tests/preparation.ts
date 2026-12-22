import type { ReferenceEntry } from '@/data/references'
import type { TestDefinition } from '@/data/testCatalog'
import { ageAt } from '@/domain/age'
import { exclusionOf, metricKeysFor, selectReferences, type RatingContext, type RatingGap, type SubjectContext } from '@/domain/referenceSelection'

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

/**
 * Schwere Belastungen ausserhalb der Dimension Ausdauer, die im Freien oder
 * warm stattfinden können. KYDON-Regel, nicht wissenschaftlich geprüft.
 */
const HOT_LOADS = new Set([
  'murph',
  'loaded_march',
  'sled_push',
  'sled_drag',
  'sprint_drag_carry',
  'casualty_drag_20m',
  'obstacle_course_sim',
  'hyrox_simulation',
  'stair_climb',
  'repeated_sprint_ability',
  'repeated_sprint_bike',
  'cindy_20min_amrap',
  'assault_bike_10min_cal',
  'combat_rounds',
  'grappling_circuit_5min',
  'sandbag_lunges_100m',
  'burpee_broad_jump_80m',
  'row_1000m',
  'farmers_carry',
])

/** Zeigt die Vorbereitung den Hinweis zur Hitze? Keine Gradzahl. */
export function heatSensitive(test: Pick<TestDefinition, 'slug' | 'dimension'>): boolean {
  return test.dimension === 'endurance' || HOT_LOADS.has(test.slug)
}

export type ReferencePerson = RatingContext

/** Messmethode und Anleitungsfassung stehen vor dem Test noch nicht fest und gelten als unbekannt. */
const subjectBefore = (person: ReferencePerson, measuredOn: string): SubjectContext => ({
  sex: person.sex,
  ageYears: ageAt(person.birthDate, measuredOn),
  disciplineIds: person.disciplineIds,
  mainSport: person.mainSport,
})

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
  const subject = subjectBefore(person, measuredOn)
  return references.filter((entry) => exclusionOf(entry, subject) == null)
}

/**
 * Gruppen, denen nur noch die Messung selbst fehlt: Verfahren, Fassung der
 * Anleitung und Vorgaben stehen erst danach fest. Dieselbe Passregel, mit der
 * Messung, die der Eintrag verlangt.
 */
export function possibleReferences(references: ReferenceEntry[], person: ReferencePerson, measuredOn: string): ReferenceEntry[] {
  const subject = subjectBefore(person, measuredOn)
  return references.filter(({ requires, ...entry }) =>
    requires != null &&
    exclusionOf({ ...entry, requires }, subject) != null &&
    exclusionOf({ ...entry, requires }, {
      ...subject, method: requires.methods?.[0], protocolVersion: requires.protocolVersions?.[0], values: requires.values,
    }) == null)
}

/** Käme mit Geschlecht oder Geburtsdatum im Profil eine Gruppe dazu? Nur dann lohnt die Aufforderung. */
export function profileWouldHelp(references: ReferenceEntry[], person: ReferencePerson, measuredOn: string): boolean {
  const subject = subjectBefore(person, measuredOn)
  return references.some((entry) => ['sex_unknown', 'age_unknown'].includes(exclusionOf(entry, subject) ?? ''))
}

/**
 * Warum es trotz belegter Norm keinen Vergleich geben wird (Protokoll weicht
 * ab, Nutzung ungeklärt …) — dieselbe Auskunft, die später am Ergebnis steht.
 * `null`, wenn keine solche Norm auf die Person passt. Der Grund hängt nicht
 * am Messwert, deshalb genügt ein Platzhalter für die Auswahl.
 */
export function withheldGap(test: TestDefinition, person: ReferencePerson, measuredOn: string): RatingGap | null {
  const values = Object.fromEntries(metricKeysFor(test).map((key) => [key, 1]))
  const { gap } = selectReferences(test.slug, values, subjectBefore(person, measuredOn))
  return gap != null && ['comparison_locked', 'license_pending', 'old_protocol', 'reference_withdrawn', 'age_open'].includes(gap) ? gap : null
}

/**
 * Der erste Satz der Kurzbeschreibung als Überschrift, der Rest als Text.
 * Abkürzungen («z. B.») beenden keinen Satz.
 */
export function splitLead(text: string): [string, string] {
  for (const match of text.matchAll(/[.!?](?=\s+[\p{Lu}«"])/gu)) {
    const head = text.slice(0, match.index + 1)
    if (head.length < 20 || /(^|[\s(«"])\p{L}\.$/u.test(head)) continue
    return [head, text.slice(match.index + 1).trim()]
  }
  return [text, '']
}
