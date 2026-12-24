// Messungen 1 und 4 (und 2, 5 in Teilen) mit der ECHTEN alten App (origin/main) und der neuen App gegen den Stapel aus
// stapel.sh. Nur 127.0.0.1; alles andere wird abgebrochen.
// LEER ist eine JSON-Datei mit dem Ergebnis von emptyData() der alten App.
//   ALT=<dist der alten App> NEU=<dist der neuen App> LEER=<datei> TLS=<ordner mit k.pem, c.pem> node tests/real/serverschutz/echte-app.mjs
// Beide Bauten mit VITE_SUPABASE_URL=https://127.0.0.1:54843 und dem anon-Schlüssel des Stapels.
// Gegenprobe: dieselben Schritte nach dem Entfernen der Auslöser; dann müssen Punkte fehlschlagen.
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import { extname, join } from 'node:path'
import { chromium } from 'playwright'

const { ALT, NEU, TLS, LEER, SSZ_AUTH, SSZ_REST } = process.env
const APP = 'http://127.0.0.1:4411'
const API = 'https://127.0.0.1:54843'
const sql = (q) => execFileSync('docker', ['exec', '-i', 'ssz_db', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'], { input: q }).toString().trim()

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
let wurzel = ALT
http.createServer((req, res) => {
  let f = join(wurzel, decodeURIComponent(req.url.split('?')[0]))
  if (!existsSync(f) || !extname(f)) f = join(wurzel, 'index.html')
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(f))
}).listen(4411, '127.0.0.1')

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const ergebnisse = []
const pruefe = (name, ist, soll) => {
  const ok = JSON.stringify(ist) === JSON.stringify(soll)
  ergebnisse.push(ok)
  console.log(`${ok ? 'ok    ' : 'NICHT '} ${name}: ${JSON.stringify(ist)}${ok ? '' : ` (erwartet ${JSON.stringify(soll)})`}`)
}

async function konto() {
  const k = { email: `${randomUUID()}@example.invalid`, passwort: randomUUID() }
  const res = await fetch(`${SSZ_AUTH}/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: k.email, password: k.passwort, data: { display_name: 'Probe' } }) })
  k.id = (await res.json()).user.id
  return k
}

const mitOnboarding = () => {
  const s = JSON.parse(readFileSync(LEER, 'utf8'))
  s.athletes[0].profile.onboardingCompletedAt = new Date().toISOString()
  return s
}

async function geraet(k, fassung) {
  wurzel = fassung
  const context = await browser.newContext({ baseURL: APP, ignoreHTTPSErrors: true, serviceWorkers: 'block', locale: 'de-DE', viewport: { width: 412, height: 915 }, reducedMotion: 'reduce' })
  await context.route('**/*', (route) => (new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort()))
  const page = await context.newPage()
  const fehler = []
  page.on('pageerror', (e) => fehler.push(e.message))
  await page.goto('/icon-192.png')
  await page.evaluate(({ leer, mode }) => {
    localStorage.setItem('kydon.data.v1', leer)
    for (const [key, value] of Object.entries({ 'kydon.theme': 'dark', 'kydon.locale': 'de', 'kydon.intro': 'off', 'kydon.whatsnew.seen': '9999-12-31', 'kydon.mode': mode, 'kydon.sync.enabled': 'on', 'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }) })) localStorage.setItem(key, value)
  }, { leer: JSON.stringify(mitOnboarding()), mode: fassung === ALT ? 'guest' : 'own' })
  await page.goto('/')
  await page.locator('input[type=email]').fill(k.email)
  await page.locator('input[type=password]').fill(k.passwort)
  await page.locator('form button[type=submit]').click()
  await page.waitForFunction(() => localStorage.getItem('kydon.auth') != null, null, { timeout: 30000 }).catch(async (e) => {
    await page.screenshot({ path: join(TLS, 'fehler.png') })
    console.log((await page.locator('body').innerText()).slice(0, 600), fehler)
    throw e
  })
  await page.waitForTimeout(3000)
  if (process.env.SPUR) console.log(page.url(), await page.evaluate(() => Object.keys(localStorage).map((k) => `${k}=${localStorage.getItem(k).slice(0, 80)}`)), (await page.locator('body').innerText()).slice(0, 300))
  return { page, context, fehler }
}
const bestand = (g) => g.page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')))
/** Den Gerätestand ändern, wie es eine Eingabe täte; die App liest ihn beim nächsten Seitenaufruf. */
async function aendern(g, fn) {
  const s = await bestand(g)
  fn(s.athletes[0], s)
  await g.page.goto('/icon-192.png')
  await g.page.evaluate((v) => localStorage.setItem('kydon.data.v1', v), JSON.stringify(s))
}
async function abgleichen(g) {
  await g.page.goto('/profil')
  const knopf = g.page.getByRole('button', { name: 'Jetzt abgleichen' })
  await knopf.click({ timeout: 30000 }).catch(async (e) => {
    await g.page.screenshot({ path: join(TLS, 'fehler.png'), fullPage: true })
    console.log(g.page.url(), (await g.page.locator('body').innerText()).slice(0, 2500), g.fehler)
    throw e
  })
  await g.page.waitForTimeout(3000)
  await knopf.waitFor()
}
async function meinStand(g) {
  const knopf = g.page.getByRole('button', { name: 'Diesen Bestand hochladen' })
  const n = await knopf.count()
  if (n) await knopf.first().click()
  await g.page.waitForTimeout(3000)
  return n > 0
}
async function messen(g, distanz) {
  await g.page.goto('/tests/cooper_12min')
  await g.page.getByLabel(/^Distanz/).fill(String(distanz))
  await g.page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await g.page.waitForURL('**/ergebnis/**')
}

const jetzt = () => new Date().toISOString()
const srv = (k, id) => JSON.parse(sql(`select json_build_object('schema', schema_version, 'kg', document->'biometrics'->0->>'bodyWeightKg', 'fett', document->'biometrics'->0->>'bodyFatPercent', 'groesse', document->'profile'->>'heightCm', 'ruhepuls', document->'profile'->>'restingHr', 'rev', revision, 'bio', jsonb_array_length(document->'biometrics')) from public.athlete_documents where owner_id='${k.id}' and athlete_id='${id}'`))
const fragen = (g) => g.page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.sync.base.v1') ?? '{"conflicts":[]}').conflicts ?? []).map((c) => `${c.area}:${(c.fields ?? []).join('+')}`))
const alterStand = (g) => g.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kydon.sync.v1')); return { seen: Object.values(s.seen ?? {}), conflicts: s.conflicts } })
// modus: 'ohne' = nie gedrückt; 'druck' = einmal gedrückt, danach abgeglichen; 'nurdruck' = gedrückt, vor der Aktualisierung nicht mehr abgeglichen;
// 'spaeter' = gedrückt, danach schreibt die neue App noch einmal
async function lauf(modus) {
  const k = await konto(); const alt = await geraet(k, ALT)
  await aendern(alt, (a) => { a.profile.heightCm = 180 }); await abgleichen(alt)
  const neu = await geraet(k, NEU); await abgleichen(neu)
  const id = (await bestand(neu)).athletes[0].id
  const w = async (g) => (await bestand(g)).athletes.find((a) => a.id === id).workouts.map((x) => [x.title, x.durationMin])
  const srvw = () => sql(`select string_agg(payload->>'title'||'/'||(payload->>'durationMin'),',') from public.athlete_series where owner_id='${k.id}' and kind='workout'`)
  await aendern(neu, (a) => { a.workouts = [{ id: 'w1', day: '2026-01-05', title: 'A', exercises: [], durationMin: 30, note: '', diarySessionId: '', createdAt: jetzt(), updatedAt: jetzt() }] }); await abgleichen(neu)
  wurzel = ALT; await abgleichen(alt)
  await aendern(alt, (a) => Object.assign(a.workouts[0], { title: 'ALT-Eingabe', updatedAt: jetzt() })); await abgleichen(alt)
  const nachAlt = srvw(), meldung = (await alt.page.locator('body').innerText()).match(/Abweichender Stand|Abgeglichen[^\n]*|Zuletzt[^\n]*/g)
  wurzel = NEU; await abgleichen(neu); const neuSieht = await w(neu)
  await aendern(neu, (a) => Object.assign(a.workouts[0], { durationMin: 45, updatedAt: jetzt() })); await abgleichen(neu)
  const fragenNeu = await fragen(neu), nachNeu = srvw()
  wurzel = ALT; await abgleichen(alt); const altDanach = await w(alt)
  wurzel = NEU; await alt.page.goto('/'); await alt.page.waitForTimeout(3000); await abgleichen(alt); await alt.page.waitForTimeout(2000)
  console.log('S7', modus, JSON.stringify({ nachAlt, meldung, neuSieht, nachNeu, fragenNeu, altDanach, aktualisiert: await w(alt), offen: await fragen(alt), server: srvw() }))
}
await lauf(process.argv[2]); await browser.close(); process.exit(0)
