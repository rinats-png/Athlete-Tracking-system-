import { storedUser } from './session'

/**
 * Kalender-Abo: was das Gerät sich merkt (`kydon.calendarFeed.v1`).
 *
 * Bewusst klein: die App-Hülle liest hier beim Start,
 * ob überhaupt ein Abo nachzuführen ist — der Kalendertext und das Netz
 * werden erst danach nachgeladen.
 *
 * DER SCHLÜSSEL IM KLARTEXT LIEGT NUR HIER. Der Server kennt nur seinen
 * SHA-256; ohne diesen Eintrag lässt sich die Adresse nicht mehr anzeigen.
 * Geht er verloren (Speicher geleert, anderes Gerät), hilft «Adresse
 * erneuern». `userId` hält fest, zu welchem Konto das Abo gehört: meldet sich
 * auf dem Gerät ein anderes Konto an, gilt das Abo hier als aus.
 */

export type FeedTitles = 'neutral' | 'named'

export interface FeedActive {
  userId: string
  /** Klartext-Schlüssel; `null`, wenn das Abo auf dem Server besteht, die Adresse hier aber unbekannt ist. */
  token: string | null
  /** Fingerabdruck des zuletzt übertragenen Textes (ohne DTSTAMP). */
  fingerprint: string | null
  /** Zeitpunkt der letzten Übertragung (ms). */
  uploadedAt: number
}

export interface FeedLocal {
  titles: FeedTitles
  active: FeedActive | null
}

const KEY = 'kydon.calendarFeed.v1'
export const CALENDAR_FEED_CHANGED = 'kydon:calendar-feed'

const EMPTY: FeedLocal = { titles: 'neutral', active: null }

export function readFeedLocal(): FeedLocal {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return EMPTY
    const p = JSON.parse(raw) as Partial<FeedLocal> | null
    const titles: FeedTitles = p?.titles === 'named' ? 'named' : 'neutral'
    const a = p?.active
    const active: FeedActive | null =
      a && typeof a.userId === 'string' && a.userId === storedUser()?.id
        ? { userId: a.userId, token: typeof a.token === 'string' ? a.token : null, fingerprint: typeof a.fingerprint === 'string' ? a.fingerprint : null, uploadedAt: typeof a.uploadedAt === 'number' ? a.uploadedAt : 0 }
        : null
    return { titles, active }
  } catch {
    return EMPTY
  }
}

export function writeFeedLocal(next: FeedLocal): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* Ohne Speicher bleibt nur die laufende Sitzung; kein Fehler. */
  }
  try {
    window.dispatchEvent(new Event(CALENDAR_FEED_CHANGED))
  } catch {
    /* ausserhalb des Browsers */
  }
}

export function updateFeedLocal(change: (prev: FeedLocal) => FeedLocal): FeedLocal {
  const next = change(readFeedLocal())
  writeFeedLocal(next)
  return next
}

/** Ist auf diesem Gerät ein Abo des angemeldeten Kontos nachzuführen? */
export function feedActiveHere(): boolean {
  return readFeedLocal().active != null
}
