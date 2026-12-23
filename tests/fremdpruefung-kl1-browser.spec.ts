/*
 * Fremdprüfung KL-1: App und Server zusammen, echter lokaler Stapel, zwei Geräte und zwei Fenster.
 * Bau mit VITE_SUPABASE_URL=https://pruef.supabase.co und dem lokalen öffentlichen Schlüssel; die Adresse wird hier auf den Stapel umgelenkt.
 *   STAPEL=<ordner mit zugang.env> npx playwright test tests/fremdpruefung-kl1-browser.spec.ts --project=phone --trace off
 * Ohne STAPEL wird übersprungen. Zahlungsanbieter: scripts/fremdpruefung/kl1-anbieter.mjs.
 */
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { openDemo } from './helpers'

test.skip(!process.env.STAPEL, 'braucht den lokalen Stapel')
const zugang = process.env.STAPEL ? Object.fromEntries(readFileSync(`${process.env.STAPEL}/zugang.env`, 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2))) : {}
const API: string = zugang.API_URL, KEY: string = zugang.ANON_KEY
const sql = (q: string) => execFileSync('docker', ['exec', '-i', 'supabase_db_projekt', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qAtX'], { encoding: 'utf8', input: `set client_min_messages=warning; ${q}` }).trim()
type Sitzung = { user: { id: string } } & Record<string, unknown>
const zeilen = (id: string) => sql(`select (select count(*) from athlete_documents where owner_id='${id}')||' Dokumente, '||(select count(*) from athlete_series where owner_id='${id}')||' Reihen, '||(select count(*) from auth.users where id='${id}')||' Konto'`)

const login = async (email: string, neu: boolean): Promise<Sitzung> => {
  const r = await fetch(`${API}/auth/v1/${neu ? 'signup' : 'token?grant_type=password'}`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'Pruef-12345678', data: { role: 'athlete', display_name: 'P' } }) })
  return r.json()
}
const adresse = () => `b.${crypto.randomUUID().slice(0, 12)}@pruef.test`
/** Lenkt auf den Stapel um; `weg` verschluckt Antworten, `halt` hält Anfragen an. */
async function netz(c: BrowserContext, o: { weg?: () => boolean; halt?: (m: string, pfad: string) => Promise<void>; log?: string[] } = {}) {
  await c.route('https://pruef.supabase.co/**', async (route) => {
    const q = route.request(), pfad = q.url().replace('https://pruef.supabase.co', ''), kopf = { ...q.headers(), origin: 'https://kydon.app' }
    if (q.method() !== 'OPTIONS' && q.method() !== 'GET') o.log?.push(`${q.method()} ${pfad.split('?')[0]}`)
    if (q.method() !== 'OPTIONS') await o.halt?.(q.method(), pfad)
    const a = await fetch(API + pfad, { method: q.method(), headers: kopf, body: q.method() === 'GET' || q.method() === 'HEAD' ? undefined : (q.postDataBuffer() ?? undefined) as BodyInit | undefined }).catch(() => null)
    if (!a || (pfad.includes('delete-account') && o.weg?.())) return route.abort().catch(() => {})
    const h: Record<string, string> = {}
    a.headers.forEach((v, k) => { if (!/^(content-encoding|content-length|transfer-encoding|access-control)/.test(k)) h[k] = v })
    await route.fulfill({ status: a.status, headers: { ...h, 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }, body: [204, 304].includes(a.status) ? undefined : Buffer.from(await a.arrayBuffer()) }).catch(() => {})
  })
}
async function geraet(c: BrowserContext, s: Sitzung): Promise<Page> {
  const p = await c.newPage()
  await openDemo(p)
  await p.evaluate((x) => { localStorage.setItem('kydon.auth', JSON.stringify(x)); localStorage.setItem('kydon.sync.enabled', 'on') }, s)
  await p.goto('/profil', { waitUntil: 'domcontentloaded' })
  return p
}
const abgleich = (p: Page) => p.getByRole('button', { name: 'Jetzt abgleichen' }).click()
const loesche = async (p: Page) => { await p.getByTestId('delete-account').click(); await p.getByTestId('delete-account-confirm').click() }
const hoch = (id: string) => expect.poll(() => zeilen(id), { timeout: 20_000 }).not.toMatch(/^0 /)
const bestand = (p: Page) => p.evaluate(() => Object.keys(localStorage).filter((k) => /^kydon\./.test(k)).sort())
const spreng = (id: string, an: boolean) => sql(an ? `create or replace function public.nein_${id.slice(0, 8)}() returns trigger language plpgsql as $$ begin if old.id='${id}' then raise exception 'nachgestellt'; end if; return old; end $$; create trigger nein_${id.slice(0, 8)} before delete on auth.users for each row execute function public.nein_${id.slice(0, 8)}()` : `drop trigger if exists nein_${id.slice(0, 8)} on auth.users; drop function if exists public.nein_${id.slice(0, 8)}()`)

