/**
 * Kalender-Abo (webcal) des Plankalenders (docs/kalender-erinnerung.md).
 *
 * GET /functions/v1/calendar-feed?t=<token>
 * GET /functions/v1/calendar-feed/<token>.ics
 *
 * Kalenderdienste (Apple, Google, Microsoft) laden die Adresse von ihren
 * Servern und senden kein JWT — die Funktion läuft deshalb ohne
 * `verify_jwt`. Der Schlüssel in der Adresse ist das einzige Merkmal: Form
 * prüfen, SHA-256 bilden, Zeile über den Hash laden, Text ausliefern.
 *
 * DER SERVER RECHNET KEINE TERMINE. Den Kalendertext schreibt die App
 * (`src/lib/supabase/calendarFeed.ts`) — eine zweite Terminrechnung gäbe es
 * sonst hier (§19.9).
 *
 * Unbekannt, falsch geformt oder beendet → 404 ohne Hinweis, warum. Der
 * Schlüssel wird nie protokolliert. Drosselung: dieselbe Antwort je Schlüssel
 * höchstens einmal je Minute aus der Datenbank (`createFeedCache`); der
 * Zeitpunkt des letzten Abrufs wird höchstens alle 15 Minuten nachgeführt.
 */

// @ts-expect-error — Deno-Modulauflösung; diese Datei läuft nicht im Browser-Bau.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { createFeedCache, etagFor, feedHeaders, sha256Hex, shouldNoteFetch, tokenFromUrl, type FeedEntry } from '../_shared/calendarFeed.ts'

// @ts-expect-error — Deno steht nur zur Laufzeit der Edge Function bereit.
const env = (key: string): string => Deno.env.get(key) ?? ''

const cache = createFeedCache()

const notFound = () =>
  new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })

function respond(req: Request, entry: FeedEntry): Response {
  const headers = feedHeaders(entry.etag)
  if (req.headers.get('If-None-Match') === entry.etag) return new Response(null, { status: 304, headers })
  return new Response(req.method === 'HEAD' ? null : entry.ics, { status: 200, headers })
}

// deno-lint-ignore no-explicit-any
let db: any = null

// @ts-expect-error — Deno-Laufzeit.
Deno.serve(async (req: Request) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })

  const token = tokenFromUrl(new URL(req.url))
  if (!token) return notFound()
  const hash = await sha256Hex(token)
  const now = Date.now()

  const hit = cache.get(hash, now)
  if (hit === null) return notFound()
  if (hit) return respond(req, hit)

  const url = env('SUPABASE_URL')
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceKey) {
    console.error('calendar-feed: Umgebung unvollständig')
    return new Response(null, { status: 503, headers: { 'Retry-After': '600' } })
  }
  db ??= createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

  const { data: row, error } = await db.from('calendar_feeds').select('user_id, ics, updated_at, last_fetch_at').eq('token_hash', hash).maybeSingle()
  if (error) {
    console.error('calendar-feed: Lesen', error.message)
    return new Response(null, { status: 503, headers: { 'Retry-After': '600' } })
  }
  if (!row) {
    cache.set(hash, null, now)
    return notFound()
  }

  const entry: FeedEntry = { ics: row.ics as string, etag: etagFor(row.updated_at as string) }
  cache.set(hash, entry, now)
  if (shouldNoteFetch(row.last_fetch_at as string | null, now)) {
    const { error: noteError } = await db.from('calendar_feeds').update({ last_fetch_at: new Date(now).toISOString() }).eq('user_id', row.user_id)
    if (noteError) console.error('calendar-feed: Abrufzeit', noteError.message)
  }
  return respond(req, entry)
})
