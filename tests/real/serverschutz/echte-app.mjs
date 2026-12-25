// Messungen 1 und 4 (und 2, 5 in Teilen) mit der ECHTEN alten App (origin/main) und der neuen App gegen den Stapel aus
// stapel.sh. Nur 127.0.0.1; alles andere wird abgebrochen.
// LEER ist eine JSON-Datei mit dem Ergebnis von emptyData() der alten App.
//   ALT=<dist der alten App> NEU=<dist der neuen App> LEER=<datei> TLS=<ordner mit k.pem, c.pem> node tests/real/serverschutz/echte-app.mjs
// Beide Bauten mit KEY=<anon-Schlüssel des Stapels> scripts/cloud/bau.sh <ausgabe>: Die Platzhalter-Adresse darin zeigt im
// Browser dieser Messung auf 127.0.0.1. NUR=7,8 misst nur diese Abschnitte.
// Gegenprobe: dieselben Schritte nach dem Entfernen der Auslöser; dann müssen Punkte fehlschlagen.
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import { extname, join } from 'node:path'
import { chromium } from 'playwright'

const { ALT, NEU, TLS, LEER, SSZ_AUTH, SSZ_REST } = process.env
const APP = 'http://127.0.0.1:4400'
const SERVER = 'kydon-pruefung-platzhalter.supabase.co'
const an = (n) => !process.env.NUR || process.env.NUR.split(',').includes(n)
const sql = (q) => execFileSync('docker', ['exec', '-i', `${process.env.SSZ_PREFIX ?? 'ssz'}_db`, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'], { input: q }).toString().trim()

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
let wurzel = ALT
http.createServer((req, res) => {
  let f = join(wurzel, decodeURIComponent(req.url.split('?')[0]))
  if (!existsSync(f) || !extname(f)) f = join(wurzel, 'index.html')
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(f))
}).listen(4400, '127.0.0.1')
https.createServer({ key: readFileSync(join(TLS, 'k.pem')), cert: readFileSync(join(TLS, 'c.pem')) }, (req, res) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'access-control-expose-headers': 'content-range' }
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end()
  const m = req.url.match(/^\/(auth|rest)\/v1(\/.*)$/)
  if (!m) return res.writeHead(404, cors).end()
  const ziel = new URL(m[1] === 'auth' ? SSZ_AUTH : SSZ_REST)
  const r = http.request({ host: ziel.hostname, port: ziel.port, method: req.method, path: m[2], headers: { ...req.headers, host: ziel.host } }, (a) => { res.writeHead(a.statusCode, { ...a.headers, ...cors }); a.pipe(res) })
  r.on('error', () => res.destroy())
  req.pipe(r)
}).listen(54843, '127.0.0.1')

const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
  args: ['--no-proxy-server', `--host-resolver-rules=MAP ${SERVER} 127.0.0.1:54843, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`],
})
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
  await context.route('**/*', (route) => (['127.0.0.1', SERVER].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort()))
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
const koerper = (a) => {
  a.profile.onboardingCompletedAt ??= jetzt()
  a.profile.restingHr = 48
  a.biometrics = [{ id: 'b1', measuredOn: '2026-01-01', bodyWeightKg: 80, bodyFatPercent: 14, restingHr: 48, createdAt: jetzt() }]
}
const tag = (n) => ({ id: `d${n}`, day: new Date(Date.UTC(2026, 0, 1) + n * 86400000).toISOString().slice(0, 10), weightKg: 80, sessions: [], createdAt: jetzt(), updatedAt: jetzt() })
const serverDoc = (k, id) => JSON.parse(sql(`select json_build_object('schema', schema_version, 'geloescht', deleted_at is not null, 'ruhepuls', document->'profile'->>'restingHr', 'fett', document->'biometrics'->0->>'bodyFatPercent', 'gewicht', document->'biometrics'->0->>'bodyWeightKg', 'leer', document = '{}') from public.athlete_documents where owner_id='${k.id}' and athlete_id='${id}'`) || 'null')

