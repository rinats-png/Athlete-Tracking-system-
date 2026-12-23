import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { expect, test, type Browser, type BrowserContext, type Page, type Route } from '@playwright/test'
import { filledStore } from './syncServer'

/**
 * Fremdprüfung Tagesregel (`cloud/p0-a2` 34e9f059, zuerst 72afc76f): die heutige App OHNE Listen am ECHTEN lokalen Stapel, auf dem die Migration
 * 20261223100000 schon eingespielt ist. So stünde es in der Zeit zwischen Migration und neuer App.
 * STAPEL=<ordner mit zugang.env> KYDON_DIST=<Bau aus scripts/cloud/bau.sh>. OHNE_AUSLOESER=1 schaltet den Auslöser ab (Gegenlauf).
 */
const S = process.env.STAPEL ?? ''
const da = S !== '' && existsSync(`${S}/zugang.env`)
test.skip(!da, 'nur mit lokalem Stapel (STAPEL)')
test.beforeEach(() => { test.setTimeout(150_000) })
const env = da ? Object.fromEntries(readFileSync(`${S}/zugang.env`, 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2))) : {}
const API = env.API_URL ?? 'http://127.0.0.1:54321'
const KEY = env.ANON_KEY ?? ''
const PLATZHALTER = 'kydon-pruefung-platzhalter.supabase.co'
if (!/^http:\/\/127\.0\.0\.1:/.test(API)) throw new Error('nur lokal')

