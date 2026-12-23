import { isSupabaseConfigured, supabaseConfig } from './client'
import { mayLeave, outgoing, type Carries, type Outgoing } from './outgoing'
import { buildPlanIcs, type PlanIcsEvent } from '@/lib/export/ics'
import { readFeedLocal, updateFeedLocal, type FeedTitles } from './calendarFeedState'

/**
 * Kalender-Abo (webcal) des Plankalenders (Migration
 * 20261028100000_calendar_feed, Edge Function `calendar-feed`,
 * docs/kalender-erinnerung.md).
 *
 * Die App rechnet den Kalendertext (`buildPlanIcs`, dieselbe Datei wie der
 * Export) und legt ihn mit dem SHA-256 eines geheimen Schlüssels in die
 * eigene Zeile `calendar_feeds`. Der Kalenderdienst holt ihn über die
 * Adresse mit dem Schlüssel. Der Server rechnet keine Termine (§19.9).
 *
 * Ohne Konto oder Netz passiert nichts und der Aufrufer bekommt den Grund;
 * Messen und der Plan auf dem Gerät hängen nie daran (§19.3).
 *
 * DATENMINIMIERUNG: Im Abo stehen nur Tag, Uhrzeit, Dauer und ein Titel —
 * neutral «Training» (Vorgabe) oder der Name der Einheit. Keine Notizen,
 * keine Werte, keine Gesundheitsdaten (`feedEvents`).
 */

/* ---------- reine Teile (geprüft in tests/calendarFeed.spec.ts) ---------- */

/** 32 Byte in base64url ohne Auffüllung — dieselbe Regel wie `_shared/calendarFeed.ts`. */
export const FEED_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/
export const FEED_TOKEN_BYTES = 32
/** Obergrenze des Textes, wie in der Migration (octet_length). */
export const FEED_MAX_BYTES = 512 * 1024
/** Öfter als einmal je Minute überträgt die App den Text nicht. */
export const UPLOAD_MIN_INTERVAL_MS = 60_000

export const isFeedToken = (value: unknown): value is string => typeof value === 'string' && FEED_TOKEN_RE.test(value)