// --- 1a: «Mein Stand gilt» auf ein Dokument mit neuem Schema, danach (4) die Aktualisierung --------------------
if (an('1')) {
  const k = await konto()
  const alt = await geraet(k, ALT)
  await aendern(alt, koerper)
  await abgleichen(alt)
  const id = (await bestand(alt)).athletes[0].id
  const FASSUNG = JSON.parse(readFileSync(LEER, 'utf8')).version
  pruefe(`1a Ausgang: alte App hat mit ${FASSUNG} geschrieben`, serverDoc(k, id)?.schema, FASSUNG)
  // Eine neue App schreibt dasselbe Dokument.
  const neu = await geraet(k, NEU)
  await abgleichen(neu)
  await aendern(neu, (a) => { a.biometrics[0].bodyWeightKg = 77 })
  await abgleichen(neu)
  const nachNeu = serverDoc(k, id)
  pruefe('1a neue App schreibt mit ihrem Schema', [nachNeu.schema > 42, nachNeu.gewicht], [true, '77'])
  // Alte App: eigene Änderung und eine Messung, noch nicht gesendet.
  wurzel = ALT
  await aendern(alt, (a) => { a.biometrics[0].bodyFatPercent = 25; a.profile.restingHr = 70 })
  await messen(alt, 2850)
  await abgleichen(alt)
  pruefe('1a alte App bekommt die Konfliktfrage', await meinStand(alt), true)
  await abgleichen(alt)
  await meinStand(alt)
  pruefe('1a Server bleibt beim Stand der neuen App', serverDoc(k, id), nachNeu)
  pruefe('4 alte App behält ihre Messung auf dem Gerät', (await bestand(alt)).athletes[0].results.map((r) => r.score), [2850])
  // Aktualisieren: gleiches Gerät, gleicher Speicher, neue App.
  wurzel = NEU
  await alt.page.goto('/')
  await alt.page.waitForTimeout(3000)
  await abgleichen(alt)
  await alt.page.waitForTimeout(5000)
  const lokal = (await bestand(alt)).athletes.find((a) => a.id === id)
  const s = JSON.parse(sql(`select json_build_object('messungen', coalesce((select jsonb_agg(r->'score') from jsonb_array_elements(document->'results') r), '[]'), 'schema', schema_version) from public.athlete_documents where owner_id='${k.id}' and athlete_id='${id}'`))
  const offen = await alt.page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.sync.base.v1') ?? '{"conflicts":[]}').conflicts ?? []).map((c) => `${c.area}:${(c.fields ?? []).join('+')}`))
  console.log('      4 nach der Aktualisierung:', JSON.stringify({ lokalMessungen: lokal.results.map((r) => r.score), lokalFett: lokal.biometrics[0]?.bodyFatPercent, lokalGewicht: lokal.biometrics[0]?.bodyWeightKg, lokalRuhepuls: lokal.profile.restingHr, server: s, serverDoc: serverDoc(k, id), offeneFragen: offen }))
  pruefe('4 Messung nach der Aktualisierung auf dem Gerät', lokal.results.map((r) => r.score), [2850])
  pruefe('4 Messung nach der Aktualisierung im Konto', s.messungen, [2850])
  if (alt.fehler.length || neu.fehler.length) console.log('      Seitenfehler:', alt.fehler, neu.fehler)
  await alt.context.close()
  await neu.context.close()
}

// --- 1b: «Mein Stand gilt» nach Widerruf, Dokument noch mit 42 ----------------------------------------------------
if (an('1')) {
  const k = await konto()
  const alt = await geraet(k, ALT)
  await aendern(alt, koerper)
  await abgleichen(alt)
  const id = (await bestand(alt)).athletes[0].id
  // Widerruf auf einem anderen Gerät, und der Bestand im Konto ist geräumt (so hinterlässt es die neue App).
  sql(`insert into public.sensitive_consents (user_id, version, age_confirmed, withdrawn_at) values ('${k.id}','2026-10-13',true, now());
       update public.athlete_documents set document = jsonb_set(jsonb_set(document, '{profile,restingHr}', 'null'), '{biometrics,0,bodyFatPercent}', 'null') #- '{biometrics,0,restingHr}' where owner_id='${k.id}'`)
  await aendern(alt, (a) => { a.biometrics[0].bodyWeightKg = 79 })
  await abgleichen(alt)
  pruefe('1b alte App bekommt die Konfliktfrage', await meinStand(alt), true)
  const s = serverDoc(k, id)
  pruefe('1b Gewicht kommt an, Ruhepuls und Körperfett nicht zurück', [s.gewicht, s.ruhepuls, s.fett], ['79', null, null])
  await alt.context.close()
}