const sql = (q: string) => execFileSync('docker', ['exec', '-i', 'supabase_db_projekt', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qAtX', '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: q }).trim()
type Konto = { id: string; session: { access_token: string } }
async function konto(): Promise<Konto> {
  const r = await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email: `l.${crypto.randomUUID().slice(0, 12)}@pruef.test`, password: 'Pruef-12345678', data: { role: 'athlete', display_name: 'P' } }) })
  const session = await r.json()
  return { id: session.user.id, session }
}
test.beforeAll(() => { if (da) sql(`alter table public.athlete_series ${process.env.OHNE_AUSLOESER === '1' ? 'disable' : 'enable'} trigger athlete_series_tagesregel`) })
test.afterAll(() => { if (da) sql('alter table public.athlete_series enable trigger athlete_series_tagesregel') })
const TAG = '2026-12-01'
const AT = `${TAG}T08:00:00.000Z`
const mitTag = (anders: object = {}) => {
  const store = filledStore()
  store.athletes[0].diary = [{ id: 'd1', day: TAG, weightKg: 80, sleepHours: 7.25, sleepQuality: null, energy: null, stress: 4, soreness: null, steps: null, adherence: null, note: '', sessions: [], createdAt: AT, updatedAt: AT, ...anders }] as never
  return store
}
async function geraet(browser: Browser, k: Konto, anders: object = {}): Promise<{ page: Page; context: BrowserContext; netz: { aus: boolean; ms: number } }> {
  const context = await browser.newContext()
  const netz = { aus: false, ms: 0 }
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }
  // Die App nimmt nur https an: ihr Platzhalter geht hier an den lokalen Stapel, alles andere bleibt draussen.
  await context.route((u) => u.hostname !== '127.0.0.1', async (r: Route) => {
    const u = new URL(r.request().url())
    if (u.hostname !== PLATZHALTER || netz.aus) return r.abort()
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors })
    if (netz.ms) await new Promise((w) => setTimeout(w, netz.ms))
    const headers: Record<string, string> = { ...r.request().headers(), apikey: KEY }
    delete headers.host
    if (headers.authorization === 'Bearer platzhalter') headers.authorization = `Bearer ${KEY}`
    try {
      const a = await fetch(`${API}${u.pathname}${u.search}`, { method: r.request().method(), headers, body: r.request().postData() ?? undefined })
      const h = Object.fromEntries([...a.headers].filter(([k]) => !/^(content-encoding|content-length|transfer-encoding|access-control)/.test(k)))
      await r.fulfill({ status: a.status, headers: { ...h, ...cors }, body: a.status === 204 ? undefined : Buffer.from(await a.arrayBuffer()) })
    } catch {
      await r.abort().catch(() => {})
    }
  })
  await context.addInitScript(({ store, session }) => {
    if (sessionStorage.getItem('geraet') || localStorage.getItem('pruef.geraet')) return
    sessionStorage.setItem('geraet', '1')
    localStorage.setItem('pruef.geraet', '1')
    const w = (key: string, v: unknown) => localStorage.setItem(key, typeof v === 'string' ? v : JSON.stringify(v))
    w('kydon.theme', 'dark'); w('kydon.locale', 'de'); w('kydon.intro', 'off'); w('kydon.whatsnew.seen', '9999-12-31'); w('kydon.mode', 'own')
    w('kydon.analytics.consent.v1', { state: 'denied', at: '2026-01-01T00:00:00.000Z' })
    w('kydon.account.v1', { name: 'P', email: session.user.email, role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null })
    w('kydon.auth', session)
    if (store) w('kydon.data.v1', store)
  }, { store: mitTag(anders), session: k.session as unknown as { user: { email: string } } })
  return { context, netz, page: await context.newPage() }
}
const zuletzt = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{}').lastSyncedAt ?? null)
async function abgleich(page: Page) {
  const vor = page.url() === 'about:blank' ? null : await zuletzt(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect.poll(async () => { const at = await zuletzt(page); return at != null && at !== vor }, { timeout: 30_000 }).toBe(true)
}
const willigtEin = (k: Konto) => sql(`insert into public.sensitive_consents(user_id, version, age_confirmed) values ('${k.id}','2026-10-13',true)`)
const widerruft = (k: Konto) => sql(`update public.sensitive_consents set withdrawn_at=now() where user_id='${k.id}'`)
const zeilen = (k: Konto) => sql(`select coalesce(string_agg((deleted_at is null)||' '||payload::text, e'\n'), '') from public.athlete_series where owner_id='${k.id}' and kind='diary'`)
const geraeumt = (k: Konto) => sql(`select cleared_withdrawal is not null from public.sensitive_consents where user_id='${k.id}'`)
const log = (...x: unknown[]) => console.log(`  [${test.info().title.slice(0, 3)}]`, ...x)

test('TR1 Widerruf: die heutige App räumt, und Schlaf und Stress stehen danach nicht mehr im Konto', async ({ browser }) => {
  const k = await konto()
  willigtEin(k)
  const a = await geraet(browser, k)
  await abgleich(a.page)
  log('mit Einwilligung:', zeilen(k))
  expect(zeilen(k), 'Ausgangslage').toContain('7.25')
  widerruft(k)
  await abgleich(a.page)
  await abgleich(a.page)
  log('nach dem Widerruf:', zeilen(k), '| als geräumt vermerkt:', geraeumt(k))
  expect(zeilen(k)).not.toContain('7.25')
  expect(zeilen(k)).not.toMatch(/"stress": ?4|"v": ?4/)
})

/** Zwei Geräte legen denselben Tag unter eigener Kennung an, bevor sie voneinander wissen: der Alltag am ersten Tag mit zwei Geräten. */
test('TR2 derselbe Tag auf zwei Geräten: am Ende eine Zeile, beide Angaben da, und der Abgleich kommt zur Ruhe', async ({ browser }) => {
  const k = await konto()
  const a = await geraet(browser, k)
  const b = await geraet(browser, k, { id: 'd2', weightKg: null, steps: 9000 })
  await abgleich(a.page)
  for (const g of [b, a, b, a, b]) await abgleich(g.page)
  const schreiben: string[] = []
  for (const g of [a, b]) g.page.on('request', (r) => { if (/push_series|athlete_(series|documents)/.test(r.url()) && !['GET', 'OPTIONS'].includes(r.method())) schreiben.push(`${r.method()} ${new URL(r.url()).pathname}`) })
  for (const g of [a, b, a, b]) await abgleich(g.page)
  const tage = await Promise.all([a, b].map((g) => g.page.evaluate(() => JSON.stringify((JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].diary as { day: string; weightKg: number; steps: number }[]).map((e) => [e.day, e.weightKg, e.steps])))))
  const lebend = zeilen(k).split('\n').filter((z) => z.startsWith('true')).length
  log('lebende Zeilen:', lebend, '| Geräte:', tage, '| schreibt weiter:', schreiben)
  log(zeilen(k))
  expect(tage).toEqual(Array(2).fill(JSON.stringify([[TAG, 80, 9000]])))
  expect(lebend).toBe(1)
  expect(schreiben).toEqual([])
})

