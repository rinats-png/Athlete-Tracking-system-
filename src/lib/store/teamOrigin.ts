/**
 * Ob der lokale Bestand aus einem Team stammt.
 *
 * WARUM EIN EIGENER SCHLÜSSEL: der Stand des Abgleichs verschwindet beim
 * Abmelden, der Bestand bleibt. Ohne diesen Vermerk sähen die Daten eines
 * Teams danach wie die eigenen aus. Er fällt erst, wenn der Bestand wirklich
 * ersetzt oder gelöscht wird.
 */
export const TEAM_STORE_KEY = 'kydon.team.store'
/** Zu welchem Konto der Bestand gehört (storeOwner.ts). */
export const OWNER_KEY = 'kydon.store.owner'
/** Derselbe Vermerk der Fassung davor: das Konto, das hier zuerst abgeglichen hat. */
export const SYNC_USER_KEY = 'kydon.sync.user'

/** Der Bestand wurde ersetzt oder gelöscht: wem der neue gehört, ist wieder offen. */
export function forgetOwner(): void {
  try {
    localStorage.removeItem(OWNER_KEY)
    localStorage.removeItem(SYNC_USER_KEY)
  } catch {
    /* Nichts zu räumen. */
  }
}

/** Eingelesen und noch nicht bestätigt: «1», oder das Konto, das beim Einlesen angemeldet war. */
export const IMPORT_KEY = 'kydon.store.imported'

export function importedBy(): string | null {
  try {
    return localStorage.getItem(IMPORT_KEY)
  } catch {
    return null
  }
}

export function markImported(by: string | null): void {
  try {
    if (by) localStorage.setItem(IMPORT_KEY, by)
    else localStorage.removeItem(IMPORT_KEY)
  } catch {
    /* Ohne Speicher bleibt auch kein Bestand liegen. */
  }
}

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
