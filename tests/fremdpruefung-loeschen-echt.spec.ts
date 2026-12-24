import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { expect, test, type Browser, type BrowserContext, type Page, type Route } from '@playwright/test'
import { filledStore } from './syncServer'

/**
 * Fremdprüfung Löschschutz (`cloud/b-loeschschutz-app` 90ed4b3d) am ECHTEN lokalen Stapel, zwei Geräte. Migration B ist
 * `docs/sync/entwurf-migration.sql` von `cloud/s-architektur`; mit OHNE_B=1 laufen dieselben Fälle ohne sie.
 * STAPEL=<ordner mit zugang.env> KYDON_DIST=<Bau aus scripts/cloud/bau.sh>. Ohne STAPEL wird übersprungen.
 */
const S = process.env.STAPEL ?? ''
const da = S !== '' && existsSync(`${S}/zugang.env`)
test.skip(!da, 'nur mit lokalem Stapel (STAPEL)')
test.beforeEach(() => { test.setTimeout(150_000) })
const env = da ? Object.fromEntries(readFileSync(`${S}/zugang.env`, 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2))) : {}
const API = env.API_URL ?? 'http://127.0.0.1:54321'
const KEY = env.ANON_KEY ?? ''
const PLATZHALTER = 'kydon-pruefung-platzhalter.supabase.co'
const B = process.env.OHNE_B !== '1'
if (!/^http:\/\/127\.0\.0\.1:/.test(API)) throw new Error('nur lokal')

const sql = (q: string) => execFileSync('docker', ['exec', '-i', 'supabase_db_projekt', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qAtX', '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: q }).trim()
type Konto = { id: string; session: { access_token: string } }
async function konto(): Promise<Konto> {
  const r = await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email: `l.${crypto.randomUUID().slice(0, 12)}@pruef.test`, password: 'Pruef-12345678', data: { role: 'athlete', display_name: 'P' } }) })
  const session = await r.json()
  return { id: session.user.id, session }
}
/** Das Anmeldekonto lässt sich nicht löschen (`auth_delete_failed`), solange die Kennung hier steht. */
const sperre = (k: Konto, an: boolean) => sql(an ? `insert into public.pruef_sperre values ('${k.id}') on conflict do nothing` : `delete from public.pruef_sperre where id='${k.id}'`)
test.beforeAll(() => {
  if (da) sql(`select pg_advisory_lock(77); create table if not exists public.pruef_sperre(id uuid primary key); alter table public.pruef_sperre enable row level security;
    create or replace function public.pruef_sperre() returns trigger language plpgsql security definer as $$ begin if exists(select 1 from public.pruef_sperre p where p.id=old.id) then raise exception 'Prüfsperre'; end if; return old; end $$;
    create or replace trigger pruef_sperre before delete on auth.users for each row execute function public.pruef_sperre();`)
})
/** Löschen, wie es das andere Gerät auslöst (dieselbe Edge Function). */
async function loesche(k: Konto) {
  // OHNE_FUNKTION=1 (Stapel ohne Edge Functions, nur mit OHNE_B=1): dieselben zwei Schritte unmittelbar in der Datenbank.
  if (process.env.OHNE_FUNKTION === '1') {
    sql(`select public.delete_account_data('${k.id}')`)
    try { sql(`delete from auth.users where id='${k.id}'`); return 'ganz' } catch { return 'halb' }
  }
  const r = await fetch(`${API}/functions/v1/delete-account`, { method: 'POST', headers: { apikey: KEY, authorization: `Bearer ${k.session.access_token}`, 'content-type': 'application/json' } })
  return `${r.status} ${(await r.text()).slice(0, 60)}`
}
const server = (k: Konto) => sql(`select (select count(*) from public.athlete_documents where owner_id='${k.id}' and deleted_at is null)||'/'||(select count(*) from public.athlete_series where owner_id='${k.id}' and deleted_at is null)`)
const vermerk = (k: Konto) => (B ? sql(`select coalesce((select (data_deleted_at is not null)||'/'||(resumed_at is not null) from public.account_deletions where user_id='${k.id}'),'keiner')`) : 'ohne B')

