/**
 * Reine Hilfen des Kalender-Abos (Edge Function `calendar-feed`,
 * docs/kalender-erinnerung.md).
 *
 * Die Adresse des Abos IST das Geheimnis: wer sie kennt, sieht die Termine.
 * Der Schlüssel darin ist 32 Byte Zufall (base64url, 43 Zeichen); gespeichert
 * ist nur sein SHA-256. Diese Datei hat keine Deno-Abhängigkeit, damit sie im
 * Prüflauf getestet werden kann. Die App führt dieselben zwei Regeln (Form
 * des Schlüssels, Hash) in `src/lib/supabase/calendarFeed.ts`; ein Prüffall
 * vergleicht beide.
 */

/** 32 Byte in base64url ohne Auffüllung. */
export const FEED_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/

/** So lange darf ein Kalender (und jeder Zwischenspeicher) die Antwort behalten. */
export const FEED_CACHE_SECONDS = 900

/** Öfter als einmal je Minute und Schlüssel wird nicht in der Datenbank nachgesehen. */
export const FEED_MIN_INTERVAL_MS = 60_000

/** Der Zeitpunkt des letzten Abrufs wird höchstens so oft nachgeführt. */
export const FETCH_NOTE_INTERVAL_MS = 15 * 60_000

export function isFeedToken(value: unknown): value is string {
  return typeof value === 'string' && FEED_TOKEN_RE.test(value)
}

/**
 * Der Schlüssel aus der Adresse: `?t=<token>` oder als letzter Pfadteil
 * `/calendar-feed/<token>.ics` (manche Kalender verlangen eine Endung).
 * Alles andere ist kein Schlüssel.
 */
export function tokenFromUrl(url: URL): string | null {
  const q = url.searchParams.get('t')
  if (q != null) return isFeedToken(q) ? q : null
  const last = url.pathname.split('/').filter(Boolean).pop() ?? ''
  const bare = last.endsWith('.ics') ? last.slice(0, -4) : last
  return isFeedToken(bare) ? bare : null
}

/** SHA-256 als Kleinbuchstaben-Hex (Web Crypto: Deno, Browser, Node ab 19). */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Muss der Zeitpunkt des letzten Abrufs nachgeführt werden? */
export function shouldNoteFetch(lastFetchAt: string | null | undefined, now: number): boolean {
  if (!lastFetchAt) return true
  const last = Date.parse(lastFetchAt)
  return !Number.isFinite(last) || now - last >= FETCH_NOTE_INTERVAL_MS
}

/** Schwaches ETag aus dem Stand des Textes; gleicher Stand → 304 statt Text. */
export function etagFor(updatedAt: string): string {
  const ms = Date.parse(updatedAt)
  return `W/"${Number.isFinite(ms) ? ms.toString(36) : '0'}"`
}

/** Kopfzeilen einer Antwort mit Kalendertext. */
export function feedHeaders(etag: string): Record<string, string> {
  return {
    'Content-Type': 'text/calendar; charset=utf-8',
    'Cache-Control': `private, max-age=${FEED_CACHE_SECONDS}`,
    'Content-Disposition': 'inline; filename="kydon-training.ics"',
    ETag: etag,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Referrer-Policy': 'no-referrer',
  }
}

export interface FeedEntry {
  ics: string
  etag: string
}

/**
 * Drosselung: kurzer Zwischenspeicher je Schlüssel-Hash. Wer innerhalb einer
 * Minute erneut fragt, bekommt dieselbe Antwort (auch «unbekannt»), ohne dass
 * die Datenbank gefragt wird. Er lebt nur in der laufenden Instanz der
 * Funktion; mehr braucht ein Kalender, der alle paar Stunden lädt, nicht.
 */
export function createFeedCache(maxEntries = 500, ttlMs = FEED_MIN_INTERVAL_MS) {
  const map = new Map<string, { at: number; entry: FeedEntry | null }>()
  return {
    /** `undefined` = nicht im Speicher; `null` = kürzlich als unbekannt beantwortet. */
    get(hash: string, now: number): FeedEntry | null | undefined {
      const hit = map.get(hash)
      if (!hit) return undefined
      if (now - hit.at >= ttlMs) {
        map.delete(hash)
        return undefined
      }
      return hit.entry
    },
    set(hash: string, entry: FeedEntry | null, now: number): void {
      map.delete(hash)
      map.set(hash, { at: now, entry })
      // Ältester Eintrag zuerst (Einfügereihenfolge der Map).
      while (map.size > maxEntries) map.delete(map.keys().next().value as string)
    },
    get size() {
      return map.size
    },
  }
}
