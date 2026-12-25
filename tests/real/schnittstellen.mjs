// Die neuen Schnittstellen des Serverschutzes mit der ECHTEN App gegen einen lokalen Stapel: Umzug einer Person zwischen zwei
// Konten, Widerruf der Zweitschrift, Beleg nach dem Widerruf gesundheitsnaher Angaben. Nur 127.0.0.1, erfundene Konten.
// Stapel mit den Migrationen von cloud/serverschutz-alte-apps, sonst wie abgleich-abschluss.mjs:
//   NEU=<bau> LEER=<emptyData() als JSON> TLS=<ordner mit k.pem, c.pem> SSZ_AUTH=… SSZ_REST=… DB=<container> node tests/real/schnittstellen.mjs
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

// 1 Team: B ist Trainer im Team von A und löscht zwei Einheiten und eine eigene Übung; A holt eine Einheit und die Übung zurück
const a = await konto(); const b = await konto()
const ga = await geraet(a); const gb = await geraet(b)
const einwilligen = async (g) => {
  const feld = g.page.getByTestId('sensitive-setting').last()
  await feld.getByTestId('sensitive-ask').click(); await feld.getByTestId('sensitive-setting-age').check(); await feld.getByTestId('sensitive-grant').click()
}
await ga.page.goto('/profil'); await einwilligen(ga); await ga.page.getByTestId('sensitive-withdraw').waitFor(); await ga.page.waitForTimeout(3000)
await aendern(ga, (ada, s) => {
  ada.name = 'Ada'; ada.profile.birthDate = '1990-05-04'
  s.role = 'coach'
  s.athletes.push({ ...structuredClone(ada), id: 'cem-1', name: 'Cem', isSelf: false, uid: randomUUID(), createdAt: '2026-11-02T08:00:00.000Z', customExercises: [{ id: 'u-cem', name: 'Kantonal', muscle: null }], workouts: [einheit('w-cem', 'Sprint'), einheit('w-zug', 'Zug')] })
})
sql(`insert into public.entitlements (user_id, product, status) values ('${a.id}', 'coach_team', 'active');
  with t as (insert into public.teams (owner_id) values ('${a.id}') returning id) insert into public.team_members (team_id, user_id, role) select id, u::uuid, r from t, (values ('${a.id}', 'owner'), ('${b.id}', 'coach')) v(u, r)`)
await abgleichen(ga)
await gb.page.evaluate(() => localStorage.setItem('kydon.team.carry', 'keep')); await abgleichen(gb); await abgleichen(gb)
const cem = async (g) => (await bestand(g)).athletes.find((x) => x.name === 'Cem')
pruefe('1 der Trainer hat Cem', (await cem(gb))?.workouts.map((w) => w.title).sort(), ['Sprint', 'Zug'])
await aendern(gb, (_x, s) => { const c = s.athletes.find((x) => x.name === 'Cem'); c.workouts = []; c.deletions = [...c.deletions, ...['w-cem', 'w-zug', 'u-cem'].map((id) => ({ area: id === 'u-cem' ? 'customExercises' : 'workouts', id, at: jetzt(), n: 1, gone: true }))]; c.customExercises = [] })
await abgleichen(gb); await abgleichen(ga); await abgleichen(ga)
pruefe('1 bei A ist alles weg', [(await cem(ga)).workouts.length, (await cem(ga)).customExercises.length], [0, 0])
await ga.page.evaluate(() => localStorage.setItem('kydon.billing.mode', 'on'))
const box = ga.page.getByTestId('team-deleted'); const stueck = box.getByTestId('team-deleted-item')
await ga.page.goto('/profil'); await stueck.first().waitFor({ timeout: 120000 }).catch(async (e) => { await ga.page.screenshot({ path: join(TLS, 'fehler.png'), fullPage: true }); console.log((await ga.page.getByTestId('team-panel').innerText().catch(() => 'kein Kasten')).slice(0, 1500), zeile(`select count(*) from public.athlete_kept`), zeile(`select count(*) from public.athlete_series where for_owner`)); throw e })
pruefe('1 die Teamverwaltung nennt drei Stücke', await stueck.count(), 3)
await stueck.filter({ hasText: 'Sprint' }).getByRole('button', { name: 'Zurückholen' }).click(); await box.getByRole('status').getByText('Zurückgeholt').waitFor({ timeout: 120000 })
await stueck.filter({ hasText: 'Kantonal' }).getByRole('button', { name: 'Zurückholen' }).click(); await stueck.nth(1).waitFor({ state: 'detached', timeout: 30000 })
await stueck.first().getByRole('button', { name: /^Endgültig/ }).click(); await box.getByRole('alertdialog').getByRole('button', { name: 'Endgültig löschen' }).click(); await stueck.first().waitFor({ state: 'detached', timeout: 30000 })
await abgleichen(ga); await abgleichen(gb); await abgleichen(ga); await abgleichen(gb)
for (const [wer, g] of [['A', ga], ['B', gb]]) pruefe(`1 ${wer} hat das Zurückgeholte, das andere bleibt weg`, [(await cem(g)).workouts.map((w) => w.title), (await cem(g)).customExercises.map((x) => x.name)], [['Sprint'], ['Kantonal']])
pruefe('1 am Server trägt der Vermerk nichts mehr, und nichts ist aufgehoben', zeile(`select payload::text || (select count(*) from public.athlete_kept where owner_id='${a.id}') from public.athlete_series where owner_id='${a.id}' and entry_id='w-zug'`), '{}0')

