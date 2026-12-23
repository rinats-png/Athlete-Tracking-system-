import { isKnownAdult } from './minor'

/** Teil von `minor.ts`, den der Start nicht braucht. Von dort weitergereicht. */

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
 * Programme, deren Verpflegungssatz einen leistungssteigernden Stoff nennt. Die
 * übrigen Sätze bleiben auch unter 18 stehen: einige schützen (keine
 * Gewichtsmanipulation). Ein Prüffall gleicht die Liste mit den Daten ab.
 */
const PLANS_NAMING_SUBSTANCES = new Set(['PLN_HYROX_PERF_12W'])

export const showsFuelNote = (planId: string, birthDate: string | null | undefined, today: string): boolean =>
  !PLANS_NAMING_SUBSTANCES.has(planId) || isKnownAdult(birthDate, today)

/** Nennt der Text eine Proteinmenge? Proteinwort in den acht Sprachen und eine Grammangabe. */
export const namesProteinAmount = (text: string): boolean => /prot[eé]|eiwit|eiweiß|eiweiss/i.test(text) && /\d\s*g(?!\p{L})/u.test(text)

/**
 * Verpflegungssatz eines Programms, wie ihn diese Person sehen darf (deutsch
 * oder übersetzt). Ohne belegtes Erwachsenenalter fallen die durch Semikolon
 * getrennten Teile mit Proteinmenge weg, die übrigen (etwa: keine
 * Gewichtsmanipulation) bleiben. KYDON-Regel, nicht wissenschaftlich geprüft.
 */
export function fuelNoteFor(note: string, planId: string, birthDate: string | null | undefined, today: string): string | null {
  if (isKnownAdult(birthDate, today)) return note || null
  if (!showsFuelNote(planId, birthDate, today)) return null
  const rest = note.split(';').filter((part) => !namesProteinAmount(part)).join(';').trim()
  return rest ? rest.charAt(0).toLocaleUpperCase() + rest.slice(1) : null
}
