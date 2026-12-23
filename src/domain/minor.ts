import { ageAt } from './age'
import { ADULT_AGE } from './consent'

/**
 * Minderjährig nach Geburtsdatum (Entscheidung des Inhabers, 5. Oktober 2026).
 * Ohne Geburtsdatum gilt: nicht bekannt, also nicht gesperrt; dann trägt die
 * Zusicherung des Trainers (Zuweisung). Die Grenze ist das 18. Lebensjahr.
 */
export function isMinor(birthDate: string | null | undefined, today: string): boolean {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return false
  const [by, bm, bd] = birthDate.split('-').map(Number)
  const [ty, tm, td] = today.split('-').map(Number)
  let age = ty - by
  if (tm < bm || (tm === bm && td < bd)) age--
  return age < 18
}

/**
 * Belegt erwachsen. Die Schutzregeln zu Essen, Gewicht und Stoffen (KYDON-Regel,
 * nicht wissenschaftlich geprüft) brauchen die andere Richtung als `isMinor`:
 * ohne gültiges Geburtsdatum gilt die vorsichtige Fassung.
 */
export function isKnownAdult(birthDate: string | null | undefined, today: string): boolean {
  const age = ageAt(birthDate ?? null, today)
  return age != null && age >= ADULT_AGE
}

/**
 * Programme, deren Verpflegungssatz einen leistungssteigernden Stoff nennt. Die
 * übrigen Sätze bleiben auch unter 18 stehen: einige schützen (keine
 * Gewichtsmanipulation). Ein Prüffall gleicht die Liste mit den Daten ab.
 */
const PLANS_NAMING_SUBSTANCES = new Set(['PLN_HYROX_PERF_12W'])

export const showsFuelNote = (planId: string, birthDate: string | null | undefined, today: string): boolean =>
  !PLANS_NAMING_SUBSTANCES.has(planId) || isKnownAdult(birthDate, today)