// --- 1c und 2: Löschung der Person, Paket mit 200 Tagen -------------------------------------------------------
if (an('1')) {
  const k = await konto()
  const alt = await geraet(k, ALT)
  await aendern(alt, (a, s) => {
    koerper(a)
    s.athletes.push({ ...structuredClone(a), id: 'zweite-person', name: 'Zwei', diary: [] })
  })
  await abgleichen(alt)
  const ids = (await bestand(alt)).athletes.map((a) => a.id)
  pruefe('1c Ausgang: zwei Personen im Konto', sql(`select count(*) from public.athlete_documents where owner_id='${k.id}'`), '2')
  sql(`update public.athlete_documents set deleted_at = now() where owner_id='${k.id}' and athlete_id='zweite-person'`)
  await aendern(alt, (a, s) => {
    a.diary = Array.from({ length: 199 }, (_, i) => tag(i))
    s.athletes.find((x) => x.id === 'zweite-person').diary = [tag(300)]
    s.athletes.find((x) => x.id === 'zweite-person').biometrics[0].bodyWeightKg = 99
  })
  await abgleichen(alt)
  await meinStand(alt)
  await abgleichen(alt)
  pruefe('1c Grabstein bleibt leer', serverDoc(k, 'zweite-person').leer, true)
  pruefe('1c Person bleibt gelöscht', serverDoc(k, 'zweite-person').geloescht, true)
  pruefe('2 die übrigen 199 Tage kommen an', sql(`select count(*) from public.athlete_series where owner_id='${k.id}' and athlete_id='${ids[0]}' and deleted_at is null`), '199')
  // Die ausgelieferte Fassung (Schema 48) schickt den Tag einer gelöschten Person gar nicht erst; main (42) schickte ihn.
  pruefe('2 der Tag der gelöschten Person ist Grabstein oder kam nie an', sql(`select coalesce(string_agg((deleted_at is not null)::text || payload::text, ','), 'keine Zeile') from public.athlete_series where owner_id='${k.id}' and athlete_id='zweite-person'`).replace('keine Zeile', 'true{}'), 'true{}')
  await alt.context.close()
}

// --- 5: neue App (ohne Kopf, wie heute gebaut) mit gültiger Einwilligung, danach Widerruf und Räumen ------------------
if (an('5')) {
  const k = await konto()
  sql(`insert into public.sensitive_consents (user_id, version, age_confirmed, granted_at) values ('${k.id}','2026-10-13',true, now())`)
  const neu = await geraet(k, NEU)
  await aendern(neu, koerper)
  await abgleichen(neu)
  const id = (await bestand(neu)).athletes[0].id
  pruefe('5 mit Einwilligung kommen Ruhepuls und Körperfett an', [serverDoc(k, id).ruhepuls, serverDoc(k, id).fett], ['48', '14'])
  await aendern(neu, (a) => { a.biometrics[0].bodyFatPercent = 16 })
  await abgleichen(neu)
  pruefe('5 eine Änderung daran kommt an', serverDoc(k, id).fett, '16')
  sql(`update public.sensitive_consents set withdrawn_at = now() where user_id='${k.id}'`)
  await abgleichen(neu)
  await abgleichen(neu)
  pruefe('5 nach dem Widerruf räumt die neue App das Konto', [serverDoc(k, id).ruhepuls, serverDoc(k, id).fett], [null, null])
  pruefe('5 das Gerät behält seine Werte', (await bestand(neu)).athletes[0].biometrics[0]?.bodyFatPercent, 16)
  await neu.context.close()
}