await ga.page.evaluate(() => localStorage.removeItem('kydon.billing.mode'))

// 2 Zweitschrift: anlegen, abgleichen, widerrufen, wieder erlauben
await ga.page.goto('/gesundheit')
const k = ga.page.getByTestId('health-key')
await k.waitFor().catch(async (e) => { console.log((await ga.page.locator('body').innerText()).slice(0, 1500)); throw e })
await k.getByRole('button', { name: /erzeugen|Phrase/ }).first().click()
await k.getByRole('checkbox').check()
await k.getByRole('button', { name: 'Schlüssel anlegen' }).click()
const knopf = k.getByRole('button', { name: 'Jetzt abgleichen' })
await knopf.click(); await ga.page.waitForTimeout(3000)
const zahl = () => zeile(`select count(*) from public.health_entries where owner_id='${a.id}' and athlete_id='athlete-1'`)
pruefe('2 die Zweitschrift steht am Server', Number(zahl()) > 0, true)
// 2b Einzeln gelöscht: der Vermerk trägt nur die Kennung, mit Nachweis, und ein zweites Gerät übernimmt es
const labor = (id) => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: jetzt(), updatedAt: jetzt() })
const gesund = async () => { await ga.page.goto('/gesundheit'); await knopf.click(); await ga.page.waitForTimeout(5000); return (await k.innerText()).includes('hochgeladen') }
const at = jetzt()
await aendern(ga, (x) => { x.health.consents = [{ category: 'lab', state: 'granted', grantedAt: at, withdrawnAt: null, version: '2026-08-29' }]; x.health.labs = [labor('l1'), labor('l2')]; x.health.updatedAt = jetzt() })
pruefe('2b hochgeladen', [await gesund(), zahl()], [true, '3'])
await aendern(ga, (x) => { x.health.labs = x.health.labs.filter((l) => l.id !== 'l2'); x.deletions = [...x.deletions, { area: 'labs', id: 'l2', at: jetzt(), n: 1, gone: true }] })
pruefe('2b gelöscht', await gesund(), true)
pruefe('2b ein Vermerk mit Kennung, der Rest lebt', zeile(`select count(*) filter (where deleted_at is not null and erased and payload <> 'v1.' and octet_length(payload) <= 512), count(*) filter (where deleted_at is null) from public.health_entries where owner_id='${a.id}' and athlete_id='athlete-1'`), '1|2')
pruefe('2b Nachweis', zeile(`select reason, entries from public.health_deletions where owner_id='${a.id}'`), 'deleted|1')

await k.getByRole('button', { name: 'Zweitschrift löschen' }).click()
await k.getByRole('button', { name: 'Vom Server löschen' }).click()
const beleg = k.getByTestId('health-withdrawn')
await beleg.waitFor()
pruefe('2 der Beleg des Servers steht da', (await beleg.innerText()).includes('Dort liegt nichts mehr davon'), true)
pruefe('2 am Server liegt nichts', zahl(), '0')
pruefe('2 der Beleg nennt die Kennung des früher Gelöschten', /ohne Inhalt.*: 1/.test(await beleg.innerText()), true)
pruefe('2 der Widerruf ist vermerkt', zeile(`select count(*) from public.health_withdrawals where owner_id='${a.id}' and athlete_id='' and lifted_at is null`), '1')
await beleg.getByRole('button').click(); await beleg.waitFor({ state: 'detached' })
pruefe('2 wieder erlaubt, der Nachweis bleibt', zeile(`select count(*) from public.health_withdrawals where owner_id='${a.id}' and lifted_at is not null`), '1')

