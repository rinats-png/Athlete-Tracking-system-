/**
 * Ob der lokale Bestand aus einem Team stammt.
 *
 * WARUM EIN EIGENER SCHLÜSSEL: der Stand des Abgleichs verschwindet beim
 * Abmelden, der Bestand bleibt. Ohne diesen Vermerk sähen die Daten eines
 * Teams danach wie die eigenen aus. Er fällt erst, wenn der Bestand wirklich
 * ersetzt oder gelöscht wird.
 */
export const TEAM_STORE_KEY = 'kydon.team.store'

export function teamOfStore(): string | null {
  try {
    return localStorage.getItem(TEAM_STORE_KEY)
  } catch {
    return null
  }
}

export function markTeamStore(owner: string | null): void {
  try {
    if (owner) localStorage.setItem(TEAM_STORE_KEY, owner)
    else localStorage.removeItem(TEAM_STORE_KEY)
  } catch {
    /* Ohne Speicher bleibt auch kein Bestand liegen. */
  }
}
