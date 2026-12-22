/**
 * Ob ein Fehler von `auth.getUser()` heisst «nicht (mehr) angemeldet».
 *
 * Nur eine Absage des Dienstes tut das. Kein Netz, eine Zeitüberschreitung
 * oder ein Serverfehler sagen nichts über die Anmeldung — wer deshalb zum
 * neuen Anmelden aufgefordert wird, meldet sich in der Halle grundlos ab.
 */
export function meansSignedOut(error: { name?: string; status?: number } | null | undefined): boolean {
  if (!error) return true // kein Fehler und kein Nutzer: es gibt keine Sitzung
  if (error.name === 'AuthRetryableFetchError') return false
  if (error.name === 'AuthSessionMissingError') return true
  return error.status != null && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429
}