// --- 6: eine Trainingszeile der neuen App, auf dem alten Gerät geändert; danach die Aktualisierung --------------------
// «beide»: Die neue App ändert die Zeile noch einmal, nachdem das alte Gerät sie geholt hat.
for (const beide of an('6') ? [false, true] : []) {
  const k = await konto()
  const alt = await geraet(k, ALT)
  await aendern(alt, koerper)
  await abgleichen(alt)
  const neu = await geraet(k, NEU)
  await abgleichen(neu)
  const id = (await bestand(neu)).athletes[0].id
  const titel = async (g) => (await bestand(g)).athletes.find((a) => a.id === id).workouts.map((w) => w.title)
  const server = () => sql(`select string_agg(payload->>'title', ',') from public.athlete_series where owner_id='${k.id}' and kind='workout' and deleted_at is null`)
  await aendern(neu, (a) => { a.workouts = [{ id: 'w1', day: '2026-01-05', title: 'von der neuen App', exercises: [], durationMin: 30, note: '', diarySessionId: '', createdAt: jetzt(), updatedAt: jetzt() }] })
  await abgleichen(neu)
  pruefe('6 die neue App legt die Zeile an', server(), 'von der neuen App')
  wurzel = ALT
  await abgleichen(alt)
  pruefe('6 die alte App bekommt die Zeile', await titel(alt), ['von der neuen App'])
  const erwartet = beide ? 'danach neuer' : 'von der neuen App'
  if (beide) {
    wurzel = NEU
    await aendern(neu, (a) => { Object.assign(a.workouts[0], { title: erwartet, updatedAt: jetzt() }) })
    await abgleichen(neu)
    wurzel = ALT
  }
  await aendern(alt, (a) => { Object.assign(a.workouts[0], { title: 'auf dem alten Gerät geändert', updatedAt: jetzt() }) })
  await abgleichen(alt)
  pruefe('6 der Server behält die Zeile der neuen App', server(), erwartet)
  pruefe('6 die alte App behält ihre Änderung auf dem Gerät', await titel(alt), ['auf dem alten Gerät geändert'])
  wurzel = NEU
  await alt.page.goto('/')
  await alt.page.waitForTimeout(3000)
  await abgleichen(alt)
  await alt.page.waitForTimeout(5000)
  await abgleichen(alt)
  const offen = await alt.page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.sync.base.v1') ?? '{"conflicts":[]}').conflicts ?? []).map((c) => `${c.area}:${(c.fields ?? []).join('+')}`))
  const ende = { geraet: await titel(alt), server: server(), offen }
  console.log(`      6 nach der Aktualisierung (beide=${beide}):`, JSON.stringify(ende))
  pruefe('6 die Änderung vom alten Gerät ist nach der Aktualisierung noch da (Gerät oder Konto)', [...ende.geraet, ende.server].includes('auf dem alten Gerät geändert'), true)
  if (beide) pruefe('6 der neuere Wert geht nicht ohne Frage verloren', ende.server === erwartet || ende.offen.length > 0, true)
  await alt.context.close()
  await neu.context.close()
}

// --- 7: Die alte Eingabe wird übersprungen, danach ändert die neue App dieselbe Zeile. Beide Absichten müssen bleiben. -----
// Das alte Gerät sendet die geschützte Zeile in einem Paket mit 199 eigenen.
if (an('7')) {
  const k = await konto()
  const alt = await geraet(k, ALT)
  await aendern(alt, koerper)
  await abgleichen(alt)
  const neu = await geraet(k, NEU)
  await abgleichen(neu)
  const einheit = (id, title) => ({ id, day: '2026-01-05', title, exercises: [], durationMin: 30, note: '', diarySessionId: '', createdAt: jetzt(), updatedAt: jetzt() })
  await aendern(neu, (a) => { a.workouts = [einheit('w1', 'A')] })
  await abgleichen(neu)
  wurzel = ALT
  await abgleichen(alt)
  await aendern(alt, (a) => {
    Object.assign(a.workouts[0], { title: 'ALT-Eingabe', updatedAt: jetzt() })
    for (let i = 0; i < 199; i++) a.workouts.push(einheit(`x${i}`, 'eigene'))
  })
  await abgleichen(alt)
  pruefe('7 die 199 übrigen Zeilen des Pakets sind im Konto', sql(`select count(*) from public.athlete_series where owner_id='${k.id}' and entry_id like 'x%' and deleted_at is null`), '199')
  wurzel = NEU
  await abgleichen(neu)
  await aendern(neu, (a) => { Object.assign(a.workouts.find((w) => w.id === 'w1'), { durationMin: 45, updatedAt: jetzt() }) })
  await abgleichen(neu)
  wurzel = ALT
  await abgleichen(alt)
  const w1 = (await bestand(alt)).athletes[0].workouts.find((w) => w.id === 'w1')
  console.log('      7 altes Gerät danach:', w1.title, w1.durationMin)
  const zeile = sql(`select payload->>'title', payload->>'durationMin' from public.athlete_series where owner_id='${k.id}' and entry_id='w1'`)
  const gemerkt = sql("select to_regclass('public.athlete_series_held') is not null") === 't' ? sql(`select payload->>'title', payload->>'durationMin' from public.athlete_series_held where owner_id='${k.id}'`) : ''
  pruefe('7 der Wert der neuen App gilt', zeile, 'A|45')
  pruefe('7 die Eingabe des alten Geräts ist im Konto aufgehoben', gemerkt, 'ALT-Eingabe|30')
  await alt.context.close()
  await neu.context.close()
}

