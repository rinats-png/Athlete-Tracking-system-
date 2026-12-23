/**
 * Die Anmeldung auf diesem Gerät: ob eine da ist, und die Ablage dafür.
 *
 * Geprüft wird nur, OB eine Sitzung gespeichert ist — nicht, ob sie noch
 * gilt. Das geht ohne Netz und ohne den Supabase-Client zu laden: in der
 * Halle ohne Empfang muss die App starten. Ob die Sitzung noch gilt, merkt
 * der Abgleich (Grund `not_signed_in`) und bittet dann um eine neue Anmeldung.
 */
export const AUTH_KEY = 'kydon.auth'
/** Der Dienst hat die Sitzung beendet, nicht der Mensch. */
const LOST_KEY = 'kydon.auth.lost'
const LOST_EVENT = 'kydon:session-lost'

/**
 * Platz, den der Bestand nicht bekommt. Ist der Gerätespeicher bis aufs letzte
 * Zeichen voll, liess sich die Anmeldung nicht mehr ablegen, und ohne sie kommt
 * niemand an seine Daten. Gehalten wird er ab dem Start, ab dem Abmelden und ab
 * dem ersten Speichern, aber nur, solange ein Bestand auf dem Gerät liegt: Ein
 * geleertes Gerät bleibt leer, und ohne Bestand füllt es niemand.
 */
const RESERVE_KEY = 'kydon.reserve'
function hasStore(): boolean {
  try {
    // `STORAGE_KEY` aus localStore.ts, das seinerseits diese Datei einbindet.
    return localStorage.getItem('kydon.data.v1') != null
  } catch {
    return false
  }
}
export function holdReserve(): void {
  if (!hasStore()) return
  for (const size of [12_000, 6_000]) {
    try {
      if ((localStorage.getItem(RESERVE_KEY)?.length ?? 0) >= size) return
      localStorage.setItem(RESERVE_KEY, 'x'.repeat(size))
      return
    } catch {
      /* Dann der kleinere, oder keiner. */
    }
  }
}
export function setWithReserve(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    localStorage.removeItem(RESERVE_KEY)
    localStorage.setItem(key, value)
  }
}

interface StoredSession {
  access_token?: unknown
  refresh_token?: unknown
  expires_at?: unknown
  expires_in?: unknown
}

const parse = (raw: string | null): StoredSession | null => {
  try {
    const value = raw == null ? null : (JSON.parse(raw) as unknown)
    return value && typeof value === 'object' ? (value as StoredSession) : null
  } catch {
    return null
  }
}

export function hasStoredSession(): boolean {
  try {
    const session = parse(localStorage.getItem(AUTH_KEY))
    return typeof session?.access_token === 'string' || typeof session?.refresh_token === 'string'
  } catch {
    return false
  }
}

/**
 * Hat der Dienst die Sitzung beendet (widerrufen, abgelaufen)? Dann läuft die
 * App weiter und bittet um eine neue Anmeldung — sie sperrt niemanden mitten
 * am Testtag aus.
 */
export function sessionLost(): boolean {
  try {
    return localStorage.getItem(LOST_KEY) != null && !hasStoredSession()
  } catch {
    return false
  }
}

export function onSessionLost(listener: () => void): () => void {
  window.addEventListener(LOST_EVENT, listener)
  return () => window.removeEventListener(LOST_EVENT, listener)
}

let leaving = false

/** Ab hier beendet der Mensch die Sitzung selbst: kein Hinweis «neu anmelden». */
export function leaveSession(): void {
  leaving = true
  try {
    localStorage.removeItem(LOST_KEY)
  } catch {
    /* Ohne Speicher gibt es keine Marke. */
  }
}

/** Kleiner Spielraum für Rundung und Laufzeit der Antwort. */
const SLACK_S = 60

/**
 * Ablage der Sitzung für den Supabase-Client.
 *
 * DER ABLAUF ZÄHLT IN DER ZEIT DIESES GERÄTS. Der Dienst nennt ihn in seiner
 * Zeit (`expires_at`); verglichen wird er mit der Geräteuhr. Geht sie mehr als
 * eine Stunde vor, war jede frische Sitzung sofort abgelaufen, und die App
 * holte ohne Ende neue. Darum: Ablauf = jetzt auf diesem Gerät + Laufzeit.
 * Wird die Uhr danach zurückgestellt, läge der Ablauf zu weit in der Zukunft;
 * eine längere Restlaufzeit als die ganze Laufzeit gilt deshalb als abgelaufen.
 */
export const sessionStorageAdapter = {
  getItem(key: string): string | null {
    const raw = localStorage.getItem(key)
    if (key !== AUTH_KEY) return raw
    const session = parse(raw)
    if (typeof session?.expires_at !== 'number' || typeof session.expires_in !== 'number') return raw
    const now = Math.floor(Date.now() / 1000)
    return session.expires_at - now > session.expires_in + SLACK_S ? JSON.stringify({ ...session, expires_at: now - 1 }) : raw
  },
  setItem(key: string, value: string): void {
    if (key !== AUTH_KEY) return localStorage.setItem(key, value)
    leaving = false
    localStorage.removeItem(LOST_KEY)
    const session = parse(value)
    const fresh = session != null && session.access_token !== parse(localStorage.getItem(key))?.access_token
    const local = fresh && typeof session.expires_in === 'number' ? JSON.stringify({ ...session, expires_at: Math.floor(Date.now() / 1000) + session.expires_in }) : value
    setWithReserve(key, local)
  },
  removeItem(key: string): void {
    const lost = key === AUTH_KEY && !leaving && hasStoredSession()
    localStorage.removeItem(key)
    if (key === AUTH_KEY) holdReserve()
    if (!lost) return
    try {
      localStorage.setItem(LOST_KEY, new Date().toISOString())
    } catch {
      /* Dann fehlt nur der Hinweis nach dem nächsten Start. */
    }
    window.dispatchEvent(new Event(LOST_EVENT))
  },
}

/** Der Zugangsschlüssel der gespeicherten Sitzung — ohne Netz, ungeprüft. */
export function storedToken(): string | null {
  try {
    const token = parse(localStorage.getItem(AUTH_KEY))?.access_token
    return typeof token === 'string' ? token : null
  } catch {
    return null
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
