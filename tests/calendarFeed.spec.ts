import { expect, test, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { openDemo, openGuest } from './helpers'

/**
 * Kalender-Abo (webcal) des Plankalenders (docs/kalender-erinnerung.md).
 *
 * Was hier nie brechen darf: Der Schlüssel liegt nur auf dem Gerät, der
 * Server bekommt nur seinen SHA-256; im Abo stehen ohne ausdrückliche Wahl
 * keine Namen, nie Notizen oder Werte; der Server rechnet keine Termine.
 */

const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const SUMMARY_LINES = (ics: string) => ics.split('\r\n').filter((l) => l.startsWith('SUMMARY:'))

test.describe('Kalender-Abo: reine Teile', () => {
  test('Schlüssel: 32 Byte Zufall als base64url (43 Zeichen), App und Server prüfen dieselbe Form', async () => {
    const app = await import('../src/lib/supabase/calendarFeed')
    const srv = await import('../supabase/functions/_shared/calendarFeed')
    expect(app.FEED_TOKEN_RE.source).toBe(srv.FEED_TOKEN_RE.source)
    expect(app.tokenFromBytes(new Uint8Array(32))).toBe('A'.repeat(43))
    expect(app.tokenFromBytes(new Uint8Array(32).fill(255))).toBe(`${'_'.repeat(42)}8`)
    const mixed = Uint8Array.from({ length: 32 }, (_, i) => (i * 37 + 11) & 255)
    expect(app.tokenFromBytes(mixed)).toBe(Buffer.from(mixed).toString('base64url'))
    const seen = new Set<string>()
    for (let i = 0; i < 50; i++) {
      const tok = app.newFeedToken()
      expect(tok).toMatch(/^[A-Za-z0-9_-]{43}$/)
      expect(app.isFeedToken(tok) && srv.isFeedToken(tok)).toBe(true)
      seen.add(tok)
    }
    expect(seen.size).toBe(50)
    for (const bad of ['', 'A'.repeat(42), 'A'.repeat(44), `${'A'.repeat(42)}=`, `${'A'.repeat(42)}+`, `${'A'.repeat(42)}/`, null, 42]) {
      expect(app.isFeedToken(bad), String(bad)).toBe(false)
      expect(srv.isFeedToken(bad), String(bad)).toBe(false)
    }
  })

  test('Hash: SHA-256 als Hex, in App und Server gleich', async () => {
    const app = await import('../src/lib/supabase/calendarFeed')
    const srv = await import('../supabase/functions/_shared/calendarFeed')
    expect(await app.sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    const tok = app.newFeedToken()
    expect(await app.sha256Hex(tok)).toBe(await srv.sha256Hex(tok))
    expect(await app.sha256Hex(tok)).toBe(sha(tok))
  })

  test('Adresse: https für «Per URL», webcal zum Öffnen; nur mit gültigem Schlüssel und https-Projekt', async () => {
    const { feedUrls } = await import('../src/lib/supabase/calendarFeed')
    const tok = 'A'.repeat(43)
    expect(feedUrls('https://abcdef.supabase.co', tok)).toEqual({
      https: `https://abcdef.supabase.co/functions/v1/calendar-feed?t=${tok}`,
      webcal: `webcal://abcdef.supabase.co/functions/v1/calendar-feed?t=${tok}`,
    })
    expect(feedUrls('https://abcdef.supabase.co/', tok)?.https).toBe(`https://abcdef.supabase.co/functions/v1/calendar-feed?t=${tok}`)
    expect(feedUrls('http://abcdef.supabase.co', tok)).toBeNull()
    expect(feedUrls('kein url', tok)).toBeNull()
    expect(feedUrls('https://abcdef.supabase.co', 'kurz')).toBeNull()
  })

  test('Server liest den Schlüssel aus ?t= oder aus dem Pfad /<token>.ics, sonst nichts', async () => {
    const { tokenFromUrl } = await import('../supabase/functions/_shared/calendarFeed')
    const tok = 'abcDEF0123456789_-abcDEF0123456789_-abcDEF0'
    expect(tok).toHaveLength(43)
    expect(tokenFromUrl(new URL(`https://x.supabase.co/functions/v1/calendar-feed?t=${tok}`))).toBe(tok)
    expect(tokenFromUrl(new URL(`https://x.supabase.co/calendar-feed/${tok}.ics`))).toBe(tok)
    expect(tokenFromUrl(new URL(`https://x.supabase.co/functions/v1/calendar-feed/${tok}`))).toBe(tok)
    expect(tokenFromUrl(new URL('https://x.supabase.co/functions/v1/calendar-feed'))).toBeNull()
    expect(tokenFromUrl(new URL('https://x.supabase.co/functions/v1/calendar-feed?t=zu-kurz'))).toBeNull()
    // Ein falscher ?t= wird nicht durch den Pfad «gerettet».
    expect(tokenFromUrl(new URL(`https://x.supabase.co/calendar-feed/${tok}.ics?t=x`))).toBeNull()
  })

  test('Titel: neutral «Training» ohne Beschreibung (Vorgabe), mit Namen nur auf Wunsch; Alarm folgt der Wahl', async () => {
    const { feedIcs } = await import('../src/lib/supabase/calendarFeed')
    const events = [
      { uid: 'b-s1-2026-11-02', date: '2026-11-02', title: 'Kniebeuge schwer', description: 'Maximalkraft · 60 min', time: '18:00', durationMin: 60, alarm: { minutesBefore: 30, dayAt: '08:00' } },
      { uid: 'b-s2-2026-11-04', date: '2026-11-04', title: 'Lockerer Lauf', description: 'Grundlage', time: null, durationMin: null, alarm: null },
    ]
    const now = new Date('2026-10-28T10:00:00Z')
    const neutral = feedIcs(events, 'neutral', 'Training', now, 'Europe/Berlin')
    expect(SUMMARY_LINES(neutral)).toEqual(['SUMMARY:Training', 'SUMMARY:Training'])
    expect(neutral).not.toMatch(/Kniebeuge|Lockerer|Maximalkraft|Grundlage/)
    // Beschreibung leer; nur der Alarm nennt den (neutralen) Titel.
    expect(neutral.split('\r\n').filter((l) => l.startsWith('DESCRIPTION:')).every((l) => l === 'DESCRIPTION:' || l === 'DESCRIPTION:Training')).toBe(true)
    expect(neutral).toContain('DTSTART;TZID=Europe/Berlin:20261102T180000')
    expect(neutral).toContain('UID:b-s1-2026-11-02@kydon-plan')
    const named = feedIcs(events, 'named', 'Training', now, 'Europe/Berlin')
    expect(SUMMARY_LINES(named)).toEqual(['SUMMARY:Kniebeuge schwer', 'SUMMARY:Lockerer Lauf'])
  })

  test('Fingerabdruck ohne DTSTAMP; Übertragen nur bei Änderung und höchstens einmal je Minute', async () => {
    const { feedIcs, feedFingerprint, uploadDecision, UPLOAD_MIN_INTERVAL_MS, byteLength, FEED_MAX_BYTES } = await import('../src/lib/supabase/calendarFeed')
    const ev = (time: string) => [{ uid: 'u1', date: '2026-11-02', title: 'X', description: '', time, durationMin: 45 }]
    const a = feedIcs(ev('18:00'), 'neutral', 'Training', new Date('2026-10-28T10:00:00Z'), 'Europe/Berlin')
    const b = feedIcs(ev('18:00'), 'neutral', 'Training', new Date('2026-10-29T11:11:11Z'), 'Europe/Berlin')
    const c = feedIcs(ev('19:00'), 'neutral', 'Training', new Date('2026-10-28T10:00:00Z'), 'Europe/Berlin')
    expect(a).not.toBe(b)
    expect(await feedFingerprint(a)).toBe(await feedFingerprint(b))
    expect(await feedFingerprint(a)).not.toBe(await feedFingerprint(c))
    const fa = await feedFingerprint(a)
    const fc = await feedFingerprint(c)
    const t0 = 1_000_000
    expect(uploadDecision({ fingerprint: fa, uploadedAt: t0 }, fa, t0 + 10)).toEqual({ action: 'skip' })
    expect(uploadDecision({ fingerprint: fa, uploadedAt: t0 }, fc, t0 + 10_000)).toEqual({ action: 'wait', ms: UPLOAD_MIN_INTERVAL_MS - 10_000 })
    expect(uploadDecision({ fingerprint: fa, uploadedAt: t0 }, fc, t0 + UPLOAD_MIN_INTERVAL_MS)).toEqual({ action: 'upload' })
    expect(uploadDecision({ fingerprint: null, uploadedAt: 0 }, fc, t0)).toEqual({ action: 'upload' })
    expect(FEED_MAX_BYTES).toBe(524288)
    expect(byteLength('ä')).toBe(2)
  })

  test('Server: Abrufzeit höchstens alle 15 Minuten, Zwischenspeicher je Schlüssel eine Minute (auch «unbekannt»), Kopfzeilen', async () => {
    const srv = await import('../supabase/functions/_shared/calendarFeed')
    const now = Date.parse('2026-10-28T10:00:00Z')
    expect(srv.shouldNoteFetch(null, now)).toBe(true)
    expect(srv.shouldNoteFetch('2026-10-28T09:50:00Z', now)).toBe(false)
    expect(srv.shouldNoteFetch('2026-10-28T09:45:00Z', now)).toBe(true)
    expect(srv.shouldNoteFetch('kaputt', now)).toBe(true)

    const cache = srv.createFeedCache(2)
    const entry = { ics: 'BEGIN:VCALENDAR', etag: srv.etagFor('2026-10-28T09:00:00Z') }
    expect(cache.get('h1', now)).toBeUndefined()
    cache.set('h1', entry, now)
    cache.set('h0', null, now)
    expect(cache.get('h1', now + 59_000)).toEqual(entry)
    expect(cache.get('h0', now + 59_000)).toBeNull()
    expect(cache.get('h1', now + 60_000)).toBeUndefined()
    cache.set('a', entry, now)
    cache.set('b', entry, now)
    cache.set('c', entry, now)
    expect(cache.size).toBe(2)
    expect(cache.get('a', now)).toBeUndefined()

    expect(srv.etagFor('2026-10-28T09:00:00Z')).toMatch(/^W\/"[0-9a-z]+"$/)
    expect(srv.etagFor('2026-10-28T09:00:00Z')).not.toBe(srv.etagFor('2026-10-28T09:00:01Z'))
    const h = srv.feedHeaders('W/"x"')
    expect(h['Content-Type']).toBe('text/calendar; charset=utf-8')
    expect(h['Cache-Control']).toBe('private, max-age=900')
    expect(h['X-Content-Type-Options']).toBe('nosniff')
  })
})

test.describe('Kalender-Abo: Migration und Funktion', () => {
  const SQL = readFileSync('supabase/migrations/20261028100000_calendar_feed.sql', 'utf8')
  const FN = readFileSync('supabase/functions/calendar-feed/index.ts', 'utf8')

  test('Tabelle mit RLS, nur eigene Zeile, anon nichts, kein TRUNCATE, nur der Hash, Größengrenze', () => {
    expect(SQL).toMatch(/create table if not exists public\.calendar_feeds/)
    expect(SQL).toMatch(/user_id\s+uuid primary key references auth\.users \(id\) on delete cascade/)
    expect(SQL).toMatch(/token_hash\s+text not null unique check \(token_hash ~ '\^\[0-9a-f\]\{64\}\$'\)/)
    expect(SQL).toMatch(/octet_length\(ics\) <= 524288/)
    expect(SQL).toMatch(/alter table public\.calendar_feeds enable row level security/)
    expect(SQL).toMatch(/revoke all on table public\.calendar_feeds from anon/)
    expect(SQL).toMatch(/revoke truncate on table public\.calendar_feeds from authenticated/)
    for (const cmd of ['select', 'insert', 'update', 'delete']) expect(SQL).toMatch(new RegExp(`for ${cmd} to authenticated`))
    expect(SQL).not.toMatch(/\btoken\s+text\b/)
    expect(SQL).not.toMatch(/to (anon|public)\b/)
  })

  test('Prüfung der Zugriffsregeln bleibt ohne blockierende Befunde', async () => {
    // @ts-expect-error — reines JS-Modul ohne Typen.
    const { auditPolicies } = await import('../scripts/auditPolicies.mjs')
    const all = auditPolicies() as { severity: string; where: string }[]
    expect(all.filter((f) => f.severity === 'CRITICAL' || f.severity === 'HIGH')).toEqual([])
    expect(all.filter((f) => f.where.includes('calendar_feeds'))).toEqual([])
  })

  test('Funktion: Dienstschlüssel nur aus der Umgebung, Schlüssel nie im Protokoll, keine Terminrechnung', () => {
    expect(FN).toContain("env('SUPABASE_SERVICE_ROLE_KEY')")
    expect(FN).not.toMatch(/console\.\w+\([^)]*token\b/)
    expect(FN).not.toMatch(/occurrences|trainingBlock/)
    expect(FN).toContain("from '../_shared/calendarFeed.ts'")
  })
})

/* ---------- Bildschirm ---------- */

const todayUtc = () => new Date().toISOString().slice(0, 10)
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
const mondayOf = (d: string) => addDays(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7))
const mkSession = (id: string, day: number, over: Record<string, unknown> = {}) => ({ id, day, weekFrom: 1, weekTo: null, kind: 'own', title: 'Kniebeuge schwer', note: 'Knie zwickt', ruleId: null, ruleVersion: null, primaryIntent: 'AEROBIC_BASE', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: 40, highIntensity: false, blocks: [], retestMetric: '', coachModified: false, coachModificationReason: null, removed: false, ...over })
function weekBlock() {
  const now = new Date().toISOString()
  return { id: 'bf', name: 'Abo', family: 'hybrid', disciplineId: null, phase: 'BUILD', startDay: mondayOf(todayUtc()), weeks: 2, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, sessions: [1, 3, 5].map((d) => mkSession(`s${d}`, d)), completions: [], libraryPlanId: null, libraryVersion: null, planVersion: 1, adjustments: [], moves: [], status: 'active', createdAt: now, updatedAt: now }
}
async function seed(page: Page) {
  await page.evaluate((b) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, weekBlock())
}

const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' }

test.describe('Kalender-Abo: Plankalender', () => {
  test('ohne Konto (Demo): Abschnitt sichtbar, Knopf aus mit Erklärung; die Titelwahl bleibt auf dem Gerät', async ({ page }) => {
    await openDemo(page)
    await seed(page)
    await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    const panel = page.getByTestId('cal-feed')
    await expect(panel).toBeVisible()
    await expect(panel).toContainText('Kalender abonnieren')
    await expect(panel).toContainText('Wer die Adresse kennt, sieht deine Termine')
    await expect(page.getByTestId('cal-feed-need-account')).toBeVisible()
    await expect(page.getByTestId('cal-feed-enable')).toBeDisabled()
    await expect(page.getByTestId('cal-feed-titles-neutral')).toHaveAttribute('aria-checked', 'true')
    await page.getByTestId('cal-feed-titles-named').click()
    await expect(page.getByTestId('cal-feed-titles-named')).toHaveAttribute('aria-checked', 'true')
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.calendarFeed.v1') as string))).toEqual({ titles: 'named', active: null })
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(over).toBeLessThanOrEqual(0)
  })

  test('mit Konto: einschalten schickt nur den Hash und einen neutralen Text; Adresse, erneuern, beenden', async ({ page }) => {
    const calls: { method: string; url: string; body: string | null }[] = []
    await page.route('**/*.supabase.co/**', async (route) => {
      const req = route.request()
      const url = req.url()
      const json = (status: number, b: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) })
      if (url.includes('/auth/v1/user')) return json(200, USER)
      if (url.includes('/rest/v1/calendar_feeds')) {
        calls.push({ method: req.method(), url, body: req.postData() })
        if (req.method() === 'GET') return json(200, [])
        if (req.method() === 'POST') return route.fulfill({ status: 201, body: '' })
        if (req.method() === 'PATCH') return json(200, [{ user_id: USER.id }])
        if (req.method() === 'DELETE') return route.fulfill({ status: 204, body: '' })
      }
      return json(200, [])
    })
    await openGuest(page)
    await seed(page)
    await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('cal-feed-need-account')).toHaveCount(0)
    const enable = page.getByTestId('cal-feed-enable')
    await expect(enable).toBeEnabled()
    await enable.click()
    await expect(page.getByTestId('cal-feed-active')).toBeVisible()

    const url = await page.getByTestId('cal-feed-url').inputValue()
    const token = /[?&]t=([A-Za-z0-9_-]{43})$/.exec(url)?.[1] as string
    expect(url).toMatch(/^https:\/\/[a-z0-9][a-z0-9-]*\.supabase\.co\/functions\/v1\/calendar-feed\?t=/)
    expect(token).toHaveLength(43)
    await expect(page.getByTestId('cal-feed-open')).toHaveAttribute('href', url.replace('https://', 'webcal://'))

    const post = calls.find((c) => c.method === 'POST')
    expect(post).toBeTruthy()
    const body = JSON.parse(post!.body as string) as { user_id: string; token_hash: string; ics: string }
    expect(body.user_id).toBe(USER.id)
    expect(body.token_hash).toBe(sha(token))
    expect(post!.body).not.toContain(token)
    expect(body.ics.startsWith('BEGIN:VCALENDAR')).toBe(true)
    expect(SUMMARY_LINES(body.ics).length).toBeGreaterThan(0)
    expect(SUMMARY_LINES(body.ics).every((l) => l === 'SUMMARY:Training')).toBe(true)
    expect(body.ics).not.toMatch(/Kniebeuge|Knie zwickt/)
    const local = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.calendarFeed.v1') as string))
    expect(local.active).toEqual(expect.objectContaining({ userId: USER.id, token }))

    // Adresse erneuern: neuer Schlüssel, neuer Hash.
    await page.getByTestId('cal-feed-renew').click()
    await expect(page.getByTestId('cal-feed-confirm-renew')).toBeVisible()
    await page.getByTestId('cal-feed-confirm-yes').click()
    await expect.poll(() => calls.filter((c) => c.method === 'POST').length).toBe(2)
    await expect(page.getByTestId('cal-feed-url')).not.toHaveValue(url)
    const url2 = await page.getByTestId('cal-feed-url').inputValue()
    const token2 = /[?&]t=([A-Za-z0-9_-]{43})$/.exec(url2)?.[1] as string
    expect(JSON.parse(calls.filter((c) => c.method === 'POST')[1].body as string).token_hash).toBe(sha(token2))

    // Titel mit Namen: wird übertragen (nach der Drosselung), nicht sofort ein zweiter Schlüssel.
    await page.getByTestId('cal-feed-titles-named').click()
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.calendarFeed.v1') as string).titles)).toBe('named')

    // Abo beenden: Zeile gelöscht, Schlüssel vergessen.
    await page.getByTestId('cal-feed-stop').click()
    await page.getByTestId('cal-feed-confirm-yes').click()
    await expect(page.getByTestId('cal-feed-enable')).toBeVisible()
    expect(calls.some((c) => c.method === 'DELETE')).toBe(true)
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.calendarFeed.v1') as string).active)).toBeNull()
  })

  test('mit Konto: Abo besteht auf dem Server, Adresse hier unbekannt → Hinweis und «Adresse erneuern»', async ({ page }) => {
    await page.route('**/*.supabase.co/**', async (route) => {
      const url = route.request().url()
      const json = (b: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) })
      if (url.includes('/auth/v1/user')) return json(USER)
      if (url.includes('/rest/v1/calendar_feeds')) return json([{ updated_at: '2026-10-28T09:00:00Z', last_fetch_at: null }])
      return json([])
    })
    await openGuest(page)
    await seed(page)
    await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('cal-feed-lost')).toBeVisible()
    await expect(page.getByTestId('cal-feed-renew')).toBeEnabled()
    await expect(page.getByTestId('cal-feed-url')).toHaveCount(0)
  })
})
