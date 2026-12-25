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

/** Liegt 20261224130000_health_delete_withdraw.sql auf diesem Stapel? */
const MIT = sql("select to_regprocedure('public.delete_health_entries(text,jsonb,text,text)') is not null") === 't'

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
/** Der Knopf heisst erst wieder so und ist frei, wenn der Abgleich fertig ist; auf einem ausgelasteten Rechner dauert das. */
const fertig = (g) => g.page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /Jetzt abgleichen/i.test(b.textContent) && !b.disabled), null, { timeout: 30_000 }).catch(() => {})
async function abgleichen(g) {
  await g.page.goto('/profil')
  await g.page.getByRole('button', { name: 'Jetzt abgleichen' }).first().click({ timeout: 20_000 })
  await g.page.waitForTimeout(2500)
  await fertig(g)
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
  await fertig(g)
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
const lebend = (tabelle, k) => Number(sql(`select count(*) from public.${tabelle} where owner_id='${k.id}' and deleted_at is null`))
const allesVon = (k) => ['athlete_documents', 'athlete_series', 'health_entries', 'health_shares', 'shared_checkins'].map((t) => zeilen(t, k))
const hinweis = (g) => g.page.getByTestId('store-owner').first()
const knopf = (g) => hinweis(g).getByRole('button', { name: 'Ja, das sind meine Daten' })
const freischalten = (k, produkt) => sql(`insert into public.entitlements(user_id, product, source) values ('${k.id}','${produkt}','manual')`)

/** Der Schalter steht am Ende des Check-ins: Antworten, speichern, teilen. */
async function zumTeilen(g) {
  await g.page.goto('/checkin'); await g.page.waitForTimeout(1500)
  const schalter = g.page.getByTestId('checkin-share-toggle')
  for (let i = 0; i < 12 && !(await schalter.count()); i++) {
    const wahl = g.page.getByRole('radio').first()
    if (await wahl.count()) await wahl.click({ force: true }).catch(() => {})
    const weiter = g.page.getByTestId('checkin-next'); const sichern = g.page.getByTestId('checkin-save')
    if (await weiter.count()) await weiter.click(); else if (await sichern.count()) await sichern.click()
    await g.page.waitForTimeout(400)
  }
  if (!(await schalter.count())) return false
  await schalter.click(); await g.page.waitForTimeout(2500)
  return true
}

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
  // Die Fassung 48 gleicht das Dokument schon von selbst ab; Gesundheitsangaben stehen darin nie.
  pruefe('zwei verschlüsselte Zeilen (Eintrag, Einwilligungen), im Dokument nichts davon', [zeilen('health_entries', a), sql(`select count(*) from public.athlete_documents where owner_id='${a.id}' and document::text like '%geheim%'`)], [2, '0'])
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
  pruefe('nach beiden Widerrufen liegt nur noch der Einwilligungsstand unter den lebenden Zeilen', lebend('health_entries', a), 1)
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
  // Der Abgleich ist dort aus: Sonst gleicht die alte App von selbst ab, und der Fall hinge vom Zeitablauf ab.
  const zwei = await geraet({ alt: true, extra: { 'kydon.sync.enabled': 'off' } })
  await anmelden(zwei, c)
  await aendern(zwei, person('Person C'))
  await einwilligen(zwei, 'symptoms')
  await aendern(zwei, (p) => { p.health.symptoms = [symptom('s1', 'geheim-c')] })
  await abmelden(zwei)
  pruefe('Ausgang: die alte App hat für C nie abgeglichen', allesVon(c), [0, 0, 0, 0, 0])
  await zwei.page.goto('/icon-192.png')
  await zwei.page.evaluate(() => localStorage.setItem('kydon.sync.enabled', 'on'))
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
  // c) die alte App hat von selbst abgeglichen, dann abgemeldet: der Vermerk ist weg, das Konto kennt den Bestand
  const e = await konto('E')
  const drei = await geraet({ alt: true })
  await anmelden(drei, e)
  await aendern(drei, person('Person E'))
  await abgleichen(drei)
  await abmelden(drei)
  pruefe('Ausgang: die alte App hat für E abgeglichen', zeilen('athlete_documents', e), 1)
  await drei.fassung('neu')
  await anmelden(drei, d)
  await abgleichen(drei)
  pruefe('fremde Person: Hinweis, nichts übertragen', [await hinweis(drei).count(), allesVon(d)], [1, [0, 0, 0, 0, 0]])
  await abmelden(drei)
  await anmelden(drei, e)
  await abgleichen(drei)
  if (await knopf(drei).count()) { await knopf(drei).click(); await drei.page.waitForTimeout(800); await abgleichen(drei) }
  pruefe('E gleicht weiter ab, nichts doppelt, nichts verloren', [await hinweis(drei).count(), sql(`select string_agg(document->>'name', ',') from public.athlete_documents where owner_id='${e.id}'`), (await bestand(drei)).athletes.map((a) => a.name)], [0, 'Person E', ['Person E']])
  pruefe('keine Seitenfehler', [...eins.fehler, ...zwei.fehler, ...drei.fehler], [])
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
  // Zu Ende warten: Ein Abbruch dieses Abgleichs ist ein eigener Fall (siebtpruefung-sofortkorrektur.spec.ts).
  await gt.page.waitForFunction((x) => JSON.parse(localStorage.getItem('kydon.sync.v1')).pool === x, inhaber.id, { timeout: 60_000 }).catch(() => {})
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
  await zumTeilen(gt)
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
  await gt.page.waitForFunction((x) => JSON.parse(localStorage.getItem('kydon.sync.v1')).pool === x, trainer.id, { timeout: 60_000 }).catch(() => {})
  // Der Vermerk steht vor dem Holen. Wer die Seite dazwischen verlässt, sieht erst die Einführung; hier wird zu Ende gewartet.
  await gt.page.waitForFunction(() => JSON.parse(localStorage.getItem('kydon.data.v1')).athletes.some((x) => x.name === 'Eigener Athlet'), null, { timeout: 60_000 })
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
  const teilen = async () => zumTeilen(g)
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

/** Eine Laborzeile, wie sie der Bildschirm anlegt; dort hat jede ihren eigenen Knopf «Löschen». */
const labor = (id, value) => ({ id, marker: 'ferritin', day: '2026-12-01', value, unit: 'µg/l', createdAt: jetzt(), updatedAt: jetzt() })
const einheit = (id, title) => ({ id, day: '2026-12-01', title, exercises: [], durationMin: 60, rpe: 5, createdAt: jetzt(), updatedAt: jetzt() })
const status = (g) => g.page.getByTestId('erase-status')

await abschnitt('12', 'Löschung und Widerruf auf dem Server, jede für sich', async () => {
  for (const alt of ALT ? [false, true] : [false]) {
    const app = alt ? 'ausgeliefert' : 'neu'
    const melde = alt ? befund : pruefe
    const a = await konto('A')
    const t = await konto('T')
    const g = await geraet({ alt })
    await anmelden(g, a)
    await aendern(g, (p, s) => { person('Person A')(p); kennung('person-a')(p, s) })
    for (const k of ['lab', 'symptoms']) await einwilligen(g, k)
    await aendern(g, (p) => { p.health.labs = [labor('l1', 41), labor('l2', 42)]; p.health.symptoms = [symptom('s1', 'geheim')]; p.workouts = [einheit('w1', 'Erste'), einheit('w2', 'Zweite')] })
    await abgleichen(g)
    const phrase = await schluesselAnlegen(g)
    await gesundheitAbgleichen(g)
    pruefe(`${app}: Ausgang`, [lebend('athlete_series', a), lebend('health_entries', a)], [2, 4])
    // Eine Abschrift je Kategorie, wie sie eine Freigabe hinterlässt.
    for (const k of ['lab', 'symptoms']) sql(`insert into public.health_shares(owner_id, coach_id, athlete_id, category, envelope, payload) values ('${a.id}','${t.id}','person-a','${k}','v1.${'a'.repeat(400)}','v1.${'a'.repeat(60)}')`)
    const zwei = await geraet({ alt, extra: { 'kydon.device': 'zweites' } })
    await anmelden(zwei, a)
    await aendern(zwei, (p) => { p.profile.onboardingCompletedAt = jetzt() })
    await abgleichen(zwei)
    await entsperren(zwei, phrase)
    await gesundheitAbgleichen(zwei)

    // Löschung über den Bildschirm.
    await g.page.goto('/training')
    await g.page.getByRole('button', { name: 'Löschen: Erste' }).click({ timeout: 20_000 })
    await abgleichen(g)
    melde(`${app}: gelöschte Einheit: Zeile ohne Inhalt und ohne Tag`, sql(`select payload::text||' '||day||' '||(deleted_at is not null) from public.athlete_series where owner_id='${a.id}' and entry_id='w1'`), '{} 1970-01-01 true')
    await gesundheit(g)
    const groesse = sql(`select max(length(payload)) from public.health_entries where owner_id='${a.id}'`)
    await g.page.getByTestId('lab-ferritin').getByRole('button').first().click()
    await g.page.getByTestId('lab-ferritin').getByRole('button', { name: 'Löschen', exact: true }).first().click()
    await g.page.waitForTimeout(3500)
    if (alt) await gesundheitAbgleichen(g)
    melde(`${app}: gelöschter Laborwert ohne weiteren Knopfdruck vom Server, Abschrift «lab» weg, «symptoms» bleibt`, [lebend('health_entries', a), sql(`select string_agg(category, ',') from public.health_shares where owner_id='${a.id}'`)], [3, 'symptoms'])
    pruefe(`${app}: die Einwilligung gilt nach der Löschung weiter`, await gilt(g, 'lab'), true)
    if (!alt) {
      pruefe('die App sagt es erst nach der Bestätigung des Servers', /Auf dem Server gelöscht: 1/.test(await status(g).innerText()), true)
      console.log(`       (längste Zeile vorher ${groesse}, Löschvermerk ${sql(`select max(length(payload)) from public.health_entries where owner_id='${a.id}' and deleted_at is not null`)} Zeichen)`)
    }

    // Widerruf: Gerät zwei hat einen Eintrag, den Gerät eins nie sah.
    await aendern(zwei, (_p, s) => { s.athletes.find((x) => x.name === 'Person A').health.symptoms.push(symptom('nur-dort', 'geheim-zwei')) })
    await gesundheitAbgleichen(zwei)
    const text = async (x) => (await status(x).count()) ? status(x).innerText() : ''
    await widerrufen(g, 'symptoms')
    await g.page.waitForTimeout(3500)
    if (alt) await gesundheitAbgleichen(g)
    melde(`${app}: nach dem Widerruf bleiben nur Laborwert und Einwilligungsstand, keine Abschrift`, [lebend('health_entries', a), zeilen('health_shares', a)], [2, 0])
    if (!alt && MIT) pruefe('der Server führt beides getrennt', sql(`select string_agg(reason||' '||entries||' '||shares, ', ' order by at) from public.health_deletions where owner_id='${a.id}' and entries > 0`), 'deleted 1 1, withdrawn 1 1, withdrawn 1 0')
    if (!alt) pruefe('nichts steht mehr aus', /Noch nicht/.test(await text(g)), false)
    await abgleichen(zwei)
    await gesundheitAbgleichen(zwei)
    const auf2 = (await bestand(zwei)).athletes.find((x) => x.name === 'Person A')
    melde(`${app}: das zweite Gerät folgt`, [auf2.workouts.map((w) => w.id), auf2.health.labs.length, auf2.health.symptoms.length], [['w2'], 1, 0])

    // «Alle Daten löschen» holt Gelöschtes nicht zurück.
    await g.page.goto('/profil')
    await g.page.getByRole('button', { name: 'Alle Daten löschen' }).click()
    await g.page.getByRole('button', { name: 'Ja, löschen' }).click()
    await g.page.waitForTimeout(800)
    await aendern(g, (p) => { p.profile.onboardingCompletedAt = jetzt() })
    await abgleichen(g)
    await gesundheitAbgleichen(g)
    const wieder = (await bestand(g)).athletes.find((x) => x.name === 'Person A')
    melde(`${app}: nach «Alle Daten löschen» kommt nur Ungelöschtes zurück`, [wieder?.workouts.map((w) => w.id), wieder?.health.labs.length, wieder?.health.symptoms.length], [['w2'], 1, 0])
    pruefe(`${app}: keine Seitenfehler`, [...g.fehler, ...zwei.fehler], [])
  }
})

await abschnitt('13', 'Ohne Verbindung und ohne Phrase, eine Person, der ganze Serverstand', async () => {
  const a = await konto('A')
  const g = await geraet()
  await anmelden(g, a)
  await aendern(g, (p, s) => { person('Person A')(p); kennung('person-a')(p, s); p.workouts = [einheit('w1', 'Erste')]; const b = structuredClone(p); person('Person B')(b); b.id = 'person-b'; s.athletes.push(b); s.role = 'coach' })
  await einwilligen(g, 'symptoms')
  await aendern(g, (p) => { p.health.symptoms = [symptom('s1', 'geheim')] })
  await abgleichen(g)
  await schluesselAnlegen(g)
  await gesundheitAbgleichen(g)
  const zwei = await geraet()
  await anmelden(zwei, a)
  await aendern(zwei, (p) => { p.profile.onboardingCompletedAt = jetzt() })
  await abgleichen(zwei)
  // Ohne Netz widerrufen: sichtbar offen, übersteht den Neustart, wird nachgeholt.
  await gesundheit(g)
  await g.context.setOffline(true)
  const z = g.page.getByTestId('consent-symptoms')
  await z.getByRole('button', { name: 'Widerrufen', exact: true }).click()
  await z.getByRole('button', { name: 'Widerrufen und löschen' }).click()
  await status(g).getByText('Noch nicht auf dem Server gelöscht').waitFor({ timeout: 30_000 })
  const vorher = lebend('health_entries', a)
  await g.context.setOffline(false)
  await gesundheit(g)
  await g.page.waitForTimeout(3000)
  pruefe('Widerruf ohne Netz: offen angezeigt, nach der Rückkehr vollzogen', [vorher > lebend('health_entries', a), await status(g).getByText('Noch nicht auf dem Server gelöscht').count()], [true, 0])
  // Eine Person löschen.
  await g.page.goto('/profil')
  await g.page.getByRole('button', { name: 'Athlet löschen' }).first().click({ timeout: 20_000 })
  await g.page.getByRole('button', { name: /^(Endgültig löschen|Ja, löschen|Löschen)$/ }).last().click()
  await abgleichen(g)
  // Diese Fassung lässt eine leere Zeile als Vermerk stehen, damit andere Geräte die Löschung erfahren. Gezählt wird Inhalt.
  const je = (t) => sql(`select coalesce(string_agg(distinct athlete_id, ','), '') from public.${t} where owner_id='${a.id}' and ${t === 'athlete_series' ? 'payload' : 'document'}::text <> '{}'`)
  const weg = (await bestand(g)).athletes[0].id === 'person-b' ? 'person-a' : 'person-b'
  for (let i = 0; i < 20 && je('athlete_documents').includes(weg); i++) await g.page.waitForTimeout(500) // der Rechner ist manchmal langsam
  pruefe('gelöschte Person: Dokument und Zeitreihen weg, Gesundheit weg oder nur noch Vermerk ohne Inhalt', [...['athlete_documents', 'athlete_series'].map((t) => je(t).includes(weg)), Number(sql(`select count(*) from public.health_entries where owner_id='${a.id}' and athlete_id='${weg}' and (deleted_at is null or length(payload) > 120)`))], [false, false, 0])
  await abgleichen(zwei)
  // Der Vermerk belegt die Löschung: Das Gerät folgt. Gefragt wird, wo er fehlt (sofortkorrektur-Prüffälle zu «sync-gone»).
  pruefe('anderes Gerät: folgt der Löschung, lädt nicht wieder hoch', [await zwei.page.getByTestId('sync-gone').count(), je('athlete_documents').includes(weg), (await bestand(zwei)).athletes.some((x) => x.id === weg)], [0, false, false])
  // Ausschalten ist Widerruf, nicht Löschung.
  const stand = [zeilen('athlete_documents', a), zeilen('athlete_series', a)]
  await g.page.goto('/profil')
  await g.page.getByRole('button', { name: 'Synchronisierung ausschalten' }).or(g.page.getByRole('button', { name: 'Ausschalten' })).first().click()
  g.geschrieben.length = 0
  await g.page.goto('/heute').catch(() => {})
  await g.page.waitForTimeout(1500)
  pruefe('ausgeschaltet: nichts geht hinaus, der Serverstand bleibt', [g.geschrieben, zeilen('athlete_documents', a), zeilen('athlete_series', a)], [[], ...stand])
  await g.page.goto('/profil')
  await g.page.getByRole('button', { name: 'Serverstand löschen' }).click()
  await g.page.getByRole('button', { name: 'Vom Server löschen' }).click()
  await g.page.getByText('Der Serverstand ist gelöscht.').waitFor({ timeout: 20_000 })
  pruefe('«Serverstand löschen»: Server leer, Gerät unverändert', [zeilen('athlete_documents', a), zeilen('athlete_series', a), (await bestand(g)).athletes.length], [0, 0, 1])
  pruefe('keine Seitenfehler', [...g.fehler, ...zwei.fehler], [])
})

await abschnitt('14', 'Erstabgleich von selbst, ohne Dateien', async () => {
  // Die ausgelieferte Fassung kennt keinen geführten Erstabgleich; sie gleicht nach dem Anmelden von selbst ab.
  const a = await konto('A')
  const g = await geraet({ extra: { 'kydon.sync.enabled': '' } })
  await anmelden(g, a)
  await aendern(g, (p, s) => { person('Person A')(p); kennung('person-a')(p, s) })
  await g.page.goto('/profil')
  for (let i = 0; i < 40 && !zeilen('athlete_documents', a); i++) await g.page.waitForTimeout(500)
  pruefe('neues Konto: der eigene Bestand geht von selbst ins eigene Konto', zeilen('athlete_documents', a), 1)
  const zwei = await geraet({ extra: { 'kydon.sync.enabled': '' } })
  await anmelden(zwei, a)
  await aendern(zwei, (p) => { p.profile.onboardingCompletedAt = jetzt() })
  await zwei.page.goto('/profil')
  await zwei.page.waitForFunction(() => (localStorage.getItem('kydon.data.v1') ?? '').includes('Person A'), null, { timeout: 30_000 })
  pruefe('zweites Gerät holt den Serverstand', (await bestand(zwei)).athletes.map((x) => x.name), ['Person A'])
  // Löschen steht nicht hinter der Bezahlstufe.
  await zwei.page.evaluate(() => localStorage.setItem('kydon.billing.mode', 'on'))
  await zwei.page.goto('/profil')
  const vorStufe = await zwei.page.getByRole('button', { name: 'Jetzt abgleichen' }).count()
  await zwei.page.getByRole('button', { name: 'Serverstand löschen' }).click({ timeout: 20_000 })
  await zwei.page.getByRole('button', { name: 'Vom Server löschen' }).click()
  await zwei.page.getByText('Der Serverstand ist gelöscht.').waitFor({ timeout: 20_000 })
  pruefe('ohne passende Stufe: kein Abgleich, aber Löschen geht', [vorStufe, zeilen('athlete_documents', a)], [0, 0])
  // Fremder Bestand: nichts übertragen.
  const b = await konto('B')
  await abmelden(g)
  await anmelden(g, b)
  await g.page.goto('/profil')
  await hinweis(g).waitFor({ timeout: 20_000 })
  await g.page.waitForTimeout(1500)
  pruefe('fremder Bestand: nichts übertragen', allesVon(b), [0, 0, 0, 0, 0])
  pruefe('keine Seitenfehler', [...g.fehler, ...zwei.fehler], [])
})

if (MIT) await abschnitt('15', 'Die ganze Zweitschrift: gelöscht, gesperrt, wieder erlaubt; ein Eintrag neu erfasst', async () => {
  const a = await konto('A')
  const g = await geraet()
  await anmelden(g, a)
  await aendern(g, (p, s) => { person('Person A')(p); kennung('person-a')(p, s) })
  await einwilligen(g, 'symptoms')
  await aendern(g, (p) => { p.health.symptoms = [symptom('s1', 'eins'), symptom('s2', 'zwei')] })
  await abgleichen(g)
  const phrase = await schluesselAnlegen(g)
  await gesundheitAbgleichen(g)
  const zwei = await geraet({ extra: { 'kydon.device': 'zweites' } })
  await anmelden(zwei, a)
  await aendern(zwei, (p) => { p.profile.onboardingCompletedAt = jetzt() })
  await abgleichen(zwei)
  await entsperren(zwei, phrase)
  await gesundheitAbgleichen(zwei)
  const alle = zeilen('health_entries', a)
  // Ohne Verbindung: vorgemerkt, nichts vorgetäuscht, nach dem Neustart nachgeholt.
  await gesundheit(g)
  await feld(g).getByRole('button', { name: 'Zweitschrift löschen' }).click()
  await g.context.setOffline(true)
  await feld(g).getByRole('button', { name: /^(Ja, löschen|Vom Server löschen|Endgültig löschen|Löschen)$/ }).click()
  await status(g).getByText('Noch nicht auf dem Server gelöscht').waitFor({ timeout: 30_000 })
  const offen = zeilen('health_entries', a)
  await g.context.setOffline(false)
  await gesundheit(g)
  await g.page.getByTestId('health-withdrawn').waitFor({ timeout: 20_000 }).catch(() => g.page.reload())
  await g.page.getByTestId('health-withdrawn').waitFor({ timeout: 20_000 })
  pruefe('ohne Verbindung vorgemerkt, danach leer, mit Nachweis', [offen === alle && alle > 0, zeilen('health_entries', a), sql(`select reason||' '||(entries=${alle}) from public.health_deletions where owner_id='${a.id}' order by at desc limit 1`)], [true, 0, 'withdrawn true'])
  await gesundheit(zwei)
  await aendern(zwei, (p) => { p.health.symptoms.push(symptom('s3', 'drei')) })
  await gesundheit(zwei)
  pruefe('das zweite Gerät lädt nichts wieder hoch', [zeilen('health_entries', a), (await bestand(zwei)).athletes[0].health.symptoms.length], [0, 3])
  await schluesselAnlegen(g)
  await gesundheitAbgleichen(g)
  pruefe('neuer Schlüssel erlaubt es wieder', [lebend('health_entries', a) >= 3, sql(`select lifted_at is not null from public.health_withdrawals where owner_id='${a.id}'`)], [true, 't'])
  // Unter derselben Kennung neu erfasst.
  const vor = lebend('health_entries', a)
  await aendern(g, (p, s) => { p.health.symptoms = p.health.symptoms.filter((x) => x.id !== 's1') })
  await g.page.evaluate((u) => localStorage.setItem('kydon.deletions.v1', JSON.stringify([{ o: u, a: 'person-a', k: 'symptom:s1', c: JSON.parse(localStorage.getItem('kydon.data.v1')).athletes[0].createdAt }])), a.id)
  await gesundheitAbgleichen(g)
  const danach = lebend('health_entries', a)
  await aendern(g, (p) => { p.health.symptoms.push(symptom('s1', 'neu')) })
  await gesundheitAbgleichen(g)
  pruefe('gelöscht, neu erfasst: bleibt hier und liegt wieder oben', [danach - vor, lebend('health_entries', a) - vor, (await bestand(g)).athletes[0].health.symptoms.map((x) => x.note).sort()], [-1, 0, ['neu', 'zwei']])
  // Ein Vermerk übersteht Widerruf und neue Erlaubnis; mit dem neuen Schlüssel ist er unlesbar und zählt nicht als Schaden.
  await aendern(g, (p) => { p.health.symptoms = p.health.symptoms.filter((x) => x.id !== 's1') })
  await g.page.evaluate((u) => localStorage.setItem('kydon.deletions.v1', JSON.stringify([{ o: u, a: 'person-a', k: 'symptom:s1', c: JSON.parse(localStorage.getItem('kydon.data.v1')).athletes[0].createdAt }])), a.id)
  await gesundheitAbgleichen(g)
  const vermerke = zeilen('health_entries', a) - lebend('health_entries', a)
  await feld(g).getByRole('button', { name: 'Zweitschrift löschen' }).click()
  await feld(g).getByRole('button', { name: 'Vom Server löschen' }).click()
  await g.page.getByTestId('health-withdrawn').waitFor({ timeout: 20_000 })
  const waehrend = zeilen('health_entries', a)
  await schluesselAnlegen(g)
  const fertigText = await gesundheitAbgleichen(g)
  pruefe('früher Gelöschtes: Vermerk nach neuer Erlaubnis wieder da, nichts «nicht lesbar»', [vermerke, waehrend, zeilen('health_entries', a) - lebend('health_entries', a), /nicht lesbar/.test(fertigText)], [1, 0, 1, false])
  pruefe('keine Seitenfehler', [...g.fehler, ...zwei.fehler], [])
})

if (!MIT) await abschnitt('16', 'Ein Server ohne die Löschfunktion', async () => {
  const a = await konto('A')
  const g = await geraet()
  await anmelden(g, a)
  await aendern(g, (p, s) => { person('Person A')(p); kennung('person-a')(p, s) })
  await einwilligen(g, 'symptoms')
  await aendern(g, (p) => { p.health.symptoms = [symptom('s1', 'eins')] })
  await abgleichen(g)
  await schluesselAnlegen(g)
  await gesundheitAbgleichen(g)
  const vor = lebend('health_entries', a)
  await widerrufen(g, 'symptoms')
  await status(g).getByText('Der Server unterstützt das Löschen einzelner Gesundheitseinträge noch nicht').waitFor({ timeout: 30_000 })
  pruefe('ehrlich gesagt, nichts als gelöscht gemeldet, der Eintrag kommt nicht zurück', [vor, lebend('health_entries', a), /Auf dem Server gelöscht/.test(await status(g).innerText()), (await bestand(g)).athletes[0].health.symptoms.length], [2, 2, false, 0])
  await gesundheitAbgleichen(g)
  pruefe('auch nach einem weiteren Abgleich', [(await bestand(g)).athletes[0].health.symptoms.length, await status(g).getByText('unterstützt das Löschen').count()], [0, 1])
  await feld(g).getByRole('button', { name: 'Zweitschrift löschen' }).click()
  await feld(g).getByRole('button', { name: /^(Ja, löschen|Vom Server löschen|Endgültig löschen|Löschen)$/ }).click()
  await feld(g).getByRole('button', { name: 'Phrase erzeugen' }).waitFor({ timeout: 20_000 })
  pruefe('«Zweitschrift löschen» wirkt auch dort', zeilen('health_entries', a), 0)
  pruefe('keine Seitenfehler', g.fehler, [])
})

/** Zwei Geräte eines Kontos, auf beiden eine Person «athlete-1»; Person A mit Zweitschrift auf dem Server. */
async function zweiErste() {
  const a = await konto('A')
  const eins = await geraet()
  await anmelden(eins, a)
  await aendern(eins, person('Person A'))
  await einwilligen(eins, 'symptoms')
  await aendern(eins, (p) => { p.health.symptoms = [symptom('s1', 'eins'), symptom('s2', 'zwei')] })
  await abgleichen(eins)
  const phrase = await schluesselAnlegen(eins)
  await gesundheitAbgleichen(eins)
  return { a, eins, phrase }
}

await abschnitt('17', 'Siebte Prüfung: Der Widerruf einer anderen Person, die gleich heisst', async () => {
  const { a, eins, phrase } = await zweiErste()
  const vor = lebend('health_entries', a)
  const zwei = await geraet({ extra: { 'kydon.device': 'zweites', 'kydon.sync.enabled': '' } })
  await anmelden(zwei, a)
  await aendern(zwei, (p) => { person('Person B')(p); p.createdAt = '2026-12-20T08:00:00.000Z' })
  await zwei.page.goto('/profil')
  await zwei.page.waitForTimeout(1500)
  if (await knopf(zwei).count()) await knopf(zwei).click()
  await abgleichen(zwei)
  pruefe('Ausgang: zwei verschiedene Personen, Rückfrage offen', [JSON.parse(await lager(zwei, 'kydon.sync.v1')).conflicts, (await bestand(zwei)).athletes.map((x) => x.name), vor], [['athlete-1'], ['Person B'], 3])
  await einwilligen(zwei, 'symptoms')
  await entsperren(zwei, phrase)
  await widerrufen(zwei, 'symptoms')
  await zwei.page.waitForTimeout(3500)
  pruefe('der Widerruf für Person B lässt die Angaben von Person A stehen', lebend('health_entries', a), vor)
  await gesundheitAbgleichen(eins)
  pruefe('Person A behält ihre Einwilligung und ihre Einträge auf ihrem eigenen Gerät', [await gilt(eins, 'symptoms'), (await bestand(eins)).athletes[0].health.symptoms.length], [true, 2])
})

await abschnitt('18', 'Siebte Prüfung: geleerter namenloser Athlet, anderswo geändert', async () => {
  const a = await konto('A')
  const g = await geraet()
  await anmelden(g, a)
  await aendern(g, (p, s) => { p.profile.onboardingCompletedAt = jetzt(); p.workouts = [einheit('w1', 'Erste')]; kennung('person-a')(p, s) })
  await abgleichen(g)
  await g.page.goto('/training')
  await g.page.getByRole('button', { name: 'Löschen: Erste' }).click({ timeout: 20_000 })
  sql(`update public.athlete_documents set document = jsonb_set(document, '{name}', '"Neuer Name"'), device_id='anderes' where owner_id='${a.id}'`)
  await abgleichen(g)
  const holen = g.page.getByRole('button', { name: /Server/ }).filter({ hasNotText: /löschen/i })
  pruefe('Ausgang: Rückfrage, einziger Knopf holt den Serverstand', [JSON.parse(await lager(g, 'kydon.sync.v1')).conflicts, await holen.count()], [['person-a'], 1])
  await holen.click()
  await g.page.waitForTimeout(3000)
  await fertig(g)
  pruefe('danach ist die Rückfrage beantwortet und der Serverstand da', [JSON.parse(await lager(g, 'kydon.sync.v1')).conflicts, (await bestand(g)).athletes[0].name], [[], 'Neuer Name'])
})

await abschnitt('19', 'Siebte Prüfung: Widerruf noch offen, dann «Alle Daten löschen»', async () => {
  const { a, eins, phrase } = await zweiErste()
  await aendern(eins, (p) => { p.health.symptoms = [] })
  await gesundheit(eins)
  await eins.page.route(`https://${SERVER}/**`, (r) => r.abort())
  await widerrufen(eins, 'symptoms')
  await eins.page.goto('/profil')
  await eins.page.getByRole('button', { name: 'Alle Daten löschen' }).click()
  const gewarnt = await eins.page.getByText('Noch nicht auf dem Server gelöscht').count()
  await eins.page.getByRole('button', { name: 'Ja, löschen' }).click()
  await eins.page.waitForTimeout(800)
  await eins.page.unroute(`https://${SERVER}/**`)
  await aendern(eins, (p) => { p.profile.onboardingCompletedAt = jetzt() })
  await abgleichen(eins)
  if (await feld(eins).getByText('Entsperrt.').count() === 0) await gesundheit(eins)
  if (await feld(eins).getByLabel('Phrase').count()) await entsperren(eins, phrase)
  await gesundheitAbgleichen(eins)
  pruefe('vor dem offenen Widerruf gewarnt', gewarnt > 0, true)
  // Ohne die Löschfunktion bleiben die Zeilen auf dem Server und der Widerruf offen; zurück kommt trotzdem nichts.
  pruefe('der Widerruf gilt weiter', [await gilt(eins, 'symptoms'), (await bestand(eins)).athletes[0].health.symptoms.length, lebend('health_entries', a)], [false, 0, MIT ? 1 : 3])
})

/** Ein zweites Gerät desselben Kontos mit einer anderen Person «athlete-1»; die Rückfrage zum Dokument steht offen. */
async function andererMensch(a, phrase) {
  const zwei = await geraet({ extra: { 'kydon.device': 'zweites', 'kydon.sync.enabled': '' } })
  await anmelden(zwei, a)
  await aendern(zwei, (p) => { person('Person B')(p); p.createdAt = '2026-12-20T08:00:00.000Z' })
  await zwei.page.goto('/profil')
  await zwei.page.waitForTimeout(1500)
  if (await knopf(zwei).count()) await knopf(zwei).click()
  await abgleichen(zwei)
  await einwilligen(zwei, 'symptoms')
  await entsperren(zwei, phrase)
  return zwei
}
const hochladen = async (g) => {
  await abgleichen(g)
  await g.page.getByRole('button', { name: 'Diesen Bestand hochladen' }).click({ timeout: 20_000 })
  await g.page.waitForTimeout(3000)
  await fertig(g)
}
const allesLoeschen = async (g) => {
  await g.page.goto('/profil')
  await g.page.getByRole('button', { name: 'Alle Daten löschen' }).click()
  const gewarnt = await g.page.getByText('Noch nicht auf dem Server gelöscht').count()
  await g.page.getByRole('button', { name: 'Ja, löschen' }).click()
  await g.page.waitForTimeout(800)
  return gewarnt > 0
}

await abschnitt('20', 'Achte Prüfung: Der angehaltene Widerruf, nachdem die Rückfrage im Profil beantwortet ist', async () => {
  const { a, eins, phrase } = await zweiErste()
  const vor = lebend('health_entries', a)
  const zwei = await andererMensch(a, phrase)
  await widerrufen(zwei, 'symptoms')
  await zwei.page.waitForTimeout(3500)
  pruefe('zuerst angehalten, mit dem Rat, im Profil zu antworten', [lebend('health_entries', a), /beantworte dort die Rückfrage/.test(await status(zwei).innerText())], [vor, true])
  await hochladen(zwei)
  await gesundheit(zwei)
  await zwei.page.waitForTimeout(3500)
  pruefe('nach der Antwort bleiben die Angaben von Person A auf dem Server', lebend('health_entries', a), vor)
  await hochladen(eins)
  await gesundheitAbgleichen(eins)
  pruefe('Person A behält Einwilligung und Einträge auf ihrem eigenen Gerät', [await gilt(eins, 'symptoms'), (await bestand(eins)).athletes[0].health.symptoms.length], [true, 2])
})

await abschnitt('21', 'Achte Prüfung: Widerruf aus der ausgelieferten App, nach der Aktualisierung «Alle Daten löschen»', async () => {
  const a = await konto('A')
  const g = await geraet({ alt: true })
  await anmelden(g, a)
  await aendern(g, person('Person A'))
  await einwilligen(g, 'symptoms')
  await aendern(g, (p) => { p.health.symptoms = [symptom('s1', 'eins'), symptom('s2', 'zwei')] })
  await abgleichen(g)
  const phrase = await schluesselAnlegen(g)
  await gesundheitAbgleichen(g)
  await widerrufen(g, 'symptoms')
  pruefe('Ausgang: hier widerrufen, auf dem Server liegt noch alles', [await gilt(g, 'symptoms'), lebend('health_entries', a)], [false, 3])
  await g.fassung('neu')
  const gewarnt = await allesLoeschen(g)
  await aendern(g, (p) => { p.profile.onboardingCompletedAt = jetzt() })
  await abgleichen(g)
  await gesundheit(g)
  if (await feld(g).getByLabel('Phrase').count()) await entsperren(g, phrase)
  await gesundheitAbgleichen(g)
  pruefe('vor dem offenen Widerruf gewarnt', gewarnt, true)
  pruefe('der Widerruf gilt weiter', [await gilt(g, 'symptoms'), (await bestand(g)).athletes[0].health.symptoms.length], [false, 0])
})

await abschnitt('22', 'Achte Prüfung: offener Widerruf, «Alle Daten löschen», Name neu eingetragen', async () => {
  const { a, eins, phrase } = await zweiErste()
  await gesundheit(eins)
  await eins.page.route(`https://${SERVER}/**`, (r) => r.abort())
  await widerrufen(eins, 'symptoms')
  pruefe('vor dem offenen Widerruf gewarnt', await allesLoeschen(eins), true)
  await eins.page.unroute(`https://${SERVER}/**`)
  await aendern(eins, person('Person A'))
  await hochladen(eins)
  await gesundheit(eins)
  if (await feld(eins).getByLabel('Phrase').count()) await entsperren(eins, phrase)
  await gesundheitAbgleichen(eins)
  await eins.page.waitForTimeout(2500)
  console.log(`       (${(await status(eins).count()) ? (await status(eins).innerText()).replace(/\s+/g, ' ') : 'kein Hinweis'})`)
  pruefe('es kommt nichts zurück', (await bestand(eins)).athletes[0].health.symptoms.length, 0)
  pruefe('der Widerruf wird vollzogen, sobald die Rückfrage beantwortet ist', lebend('health_entries', a), 1)
})

await abschnitt('23', 'Achte Prüfung: Person A mit der ausgelieferten App, Person B antwortet «Diesen Bestand hochladen»', async () => {
  const a = await konto('A')
  const eins = await geraet({ alt: true })
  await anmelden(eins, a)
  await aendern(eins, person('Person A'))
  await einwilligen(eins, 'symptoms')
  await aendern(eins, (p) => { p.health.symptoms = [symptom('s1', 'eins'), symptom('s2', 'zwei')] })
  await abgleichen(eins)
  const phrase = await schluesselAnlegen(eins)
  await gesundheitAbgleichen(eins)
  const vor = lebend('health_entries', a)
  const zwei = await andererMensch(a, phrase)
  await zwei.page.goto('/profil')
  await zwei.page.getByRole('button', { name: 'Diesen Bestand hochladen' }).waitFor({ timeout: 20_000 }).catch(() => {})
  pruefe('die Rückfrage warnt vor einer anderen Person', await zwei.page.getByTestId('sync-other-person').count(), 1)
  await widerrufen(zwei, 'symptoms')
  await hochladen(zwei)
  await gesundheit(zwei)
  await zwei.page.waitForTimeout(3500)
  pruefe('die Angaben von Person A bleiben auf dem Server', [vor, lebend('health_entries', a)], [3, 3])
  await eins.fassung('neu')
  await hochladen(eins)
  await gesundheitAbgleichen(eins)
  pruefe('Person A behält Einwilligung und Einträge, auch nach der Aktualisierung', [await gilt(eins, 'symptoms'), (await bestand(eins)).athletes[0].health.symptoms.length], [true, 2])
})

await browser.close()
statisch.close()
vermittler.close()
if (befunde.length) console.log(`${befunde.length} Befunde (siehe oben)`)
console.log(`${ergebnisse.filter(Boolean).length} von ${ergebnisse.length} erfüllt`)
process.exit(ergebnisse.every(Boolean) ? 0 : 1)
