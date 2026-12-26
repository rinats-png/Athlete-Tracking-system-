// Fremdprüfung des Abgleichs mit der ECHTEN alten App (main) und der neuen App (Schema 58) gegen einen lokalen Stapel.
// Bericht: docs/sprint/FREMDPRUEFUNG-ABGLEICH-ABSCHLUSS.md. Aufbau aus tests/real/serverschutz/ (Zweig
// cloud/serverschutz-alte-apps, stapel.sh) mit eigenem Präfix `apa_` und eigenem inneren Netz. Nur 127.0.0.1.
//   ALT=<bau> NEU=<bau> LEER=<emptyData() der alten App als JSON> TLS=<ordner mit k.pem, c.pem> SSZ_AUTH=… SSZ_REST=… \
//   CHROMIUM=<programm> [NUR=A,B] node tests/real/abgleich-abschluss.mjs
// A gelöschte Person, Kennung neu vergeben · B widersprechende Antworten · C Aufgehobenes ohne Einwilligung
// D F1 (80→77 kg) · E Rückweg auf die alte App · F Abgleichsperre · G aktualisiert, und im Konto fehlt etwas
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import { extname, join } from 'node:path'
import { chromium } from 'playwright'

const { ALT, NEU, TLS, LEER, SSZ_AUTH, SSZ_REST } = process.env
const APP = 'http://127.0.0.1:4461'
const SERVER = 'kydon-pruefung-platzhalter.supabase.co'
const an = (n) => !process.env.NUR || process.env.NUR.split(',').includes(n)
const sql = (q) => execFileSync('docker', ['exec', '-i', process.env.DB ?? 'apa_db', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'], { input: q }).toString().trim()

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
let wurzel = ALT
http.createServer((req, res) => {
  let f = join(wurzel, decodeURIComponent(req.url.split('?')[0]))
  if (!existsSync(f) || !extname(f)) f = join(wurzel, 'index.html')
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(f))
}).listen(4461, '127.0.0.1')
https.createServer({ key: readFileSync(join(TLS, 'k.pem')), cert: readFileSync(join(TLS, 'c.pem')) }, (req, res) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'access-control-expose-headers': 'content-range' }
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end()
  const m = req.url.match(/^\/(auth|rest)\/v1(\/.*)$/)
  if (!m) return res.writeHead(404, cors).end()
  const ziel = new URL(m[1] === 'auth' ? SSZ_AUTH : SSZ_REST)
  const r = http.request({ host: ziel.hostname, port: ziel.port, method: req.method, path: m[2], headers: { ...req.headers, host: ziel.host } }, (a) => { res.writeHead(a.statusCode, { ...a.headers, ...cors }); a.pipe(res) })
  r.on('error', () => res.destroy())
  req.pipe(r)
}).listen(54861, '127.0.0.1')

const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
  args: ['--no-proxy-server', `--host-resolver-rules=MAP ${SERVER} 127.0.0.1:54861, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`],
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


