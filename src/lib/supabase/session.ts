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

export function hasStoredSession(): boolean {
  try {
    const raw = localStorage.getItem(AUTH_KEY)
    if (!raw) return false
    const parsed = JSON.parse(raw) as { access_token?: unknown; refresh_token?: unknown } | null
    return typeof parsed?.access_token === 'string' || typeof parsed?.refresh_token === 'string'
  } catch {
    return false
  }
}

/** Der Nutzer aus der gespeicherten Sitzung — ohne Netz, ungeprüft. */
export function storedUser(): { id: string; email: string } | null {
  try {
    const user = (JSON.parse(localStorage.getItem(AUTH_KEY) ?? 'null') as { user?: { id?: unknown; email?: unknown } } | null)?.user
    return typeof user?.id === 'string' ? { id: user.id, email: typeof user.email === 'string' ? user.email : '' } : null
  } catch {
    return null
  }
}

/**
 * PASSWORT ZURÜCKSETZEN, ZWEITER TEIL: der Rücksprung aus der Mail.
 *
 * `requestPasswordReset` schickt die Mail; ihr Link führt über den Dienst
 * zurück auf `/profil`, mit einer Wiederherstellungssitzung im Anker
 * (`#access_token=…&type=recovery`) — oder mit einer Fehlermeldung, wenn der
 * Link abgelaufen oder schon benutzt ist (`#error=…&error_code=otp_expired`).
 * Bis R11 gab es für diesen Rücksprung keinen Bildschirm: wer sein Passwort
 * vergessen hatte, landete wieder vor der Anmeldung und kam nicht weiter.
 *
 * Erkannt wird am ANKER, nicht am Pfad: `/profil` ist auch sonst ein Ziel.
 */
export type RecoveryLink = 'session' | 'error' | null

export function recoveryLinkOf(hash: string): RecoveryLink {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  if (params.get('type') === 'recovery' && params.get('access_token')) return 'session'
  // Nur Fehler des Wiederherstellungswegs; ein fremder Anker (Teambeitritt,
  // Sprungmarke) bleibt unberührt.
  if (params.get('error_code') === 'otp_expired' || (params.get('error') && params.get('error_description'))) return 'error'
  return null
}
