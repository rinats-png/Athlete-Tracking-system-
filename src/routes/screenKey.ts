/**
 * Eingaben gehören der Person, für die sie begonnen wurden: Wechselt sie, beginnt
 * der Bildschirm neu. Ausgenommen ist, was mehrere Personen zugleich führt oder die
 * Person selbst zur Auswahl stellt (Trainerbereich,
 * Trainer-Startseite, Import, Profil; das Profil bindet seine Felder selbst).
 */
export const screenKeyFor = (pathname: string, role: 'solo' | 'coach', athleteId: string): string =>
  /^\/(trainer(\/|$)|profil(\/import)?\/?$)/.test(pathname) || (pathname === '/' && role === 'coach') ? 'mehrere' : athleteId
