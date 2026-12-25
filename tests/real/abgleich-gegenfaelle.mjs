// Fremdprüfung, zweite Runde: eigene Gegenfälle zu stillem Verlust bei Umzug und Teamverwaltung, mit der gebauten App gegen
// den lokalen Stapel. Aufruf und Umgebung wie schnittstellen.mjs. Bericht: docs/sprint/FREMDPRUEFUNG-ABGLEICH-ABSCHLUSS.md.
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import { extname, join } from 'node:path'
import { chromium } from 'playwright'

const { NEU, TLS, LEER, SSZ_AUTH, SSZ_REST, DB = 'apa_db', TOR = '54861', HAFEN = '4461' } = process.env
const APP = `http://127.0.0.1:${HAFEN}`
const SERVER = 'kydon-pruefung-platzhalter.supabase.co'
const sql = (q) => execFileSync('docker', ['exec', '-i', DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'], { input: q }).toString().trim()

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
http.createServer((req, res) => {
  let f = join(NEU, decodeURIComponent(req.url.split('?')[0]))
  if (!existsSync(f) || !extname(f)) f = join(NEU, 'index.html')
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(f))
}).listen(Number(HAFEN), '127.0.0.1')
https.createServer({ key: readFileSync(join(TLS, 'k.pem')), cert: readFileSync(join(TLS, 'c.pem')) }, (req, res) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'access-control-expose-headers': 'content-range' }
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end()
  const m = req.url.match(/^\/(auth|rest)\/v1(\/.*)$/)
  if (!m) return res.writeHead(404, cors).end()
  const ziel = new URL(m[1] === 'auth' ? SSZ_AUTH : SSZ_REST)
  const r = http.request({ host: ziel.hostname, port: ziel.port, method: req.method, path: m[2], headers: { ...req.headers, host: ziel.host } }, (a) => { res.writeHead(a.statusCode, { ...a.headers, ...cors }); a.pipe(res) })
  r.on('error', () => res.destroy())
  req.pipe(r)
}).listen(Number(TOR), '127.0.0.1')

const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
  args: ['--no-proxy-server', `--host-resolver-rules=MAP ${SERVER} 127.0.0.1:${TOR}, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`],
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