// 3 Widerruf der gesundheitsnahen Angaben: «entfernt» erst, wenn der Server nichts mehr zählt
const c = await konto(); const gc = await geraet(c)
await gc.page.goto('/profil'); await einwilligen(gc); await gc.page.getByTestId('sensitive-withdraw').waitFor()
await aendern(gc, (x) => { x.name = 'Eva'; x.profile.restingHr = 48 })  // ohne Namen und Messung geht ein Platzhalter nie hoch
await gc.page.goto('/profil')
await gc.page.getByTestId('sensitive-withdraw').waitFor(); await gc.page.waitForTimeout(4000); await abgleichen(gc)
const puls = () => zeile(`select count(*) from public.athlete_documents where owner_id='${c.id}' and document->'profile'->>'restingHr' = '48'`)
pruefe('3 mit Einwilligung steht der Ruhepuls dort', puls(), '1')
await gc.page.getByTestId('sensitive-withdraw').click()
await gc.page.getByTestId('sensitive-proof').waitFor({ timeout: 120000 })
pruefe('3 der Beleg', await gc.page.getByTestId('sensitive-proof').innerText(), 'Vom Server bestätigt: In deinem Bestand steht davon nichts mehr.')
pruefe('3 und er stimmt', puls(), '0')

// 4 Umzug: C gibt den Code, D beantragt; bis der Betreiber entscheidet, ändert sich nichts
const d = await konto(); const gd = await geraet(d)
await aendern(gd, (x) => { x.name = 'Dora' }); await abgleichen(gd)
const wo = () => zeile(`select string_agg(case owner_id when '${c.id}' then 'C' else 'D' end || ':' || (document->>'name'), ' ' order by document->>'name') from public.athlete_documents where owner_id in ('${c.id}', '${d.id}') and deleted_at is null`)
const zug = (g) => g.page.getByTestId('person-move')
await gc.page.goto('/profil')
await zug(gc).getByRole('button', { name: 'Aus diesem Konto abgeben' }).click()
await zug(gc).getByRole('combobox').selectOption({ label: 'Eva' })
await zug(gc).getByRole('button', { name: 'Code erstellen' }).click()
const code = await gc.page.getByTestId('person-move-code').innerText()
await gd.page.goto('/profil')
await zug(gd).getByRole('button', { name: 'Für dieses Konto beantragen' }).click()
await zug(gd).getByRole('textbox').fill(code); await zug(gd).getByRole('button', { name: 'Ansehen' }).click()
await zug(gd).getByRole('alertdialog').getByText('Eva').waitFor()
await zug(gd).getByRole('button', { name: 'Umzug beantragen' }).click(); await gd.page.getByTestId('person-move-done').waitFor()
await zug(gd).getByTestId('person-moves').getByText('wartet auf die Prüfung').waitFor()
await abgleichen(gd); await abgleichen(gc)
pruefe('4 beantragt, nichts umgezogen', [wo(), (await bestand(gd)).athletes.map((x) => x.name)], ['D:Dora C:Eva', ['Dora']])
const antrag = zeile(`select id from public.person_moves where to_owner='${d.id}'`)
pruefe('4 der Betreiber genehmigt', zeile(`select public.decide_person_move('${antrag}', true, 'pruefung', 'fall-1', '{"identity_from": true, "identity_to": true, "entitled": true}')->>'status'`), 'ok')
await abgleichen(gd); await abgleichen(gc)
pruefe('4 danach steht die Person nur noch bei D, unvermischt', [wo(), (await bestand(gd)).athletes.map((x) => x.name).sort(), (await bestand(gc)).athletes.map((x) => x.name).filter((n) => n === 'Eva')], ['D:Dora D:Eva', ['Dora', 'Eva'], []])
await zug(gd).getByTestId('person-moves').getByText('umgezogen').waitFor()

pruefe('keine Seitenfehler', [...ga.fehler, ...gb.fehler, ...gc.fehler, ...gd.fehler], [])
console.log(`${ergebnisse.filter(Boolean).length} von ${ergebnisse.length} erfüllt`)
await browser.close()
process.exit(ergebnisse.every(Boolean) ? 0 : 1)
