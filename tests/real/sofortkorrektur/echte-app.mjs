// Durchgang der gebauten App gegen einen echten lokalen Stapel (Datenbank, Anmeldedienst, PostgREST) mit den Migrationen
// von main. Stapel: tests/real/serverschutz/stapel.sh vom Zweig cloud/serverschutz-alte-apps, mit eigenem Präfix «nps».
//   NEU=<dist> ALT=<dist von main> ORDNER=<ordner mit tls/k.pem, tls/c.pem> NPS_REST=… NPS_AUTH=… node tests/real/sofortkorrektur/echte-app.mjs
// Beide Bauten tragen die Platzhalter-Adresse; sie zeigt nur in diesem Browser auf 127.0.0.1. Alles andere wird abgebrochen.
// Alle Konten und Angaben sind erfunden. NUR=1,5 führt nur diese Abschnitte aus.
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import { extname, join } from 'node:path'
import { chromium } from 'playwright'

const { NEU, ALT, ORDNER, NPS_AUTH, NPS_REST } = process.env
const PORT = 4473
const TLS_PORT = 54873
const APP = `http://127.0.0.1:${PORT}`
const SERVER = 'kydon-pruefung-platzhalter.supabase.co'
const an = (n) => !process.env.NUR || process.env.NUR.split(',').includes(n)
const sql = (q) => execFileSync('docker', ['exec', '-i', 'nps_db', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'], { input: q }).toString().trim()

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
const statisch = http.createServer((req, res) => {
  const wurzel = /fassung=alt/.test(req.headers.cookie ?? '') ? ALT : NEU
  let f = join(wurzel, decodeURIComponent(req.url.split('?')[0]))
  if (!existsSync(f) || !extname(f)) f = join(wurzel, 'index.html')
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(f))
}).listen(PORT, '127.0.0.1')
const vermittler = https.createServer({ key: readFileSync(join(ORDNER, 'tls/k.pem')), cert: readFileSync(join(ORDNER, 'tls/c.pem')) }, (req, res) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'access-control-expose-headers': 'content-range' }
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end()
  const m = req.url.match(/^\/(auth|rest)\/v1(\/.*)$/)
  if (!m) return res.writeHead(404, cors).end()
  const ziel = new URL(m[1] === 'auth' ? NPS_AUTH : NPS_REST)
  const r = http.request({ host: ziel.hostname, port: ziel.port, method: req.method, path: m[2], headers: { ...req.headers, host: ziel.host } }, (a) => { res.writeHead(a.statusCode, { ...a.headers, ...cors }); a.pipe(res) })
  r.on('error', () => res.destroy())
  req.pipe(r)
}).listen(TLS_PORT, '127.0.0.1')

const fest = '/opt/pw-browsers/chromium'
const browser = await chromium.launch({
  ...(existsSync(fest) ? { executablePath: fest } : {}),
  args: ['--no-proxy-server', `--host-resolver-rules=MAP ${SERVER} 127.0.0.1:${TLS_PORT}, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`],
})
const ergebnisse = []
let letzte = null
const pruefe = (name, ist, soll) => {
  const ok = JSON.stringify(ist) === JSON.stringify(soll)
  ergebnisse.push(ok)
  console.log(`${ok ? 'ok    ' : 'NICHT '} ${name}${ok ? '' : `: ${JSON.stringify(ist)} (erwartet ${JSON.stringify(soll)})`}`)
}
/** Ein bekannter Mangel: beschreibt das Soll, zählt nicht als Rückschritt, wird aber genannt. */
const befunde = []
const befund = (name, ist, soll) => {
  const ok = JSON.stringify(ist) === JSON.stringify(soll)
  if (!ok) befunde.push(name)
  console.log(`${ok ? 'BEHOBEN' : 'BEFUND'} ${name}${ok ? '' : `: ${JSON.stringify(ist)} (Soll ${JSON.stringify(soll)})`}`)
}
const abschnitt = async (n, titel, fn) => {
  if (!an(n)) return
  console.log(`--- ${n} ${titel}`)
  try { await fn() } catch (e) { ergebnisse.push(false); if (letzte) { await letzte.screenshot({ path: join(ORDNER, `fehler-${n}.png`), fullPage: true }).catch(() => {}); console.log(letzte.url(), (await letzte.locator('body').innerText().catch(() => '')).slice(0, 1500)) } console.log(`NICHT  Abschnitt ${n} abgebrochen: ${String(e.message).slice(0, 700)}`) }
}