test('B1 zweites Gerät gleicht nach vollständiger Löschung ab: nichts kommt zurück, und es erfährt den Grund', async ({ browser }) => {
  const mail = adresse(), a = await login(mail, true), b = await login(mail, false), log: string[] = []
  const ca = await browser.newContext(), cb = await browser.newContext(); await netz(ca); await netz(cb, { log })
  const pa = await geraet(ca, a); await abgleich(pa); await hoch(a.user.id)
  const pb = await geraet(cb, b); await abgleich(pb); await pb.waitForTimeout(2500)
  await loesche(pa); await pa.waitForURL('**/'); await expect.poll(() => zeilen(a.user.id)).toBe('0 Dokumente, 0 Reihen, 0 Konto')
  expect(await bestand(pa)).not.toContain('kydon.auth')
  log.length = 0; await abgleich(pb)
  await expect(pb.getByText(/Dieses Konto ist gelöscht oder/)).toBeVisible({ timeout: 10_000 })
  console.log('B1 Schreibversuche Gerät B:', JSON.stringify(log)); expect(log.filter((l) => /rest\/v1\/(athlete|push|shared|health)/.test(l))).toEqual([])
  // Die Meldung rät, die Löschung abzuschliessen: geht das hier?
  await loesche(pb); await pb.waitForTimeout(3000)
  console.log('B1 Gerät B nach erneutem Löschen:', pb.url(), await pb.getByRole('alert').allInnerTexts())
  await ca.close(); await cb.close()
})

test('B2 halber Abbruch: zweites Gerät schreibt nichts, zweiter Anlauf räumt alles', async ({ browser }) => {
  const mail = adresse(), a = await login(mail, true), b = await login(mail, false), log: string[] = []
  const ca = await browser.newContext(), cb = await browser.newContext(); await netz(ca); await netz(cb, { log })
  const pa = await geraet(ca, a); await abgleich(pa); await hoch(a.user.id)
  const pb = await geraet(cb, b); await pb.waitForTimeout(2500)
  spreng(a.user.id, true)
  try {
    await loesche(pa); await expect(pa.getByRole('alertdialog').getByRole('alert')).toContainText('das Anmeldekonto noch nicht', { timeout: 20_000 })
    log.length = 0; await abgleich(pb); await expect(pb.getByText(/Dieses Konto ist gelöscht oder/)).toBeVisible({ timeout: 10_000 }); await abgleich(pa); await pa.waitForTimeout(2000)
    // Ein Neuladen stösst den Abgleich von selbst an.
    await pb.reload(); await pb.waitForTimeout(5000)
    console.log('B2 Schreibversuche Gerät B:', JSON.stringify(log)); expect(zeilen(a.user.id)).toBe('0 Dokumente, 0 Reihen, 1 Konto')
  } finally { spreng(a.user.id, false) }
  if (!(await pa.getByTestId('delete-account-confirm').isVisible())) await pa.getByTestId('delete-account').click()
  await pa.getByTestId('delete-account-confirm').click(); await pa.waitForURL('**/'); expect(zeilen(a.user.id)).toBe('0 Dokumente, 0 Reihen, 0 Konto')
  await ca.close(); await cb.close()
})

test('B3 Antwort verloren: erledigt erkannt, Gerät geräumt', async ({ browser }) => {
  const a = await login(adresse(), true), c = await browser.newContext(); await netz(c, { weg: () => true })
  const p = await geraet(c, a); await abgleich(p); await hoch(a.user.id)
  await loesche(p); await p.waitForURL('**/', { timeout: 15_000 }); expect(zeilen(a.user.id)).toBe('0 Dokumente, 0 Reihen, 0 Konto'); expect(await bestand(p)).not.toContain('kydon.auth')
  await c.close()
})

