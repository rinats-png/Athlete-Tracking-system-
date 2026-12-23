/**
 * Eingaben gehören der Person, für die sie begonnen wurden: Wechselt sie, beginnt
 * der Bildschirm neu. Ausgenommen ist, was mehrere Personen zugleich führt oder die
 * Person selbst zur Auswahl stellt (Trainerbereich,
 * Trainer-Startseite, Import, Profil; das Profil bindet seine Felder selbst).
 */
export const screenKeyFor = (pathname: string, role: 'solo' | 'coach', athleteId: string): string =>
  /^\/(trainer(\/|$)|profil(\/import)?\/?$)/.test(pathname) || (pathname === '/' && role === 'coach') ? 'mehrere' : athleteId

export interface Seat {
  pathname: string
  person: string
  key: string
}

/**
 * Der Schlüssel des Bildschirms nach einem Wechsel. Weicht nur der leere
 * Platzhalter eines frischen Geräts den Personen vom Konto (`yielded`,
 * `domain/goneAthletes.ts`), hat niemand die Person gewechselt: was schon
 * eingetippt oder angetippt ist (`touched`), bleibt stehen. Ein unberührter
 * Bildschirm beginnt auch dann neu, damit er zeigt, was angekommen ist. Hat die
 * Person nur eine neue Kennung (`renamed`), bleibt er in jedem Fall stehen.
 */
export function nextSeat(before: Seat | null, now: { pathname: string; role: 'solo' | 'coach'; person: string; yielded: string | null; renamed?: Record<string, string>; touched: boolean }): Seat {
  const { pathname, person } = now
  const key = screenKeyFor(pathname, now.role, person)
  if (before?.pathname !== pathname) return { pathname, person, key }
  if (before.person === person) return key === 'mehrere' || before.key === 'mehrere' ? { pathname, person, key } : before
  if (now.renamed?.[before.person] === person || (now.touched && before.person === now.yielded)) return { ...before, person }
  // Trägt schon der vorige den Namen, wäre es derselbe Bildschirm, für jemand anderen.
  return { pathname, person, key: key !== 'mehrere' && key === before.key ? `${key}/neu` : key }
}
