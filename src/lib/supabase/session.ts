/**
 * Liegt auf diesem Gerät eine Anmeldung?
 *
 * Geprüft wird nur, OB eine Sitzung gespeichert ist — nicht, ob sie noch
 * gilt. Das geht ohne Netz und ohne den Supabase-Client zu laden: in der
 * Halle ohne Empfang muss die App starten. Ob die Sitzung noch gilt, merkt
 * der Abgleich (Grund `not_signed_in`) und bittet dann um eine neue Anmeldung.
 *
 * Der Schlüssel ist der `storageKey` aus `client.ts`.
 */
const AUTH_KEY = 'kydon.auth'

function storedSession() {
  try {
    const raw = localStorage.getItem(AUTH_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { access_token?: unknown; refresh_token?: unknown; user?: { id?: unknown } } | null
    return typeof parsed?.access_token === 'string' || typeof parsed?.refresh_token === 'string' ? parsed : null
  } catch {
    return null
  }
}

export function hasStoredSession(): boolean {
  return storedSession() != null
}

/** Scope local UI or pending work to the account that created it. This is not authorization. */
export function storedUserId(): string | null {
  const id = storedSession()?.user?.id
  return typeof id === 'string' && id.length > 0 ? id : null
}