test('B4 zwei Fenster desselben Browsers: das zweite holt den Bestand nicht zurück', async ({ browser }) => {
  const a = await login(adresse(), true), c = await browser.newContext(); await netz(c)
  const p = await geraet(c, a); await abgleich(p); await hoch(a.user.id)
  const q = await c.newPage(); await q.goto('/profil', { waitUntil: 'domcontentloaded' }); await q.getByTestId('delete-account').waitFor()
  await loesche(p); await p.waitForURL('**/'); await p.waitForTimeout(500)
  console.log('B4 nach dem Räumen:', JSON.stringify(await bestand(p)))
  console.log('B4 zweites Fenster:', q.url(), '| Löschknopf', await q.getByTestId('delete-account').count(), '|', (await q.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 300))
  // Weiterarbeiten im zweiten Fenster, ohne neu zu laden: Seite wechseln, dann eine Einstellung ändern.
  const name = q.getByLabel('Vorname').first(); await name.fill('Zurueck', { timeout: 4000 }).then(() => name.press('Tab')).catch((e) => console.log('B4 Feld nicht mehr da:', String(e).slice(0, 80))); await q.waitForTimeout(1500)
  const speicher = () => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => /^kydon\./.test(k)).map((k) => [k, localStorage.getItem(k)!.length])))
  console.log('B4 Speicher nach dem Weiterarbeiten:', JSON.stringify(await speicher()), '| zweites Fenster:', q.url(), (await q.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 200))
  await q.close({ runBeforeUnload: true }); await p.waitForTimeout(1500)
  const danach = await speicher(); console.log('B4 Speicher nach dem Schliessen:', JSON.stringify(danach))
  await p.goto('/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2000)
  const zurueck = await p.evaluate(() => localStorage.getItem('kydon.data.v1')?.includes('Zurueck') ?? false)
  console.log('B4 erstes Fenster neu geladen:', (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 200)); await c.close()
  expect(zurueck, 'gelöschter Bestand liegt wieder auf dem Gerät').toBe(false)
})

test('B5 Schreiben des Abgleichs hängt, während im selben Fenster gelöscht wird; danach halber Abbruch', async ({ browser }) => {
  const a = await login(adresse(), true), c = await browser.newContext(); let frei: () => void = () => {}, haengt = false; const tor = new Promise<void>((r) => (frei = r))
  await netz(c, { halt: async (m, pfad) => { if (m === 'POST' && pfad.startsWith('/rest/v1/athlete_documents')) { haengt = true; await tor } } })
  const p = await geraet(c, a); await abgleich(p); await expect.poll(() => haengt, { timeout: 15_000 }).toBe(true)
  spreng(a.user.id, true)
  try { await loesche(p); await expect(p.getByRole('alertdialog').getByRole('alert')).toBeVisible({ timeout: 20_000 }); frei(); await p.waitForTimeout(4000); console.log('B5 nach der Löschung am Server:', zeilen(a.user.id)); expect(zeilen(a.user.id)).toBe('0 Dokumente, 0 Reihen, 1 Konto') } finally { spreng(a.user.id, false); frei(); await c.close() }
})

test('B6 zweites Fenster tippt ununterbrochen, während das erste löscht', async ({ browser }) => {
  const a = await login(adresse(), true), c = await browser.newContext(); await netz(c)
  const p = await geraet(c, a); await abgleich(p); await hoch(a.user.id)
  const q = await c.newPage(); await q.goto('/profil', { waitUntil: 'domcontentloaded' }); const feld = q.getByLabel('Vorname').first(); await feld.waitFor()
  await q.evaluate(() => { let i = 0; const f = [...document.querySelectorAll('input')].find((x) => x.labels?.[0]?.textContent?.includes('Vorname'))!; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; setInterval(() => { f.focus(); set.call(f, 'Zurueck' + i++); f.dispatchEvent(new Event('input', { bubbles: true })); f.blur() }, 5) })
  await q.waitForTimeout(500); await loesche(p); await p.waitForURL('**/'); await p.waitForTimeout(2500)
  const rest = await p.evaluate(async () => ({ schluessel: Object.keys(localStorage).filter((k) => /^kydon\.(data|auth|mode)/.test(k)), zurueck: localStorage.getItem('kydon.data.v1')?.includes('Zurueck') ?? false }))
  console.log('B6', JSON.stringify(rest), '| zweites Fenster', q.url()); await c.close(); expect(rest.zurueck).toBe(false)
})

test('B7 «Alles zurücksetzen» im ersten Fenster: das zweite beginnt neu und holt nichts aus der Zweitschrift', async ({ browser }) => {
  const c = await browser.newContext(); await netz(c); const p = await c.newPage(); await openDemo(p)
  // Eigener Bestand statt Demo, damit die Zweitschrift mitläuft.
  await p.evaluate(() => localStorage.setItem('kydon.mode', 'guest')); await p.goto('/profil', { waitUntil: 'domcontentloaded' })
  const name = p.getByLabel('Vorname').first(); await name.fill('Altbestand'); await name.press('Tab'); await p.waitForTimeout(1000)
  const q = await c.newPage(); await q.goto('/profil', { waitUntil: 'domcontentloaded' }); await q.getByLabel('Vorname').first().waitFor()
  await p.getByRole('button', { name: 'Alle Daten löschen' }).click()
  await p.getByRole('button', { name: 'Ja, löschen' }).click()
  await q.waitForTimeout(3000); const text = await p.evaluate(() => localStorage.getItem('kydon.data.v1') ?? '')
  console.log('B7 zweites Fenster', q.url(), '| Altbestand im Speicher:', text.includes('Altbestand'), '| Länge', text.length); await c.close(); expect(text.includes('Altbestand')).toBe(false)
})