test('TR3 im Konto stehen schon zwei Zeilen desselben Tages (zugleich gesendet): die heutige App legt sie zusammen und kommt zur Ruhe', async ({ browser }) => {
  const k = await konto()
  const a = await geraet(browser, k)
  await abgleich(a.page)
  sql(`insert into public.athlete_series(owner_id, athlete_id, kind, entry_id, day, payload, device_id, schema_version)
    select owner_id, athlete_id, kind, 'd2', day, (payload - 'felder' - 'alt') || '{"id":"d2","weightKg":null,"steps":9000}', 'anderes', schema_version from public.athlete_series where owner_id='${k.id}' and entry_id='d1'`)
  for (let i = 0; i < 3; i++) await abgleich(a.page)
  const vorher = sql(`select max(revision) from public.athlete_series where owner_id='${k.id}'`)
  for (let i = 0; i < 3; i++) await abgleich(a.page)
  const nachher = sql(`select max(revision) from public.athlete_series where owner_id='${k.id}'`)
  const lebend = zeilen(k).split('\n').filter((z) => z.startsWith('true')).length
  const tage = await a.page.evaluate(() => JSON.stringify((JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].diary as { id: string; weightKg: number; steps: number }[]).map((e) => [e.id, e.weightKg, e.steps])))
  const fragen = await a.page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{}').conflicts ?? []).length)
  log('lebende Zeilen', lebend, '| Gerät', tage, '| Fragen', fragen, '| Revision nach drei weiteren Läufen', vorher, '→', nachher)
  log(zeilen(k))
  expect(nachher, 'nach der Ruhe schreibt niemand mehr').toBe(vorher)
  expect([lebend, JSON.parse(tage).length, fragen]).toEqual([1, 1, 0])
  expect(tage).toContain('80,9000')
})

/** Wie die Eingabe in der App: Kennt sie Listen, steht die Änderung auch dort (`trackDays`). */
async function gewicht(page: Page, kg: number) {
  const vor = JSON.parse(await page.evaluate(() => localStorage.getItem('kydon.data.v1')!))
  const nach = structuredClone(vor)
  Object.assign(nach.athletes[0].diary.find((x: { day: string }) => x.day === TAG), { weightKg: kg, updatedAt: new Date().toISOString() })
  const pfad = '../src/domain/trackDays'
  const neu = 'tage' in vor.athletes[0] ? (await import(pfad)).trackDays(vor, nach, () => crypto.randomUUID()) : nach
  await page.evaluate((d) => localStorage.setItem('kydon.data.v1', d), JSON.stringify(neu))
}

test('TR4 nach dem Räumen trägt jemand mit eigener Einwilligung Schlaf ein: Der Inhaber ändert danach das Gewicht, und der Schlaf bleibt', async ({ browser }) => {
  const k = await konto()
  willigtEin(k)
  const a = await geraet(browser, k)
  await abgleich(a.page)
  widerruft(k)
  for (let i = 0; i < 2; i++) await abgleich(a.page)
  expect(geraeumt(k)).toBe('t')
  expect(zeilen(k)).not.toContain('7.25')
  sql(`update public.athlete_series set device_id='trainer', payload=(payload - 'felder' - 'alt') || '{"sleepHours":8.5}' where owner_id='${k.id}' and kind='diary'`)
  await abgleich(a.page)
  await gewicht(a.page, 82)
  for (let i = 0; i < 2; i++) await abgleich(a.page)
  log(zeilen(k))
  expect(zeilen(k)).toContain('"weightKg": 82')
  expect(zeilen(k)).toContain('"sleepHours": 8.5')
  expect(zeilen(k)).not.toContain('7.25')
})

test('TR5 Widerruf, während in den Listen zwei Schlafwerte stehen: danach steht keiner mehr im Konto, auch nicht in den Listen', async ({ browser }) => {
  const k = await konto()
  willigtEin(k)
  const a = await geraet(browser, k)
  await abgleich(a.page)
  // Ein anderes Gerät mit alter App schreibt einen zweiten Wert daneben.
  sql(`update public.athlete_series set device_id='anderes', payload=(payload - 'felder' - 'alt') || '{"sleepHours":6.125}' where owner_id='${k.id}' and kind='diary'`)
  log('vorher', zeilen(k))
  widerruft(k)
  for (let i = 0; i < 3; i++) await abgleich(a.page)
  log('nachher', zeilen(k), geraeumt(k))
  expect(geraeumt(k)).toBe('t')
  expect(zeilen(k)).not.toMatch(/7\.25|6\.125/)
})

test('TR6 Schlaf steht nur noch in den Listen: Der Widerruf räumt ihn mit dem Vermerk', async ({ browser }) => {
  const k = await konto()
  willigtEin(k)
  const a = await geraet(browser, k)
  await abgleich(a.page)
  sql(`update public.athlete_series set device_id='anderes', payload=(payload - 'felder' - 'alt') || '{"sleepHours":null,"stress":null}' where owner_id='${k.id}' and kind='diary'`)
  const vorher = zeilen(k)
  log('vorher', vorher)
  await abgleich(a.page)
  widerruft(k)
  for (let i = 0; i < 3; i++) await abgleich(a.page)
  log('nachher', zeilen(k), geraeumt(k))
  expect(vorher, 'Ausgangslage: nur noch in den Listen').toContain('7.25')
  expect(zeilen(k)).not.toContain('7.25')
})