export function tokenFromBytes(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Neuer Schlüssel aus dem Zufall des Geräts. */
export function newFeedToken(): string {
  const bytes = new Uint8Array(FEED_TOKEN_BYTES)
  crypto.getRandomValues(bytes)
  return tokenFromBytes(bytes)
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export interface FeedUrls {
  /** Zum Öffnen in der Kalender-App (Apple, Outlook). */
  webcal: string
  /** Zum Einfügen («Per URL hinzufügen» bei Google). */
  https: string
}

/** Adressen des Abos aus der Projektadresse (`VITE_SUPABASE_URL`). */
export function feedUrls(projectUrl: string, token: string): FeedUrls | null {
  if (!isFeedToken(token)) return null
  let u: URL
  try {
    u = new URL(projectUrl)
  } catch {
    return null
  }
  if (u.protocol !== 'https:') return null
  const https = `https://${u.host}/functions/v1/calendar-feed?t=${token}`
  return { https, webcal: `webcal://${https.slice('https://'.length)}` }
}

/**
 * Was ins Abo darf. Neutral: Titel «Training», keine Beschreibung. Mit Namen:
 * Titel und die kurze Beschreibung (Intention, Dauer), die der Aufrufer
 * mitgibt. Die Alarm-Beschreibung nimmt in `buildPlanIcs` den Titel — sie
 * folgt damit derselben Wahl.
 */
export function feedEvents(events: PlanIcsEvent[], titles: FeedTitles, neutralTitle: string): PlanIcsEvent[] {
  return events.map((e) => ({
    uid: e.uid,
    date: e.date,
    time: e.time ?? null,
    durationMin: e.durationMin ?? null,
    alarm: e.alarm ?? null,
    title: titles === 'named' ? e.title : neutralTitle,
    description: titles === 'named' ? e.description : '',
  }))
}

/** Der Kalendertext des Abos. */
export function feedIcs(events: PlanIcsEvent[], titles: FeedTitles, neutralTitle: string, now: Date, timeZone?: string): string {
  return buildPlanIcs(feedEvents(events, titles, neutralTitle), now, timeZone)
}

/** Fingerabdruck ohne DTSTAMP: derselbe Plan ergibt denselben Abdruck, egal wann gerechnet. */
export function feedFingerprint(ics: string): Promise<string> {
  return sha256Hex(ics.split('\r\n').filter((l) => !l.startsWith('DTSTAMP:')).join('\r\n'))
}

export type UploadDecision = { action: 'skip' } | { action: 'wait'; ms: number } | { action: 'upload' }

/** Übertragen nur bei geändertem Text und höchstens einmal je Minute. */
export function uploadDecision(last: { fingerprint: string | null; uploadedAt: number }, fingerprint: string, now: number): UploadDecision {
  if (last.fingerprint === fingerprint) return { action: 'skip' }
  const since = now - last.uploadedAt
  if (since < UPLOAD_MIN_INTERVAL_MS) return { action: 'wait', ms: UPLOAD_MIN_INTERVAL_MS - since }
  return { action: 'upload' }
}

export const byteLength = (text: string) => new TextEncoder().encode(text).length

/* ---------- Netz ---------- */

/** Den Stand des Abos merken, solange dieses Konto noch hier ist: die Adresse ist ein Geheimnis und bleibt nicht nach dem Abmelden zurück. */
const remember = (userId: string, change: Parameters<typeof updateFeedLocal>[0]): void => {
  if (mayLeave('account', userId)) updateFeedLocal(change)
}

export type FeedFailure = 'unavailable' | 'offline' | 'not_signed_in' | 'too_large' | 'missing' | 'failed'
export type FeedResult<T = void> = { ok: true; value: T } | { ok: false; reason: FeedFailure }

const fail = (reason: FeedFailure): { ok: false; reason: FeedFailure } => ({ ok: false, reason })

/** `store`: der Kalendertext stammt aus dem Bestand; der eines anderen Kontos geht nicht in dieses Abo. */
async function ready(carries: Carries): Promise<Outgoing | { ok: false; reason: FeedFailure }> {
  if (!isSupabaseConfigured()) return fail('unavailable')
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return fail('offline')
  const out = await outgoing(carries)
  return out.ok ? out : fail(out.reason === 'foreign' ? 'failed' : out.reason)
}

/** Adressen zum Schlüssel, oder `null` ohne Projekt. */
export function feedUrlsFor(token: string): FeedUrls | null {
  const config = supabaseConfig()
  return config ? feedUrls(config.url, token) : null
}

/**
 * Abo einschalten — oder die Adresse erneuern: neuer Schlüssel, neuer Hash,
 * der Text dazu. Die alte Adresse gilt danach nicht mehr (eine Zeile je Konto).
 */
export async function enableFeed(ics: string): Promise<FeedResult<FeedUrls>> {
  if (byteLength(ics) > FEED_MAX_BYTES) return fail('too_large')
  const r = await ready('store')
  if (!r.ok) return r
  const token = newFeedToken()
  const urls = feedUrlsFor(token)
  if (!urls) return fail('unavailable')
  const tokenHash = await sha256Hex(token)
  const { error } = await r.send((supabase) => supabase.from('calendar_feeds').upsert({ user_id: r.userId, token_hash: tokenHash, ics }, { onConflict: 'user_id' }))
  if (error) return fail('failed')
  const fingerprint = await feedFingerprint(ics)
  remember(r.userId, (p) => ({ ...p, active: { userId: r.userId, token, fingerprint, uploadedAt: Date.now() } }))
  return { ok: true, value: urls }
}

export const renewFeed = enableFeed

/** Text nachführen. `missing`: auf dem Server gibt es kein Abo (mehr). */
export async function updateFeed(ics: string): Promise<FeedResult> {
  if (byteLength(ics) > FEED_MAX_BYTES) return fail('too_large')
  const r = await ready('store')
  if (!r.ok) return r
  const local = readFeedLocal().active
  if (!local || local.userId !== r.userId) return fail('missing')
  const { data, error } = await r.send((supabase) => supabase.from('calendar_feeds').update({ ics }).eq('user_id', r.userId).select('user_id'))
  if (error) return fail('failed')
  if (!Array.isArray(data) || data.length === 0) {
    remember(r.userId, (p) => ({ ...p, active: null }))
    return fail('missing')
  }
  const fingerprint = await feedFingerprint(ics)
  remember(r.userId, (p) => ({ ...p, active: p.active ? { ...p.active, fingerprint, uploadedAt: Date.now() } : p.active }))
  return { ok: true, value: undefined }
}

/** Abo beenden: Zeile löschen, Schlüssel vergessen. */
export async function disableFeed(): Promise<FeedResult> {
  const r = await ready('account')
  if (!r.ok) return r
  const { error } = await r.send((supabase) => supabase.from('calendar_feeds').delete().eq('user_id', r.userId))
  if (error) return fail('failed')
  remember(r.userId, (p) => ({ ...p, active: null }))
  return { ok: true, value: undefined }
}

/**
 * Besteht auf dem Server ein Abo? Für den Fall, dass es auf einem anderen
 * Gerät eingeschaltet wurde oder der Speicher hier geleert ist: dann merkt
 * sich das Gerät «besteht, Adresse unbekannt».
 */
export async function feedServerStatus(): Promise<FeedResult<{ exists: boolean; updatedAt: string | null; lastFetchAt: string | null }>> {
  const r = await ready('account')
  if (!r.ok) return r
  const { data, error } = await r.supabase.from('calendar_feeds').select('updated_at, last_fetch_at').eq('user_id', r.userId).maybeSingle()
  if (error) return fail('failed')
  const row = data as { updated_at: string; last_fetch_at: string | null } | null
  remember(r.userId, (p) => {
    if (!row) return p.active?.userId === r.userId ? { ...p, active: null } : p
    if (p.active?.userId === r.userId) return p
    return { ...p, active: { userId: r.userId, token: null, fingerprint: null, uploadedAt: 0 } }
  })
  return { ok: true, value: { exists: row != null, updatedAt: row?.updated_at ?? null, lastFetchAt: row?.last_fetch_at ?? null } }
}

/**
 * Nachführen, wenn sich der Text geändert hat (gedrosselt). Antwort:
 * `skip` (gleich), `wait` (zu früh, Millisekunden bis zum nächsten Versuch),
 * `uploaded` oder ein Fehlergrund.
 */
export async function pushFeedIfChanged(ics: string, now: number = Date.now()): Promise<{ status: 'off' | 'skip' | 'uploaded' } | { status: 'wait'; ms: number } | { status: 'failed'; reason: FeedFailure }> {
  const local = readFeedLocal().active
  if (!local) return { status: 'off' }
  const decision = uploadDecision(local, await feedFingerprint(ics), now)
  if (decision.action === 'skip') return { status: 'skip' }
  if (decision.action === 'wait') return { status: 'wait', ms: decision.ms }
  const r = await updateFeed(ics)
  return r.ok ? { status: 'uploaded' } : { status: 'failed', reason: r.reason }
}
