import { ageAt } from './age'
import { ADULT_AGE } from './consent'

/**
 * Belegt erwachsen. Die Schutzregeln zu Essen, Gewicht und Stoffen (KYDON-Regel,
 * nicht wissenschaftlich geprüft) brauchen die andere Richtung als `isMinor`:
 * ohne gültiges Geburtsdatum gilt die vorsichtige Fassung.
 */
export function isKnownAdult(birthDate: string | null | undefined, today: string): boolean {
  const age = ageAt(birthDate ?? null, today)
  return age != null && age >= ADULT_AGE
}

/** «Neu bei KYDON»: eine Zeile mit Proteinmenge nur für belegt Erwachsene. */
export const showsNewsItem = (key: string, birthDate: string | null | undefined, today: string): boolean =>
  key !== 'protein' || isKnownAdult(birthDate, today)

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `fuelNote.ts`.
export { isMinor, showsFuelNote, namesProteinAmount, fuelNoteFor } from './fuelNote'