async function konto(name) {
  const k = { name, email: `${randomUUID()}@example.invalid`, passwort: randomUUID() }
  const res = await fetch(`${NPS_AUTH}/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: k.email, password: k.passwort, data: { display_name: name } }) })
  const j = await res.json()
  return Object.assign(k, { id: j.user.id, token: j.access_token })
}
const jetzt = (ms = 0) => new Date(Date.now() + ms).toISOString()
const MIN = 60_000
const JAHR = 365 * 24 * 60 * MIN

/** Ein leeres Gerät: eigener Speicher, eigene Uhr. */
async function geraet({ alt = false, uhr = 0, extra = {} } = {}) {
  const context = await browser.newContext({ baseURL: APP, ignoreHTTPSErrors: true, serviceWorkers: 'block', locale: 'de-DE', viewport: { width: 412, height: 915 }, reducedMotion: 'reduce', acceptDownloads: true })
  const g = { context, uhr, geschrieben: [], fehler: [], fremd: 0 }
  g.fassung = (x) => context.addCookies([{ name: 'fassung', value: x, url: APP }])
  await g.fassung(alt ? 'alt' : 'neu')
  await context.route('**/*', (route) => {
    const u = new URL(route.request().url())
    if (!['127.0.0.1', SERVER].includes(u.hostname)) { g.fremd += 1; return route.abort() }
    return route.continue()
  })
  context.on('request', (r) => { if (r.url().includes(SERVER) && r.url().includes('/rest/v1/') && !r.url().includes('/rpc/') && r.method() !== 'GET') g.geschrieben.push(`${r.method()} ${new URL(r.url()).pathname.split('/').pop()}`) })
  await context.addInitScript((off) => {
    if (!off) return
    const D = Date
    window.Date = new Proxy(D, { construct: (t, a, s) => (a.length ? Reflect.construct(t, a, s) : new t(t.now() + off)), get: (t, k) => (k === 'now' ? () => D.now() + off : Reflect.get(t, k)) })
  }, uhr)
  const page = (letzte = g.page = await context.newPage())
  page.on('pageerror', (e) => g.fehler.push(e.message))
  await page.goto('/icon-192.png')
  await page.evaluate((werte) => { for (const [k, v] of Object.entries(werte)) localStorage.setItem(k, v) }, {
    'kydon.theme': 'dark', 'kydon.locale': 'de', 'kydon.intro': 'off', 'kydon.whatsnew.seen': '9999-12-31', 'kydon.mode': 'guest', 'kydon.sync.enabled': 'on',
    'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }), ...extra,
  })
  return g
}
const anmelden = async (g, k) => {
  await g.page.goto('/')
  await g.page.locator('input[type=email]').fill(k.email)
  await g.page.locator('input[type=password]').fill(k.passwort)
  await g.page.locator('form button[type=submit]').click()
  await g.page.waitForFunction((e) => (localStorage.getItem('kydon.account.v1') ?? '').includes(e), k.email, { timeout: 20_000 })
  await g.page.waitForTimeout(1500)
}
const abmelden = async (g) => {
  await g.page.goto('/profil')
  await g.page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await g.page.locator('input[type=password]').waitFor({ timeout: 20_000 })
}
const bestand = (g) => g.page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')))
const lager = (g, k) => g.page.evaluate((x) => localStorage.getItem(x), k)
/** Den Bestand ändern, wie es eine Eingabe täte; die App liest ihn beim nächsten Aufruf. */
async function aendern(g, fn) {
  if (!(await lager(g, 'kydon.data.v1'))) { await g.page.goto('/'); await g.page.waitForFunction(() => localStorage.getItem('kydon.data.v1') != null, null, { timeout: 5000 }).catch(() => {}) }
  const s = (await bestand(g)) ?? structuredClone(leer)
  fn(s.athletes[0], s)
  await g.page.goto('/icon-192.png')
  await g.page.evaluate((v) => localStorage.setItem('kydon.data.v1', v), JSON.stringify(s))
}
const leer = JSON.parse(readFileSync(join(ORDNER, 'leer.json'), 'utf8'))
const person = (name) => (a) => { a.name = name; a.profile.birthDate = '1990-01-01'; a.profile.onboardingCompletedAt ??= jetzt() }
/** Eindeutige Kennung statt «athlete-1», das jedes frische Gerät selbst trägt (Abschnitt 8). */
const kennung = (id) => (p, s) => { if (s.activeAthleteId === p.id) s.activeAthleteId = id; p.id = id }
const symptom = (id, note) => ({ id, day: '2026-12-01', items: [], note, createdAt: jetzt(), updatedAt: jetzt() })
async function abgleichen(g) {
  await g.page.goto('/profil')
  await g.page.getByRole('button', { name: 'Jetzt abgleichen' }).first().click({ timeout: 20_000 })
  await g.page.waitForTimeout(2500)
}
const feld = (g) => g.page.getByTestId('health-key')
async function gesundheit(g) { await g.page.goto('/gesundheit'); await feld(g).waitFor({ timeout: 20_000 }); await g.page.waitForTimeout(1500) }
async function schluesselAnlegen(g) {
  await gesundheit(g)
  await feld(g).getByRole('button', { name: 'Phrase erzeugen' }).click()
  const phrase = (await g.page.getByTestId('health-phrase').innerText()).trim()
  await feld(g).getByRole('checkbox').check()
  await feld(g).getByRole('button', { name: 'Schlüssel anlegen' }).click()
  await feld(g).getByText('Entsperrt.').waitFor({ timeout: 20_000 })
  return phrase
}
async function entsperren(g, phrase) {
  await gesundheit(g)
  await feld(g).getByLabel('Phrase').fill(phrase)
  await feld(g).getByRole('button', { name: 'Entsperren' }).click()
  await feld(g).getByText('Entsperrt.').waitFor({ timeout: 20_000 })
}
async function gesundheitAbgleichen(g) {
  await gesundheit(g)
  await feld(g).getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await g.page.waitForTimeout(2500)
  return feld(g).innerText()
}
async function einwilligen(g, kategorie) {
  await gesundheit(g)
  await g.page.getByTestId(`consent-${kategorie}`).getByRole('button', { name: 'Einwilligen' }).click()
  await g.page.waitForTimeout(400)
}
async function widerrufen(g, kategorie) {
  await gesundheit(g)
  const z = g.page.getByTestId(`consent-${kategorie}`)
  await z.getByRole('button', { name: 'Widerrufen', exact: true }).click()
  await z.getByRole('button', { name: /^Widerrufen und (hier )?löschen$/ }).click()
  await g.page.waitForTimeout(400)
}
const gilt = async (g, kategorie) => { const c = (await bestand(g)).athletes[0].health.consents.find((x) => x.category === kategorie); return Boolean(c && c.grantedAt && !c.withdrawnAt) }
const zeilen = (tabelle, k) => Number(sql(`select count(*) from public.${tabelle} where owner_id='${k.id}'`))
const allesVon = (k) => ['athlete_documents', 'athlete_series', 'health_entries', 'health_shares', 'shared_checkins'].map((t) => zeilen(t, k))
const hinweis = (g) => g.page.getByTestId('store-owner').first()
const knopf = (g) => hinweis(g).getByRole('button', { name: 'Ja, das sind meine Daten' })
const freischalten = (k, produkt) => sql(`insert into public.entitlements(user_id, product, source) values ('${k.id}','${produkt}','manual')`)

await abschnitt('1', 'Abgleich über zwei Geräte', async () => {
  const a = await konto('A')
  const eins = await geraet()
  await anmelden(eins, a)
  await aendern(eins, (p, s) => { person('Person A')(p); kennung('person-a')(p, s); p.notes = 'Notiz A'; p.biometrics = [{ id: 'b1', measuredOn: '2026-12-01', bodyWeightKg: 80, createdAt: jetzt() }]; p.diary = [{ id: 'd1', day: '2026-12-01', energy: 3, createdAt: jetzt(), updatedAt: jetzt() }] })
  await abgleichen(eins)
  pruefe('Dokument und Tagebuch im eigenen Konto', allesVon(a).slice(0, 2), [1, 1])
  const zwei = await geraet()
  await anmelden(zwei, a)
  await aendern(zwei, (p) => { p.profile.onboardingCompletedAt = jetzt() })
  await abgleichen(zwei)
  const auf2 = (await bestand(zwei)).athletes.find((x) => x.name === 'Person A')
  pruefe('zweites Gerät hat Körperwert und Tagebuch', [auf2?.biometrics?.length, auf2?.diary?.length], [1, 1])
  await aendern(zwei, (_p, s) => { s.athletes.find((x) => x.name === 'Person A').notes = 'Notiz vom zweiten' })
  await abgleichen(zwei)
  await abgleichen(eins)
  // Dokumente werden nicht zusammengeführt: Die App fragt, statt zu überschreiben (wie auf main).
  pruefe('Änderung vom zweiten Gerät: Rückfrage, beide Stände unversehrt', [await eins.page.getByRole('button', { name: 'Diesen Bestand hochladen' }).count(), (await bestand(eins)).athletes[0].notes, sql(`select document->>'notes' from public.athlete_documents where owner_id='${a.id}'`)], [1, 'Notiz A', 'Notiz vom zweiten'])
  await abmelden(eins)
  await anmelden(eins, a)
  await abgleichen(eins)
  pruefe('nach Ab- und Anmelden keine Rückfrage, Daten da', [await hinweis(eins).count(), (await bestand(eins)).athletes[0].name], [0, 'Person A'])
  pruefe('keine Seitenfehler', [...eins.fehler, ...zwei.fehler], [])
})

await abschnitt('2', 'Gesundheits-Zweitschrift, Widerruf, Uhr', async () => {
  const a = await konto('A')
  const eins = await geraet()
  await anmelden(eins, a)
  await aendern(eins, person('Person A'))
  await einwilligen(eins, 'symptoms')
  await aendern(eins, (p) => { p.health.symptoms = [symptom('s1', 'geheim-eins')] })
  const phrase = await schluesselAnlegen(eins)
  await gesundheitAbgleichen(eins)
  pruefe('zwei verschlüsselte Zeilen (Eintrag, Einwilligungen), kein Dokument', allesVon(a).slice(0, 3), [0, 0, 2])
  pruefe('kein Klartext auf dem Server', sql(`select count(*) from public.health_entries where owner_id='${a.id}' and (payload like '%geheim%' or entry_id like '%symptom%' or entry_id='meta')`), '0')
  const zwei = await geraet({ extra: { 'kydon.device': 'zweites' } }) // ohne Gerätekennung: Abschnitt 8
  await anmelden(zwei, a)
  await aendern(zwei, person('Person A'))
  await entsperren(zwei, phrase)
  await gesundheitAbgleichen(zwei)
  pruefe('zweites Gerät: Eintrag und Einwilligung angekommen', [(await bestand(zwei)).athletes[0].health.symptoms.map((s) => s.note), await gilt(zwei, 'symptoms')], [['geheim-eins'], true])

  // N1 am echten Server: Gerät zwei widerruft, Gerät eins hat dort einen neuen Eintrag.
  await einwilligen(eins, 'lab')
  await gesundheitAbgleichen(eins)
  await widerrufen(zwei, 'symptoms')
  await gesundheitAbgleichen(zwei)
  await aendern(eins, (p) => { p.health.symptoms.push(symptom('s2', 'neu-eins')) })
  const text = await gesundheitAbgleichen(eins)
  pruefe('Widerruf kommt auf Gerät eins an, der neue Eintrag bleibt dort und wird genannt', [await gilt(eins, 'symptoms'), /ohne gültige Einwilligung/.test(text)], [false, true])
  await widerrufen(eins, 'lab')
  for (const g of [eins, zwei, eins]) await gesundheitAbgleichen(g)
  pruefe('beide Widerrufe gelten auf beiden Geräten', [await gilt(eins, 'symptoms'), await gilt(eins, 'lab'), await gilt(zwei, 'symptoms'), await gilt(zwei, 'lab')], [false, false, false, false])
  pruefe('der Text sagt, dass die Zweitschrift bleibt', /bleibt dort, bis du die Zweitschrift löschst/.test(await eins.page.getByTestId('consent-symptoms').innerText()), true)
  console.log(`       (Rest R1: Zeilen in health_entries nach dem Widerruf: ${zeilen('health_entries', a)})`)
  await einwilligen(eins, 'symptoms')
  for (const g of [eins, zwei]) await gesundheitAbgleichen(g)
  pruefe('neue Einwilligung gilt auf beiden', [await gilt(eins, 'symptoms'), await gilt(zwei, 'symptoms')], [true, true])
  await feld(eins).getByRole('button', { name: 'Zweitschrift löschen' }).click()
  await feld(eins).getByRole('button', { name: 'Vom Server löschen' }).click()
  await eins.page.waitForTimeout(2000)
  pruefe('«Zweitschrift löschen» leert den Server', zeilen('health_entries', a), 0)
  pruefe('keine Seitenfehler', [...eins.fehler, ...zwei.fehler], [])
})

await abschnitt('3', 'Falsch gehende Uhr', async () => {
  const a = await konto('A')
  const recht = await geraet()
  const vor = await geraet({ uhr: JAHR })
  await anmelden(recht, a)
  await aendern(recht, person('Person A'))
  await einwilligen(recht, 'symptoms')
  const phrase = await schluesselAnlegen(recht)
  await gesundheitAbgleichen(recht)
  await anmelden(vor, a)
  await aendern(vor, person('Person A'))
  await entsperren(vor, phrase)
  await gesundheitAbgleichen(vor)
  await widerrufen(vor, 'symptoms')
  await gesundheitAbgleichen(vor)
  await gesundheitAbgleichen(recht)
  pruefe('Widerruf vom Gerät mit Uhr ein Jahr vor kommt an', await gilt(recht, 'symptoms'), false)
  await einwilligen(recht, 'symptoms')
  for (const g of [recht, vor, recht]) await gesundheitAbgleichen(g)
  pruefe('danach lässt sich wieder einwilligen', [await gilt(recht, 'symptoms'), await gilt(vor, 'symptoms')], [true, true])
  await widerrufen(recht, 'symptoms')
  for (const g of [recht, vor, recht]) await gesundheitAbgleichen(g)
  pruefe('und wieder widerrufen', [await gilt(recht, 'symptoms'), await gilt(vor, 'symptoms')], [false, false])
  // Erteilung mit falscher Uhr, die das andere Gerät noch nicht kennt.
  await einwilligen(recht, 'lab')
  await gesundheitAbgleichen(recht)
  await einwilligen(vor, 'lab')
  await widerrufen(recht, 'lab')
  for (const g of [recht, vor, recht, vor]) await gesundheitAbgleichen(g)
  pruefe('unbekannte Erteilung mit falscher Uhr hebt den Widerruf nicht auf (Sicht des richtigen Geräts)', await gilt(recht, 'lab'), false)
  pruefe('… und beide Geräte sind sich einig', await gilt(vor, 'lab'), false)
  // Bewusst neu einwilligen auf dem Gerät, dessen Uhr vorgeht.
  await einwilligen(vor, 'cycle')
  await widerrufen(vor, 'cycle')
  await einwilligen(vor, 'cycle')
  for (const g of [vor, recht, vor]) await gesundheitAbgleichen(g)
  pruefe('erteilt, widerrufen, neu erteilt am Gerät mit falscher Uhr: gilt', [await gilt(vor, 'cycle'), await gilt(recht, 'cycle')], [true, true])
  await widerrufen(recht, 'cycle')
  for (const g of [recht, vor]) await gesundheitAbgleichen(g)
  await vor.page.waitForTimeout(1200)
  await einwilligen(vor, 'cycle')
  for (const g of [vor, recht, vor]) await gesundheitAbgleichen(g)
  befund('nach Widerruf am richtigen Gerät neu erteilt am Gerät mit falscher Uhr', [await gilt(vor, 'cycle'), await gilt(recht, 'cycle')], [true, true])
})

await abschnitt('4', 'Gemeinsames Gerät und fremdes Konto', async () => {
  const a = await konto('A')
  const b = await konto('B')
  const g = await geraet()
  await anmelden(g, a)
  await aendern(g, person('Person A'))
  await einwilligen(g, 'symptoms')
  await aendern(g, (p) => { p.health.symptoms = [symptom('s1', 'geheim-a')] })
  await schluesselAnlegen(g)
  await gesundheitAbgleichen(g)
  await abgleichen(g)
  const vorher = allesVon(a)
  await abmelden(g)
  await anmelden(g, b)
  g.geschrieben.length = 0
  await abgleichen(g)
  pruefe('B sieht «anderes Konto» mit Namen, ohne Knopf', [/gehören zu einem anderen Konto/.test(await hinweis(g).innerText()), /Person A/.test(await hinweis(g).innerText()), await knopf(g).count()], [true, true, 0])
  await schluesselAnlegen(g)
  const text = await gesundheitAbgleichen(g)
  pruefe('Gesundheitsabgleich von B abgelehnt', /gehören zu einem anderen Konto/.test(text), true)
  await feld(g).getByRole('button', { name: 'Neue Phrase' }).click()
  await feld(g).getByRole('button', { name: 'Neue Phrase erzeugen' }).click()
  await g.page.waitForTimeout(2000)
  await g.page.goto('/heute').catch(() => {})
  pruefe('im Konto von B liegt nichts', allesVon(b), [0, 0, 0, 0, 0])
  pruefe('B hat keine Datentabelle beschrieben', g.geschrieben.filter((x) => !x.endsWith('accounts') && x !== 'DELETE health_shares'), []) // das DELETE trifft nur Freigaben an B
  await aendern(g, (p) => { p.notes = 'von B eingetragen' })
  await abmelden(g)
  await anmelden(g, a)
  await abgleichen(g)
  pruefe('A wird gefragt, nichts ist weg, nichts übertragen', [await knopf(g).count(), (await bestand(g)).athletes[0].health.symptoms.length, allesVon(a)], [1, 1, vorher])
  await knopf(g).click()
  await g.page.waitForTimeout(800)
  await abgleichen(g)
  const konflikt = await g.page.getByRole('button', { name: 'Diesen Bestand hochladen' }).count()
  console.log(`       (Konfliktfrage nach dem Abmelden, wie auf main: ${konflikt})`)
  if (konflikt) { await g.page.getByRole('button', { name: 'Diesen Bestand hochladen' }).click(); await g.page.waitForTimeout(2500) }
  pruefe('nach der Bestätigung gleicht A ab', sql(`select document->>'notes' from public.athlete_documents where owner_id='${a.id}'`), 'von B eingetragen')

  // Fremdes Konto unmittelbar am Dienst.
  const ruf = async (methode, pfad, koerper) => { const r = await fetch(`${NPS_REST}/${pfad}`, { method: methode, headers: { authorization: `Bearer ${b.token}`, 'content-type': 'application/json', prefer: 'return=representation' }, body: koerper && JSON.stringify(koerper) }); return [r.status, await r.json().catch(() => null)] }
  const gelesen = []
  for (const t of ['athlete_documents', 'athlete_series', 'health_entries', 'health_shares', 'shared_checkins']) gelesen.push((await ruf('GET', `${t}?owner_id=eq.${a.id}`))[1]?.length)
  pruefe('B liest von A nichts', gelesen, [0, 0, 0, 0, 0])
  const [schreib] = await ruf('POST', 'health_entries', { owner_id: a.id, athlete_id: 'x', entry_id: 'y', payload: 'v1.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', device_id: 'z' })
  const [, geloescht] = await ruf('DELETE', `health_entries?owner_id=eq.${a.id}`)
  pruefe('B schreibt und löscht bei A nichts', [schreib, geloescht, zeilen('health_entries', a)], [403, [], vorher[2]])
})

await abschnitt('5', 'Aktualisierung von der ausgelieferten App', async () => {
  // a) in der alten App abgeglichen, angemeldet geblieben
  const a = await konto('A')
  const eins = await geraet({ alt: true })
  await anmelden(eins, a)
  await aendern(eins, person('Person A'))
  await abgleichen(eins)
  pruefe('Ausgang: die alte App hat abgeglichen', zeilen('athlete_documents', a), 1)
  await eins.fassung('neu')
  await aendern(eins, (p) => { p.notes = 'nach dem Update' })
  await abgleichen(eins)
  pruefe('abgeglichen und angemeldet: keine Rückfrage, geht weiter', [await hinweis(eins).count(), sql(`select document->>'notes' from public.athlete_documents where owner_id='${a.id}'`)], [0, 'nach dem Update'])
  // b) in der alten App nie abgeglichen und abgemeldet; danach B, dann A mit Export und Einlesen
  const c = await konto('C')
  const d = await konto('D')
  const zwei = await geraet({ alt: true })
  await anmelden(zwei, c)
  await aendern(zwei, person('Person C'))
  await einwilligen(zwei, 'symptoms')
  await aendern(zwei, (p) => { p.health.symptoms = [symptom('s1', 'geheim-c')] })
  await abmelden(zwei)
  await zwei.fassung('neu')
  await anmelden(zwei, d)
  await abgleichen(zwei)
  pruefe('fremde Person nach dem Update: Hinweis ohne Knopf, nichts übertragen', [await hinweis(zwei).count(), await knopf(zwei).count(), allesVon(d)], [1, 0, [0, 0, 0, 0, 0]])
  await abmelden(zwei)
  await anmelden(zwei, c)
  await abgleichen(zwei)
  pruefe('auch C hat zuerst keinen Knopf, aber den Weg im Text', [await knopf(zwei).count(), /Exportiere sie im Profil/.test(await hinweis(zwei).innerText()), allesVon(c)], [0, true, [0, 0, 0, 0, 0]])
  const [datei] = await Promise.all([zwei.page.waitForEvent('download'), zwei.page.getByRole('button', { name: /Export/ }).first().click()])
  const pfad = await datei.path()
  await zwei.page.getByLabel('Importieren', { exact: true }).setInputFiles({ name: 'kydon.json', mimeType: 'application/json', buffer: readFileSync(pfad) })
  await knopf(zwei).click()
  await zwei.page.waitForTimeout(800)
  await abgleichen(zwei)
  pruefe('nach Export, Einlesen, Bestätigen: im Konto von C, Gesundheit noch da, D leer', [zeilen('athlete_documents', c), (await bestand(zwei)).athletes[0].health.symptoms.length, allesVon(d)], [1, 1, [0, 0, 0, 0, 0]])
  pruefe('keine Seitenfehler', [...eins.fehler, ...zwei.fehler], [])
})

await abschnitt('6', 'Team', async () => {
  const inhaber = await konto('Inhaber')
  const trainer = await konto('Trainer')
  freischalten(inhaber, 'coach_team')
  freischalten(trainer, 'coach_start')
  const billing = { 'kydon.billing.mode': 'on' }
  const gi = await geraet({ extra: billing })
  await anmelden(gi, inhaber)
  await aendern(gi, (p, s) => { person('Teamathlet')(p); kennung('team-a')(p, s); s.role = 'coach' })
  await gi.page.goto('/profil')
  const ti = gi.page.getByTestId('team-panel')
  await ti.getByLabel('Name des Teams').fill('Probe')
  await ti.getByRole('button', { name: 'Team anlegen' }).click()
  await ti.getByRole('button', { name: 'Einladungslink erstellen' }).click({ timeout: 20_000 })
  await ti.getByText('Der Link ist fertig').waitFor()
  const link = (await ti.innerText() + (await ti.locator('input').evaluateAll((l) => l.map((x) => x.value))).join(' ')).match(/beitreten#([\w-]+)/)[1]
  await abgleichen(gi)

  const gt = await geraet({ extra: billing })
  await anmelden(gt, trainer)
  await aendern(gt, (p, s) => { person('Eigener Athlet')(p); kennung('eigen-t')(p, s); p.notes = 'nur Trainer'; s.role = 'coach' })
  await abgleichen(gt)
  await gt.page.goto('/profil')
  const tt = gt.page.getByTestId('team-panel')
  await tt.getByLabel('Mit Code oder Link beitreten').fill(link)
  await tt.getByRole('radio').nth(1).check()
  await tt.getByRole('button', { name: 'Beitreten' }).click()
  await gt.page.waitForTimeout(4000)
  await abgleichen(gt)
  pruefe('im Team liegt der Teambestand auf dem Gerät, der eigene blieb im Konto', [(await bestand(gt)).athletes.map((a) => a.name).filter(Boolean), sql(`select count(*) from public.athlete_documents where owner_id='${inhaber.id}' and document->>'notes'='nur Trainer'`), zeilen('athlete_documents', trainer)], [['Teamathlet'], '0', 1])
  await aendern(gt, (p, s) => { s.athletes.find((x) => x.name === 'Teamathlet').notes = 'vom Trainer'; const t = s.athletes.find((x) => x.name === 'Teamathlet'); t.health.consents = [{ category: 'symptoms', grantedAt: jetzt(), withdrawnAt: null, version: leer.fassung }]; t.health.symptoms = [symptom('st', 'teamgeheim')] })
  await abgleichen(gt)
  pruefe('Arbeit im Team landet beim Inhaber', sql(`select document->>'notes' from public.athlete_documents where owner_id='${inhaber.id}'`), 'vom Trainer')
  await gt.page.evaluate(() => localStorage.setItem('kydon.billing.mode', 'off'))
  await schluesselAnlegen(gt)
  const text = await gesundheitAbgleichen(gt)
  pruefe('Gesundheitsangaben aus dem Team gehen in kein Konto', [/Team-Bestand/.test(text), zeilen('health_entries', trainer), zeilen('health_entries', inhaber)], [true, 0, 0])
  await aendern(gt, (_p, st) => { const x = st.athletes.find((y) => y.name === 'Teamathlet'); x.diary = [{ id: 'dt', day: new Date().toISOString().slice(0, 10), energy: 1, soreness: 5, stress: 5, createdAt: jetzt(), updatedAt: jetzt() }] })
  await gt.page.goto('/checkin')
  await gt.page.getByTestId('checkin-share-toggle').click({ timeout: 20_000 })
  await gt.page.waitForTimeout(2500)
  pruefe('Check-ins aus dem Team werden nicht als eigene geteilt', [await gt.page.getByTestId('checkin-share-toggle').isChecked(), zeilen('shared_checkins', trainer)], [true, 0])
  await gt.page.evaluate(() => localStorage.setItem('kydon.billing.mode', 'on'))

  // Trainer am Gerät des Inhabers: dessen noch nicht Abgeglichenes bleibt.
  await abgleichen(gi)
  await aendern(gi, (p, s) => { s.athletes.find((x) => x.name === 'Teamathlet').notes = 'noch nicht abgeglichen' })
  await abmelden(gi)
  await anmelden(gi, trainer)
  await abgleichen(gi)
  pruefe('Trainer am Gerät des Inhabers: Bestand bleibt, nichts geht hinaus', [(await bestand(gi)).athletes.find((x) => x.name === 'Teamathlet')?.notes, sql(`select document->>'notes' from public.athlete_documents where owner_id='${inhaber.id}'`)], ['noch nicht abgeglichen', 'vom Trainer'])

  // Verlassen: Team weg vom Gerät, Eigenes zurück.
  await gt.page.goto('/profil')
  await tt.getByRole('button', { name: 'Team verlassen' }).click()
  const ja = tt.getByRole('button', { name: /verlassen/i }).last()
  await ja.click().catch(() => {})
  await gt.page.waitForTimeout(4000)
  await abgleichen(gt)
  pruefe('nach dem Verlassen: nur Eigenes auf dem Gerät, im eigenen Konto nichts vom Team', [(await bestand(gt)).athletes.map((a) => a.name).filter(Boolean), sql(`select count(*) from public.athlete_documents where owner_id='${trainer.id}' and document->>'name'='Teamathlet'`)], [['Eigener Athlet'], '0'])
  pruefe('keine Seitenfehler', [...gi.fehler, ...gt.fehler], [])
})

await abschnitt('7', 'Trainerfreigabe', async () => {
  const a = await konto('A')
  const b = await konto('B')
  const t = await konto('Trainer T')
  sql(`insert into public.profiles(id) values ('${t.id}') on conflict do nothing`)
  for (const k of [a, b]) sql(`with x as (insert into public.athletes(user_id, first_name) values ('${k.id}','${k.name}') on conflict (user_id) do update set first_name=excluded.first_name returning id) insert into public.coach_athlete_links(coach_id, athlete_id, status, accepted_at) select '${t.id}', id, 'active', now() from x`)
  const gt = await geraet()
  await anmelden(gt, t)
  await aendern(gt, person('T'))
  const phraseT = await schluesselAnlegen(gt)
  await gesundheit(gt) // legt das Schlüsselpaar an
  await gt.page.waitForTimeout(3000)
  const g = await geraet()
  await anmelden(g, a)
  await aendern(g, person('Person A'))
  await einwilligen(g, 'symptoms')
  await aendern(g, (p) => { p.health.symptoms = [symptom('s1', 'geheim-a')] })
  await schluesselAnlegen(g)
  await gesundheit(g)
  const geben = () => g.page.getByTestId('share-row-symptoms').getByRole('button', { name: 'Freigeben' })
  await geben().click({ timeout: 20_000 })
  await g.page.waitForTimeout(2500)
  pruefe('A gibt frei: eine Abschrift, verschlüsselt', [zeilen('health_shares', a), sql(`select count(*) from public.health_shares where payload like '%geheim%'`)], [1, '0'])
  await gt.page.goto('/freigaben')
  await gt.page.waitForTimeout(3000)
  pruefe('der Trainer kann sie öffnen', /geheim-a/.test(await gt.page.locator('body').innerText()), true)
  await aendern(g, (p) => { p.diary = [{ id: 'd1', day: new Date().toISOString().slice(0, 10), energy: 2, soreness: 4, stress: 3, createdAt: jetzt(), updatedAt: jetzt() }] })
  const teilen = async () => { await g.page.goto('/checkin'); await g.page.getByTestId('checkin-share-toggle').click({ timeout: 20_000 }); await g.page.waitForTimeout(2500) }
  await teilen()
  pruefe('A teilt den eigenen Check-in', zeilen('shared_checkins', a), 1)
  await abmelden(g)
  await anmelden(g, b)
  await teilen() // aus
  await teilen() // an
  pruefe('B teilt As Check-ins nicht, As Zeile bleibt', [zeilen('shared_checkins', b), zeilen('shared_checkins', a)], [0, 1])
  await schluesselAnlegen(g)
  await gesundheit(g)
  await geben().click({ timeout: 20_000 })
  await g.page.waitForTimeout(2500)
  pruefe('B am Gerät von A: keine Freigabe von As Angaben in Bs Namen', [zeilen('health_shares', b), /Es wurde nichts übertragen/.test(await g.page.getByTestId('health-share').innerText())], [0, true])
  pruefe('keine Seitenfehler', [...g.fehler, ...gt.fehler], [])
  void phraseT
})

await abschnitt('8', 'Wiederherstellung auf einem frischen Gerät (auch in der ausgelieferten App so)', async () => {
  for (const alt of ALT ? [false, true] : [false]) {
    const app = alt ? 'ausgeliefert' : 'neu'
    const a = await konto('A')
    const eins = await geraet({ alt })
    await anmelden(eins, a)
    await aendern(eins, (p) => { person('Person A')(p); p.notes = 'Notiz A' })
    await abgleichen(eins)
    const zwei = await geraet({ alt })
    await anmelden(zwei, a)
    await aendern(zwei, (p) => { p.profile.onboardingCompletedAt = jetzt() })
    await abgleichen(zwei)
    befund(`${app}: frisches Gerät holt den ersten Athleten vom Server`, (await bestand(zwei)).athletes.map((x) => x.name), ['Person A'])
    await aendern(zwei, (p) => { p.name = 'neu begonnen' })
    await abgleichen(zwei)
    const da = await zwei.page.getByRole('button', { name: 'Diesen Bestand hochladen' }).count()
    console.log(`       (danach eigene Eingabe auf dem frischen Gerät: Konfliktfrage ${da}; ihr Knopf ersetzt den Serverstand)`)
    const h = await konto('H')
    const h1 = await geraet({ alt })
    await anmelden(h1, h)
    await aendern(h1, person('Person H'))
    await einwilligen(h1, 'symptoms')
    await aendern(h1, (p) => { p.health.symptoms = [symptom('s1', 'geheim')] })
    const phrase = await schluesselAnlegen(h1)
    await gesundheitAbgleichen(h1)
    const h2 = await geraet({ alt })
    await anmelden(h2, h)
    await aendern(h2, person('Person H'))
    await entsperren(h2, phrase)
    for (let i = 0; i < 2; i++) await gesundheitAbgleichen(h2)
    befund(`${app}: Zweitschrift der Gesundheitsangaben kommt ohne Dokumentenabgleich auf dem zweiten Gerät an`, (await bestand(h2)).athletes[0].health.symptoms.map((x) => x.note), ['geheim'])
  }
})

await abschnitt('9', '«Alle Daten löschen» ohne Abmelden, Profil auf frischem Gerät', async () => {
  for (const alt of ALT ? [false, true] : [false]) {
    const app = alt ? 'ausgeliefert' : 'neu'
    const a = await konto('A')
    const eins = await geraet({ alt })
    await anmelden(eins, a)
    await aendern(eins, (p) => { person('Person A')(p); p.notes = 'Notiz A' })
    await abgleichen(eins)
    await schluesselAnlegen(eins)
    await gesundheitAbgleichen(eins)
    await eins.page.goto('/profil')
    await eins.page.getByRole('button', { name: 'Alle Daten löschen' }).click()
    await eins.page.getByRole('button', { name: 'Ja, löschen' }).click()
    await eins.page.waitForTimeout(800)
    // Wie nach dem erneuten Einstieg: Geburtsdatum, noch kein Name.
    await aendern(eins, (p) => { p.profile.onboardingCompletedAt = jetzt(); p.profile.birthDate = '1990-01-01' })
    const text = await gesundheitAbgleichen(eins)
    befund(`${app}: nach dem Löschen geht der Gesundheitsabgleich im eigenen Konto`, [/Es steht nicht fest/.test(text), await hinweis(eins).count(), await knopf(eins).count()], [false, 0, 0])
    await aendern(eins, (p, s) => { person('neu getippt')(p); kennung('neu')(p, s) })
    await abgleichen(eins)
    befund(`${app}: nach dem Löschen neu Eingetragenes geht ins eigene Konto`, [await hinweis(eins).count(), zeilen('athlete_documents', a)], [0, 2])
    // Eigenes Konto mit genau einem Athleten: Kommen weitere, wich der namenlose Platzhalter schon auf main.
    const c = await konto('C')
    const c1 = await geraet({ alt })
    await anmelden(c1, c)
    await aendern(c1, person('Person C'))
    await abgleichen(c1)
    const zwei = await geraet({ alt })
    await anmelden(zwei, c)
    await aendern(zwei, (p) => { p.profile.onboardingCompletedAt = jetzt(); p.profile.firstName = 'Person B'; p.profile.goal = 'erfundenes Ziel' })
    await abgleichen(zwei)
    befund(`${app}: selbst Eingetragenes im Profil bleibt oder es wird gefragt`, (await bestand(zwei)).athletes.some((x) => x.profile.goal === 'erfundenes Ziel') || (await zwei.page.getByRole('button', { name: 'Diesen Bestand hochladen' }).count()) > 0, true)
  }
})

await abschnitt('10', 'Nach der fünften Prüfung: Rückfrage beantworten, Löschen ohne früheren Abgleich', async () => {
  const c = await konto('C')
  const eins = await geraet()
  await anmelden(eins, c)
  await aendern(eins, (p) => { person('Person C')(p); p.diary = [{ id: 'd1', day: '2026-12-01', energy: 3, createdAt: jetzt(), updatedAt: jetzt() }] })
  await abgleichen(eins)
  const zwei = await geraet()
  await anmelden(zwei, c)
  await aendern(zwei, (p) => { p.profile.onboardingCompletedAt = jetzt(); p.profile.goal = 'erfundenes Ziel' })
  await abgleichen(zwei)
  const holen = zwei.page.getByRole('button', { name: 'Athleten vom Server holen' })
  pruefe('abweichendes Profil: gefragt, nichts ersetzt, kein Hochladen angeboten', [await holen.count(), (await bestand(zwei)).athletes[0].profile.goal, await zwei.page.getByRole('button', { name: 'Diesen Bestand hochladen' }).count()], [1, 'erfundenes Ziel', 0])
  await holen.click()
  await zwei.page.waitForTimeout(2500)
  pruefe('auf Wunsch kommt der Athlet samt Tagebuch', (await bestand(zwei)).athletes.map((x) => [x.name, x.diary.length]), [['Person C', 1]])
  const d = await konto('D')
  const nie = await geraet()
  await anmelden(nie, d)
  await aendern(nie, person('Person D'))
  await nie.page.goto('/profil')
  await nie.page.getByRole('button', { name: 'Alle Daten löschen' }).click()
  pruefe('beim Löschen steht, dass der Serverstand zurückkommt', await nie.page.getByText('kommt mit «Jetzt abgleichen» zurück').count(), 1)
  await nie.page.getByRole('button', { name: 'Ja, löschen' }).click()
  await nie.page.waitForTimeout(800)
  await aendern(nie, person('neu getippt'))
  await abgleichen(nie)
  pruefe('nie abgeglichen, gelöscht, neu begonnen: geht ins eigene Konto', [await hinweis(nie).count(), zeilen('athlete_documents', d)], [0, 1])
  pruefe('keine Seitenfehler', [...eins.fehler, ...zwei.fehler, ...nie.fehler], [])
})

await abschnitt('11', 'Der letzte Eintrag eines namenlosen Athleten gelöscht', async () => {
  for (const alt of ALT ? [false, true] : [false]) {
    const a = await konto('A')
    const eins = await geraet({ alt })
    await anmelden(eins, a)
    await aendern(eins, (p) => { p.profile.onboardingCompletedAt = jetzt(); p.profile.firstName = 'Person A'; p.biometrics = [{ id: 'b1', measuredOn: '2026-12-01', bodyWeightKg: 80, createdAt: jetzt() }] })
    await abgleichen(eins)
    await aendern(eins, (p) => { p.biometrics = [] })
    await abgleichen(eins)
    befund(`${alt ? 'ausgeliefert' : 'neu'}: gelöscht bleibt hier gelöscht`, [zeilen('athlete_documents', a), (await bestand(eins)).athletes[0].biometrics.length], [1, 0])
  }
})

await browser.close()
statisch.close()
vermittler.close()
if (befunde.length) console.log(`${befunde.length} Befunde (siehe oben)`)
console.log(`${ergebnisse.filter(Boolean).length} von ${ergebnisse.length} erfüllt`)
process.exit(ergebnisse.every(Boolean) ? 0 : 1)