async function geraet(browser: Browser, k: Konto): Promise<{ page: Page; context: BrowserContext; netz: { aus: boolean; ms: number } }> {
  const context = await browser.newContext()
  const netz = { aus: false, ms: 0 }
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }
  // Die App nimmt nur https an: ihr Platzhalter geht hier an den lokalen Stapel, alles andere bleibt draussen.
  await context.route((u) => u.hostname !== '127.0.0.1', async (r: Route) => {
    const u = new URL(r.request().url())
    if (u.hostname !== PLATZHALTER || netz.aus) return r.abort()
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors })
    if (netz.ms) await new Promise((w) => setTimeout(w, netz.ms))
    const headers = { ...r.request().headers(), apikey: KEY }
    delete (headers as Record<string, string>).host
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
  }, { store: filledStore(), session: k.session as never })
  return { context, netz, page: await context.newPage() }
}
const stand = (page: Page) => page.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{"athletes":[]}').athletes as { results: unknown[]; workouts: unknown[] }[]
  return `${d.reduce((n, a) => n + a.results.length, 0)} Messungen, ${d.reduce((n, a) => n + a.workouts.length, 0)} Einheiten`
})
const VOLL = '1 Messungen, 2 Einheiten'
const zuletzt = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{}').lastSyncedAt ?? null)
async function abgleich(page: Page) {
  const vor = page.url() === 'about:blank' ? null : await zuletzt(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect.poll(async () => { const at = await zuletzt(page); return at != null && at !== vor }, { timeout: 30_000 }).toBe(true)
}
async function zwei(browser: Browser) {
  const k = await konto()
  const a = await geraet(browser, k)
  await abgleich(a.page)
  const b = await geraet(browser, k)
  await abgleich(b.page)
  expect(await stand(b.page)).toBe(VOLL)
  expect(server(k)).toBe('1/2')
  return { k, a, b }
}
/** Das nächste GET auf den Zähler anhalten: der Abgleich hat dann alles davor schon gelesen, auch den Zeitpunkt. */
async function anhalten(context: BrowserContext, was = '**/rest/v1/sync_revisions*', methode = 'GET', ab?: () => boolean) {
  let weiter = () => {}
  let da = () => {}
  const angekommen = new Promise<void>((r) => (da = r))
  const frei = new Promise<void>((r) => (weiter = r))
  let einmal = true
  await context.route(was, async (r) => {
    if (!einmal || r.request().method() !== methode || (ab && !ab())) return r.fallback()
    einmal = false
    da()
    await frei
    return r.fallback()
  })
  return { angekommen, weiter: () => weiter() }
}
const sagt = (page: Page) => page.evaluate(() => ['deletion-pending', 'delete-partial', 'delete-unclear'].map((i) => document.querySelector(`[data-testid="${i}"]`)?.textContent).filter(Boolean).join(' || ') || '(kein Hinweis)')
/** Wo auf dem Gerät steht die Messung noch? Schlüssel im Speicher und Datenbanken des Browsers. */
const sicherungen = (page: Page) => page.evaluate(async () => {
  const ls = Object.keys(localStorage).filter((k) => localStorage.getItem(k)!.includes('cooper_12min'))
  const idb: string[] = []
  for (const { name } of await indexedDB.databases()) {
    const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(name!); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
    for (const t of db.objectStoreNames) {
      const rows = await new Promise<unknown[]>((ok) => { const r = db.transaction(t).objectStore(t).getAll(); r.onsuccess = () => ok(r.result) })
      idb.push(`${name}/${t}:${rows.length}${JSON.stringify(rows).includes('cooper_12min') ? ' mit Messung' : ''} Felder ${rows.map((r) => Object.entries(r as object).map(([k, v]) => `${k}=${v instanceof Blob ? `Blob ${v.size}` : v instanceof ArrayBuffer ? `Puffer ${v.byteLength}` : String(v).slice(0, 40)}`).join(',')).join(';').slice(0, 400)}`)
    }
    db.close()
  }
  return JSON.stringify({ ls, idb, text: document.body.innerText.match(/[^\n]*(Sicherung|gelöscht)[^\n]*/g)?.slice(0, 4) ?? [] })
})
const log = (...x: unknown[]) => console.log(`  [${test.info().title.slice(0, 3)}]`, ...x)

for (const mal of [1, 2, 3]) {
  test(`E1 Abgleich von Gerät 2 läuft schon, dann halbe Löschung durch Gerät 1: Gerät 2 leert sich nicht (${mal})`, async ({ browser }) => {
    const { k, b } = await zwei(browser)
    sperre(k, true)
    const halt = await anhalten(b.context)
    await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await halt.angekommen
    log('Löschung:', await loesche(k), 'Server', server(k), 'Vermerk', vermerk(k))
    halt.weiter()
    await b.page.waitForTimeout(8_000)
    log('Gerät 2:', await stand(b.page), '|', await sagt(b.page))
    await b.page.reload({ waitUntil: 'domcontentloaded' })
    await b.page.waitForTimeout(6_000)
    log('Gerät 2 neu geladen:', await stand(b.page), '|', await sagt(b.page))
    log('Sicherungen auf Gerät 2:', await sicherungen(b.page))
    expect(await stand(b.page)).toBe(VOLL)
  })
}

test('E1k Kontrolle: derselbe Halt ohne Löschung', async ({ browser }) => {
  const { b } = await zwei(browser)
  const halt = await anhalten(b.context)
  await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await halt.angekommen
  halt.weiter()
  await b.page.waitForTimeout(6_000)
  expect(await stand(b.page)).toBe(VOLL)
})

test('E2 Abgleich von Gerät 2 läuft, dann vollständige Löschung: Gerät 2 behält, Server bleibt leer', async ({ browser }) => {
  const { k, b } = await zwei(browser)
  const halt = await anhalten(b.context)
  await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await halt.angekommen
  log('Löschung:', await loesche(k))
  halt.weiter()
  await b.page.waitForTimeout(8_000)
  log('Gerät 2:', await stand(b.page), 'Server', server(k))
  expect([await stand(b.page), server(k)]).toEqual([VOLL, '0/0'])
})

test('E3 Gerät 2 offline bei halber Löschung, Gerät 1 nutzt weiter: beide behalten, alles kommt zurück', async ({ browser }) => {
  test.skip(!B, 'braucht resume_account')
  const { k, a, b } = await zwei(browser)
  sperre(k, true)
  b.netz.aus = true; await b.context.setOffline(true)
  await a.page.evaluate((id) => {
    localStorage.setItem(`kydon.ai.consent.v1:${id}`, JSON.stringify({ state: 'granted', version: 1 }))
  }, k.id)
  await a.page.getByTestId('delete-account').click()
  await a.page.getByTestId('delete-account-confirm').click()
  await expect(a.page.getByTestId('deletion-pending')).toBeVisible({ timeout: 30_000 })
  log('Gerät 1 nach Löschung:', await stand(a.page), 'Server', server(k), 'Vermerk', vermerk(k), '|', await sagt(a.page))
  await expect(a.page.getByTestId('deletion-pending')).toContainText('sind gelöscht')
  await a.page.getByTestId('deletion-resume').click()
  await expect(a.page.getByTestId('deletion-pending')).toHaveCount(0, { timeout: 15_000 })
  await a.page.waitForTimeout(2_000)
  log('Gerät 1 weiter:', await sagt(a.page), 'Vermerk', vermerk(k))
  log('Gerät 1, ohne Neuladen noch sichtbar «Bitte lösche noch einmal»:', await a.page.getByText('Bitte lösche noch einmal').count(), '| im offenen Dialog:', await a.page.getByRole('alertdialog').getByText('Bitte lösche noch einmal').count())
  await a.page.reload({ waitUntil: 'domcontentloaded' })
  await expect(a.page.getByTestId('delete-account')).toBeVisible({ timeout: 20_000 })
  await a.page.waitForTimeout(3_000)
  log('Gerät 1 nach Neuladen, Zahl der Meldungen:', await a.page.getByText('Bitte lösche noch einmal').count(), '| Abgleich', await a.page.evaluate(() => localStorage.getItem('kydon.sync.enabled')))
  await expect(a.page.getByText('Bitte lösche noch einmal')).toHaveCount(0)
  b.netz.aus = false; await b.context.setOffline(false)
  await abgleich(b.page)
  await b.page.waitForTimeout(3_000)
  log('Gerät 2 wieder online:', await stand(b.page), 'Server', server(k), '|', await sagt(b.page))
  expect([await stand(a.page), await stand(b.page), server(k)]).toEqual([VOLL, VOLL, '1/2'])
  expect(sql(`select count(*) from public.accounts where id='${k.id}'`)).toBe('1')
})

test('E4 Gerät 2 kommt nach halber Löschung zurück und gleicht von Hand ab: der Hinweis sagt weiter «gelöscht»', async ({ browser }) => {
  test.skip(!B, 'braucht my_account_deletion')
  const { k, b } = await zwei(browser)
  sperre(k, true)
  await loesche(k)
  await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(b.page.getByTestId('deletion-pending')).toBeVisible({ timeout: 20_000 })
  const vorher = await sagt(b.page)
  await b.page.getByRole('button', { name: /Jetzt abgleichen|Abgleichen/ }).first().click()
  await b.page.waitForTimeout(4_000)
  await b.page.reload({ waitUntil: 'domcontentloaded' })
  await expect(b.page.getByTestId('deletion-pending')).toBeVisible({ timeout: 20_000 })
  log('vorher:', vorher); log('nachher:', await sagt(b.page)); log('Gerät 2:', await stand(b.page), 'Server', server(k))
  expect(await stand(b.page)).toBe(VOLL)
  await expect(b.page.getByTestId('deletion-pending')).toContainText('sind gelöscht')
})

test('E5 Gerät 2 offline bei vollständiger Löschung: behält alles, schreibt nichts', async ({ browser }) => {
  const { k, b } = await zwei(browser)
  b.netz.aus = true; await b.context.setOffline(true)
  log('Löschung:', await loesche(k))
  b.netz.aus = false; await b.context.setOffline(false)
  await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await b.page.waitForTimeout(8_000)
  log('Gerät 2:', await stand(b.page), 'Server', server(k))
  expect([await stand(b.page), server(k)]).toEqual([VOLL, '0/0'])
})

test('E6 halbe Löschung, Gerät 2 kommt danach zurück (ohne weiter nutzen): behält alles, Server bleibt leer', async ({ browser }) => {
  const { k, b } = await zwei(browser)
  b.netz.aus = true; await b.context.setOffline(true)
  sperre(k, true)
  await loesche(k)
  b.netz.aus = false; await b.context.setOffline(false)
  await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await b.page.waitForTimeout(8_000)
  log('Gerät 2:', await stand(b.page), 'Server', server(k), '|', await sagt(b.page))
  expect([await stand(b.page), server(k)]).toEqual([VOLL, '0/0'])
  sperre(k, false)
  log('zweiter Anlauf:', await loesche(k))
})

test('E7 nur EIN Gerät: sein Abgleich hängt über 10 s, es löscht trotzdem, das Anmeldekonto bleibt: es leert sich nicht', async ({ browser }) => {
  const k = await konto()
  const { page, context } = await geraet(browser, k)
  await abgleich(page)
  sperre(k, true)
  const halt = await anhalten(context)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await halt.angekommen
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
  await expect(page.getByTestId('deletion-pending')).toBeVisible({ timeout: 40_000 })
  log('nach Löschung:', await stand(page), 'Server', server(k), '|', await sagt(page))
  halt.weiter()
  await page.waitForTimeout(8_000)
  log('Abgleich fertig:', await stand(page), '| Abgleich', await page.evaluate(() => localStorage.getItem('kydon.sync.enabled')), '|', await sagt(page))
  log('Sicherungen:', await sicherungen(page))
  expect(await stand(page)).toBe(VOLL)
})

/** Kein Halt: nur 300 ms je Anfrage (Mobilfunk), die Löschung beginnt zu verschiedenen Zeiten nach dem Start von Gerät 2. */
for (const ms of [1000, 2800, 3000, 3200, 3400, 5000]) {
  test(`E8 ohne Halt, 300 ms je Anfrage, Löschung ${ms} ms nach Start von Gerät 2`, async ({ browser }) => {
    const { k, b } = await zwei(browser)
    sperre(k, true)
    b.netz.ms = 300
    await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await b.page.waitForTimeout(ms)
    const t = Date.now()
    await loesche(k)
    const dauer = Date.now() - t
    await b.page.waitForTimeout(10_000)
    log(`${ms} ms, Löschung dauerte ${dauer} ms:`, await stand(b.page))
    expect(await stand(b.page)).toBe(VOLL)
  })
}

test('E9 D1: der Lauf bricht gleich nach dem Löschen der Daten ab, kein Vermerk am Konto: Gerät 2 behält alles', async ({ browser }) => {
  const { k, b } = await zwei(browser)
  if (B) sql(`select public.begin_account_deletion('${k.id}')`)
  sql(`select public.delete_account_data('${k.id}')`)
  await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await b.page.waitForTimeout(8_000)
  log('vor «weiter nutzen»:', await stand(b.page), 'Server', server(k), '|', (await sagt(b.page)).slice(0, 110))
  if (B) {
    await b.page.getByTestId('deletion-resume').click()
    const t = Date.now()
    await expect.poll(() => server(k), { timeout: 45_000 }).toBe('1/2').catch(() => {})
    log(`danach (${Math.round((Date.now() - t) / 1000)} s):`, await stand(b.page), 'Server', server(k), 'Vermerk', vermerk(k), 'Abgleich', await b.page.evaluate(() => localStorage.getItem('kydon.sync.enabled')))
    expect(server(k)).toBe('1/2')
  }
  expect(await stand(b.page)).toBe(VOLL)
})

test('E10 Einwilligungen von vor der Löschung gelten nach «weiter nutzen» auf Gerät 2 nicht mehr', async ({ browser }) => {
  test.skip(!B, 'braucht resume_account')
  const { k, b } = await zwei(browser)
  sql(`insert into public.sensitive_consents(user_id, version, kind, age_confirmed) values ('${k.id}','2026-10-13','self',true) on conflict (user_id) do nothing`)
  await b.page.evaluate((id) => {
    localStorage.setItem(`kydon.ai.consent.v1:${id}`, JSON.stringify({ state: 'granted', version: 1 }))
  }, k.id)
  await abgleich(b.page)
  const hier = () => b.page.evaluate((id) => [localStorage.getItem(`kydon.sensitive.consent.v1:${id}`), localStorage.getItem(`kydon.ai.consent.v1:${id}`)].map((x) => (x ? JSON.parse(x).state : null)), k.id)
  log('vorher:', await hier())
  expect(await hier()).toEqual(['granted', 'granted'])
  sperre(k, true)
  await b.context.setOffline(true); b.netz.aus = true
  await loesche(k)
  sql(`begin; select set_config('request.jwt.claims', '{"sub":"${k.id}","role":"authenticated"}', true); select public.resume_account(); commit;`)
  b.netz.aus = false; await b.context.setOffline(false)
  await abgleich(b.page)
  await b.page.waitForTimeout(3_000)
  log('nachher:', await hier(), 'Server', server(k), 'Einwilligungen auf dem Server', sql(`select count(*) from public.sensitive_consents where user_id='${k.id}'`))
  expect(await hier()).toEqual([null, null])
  expect([await stand(b.page), server(k)]).toEqual([VOLL, '1/2'])
})

for (const ganz of [false, true]) {
  test(`E11 Löschung ${ganz ? 'vollständig' : 'halb'}, genau zwischen der Frage nach dem Zeitpunkt und dem ersten Lesen von Gerät 2: es leert sich nicht`, async ({ browser }) => {
    const { k, b } = await zwei(browser)
    if (!ganz) sperre(k, true)
    // `heedServerDeletion` hat gefragt, der Lauf merkt sich den Zeitpunkt aber erst in `round()`.
    let gefragt = false
    b.page.on('response', (r) => { if (r.url().includes('/rpc/my_data_deleted_at')) gefragt = true })
    const halt = await anhalten(b.context, '**/rest/v1/rpc/my_pool_owner*', 'POST', () => gefragt)
    await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await halt.angekommen
    log('Löschung:', await loesche(k), 'Server', server(k), 'Vermerk', vermerk(k))
    halt.weiter()
    await b.page.waitForTimeout(8_000)
    log('Gerät 2:', await stand(b.page), '|', await sagt(b.page), '| Server', server(k))
    log('Sicherungen auf Gerät 2:', await sicherungen(b.page))
    expect(await stand(b.page)).toBe(VOLL)
  })
}

const loescheHier = async (page: Page) => {
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
}
const gibtEs = (k: Konto) => sql(`select count(*) from auth.users where id='${k.id}'`)

test('E12 Teaminhaber mit Mitglied: nichts gelöscht, nichts gesperrt; ohne Mitglied geht es', async ({ browser }) => {
  const k = await konto()
  const m = await konto()
  const { page } = await geraet(browser, k)
  await abgleich(page)
  sql(`with t as (insert into public.teams(owner_id, name) values ('${k.id}','T') returning id) insert into public.team_members(team_id, user_id, role) select id, '${m.id}', 'coach' from t`)
  await loescheHier(page)
  await expect(page.getByRole('alertdialog').getByRole('alert')).toBeVisible({ timeout: 30_000 })
  log('Meldung:', await page.getByRole('alertdialog').getByRole('alert').textContent(), '| Server', server(k), 'Vermerk', vermerk(k))
  expect([server(k), gibtEs(k), vermerk(k), await stand(page)]).toEqual(['1/2', '1', B ? 'keiner' : 'ohne B', VOLL])
  sql(`delete from public.team_members where user_id='${m.id}'`)
  log('danach:', await loesche(k))
  expect([server(k), gibtEs(k), gibtEs(m)]).toEqual(['0/0', '0', '1'])
})

test('E13 zwei Fenster löschen zugleich: alles gelöscht, beide räumen, keines behauptet das Gegenteil', async ({ browser }) => {
  const k = await konto()
  const { page, context } = await geraet(browser, k)
  await abgleich(page)
  const zweites = await context.newPage()
  await zweites.goto('/profil', { waitUntil: 'domcontentloaded' })
  for (const p of [page, zweites]) await p.getByTestId('delete-account').click()
  await Promise.all([page, zweites].map((p) => p.getByTestId('delete-account-confirm').click()))
  await page.waitForTimeout(15_000)
  const sicht = await Promise.all([page, zweites].map(async (p) => `${new URL(p.url()).pathname} ${(await p.getByRole('alert').allTextContents()).join(' / ').slice(0, 160)}`))
  log('Fenster:', sicht, '| Server', server(k), 'Konto', gibtEs(k), '| Daten am Gerät', await page.evaluate(() => localStorage.getItem('kydon.data.v1')?.includes('cooper_12min') ?? false))
  expect([server(k), gibtEs(k)]).toEqual(['0/0', '0'])
  expect(sicht.join()).not.toMatch(/nicht gelöscht|nichts gelöscht/)
  expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1')?.includes('cooper_12min') ?? false)).toBe(false)
})

test('E14 die Antwort der vollständigen Löschung geht verloren: «unklar», beim zweiten Mal ist es erledigt und das Gerät leer', async ({ browser }) => {
  const k = await konto()
  const { page, context } = await geraet(browser, k)
  await abgleich(page)
  let einmal = true
  await context.route('**/functions/v1/delete-account', async (r) => {
    if (!einmal || r.request().method() !== 'POST') return r.fallback()
    einmal = false
    log('Dienst:', await loesche(k))
    return r.abort()
  })
  await loescheHier(page)
  await expect(page.getByRole('alertdialog').getByRole('alert')).toBeVisible({ timeout: 30_000 })
  const meldung = (await page.getByRole('alertdialog').getByRole('alert').textContent()) ?? ''
  log('Meldung:', meldung, '| Gerät', await stand(page), 'Server', server(k))
  expect(meldung).not.toMatch(/nicht gelöscht|nichts gelöscht/)
  expect(await stand(page)).toBe(VOLL)
  const nochmal = page.getByTestId('delete-account-confirm')
  if (!(await nochmal.isVisible())) await page.getByTestId('delete-account').click()
  await nochmal.click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.data.v1')?.includes('cooper_12min') ?? false).catch(() => true), { timeout: 40_000 }).toBe(false)
})