const jetztAb = async (g, wurz) => { wurzel = wurz; await abgleichen(g) }
const fragen = (g) => g.page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.sync.base.v1') ?? '{"conflicts":[]}').conflicts ?? []).map((c) => [c.area, c.id, c.theirs?.title ?? null]))
const einheit = (id, title) => ({ id, day: '2026-01-05', title, exercises: [], durationMin: 30, note: '', diarySessionId: null, createdAt: jetzt(), updatedAt: jetzt() })
const leute = async (g) => (await bestand(g)).athletes.map((a) => [a.id, a.name, a.uid?.slice(-4) ?? null, a.workouts.map((w) => w.title)])
if (an('A')) for (const weg of ['geraeumt', 'Zeilen geloescht']) {
  // Nur neue Apps: Ada geloescht und nach 90 Tagen geraeumt, Bea beginnt auf frischem Geraet, Adas Geraet kommt zurueck.
  const k = await konto()
  const ada = await geraet(k, NEU)
  await aendern(ada, (a) => { a.name = 'Ada'; a.profile.firstName = 'Ada'; a.createdAt = new Date(Date.now() - 200 * 864e5).toISOString(); a.workouts = [einheit('w-ada', 'Adas Lauf')] })
  await abgleichen(ada)
  if (weg === 'Zeilen geloescht') sql(`delete from public.athlete_series where owner_id='${k.id}'; delete from public.athlete_documents where owner_id='${k.id}'`)
  else sql(`update public.athlete_documents set deleted_at = now() where owner_id='${k.id}';
       update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${k.id}';
       update public.athlete_series set deleted_at = now() - interval '91 days' where owner_id='${k.id}';
       select public.purge_expired()`)
  // Trifft `DB` nicht den Stapel, mit dem die App spricht, ist nichts geraeumt und der Fall sagt nichts.
  const rest = sql(`select (select count(*) from auth.users where id='${k.id}') || '|' || (select count(*) from public.athlete_documents where owner_id='${k.id}')`)
  if (rest !== '1|0') throw new Error(`A: DB=${process.env.DB ?? 'apa_db'} passt nicht zum Stapel (Konto|Dokumente ${rest})`)
  const bea = await geraet(k, NEU)
  await aendern(bea, (a) => { a.name = 'Bea'; a.profile.firstName = 'Bea'; a.workouts = [einheit('w-bea', 'Beas Rad')] })
  await abgleichen(bea)
  console.log('   Bea', JSON.stringify(await leute(bea)), 'Ada', JSON.stringify(await leute(ada)))
  await ada.page.goto('/icon-192.png')
  if (weg === 'geraeumt') await ada.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kydon.sync.v1')); s.lastSyncedAt = new Date(Date.now() - 100 * 864e5).toISOString(); localStorage.setItem('kydon.sync.v1', JSON.stringify(s)) })
  await aendern(ada, (a) => { a.workouts.push(einheit('w-ada2', 'Adas neue Einheit')); a.results = []; a.biometrics = [{ id: 'k9', measuredOn: '2026-02-02', bodyWeightKg: 58, bodyFatPercent: null, restingHr: null, createdAt: jetzt() }] })
  if (weg === 'Zeilen geloescht') {
    // Kurz weg, und dort fehlen Zeilen samt Grabstein: Das Konto ist geleert. Es wird gefragt, statt Ada zu entfernen; auf «Ja» steht sie für sich.
    await ada.page.goto('/profil#sync')
    await ada.page.getByTestId('upload-yes').waitFor()
    pruefe('A ' + weg + ': bis zur Antwort nichts von Ada im Konto, hier ist alles da', [/Ada/.test(sql(`select coalesce(string_agg(document::text, ''), '') from public.athlete_documents where owner_id='${k.id}'`)), (await leute(ada)).map((x) => x[3])], [false, [['Adas Lauf', 'Adas neue Einheit']]])
    await ada.page.getByTestId('upload-yes').click(); await ada.page.waitForTimeout(4000)
    await abgleichen(ada); await abgleichen(bea)
    for (const g of [ada, bea]) pruefe('A ' + weg + ': nach «Ja» stehen beide für sich', (await leute(g)).map((x) => [x[1], x[3].sort()]).sort(), [['Ada', ['Adas Lauf', 'Adas neue Einheit']], ['Bea', ['Beas Rad']]])
    continue
  }
  await abgleichen(ada); await abgleichen(ada); await abgleichen(bea)
  console.log('   Gewicht bei Bea', JSON.stringify((await bestand(bea)).athletes.map((a) => [a.name, a.biometrics.map((b) => b.bodyWeightKg)])), 'Kennungen im Konto', sql(`select right(person_uid, 4), document->>'name' from public.athlete_documents where owner_id='${k.id}'`))
  console.log('   danach Ada-Geraet', JSON.stringify(await leute(ada)), JSON.stringify(await fragen(ada)), 'Bea-Geraet', JSON.stringify(await leute(bea)))
  console.log('   Meldung', (await ada.page.locator('body').innerText()).match(/.*(abgeglichen|Abgeglichen|entscheiden).*/g)?.slice(0, 4))
  // Verzeichnis im Gerätespeicher, Inhalt in IndexedDB: Beides muss da sein, und das Profil muss es zeigen.
  const abgelegt = await ada.page.evaluate(() => new Promise((fertig) => {
    const liste = JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]')
    const auf = indexedDB.open('kydon')
    auf.onsuccess = () => {
      const namen = [...auf.result.objectStoreNames]
      let offen = namen.length, text = ''
      for (const n of namen) { const r = auf.result.transaction(n).objectStore(n).getAll(); r.onsuccess = () => { text += JSON.stringify(r.result); if (--offen === 0) fertig([liste.length, text.includes('Adas neue Einheit')]) } }
    }
  }))
  await ada.page.goto('/profil')
  await ada.page.getByTestId('sync-unsent').first().waitFor({ timeout: 20000 }).catch(() => {})
  pruefe('A ' + weg + ': Adas Ungesendetes liegt als Sicherung im Profil', [...abgelegt, await ada.page.getByTestId('sync-unsent').count()], [1, true, 1])
  pruefe('A ' + weg + ': keine Person traegt Einheiten beider', [...await leute(ada), ...await leute(bea)].some((x) => x[3].length > 1), false)
}
if (an('B')) for (const [eins, zwei] of [['theirs', 'mine'], ['mine', 'theirs'], ['both', 'theirs']]) {
  // Widerspruechliche Antworten auf zwei neuen Geraeten zu einer aufgehobenen Eingabe.
  const k = await konto()
  const alt = await geraet(k, ALT); await aendern(alt, koerper); await abgleichen(alt)
  const a = await geraet(k, NEU); await abgleichen(a)
  await aendern(a, (x) => { x.workouts = [einheit('w1', 'Neu')] }); await abgleichen(a)
  const b = await geraet(k, NEU); await abgleichen(b)
  await jetztAb(alt, ALT); await aendern(alt, (x) => { Object.assign(x.workouts[0], { title: 'Alt', updatedAt: jetzt() }) }); await abgleichen(alt)
  await jetztAb(a, NEU); await jetztAb(b, NEU)
  console.log('   Fragen', JSON.stringify([await fragen(a), await fragen(b)]))
  const knoepfe = await b.page.getByTestId('conflict').getByRole('button').allInnerTexts(); if (eins === 'theirs') console.log('   Knoepfe', knoepfe)
  const druck = async (g, w) => { const kn = g.page.getByTestId('conflict').first().getByRole('button'); await kn.nth({ mine: 0, theirs: 1, both: 2 }[w]).click(); await g.page.waitForTimeout(2500) }
  // b ist waehrend der Antwort ohne Netz.
  await b.context.setOffline(true); await druck(b, zwei)
  await druck(a, eins); await abgleichen(a)
  await b.context.setOffline(false); await abgleichen(b); await abgleichen(b); await abgleichen(a)
  const ist = [await leute(a), await leute(b)].map((l) => l[0][3])
  console.log('  ', eins, zwei, JSON.stringify(ist), JSON.stringify([await fragen(a), await fragen(b)]), sql(`select string_agg(payload->>'title', ',') from public.athlete_series where owner_id='${k.id}' and kind='workout' and deleted_at is null`), sql(`select count(*) from public.athlete_series_held where owner_id='${k.id}'`))
  pruefe(`B ${eins}/${zwei}: «Neu» ist noch da oder erfragt`, ist.flat().includes('Neu') || (await fragen(a)).length + (await fragen(b)).length > 0, true)
}
if (an('C')) {
  // Nie eingewilligt. Vor Stufe B aufgehobene Entscheidung mit gesundheitsnahem Anlass.
  const k = await konto()
  const dec = (o) => ({ id: 'e1', decidedOn: '2026-01-05', trigger: 'other', area: 'other', observation: '', decision: 'Umfang senken', rationale: '', expected: '', reviewOn: null, actual: '', status: 'open', metric: null, createdAt: jetzt(), updatedAt: jetzt(), reviewedAt: null, ...o })
  const alt = await geraet(k, ALT); await aendern(alt, koerper); await abgleichen(alt)
  const a = await geraet(k, NEU); await abgleichen(a)
  await aendern(a, (x) => { x.decisions = [dec({})] }); await abgleichen(a)
  await jetztAb(alt, ALT); await aendern(alt, (x) => { x.decisions = [dec({ trigger: 'sleep_below_baseline', decision: 'Frueher schlafen' })] }); await abgleichen(alt)
  console.log('   aufgehoben', sql(`select payload->>'trigger', payload->>'decision' from public.athlete_series_held where owner_id='${k.id}'`))
  wurzel = NEU
  for (let i = 0; i < 2; i++) await abgleichen(a)
  console.log('   Fragen', JSON.stringify(await fragen(a)), 'Konflikte', await a.page.getByTestId('conflict').count())
  pruefe('C fragt oder nennt den Grund', (await a.page.getByTestId('conflict').count()) > 0 || !(await a.page.locator('body').innerText()).includes('liess sich nicht lesen'), true)
  console.log('   Text', (await a.page.locator('body').innerText()).split('\n').filter((z) => /gelesen|lesen|abgeglichen|Abgleich/i.test(z)).slice(0, 8))
}
if (an('D')) for (const knopf of [false, true]) {
  const k = await konto()
  const alt = await geraet(k, ALT)
  await aendern(alt, (a) => { koerper(a); a.profile.heightCm = 180 }); await abgleichen(alt)
  const neu = await geraet(k, NEU); await abgleichen(neu)
  await aendern(neu, (a) => { a.biometrics[0].bodyWeightKg = 77; a.profile.heightCm = 182 }); await abgleichen(neu)
  if (knopf) { await jetztAb(alt, ALT); await aendern(alt, (a) => { a.notes = 'x' }); await abgleichen(alt); await meinStand(alt); await meinStand(alt) }
  wurzel = NEU; await alt.page.goto('/'); await alt.page.waitForTimeout(3000); await abgleichen(alt)
  const w = async (g) => { const a = (await bestand(g)).athletes[0]; return [a.biometrics[0].bodyWeightKg, a.profile.heightCm] }
  console.log('   F1 Knopf', knopf, 'Konto', sql(`select document->'biometrics'->0->>'bodyWeightKg', document->'profile'->>'heightCm' from public.athlete_documents where owner_id='${k.id}'`), 'Geraet', await w(alt), JSON.stringify(await fragen(alt)))
  pruefe('D Konto bleibt 77/182', sql(`select document->'biometrics'->0->>'bodyWeightKg', document->'profile'->>'heightCm' from public.athlete_documents where owner_id='${k.id}'`), '77|182')
  pruefe('D beide Fragen', (await fragen(alt)).length, 2)
  for (let i = 0; i < 2; i++) { await alt.page.getByTestId('conflict').first().getByRole('button').nth(1).click(); await alt.page.waitForTimeout(2500) }
  await abgleichen(alt); await abgleichen(neu)
  pruefe('D nach «Andere Version» ueberall 77/182', [await w(alt), await w(neu)], [[77, 182], [77, 182]])
}
if (an('E')) {
  // Rueckweg: Der Bestand der neuen App (58) trifft wieder auf die alte.
  const k = await konto()
  const g = await geraet(k, NEU)
  await aendern(g, (a) => { a.name = 'Ada'; a.workouts = [einheit('w1', 'Lauf')] }); await abgleichen(g)
  await aendern(g, (a) => { a.workouts.push(einheit('w2', 'ungesendet')) })
  const vorher = sql(`select count(*), max(revision) from public.athlete_series where owner_id='${k.id}'`)
  wurzel = ALT; await g.page.goto('/profil'); await g.page.waitForTimeout(6000)
  console.log('   alt:', (await g.page.locator('body').innerText()).slice(0, 300).replaceAll('\n', ' | '))
  pruefe('E Konto unberuehrt', sql(`select count(*), max(revision) from public.athlete_series where owner_id='${k.id}'`), vorher)
  wurzel = NEU; await g.page.goto('/'); await g.page.waitForTimeout(3000); await abgleichen(g)
  pruefe('E danach alles da', [(await leute(g))[0][3], sql(`select count(*) from public.athlete_series where owner_id='${k.id}'`)], [['Lauf', 'ungesendet'], '2'])
}
if (an('F')) {
  // Ein zweites Fenster haelt die Abgleichsperre fest; nach dem Schliessen laeuft der Abgleich ohne Neuladen weiter.
  const k = await konto()
  const g = await geraet(k, NEU); await abgleichen(g)
  const zweites = await g.context.newPage()
  await zweites.goto('/icon-192.png')
  await zweites.evaluate(() => new Promise((da) => void navigator.locks.request('kydon-sync', () => (da(), new Promise(() => {})))))
  await g.page.goto('/icon-192.png')
  await g.page.evaluate((w) => { const s = JSON.parse(localStorage.getItem('kydon.data.v1')); s.athletes[0].workouts = [w]; localStorage.setItem('kydon.data.v1', JSON.stringify(s)) }, einheit('w1', 'Gesperrt'))
  await g.page.goto('/profil'); await g.page.waitForTimeout(125_000)
  const text = await g.page.locator('body').innerText()
  console.log('   nach 125 s:', text.split('\n').filter((z) => /Fenster|Tab|abgeglichen/i.test(z)).slice(0, 5))
  const zahl = () => sql(`select count(*) from public.athlete_series where owner_id='${k.id}'`)
  pruefe('F gesperrt geht nichts hinaus', zahl(), '0')
  await zweites.close()
  await g.page.evaluate(() => window.dispatchEvent(new Event('online')))
  for (let i = 0; i < 30 && zahl() === '0'; i++) await g.page.waitForTimeout(3000)
  pruefe('F nach dem Schliessen kommt es ohne Neuladen an', zahl(), '1')
}
if (an('G')) {
  // Von der ausgelieferten App aktualisiert, und im Konto fehlt etwas (Nachpruefung vom 26.12.2026).
  const alt = new Date(Date.now() - 30 * 864e5).toISOString()
  const frueher = (id, title) => ({ ...einheit(id, title), createdAt: alt, updatedAt: alt })
  const frage = (g) => g.page.evaluate(() => Object.entries(localStorage).filter(([x]) => x.startsWith('kydon.sync.askFirst')).map(([, v]) => v).join())
  const oben = (k) => sql(`select coalesce(string_agg(x, ' '), '') from (select document::text x from public.athlete_documents where owner_id='${k.id}' and deleted_at is null union all select payload::text from public.athlete_series where owner_id='${k.id}' and deleted_at is null) y`)
  const sicherungen = (g) => g.page.evaluate(() => JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]').filter((c) => c.print).map((c) => c.count))
  const adas = (a) => { a.name = 'Ada'; a.profile.firstName = 'Ada'; a.biometrics = [{ id: 'k1', measuredOn: '2026-01-01', bodyWeightKg: 58.3, bodyFatPercent: null, restingHr: null, createdAt: alt }] }
  const gewicht = (a) => a.biometrics.map((x) => x.bodyWeightKg)
  {
    const k = await konto()
    const a = await geraet(k, ALT); await aendern(a, adas); await abgleichen(a)
    const b = a
    pruefe('G1 altes Geraet hat Ada nur mit Koerperwert', [(await bestand(b)).athletes.map((x) => [x.name, gewicht(x)]), /58\.3/.test(oben(k))], [[['Ada', [58.3]]], true])
    sql(`delete from public.athlete_series where owner_id='${k.id}'; delete from public.athlete_documents where owner_id='${k.id}'`)
    const c = await geraet(k, NEU); await aendern(c, (x) => { x.name = 'Cem'; x.profile.firstName = 'Cem'; x.createdAt = jetzt(); x.workouts = [einheit('w-c', 'Rudern')] }); await abgleichen(c)
    wurzel = NEU; await b.page.goto('/'); await b.page.waitForTimeout(9000)
    pruefe('G1 aktualisiert: gefragt, nichts von Ada im Konto', [await frage(b), /Ada|58\.3/.test(oben(k))], ['server', false])
    await b.page.goto('/profil#sync'); await b.page.getByTestId('upload-yes').click(); await b.page.waitForTimeout(4000); await abgleichen(b); await abgleichen(c)
    for (const g of [b, c]) pruefe('G1 nach «Ja» steht der Koerperwert nur bei Ada', (await bestand(g)).athletes.map((x) => [x.name, gewicht(x)]).sort(), [['Ada', [58.3]], ['Cem', []]])
  }
  {
    const k = await konto()
    const a = await geraet(k, ALT); await aendern(a, (x) => { adas(x); x.workouts = [frueher('w1', 'Eins'), frueher('w2', 'Zwei'), frueher('wx', 'Weg')] }); await abgleichen(a)
    await aendern(a, (x) => { x.workouts = x.workouts.filter((e) => e.id !== 'wx') }); await abgleichen(a)
    sql(`update public.athlete_series set deleted_at = now() where owner_id='${k.id}' and entry_id='wx'; update public.athlete_series set deleted_at = now() - interval '91 days' where owner_id='${k.id}' and entry_id='wx'; select public.purge_expired()`)
    const b = a
    await aendern(b, (x) => { x.workouts.push(frueher('w-imp', 'Eingespielt')) }); await abgleichen(b)
    console.log('   geraeumt bis', sql(`select purged_through from public.sync_revisions where owner_id='${k.id}'`), 'Zeilen', sql(`select string_agg(entry_id, ',') from public.athlete_series where owner_id='${k.id}'`))
    wurzel = NEU; await b.page.goto('/'); await b.page.waitForTimeout(9000); await abgleichen(b)
    pruefe('G2 ein eingespielter Eintrag: einzeln gefragt, nicht nach dem Konto, gesichert, nicht oben', [await frage(b), (await fragen(b)).map((x) => x[1]), await sicherungen(b), /Eingespielt/.test(oben(k))], ['', ['w-imp'], [1], false])
    await b.page.getByTestId('sync-unsent').first().waitFor()
    pruefe('G2 die Sicherung sagt, was sie ist', /fehlten hier gespeicherte Einträge im Konto/.test(await b.page.getByTestId('sync-unsent').first().innerText()), true)
    await b.page.getByTestId('conflict-keep-local').click(); await b.page.waitForTimeout(3000); await abgleichen(b)
    pruefe('G2 behalten: Er geht hinauf, die Frage ist weg', [/Eingespielt/.test(oben(k)), await fragen(b)], [true, []])
  }
}
console.log(`${ergebnisse.filter(Boolean).length} von ${ergebnisse.length} erfüllt`)
await browser.close()
process.exit(ergebnisse.every(Boolean) ? 0 : 1)