// --- 8: Person gelöscht und nach 90 Tagen geräumt; das alte Gerät gleicht ab, danach die Aktualisierung ------------------
if (an('8')) {
  const k = await konto()
  const alt = await geraet(k, ALT)
  const lange = new Date(Date.now() - 200 * 86400000).toISOString()
  await aendern(alt, (a, s) => {
    koerper(a)
    s.athletes.push({ ...structuredClone(a), id: 'zwei', name: 'Zwei', createdAt: lange, diary: [tag(1)] })
  })
  await abgleichen(alt)
  sql(`update public.athlete_documents set deleted_at = now() where owner_id='${k.id}' and athlete_id='zwei';
       update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${k.id}' and athlete_id='zwei';
       update public.athlete_series set deleted_at = now() - interval '91 days' where owner_id='${k.id}' and athlete_id='zwei';
       select public.purge_expired()`)
  const zwei = () => sql(`select (select count(*) from public.athlete_documents where owner_id='${k.id}' and athlete_id='zwei'), (select count(*) from public.athlete_series where owner_id='${k.id}' and athlete_id='zwei')`)
  pruefe('8 Ausgang: geräumt', zwei(), '0|0')
  await abgleichen(alt)
  pruefe('8 die alte App legt die Person nicht neu an', zwei(), '0|0')
  pruefe('8 die alte App meldet es', (await alt.page.locator('body').innerText()).includes('Abweichender Stand'), true)
  wurzel = NEU
  await alt.page.goto('/')
  await alt.page.waitForTimeout(3000)
  await abgleichen(alt)
  await alt.page.waitForTimeout(3000)
  const offen = await alt.page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.sync.base.v1') ?? '{"conflicts":[]}').conflicts ?? []).map((c) => `${c.area}:${c.id}`))
  const lokal = (await bestand(alt)).athletes.map((a) => a.id)
  console.log('      8 nach der Aktualisierung:', JSON.stringify({ zwei: zwei(), offen, lokal }))
  pruefe('8 nach der Aktualisierung entsteht die Person nicht ohne Frage neu (braucht die Änderung in der App)', zwei(), '0|0')
  await alt.context.close()
}

// --- 9: neue Person unter der Kennung einer geräumten --------------------------------------------------------------------
if (an('9')) {
  const k = await konto()
  const erst = await geraet(k, ALT)
  await aendern(erst, (a) => { koerper(a); a.diary = [tag(1)] })
  await abgleichen(erst)
  const id = (await bestand(erst)).athletes[0].id
  sql(`update public.athlete_documents set deleted_at = now() where owner_id='${k.id}';
       update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${k.id}';
       update public.athlete_series set deleted_at = now() - interval '91 days' where owner_id='${k.id}';
       select public.purge_expired()`)
  const frisch = await geraet(k, ALT)
  await aendern(frisch, (a) => { koerper(a); a.biometrics[0].bodyWeightKg = 61; a.diary = [tag(2)] })
  await abgleichen(frisch)
  pruefe('9 gleiche Kennung', (await bestand(frisch)).athletes[0].id, id)
  pruefe('9 die neue Person ist im Konto', serverDoc(k, id)?.gewicht, '61')
  pruefe('9 ihr Tag auch', sql(`select count(*) from public.athlete_series where owner_id='${k.id}' and deleted_at is null`), '1')
  await erst.context.close()
  await frisch.context.close()
}

console.log(`${ergebnisse.filter(Boolean).length} von ${ergebnisse.length} erfüllt`)
await browser.close()
process.exit(ergebnisse.every(Boolean) ? 0 : 1)