async function geraet(k) {
  const context = await browser.newContext({ baseURL: APP, ignoreHTTPSErrors: true, serviceWorkers: 'block', locale: 'de-DE', viewport: { width: 412, height: 915 }, reducedMotion: 'reduce' })
  await context.route('**/*', (route) => (['127.0.0.1', SERVER].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort()))
  context.setDefaultTimeout(180000); context.setDefaultNavigationTimeout(180000)
  const page = await context.newPage()
  const fehler = []
  page.on('pageerror', (e) => fehler.push(e.message))
  await page.goto('/icon-192.png')
  await page.evaluate(({ leer, mode }) => {
    localStorage.setItem('kydon.data.v1', leer)
    for (const [key, value] of Object.entries({ 'kydon.theme': 'dark', 'kydon.locale': 'de', 'kydon.intro': 'off', 'kydon.whatsnew.seen': '9999-12-31', 'kydon.mode': mode, 'kydon.sync.enabled': 'on', 'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }) })) localStorage.setItem(key, value)
  }, { leer: JSON.stringify(mitOnboarding()), mode: 'own' })
  await page.goto('/')
  await page.locator('input[type=email]').fill(k.email)
  await page.locator('input[type=password]').fill(k.passwort)
  await page.locator('form button[type=submit]').click()
  await page.waitForFunction(() => localStorage.getItem('kydon.auth') != null, null, { timeout: 120000 }).catch(async (e) => {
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
  await knopf.click({ timeout: 90000 }).catch(async (e) => {
    await g.page.screenshot({ path: join(TLS, 'fehler.png'), fullPage: true })
    console.log(g.page.url(), JSON.stringify(await g.page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => !k.includes('auth')).map((k) => [k, localStorage.getItem(k).slice(0, 700)])))), g.fehler)
    await g.page.waitForTimeout(30000); console.log('SPÄTER', (await g.page.locator('body').innerText()).slice(0, 200))
    throw e
  })
  await g.page.waitForTimeout(3000)
  // Zog die einzige Person weg, beginnt das Konto wieder mit dem Einstieg
  await knopf.or(g.page.getByText('Schritt 1 von 6')).first().waitFor()
}
const jetzt = () => new Date().toISOString()
const zeile = (q) => sql(q)
const einheit = (id, title) => ({ id, day: '2026-12-05', title, exercises: [], durationMin: 30, note: '', diarySessionId: '', createdAt: jetzt(), updatedAt: jetzt() })

const fragen = (g) => g.page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.sync.base.v1') ?? '{"conflicts":[]}').conflicts ?? []).map((c) => [c.area, c.id]))
const sicher = (g) => g.page.evaluate(() => Object.keys(localStorage).filter((k) => /unsent/i.test(k)).map((k) => localStorage.getItem(k).slice(0, 400)))
const mal = async (...g) => { for (const x of g) await abgleichen(x) }
const wer = async (g, name) => (await bestand(g)).athletes.find((x) => x.name === name)
const titel = async (g, name) => (await wer(g, name))?.workouts.map((w) => w.title).sort() ?? null
const loesche = (s, name, id) => { const c = s.athletes.find((x) => x.name === name); c.workouts = c.workouts.filter((w) => w.id !== id); c.deletions = [...c.deletions, { area: 'workouts', id, at: jetzt(), n: 1, gone: true }] }

{ // U Umzug genehmigt, während das zweite Gerät des alten Kontos Ungesendetes hat
  const c = await konto(); const d = await konto()
  const c1 = await geraet(c); await aendern(c1, (x, s) => { x.name = 'Cora'; s.athletes.push({ ...structuredClone(x), id: 'eva-1', name: 'Eva', isSelf: false, uid: randomUUID(), createdAt: '2026-11-02T08:00:00.000Z', workouts: [einheit('w-e', 'Lauf')] }) }); await mal(c1)
  const c2 = await geraet(c); await mal(c2)
  const d1 = await geraet(d); await aendern(d1, (x) => { x.name = 'Dora' }); await mal(d1)
  pruefe('U beide Geräte haben Eva', [await titel(c1, 'Eva'), await titel(c2, 'Eva')], [['Lauf'], ['Lauf']])
  await aendern(c2, (_x, s) => { s.athletes.find((a) => a.name === 'Eva').workouts.push(einheit('w-n', 'Nur auf C2')) })
  const zug = (g) => g.page.getByTestId('person-move')
  await c1.page.goto('/profil'); await zug(c1).getByRole('button', { name: 'Aus diesem Konto abgeben' }).click(); await zug(c1).getByRole('combobox').selectOption({ label: 'Eva' }); await zug(c1).getByRole('button', { name: 'Code erstellen' }).click()
  const code = await c1.page.getByTestId('person-move-code').innerText()
  await d1.page.goto('/profil'); await zug(d1).getByRole('button', { name: 'Für dieses Konto beantragen' }).click(); await zug(d1).getByRole('textbox').fill(code); await zug(d1).getByRole('button', { name: 'Ansehen' }).click(); await zug(d1).getByRole('button', { name: 'Umzug beantragen' }).click(); await d1.page.getByTestId('person-move-done').waitFor()
  await mal(d1); pruefe('U beantragt ist nicht umgezogen', [await titel(d1, 'Eva'), sql(`select count(*) from public.athlete_documents where owner_id='${d.id}' and deleted_at is null`)], [null, '1'])
  const m = sql(`select id from public.person_moves where to_owner='${d.id}'`)
  pruefe('U genehmigt', sql(`select public.decide_person_move('${m}', true, 'pruefung', 'fall-2', '{"identity_from": true, "identity_to": true, "entitled": true}')->>'status'`), 'ok')
  await mal(d1, c2, c1, c2)
  const da = JSON.stringify([await titel(c2, 'Eva'), await fragen(c2), await sicher(c2)])
  console.log('   C2', da.slice(0, 700)); console.log('   D', JSON.stringify(await titel(d1, 'Eva')), 'Konto', sql(`select string_agg(coalesce(document->>'name','-') || (deleted_at is null)::text, ',') from public.athlete_documents where owner_id='${c.id}'`))
  pruefe('U Ungesendetes auf C2 ist noch da, erfragt oder gesichert', /Nur auf C2|person/.test(da), true)
  pruefe('U bei D steht Eva ganz', await titel(d1, 'Eva'), ['Lauf'])
}
{ // T Trainer löscht, Inhaber hat denselben Eintrag ohne Netz geändert; danach Zurückholen und erneutes Abgleichen
  const a = await konto(); const b = await konto(); const ga = await geraet(a); const gb = await geraet(b)
  await aendern(ga, (x, s) => { x.name = 'Ada'; s.role = 'coach'; s.athletes.push({ ...structuredClone(x), id: 'cem-1', name: 'Cem', isSelf: false, uid: randomUUID(), createdAt: '2026-11-02T08:00:00.000Z', workouts: [einheit('w1', 'Sprint'), einheit('w2', 'Zug')] }) })
  sql(`insert into public.entitlements (user_id, product, status) values ('${a.id}', 'coach_team', 'active');
    with t as (insert into public.teams (owner_id) values ('${a.id}') returning id) insert into public.team_members (team_id, user_id, role) select id, u::uuid, r from t, (values ('${a.id}', 'owner'), ('${b.id}', 'coach')) v(u, r)`)
  await mal(ga); await gb.page.evaluate(() => localStorage.setItem('kydon.team.carry', 'keep')); await mal(gb, gb)
  pruefe('T der Trainer hat Cem', await titel(gb, 'Cem'), ['Sprint', 'Zug'])
  await ga.page.goto('/icon-192.png') // ohne Netz: Die offene Seite holte die Löschung sonst selbst, ehe hier geändert wird
  await aendern(gb, (_x, s) => { loesche(s, 'Cem', 'w1'); loesche(s, 'Cem', 'w2') }); await mal(gb)
  await aendern(ga, (_x, s) => { Object.assign(s.athletes.find((x) => x.name === 'Cem').workouts.find((w) => w.id === 'w1'), { title: 'Sprint geändert', updatedAt: jetzt() }) }); await mal(ga)
  console.log('   A', JSON.stringify([await titel(ga, 'Cem'), await fragen(ga)]))
  pruefe('T die Änderung des Inhabers ist da oder erfragt', JSON.stringify([await titel(ga, 'Cem')]).includes('geändert') || (await fragen(ga)).length > 0, true)
  // Zug am Server zurückholen, während der Trainer dazu etwas Neues einträgt
  await aendern(gb, (_x, s) => { s.athletes.find((x) => x.name === 'Cem').workouts.push(einheit('w3', 'Neu vom Trainer')) })
  await ga.page.evaluate(() => localStorage.setItem('kydon.billing.mode', 'on')); await ga.page.goto('/profil')
  const box = ga.page.getByTestId('team-deleted'); await box.getByTestId('team-deleted-item').filter({ hasText: 'Zug' }).getByRole('button', { name: 'Zurückholen' }).click(); await box.getByRole('status').getByText('Zurückgeholt').waitFor()
  await ga.page.evaluate(() => localStorage.removeItem('kydon.billing.mode'))
  await mal(gb, ga, gb, ga)
  for (const [w, g] of [['A', ga], ['B', gb]]) { const l = await titel(g, 'Cem'); console.log('  ', w, JSON.stringify(l), JSON.stringify(await fragen(g))); pruefe(`T ${w} hat Zurückgeholtes und Neues`, ['Zug', 'Neu vom Trainer'].every((x) => l.includes(x)), true) }
  // Mitglied löscht die ganze Person: beim Inhaber und im Konto bleibt sie
  await aendern(gb, (_x, s) => { s.athletes = s.athletes.filter((x) => x.name !== 'Cem'); s.deletions = [...s.deletions, { area: 'person', id: 'cem-1', at: jetzt(), n: 1, gone: true }] }); await mal(gb, ga)
  pruefe('T ein Mitglied löscht die Person nicht', [Boolean(await wer(ga, 'Cem')), sql(`select count(*) from public.athlete_documents where owner_id='${a.id}' and athlete_id='cem-1' and deleted_at is null`)], [true, '1'])
}
console.log(`${ergebnisse.filter(Boolean).length} von ${ergebnisse.length} erfüllt`)
await browser.close()
process.exit(ergebnisse.every(Boolean) ? 0 : 1)
