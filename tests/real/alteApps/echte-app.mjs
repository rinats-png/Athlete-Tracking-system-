// Was die AUSGELIEFERTE App (d951eec9, Schema 48, ohne Fassungskopf) tut, wenn der Server sie abweist, und was aus ihrem Ungesendeten wird.
// Echte Bauten im Browser MIT Service Worker gegen den lokalen Stapel (Datenbank, Anmeldedienst, PostgREST, alle Migrationen).
//   bash scripts/cloud/bau.sh <dist>   je einmal hier (NEU) und in einem Arbeitsbaum von d951eec9 (ALT)
//   SSZ_PREFIX=<name> bash tests/real/serverschutz/stapel.sh <ordner>; set -a; . <ordner>/stapel.env; set +a
//   ALT=<dist> NEU=<dist> ORDNER=<leerer ordner> node tests/real/alteApps/echte-app.mjs       NUR=1,3 führt nur diese Abschnitte aus
// Eingaben stehen direkt im Speicher des Geräts, wie eine Eingabe sie hinterliesse. Alle Konten und Angaben sind erfunden.
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import { extname, join } from 'node:path'
import { chromium } from 'playwright'

const { ALT, NEU, ORDNER, SSZ_REST: REST, SSZ_AUTH: AUTH, SSZ_PREFIX: N } = process.env
for (const u of [REST, AUTH]) if (!/^http:\/\/(127|172|192\.168|10)\.[\d.]+:\d+$/.test(u ?? '')) throw new Error('nur der lokale Stapel')
const SERVER = 'kydon-pruefung-platzhalter.supabase.co'
const TLS_PORT = Number(process.env.TLS_PORT ?? 54893)
const an = (n) => !process.env.NUR || process.env.NUR.split(',').includes(n)
const psql = (q, rolle = 'postgres') => execFileSync('docker', ['exec', '-i', `${N}_db`, 'psql', '-U', rolle, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'], { input: q, encoding: 'utf8' }).trim()
const warte = (ms) => new Promise((r) => setTimeout(r, ms))

mkdirSync(ORDNER, { recursive: true })
const [KEY, CERT] = ['k.pem', 'c.pem'].map((f) => join(ORDNER, f))
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=pruefung', '-keyout', KEY, '-out', CERT], { stdio: 'ignore' })
const abweisungen = []
const vermittler = https.createServer({ key: readFileSync(KEY), cert: readFileSync(CERT) }, (req, res) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'access-control-expose-headers': 'content-range' }
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end()
  const m = req.url.match(/^\/(auth|rest)\/v1(\/.*)$/)
  if (!m) return res.writeHead(404, cors).end()
  const ziel = new URL(m[1] === 'auth' ? AUTH : REST)
  const r = http.request({ host: ziel.hostname, port: ziel.port, method: req.method, path: m[2], headers: { ...req.headers, host: ziel.host } }, (a) => {
    if (a.statusCode === 426) abweisungen.push(`${req.method} ${m[2].split('?')[0]}`)
    res.writeHead(a.statusCode, { ...a.headers, ...cors }); a.pipe(res)
  })
  r.on('error', () => res.destroy())
  req.pipe(r)
}).listen(TLS_PORT, '127.0.0.1')

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
const offen = []
/** Ein Ort, an dem erst die alte, nach `ausliefern()` die neue App liegt. Ein Service Worker gehört zu genau einem Ort. */
async function ort(dist) {
  const o = { dist }
  const s = http.createServer((req, res) => {
    let f = join(o.dist, decodeURIComponent(req.url.split('?')[0]))
    if (!existsSync(f) || !extname(f)) { if (extname(f)) return res.writeHead(404).end(); f = join(o.dist, 'index.html') }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(f))
  })
  await new Promise((r) => s.listen(0, '127.0.0.1', r)); offen.push(s)
  o.url = `http://127.0.0.1:${s.address().port}`
  o.ausliefern = () => { o.dist = NEU }
  return o
}

const fest = '/opt/pw-browsers/chromium'
const browser = await chromium.launch({ ...(existsSync(fest) ? { executablePath: fest } : {}), args: ['--no-proxy-server', `--host-resolver-rules=MAP ${SERVER} 127.0.0.1:${TLS_PORT}, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`, '--ignore-certificate-errors'] })
const ergebnisse = []
let letzte = null
const pruefe = (name, ist, soll) => {
  const ok = JSON.stringify(ist) === JSON.stringify(soll)
  ergebnisse.push(ok)
  console.log(`${ok ? 'ok    ' : 'NICHT '} ${name}${ok ? '' : `: ${JSON.stringify(ist)} (erwartet ${JSON.stringify(soll)})`}`)
}
const notiz = (name, wert) => console.log(`MASS   ${name}: ${JSON.stringify(wert)}`)
const abschnitt = async (n, titel, fn) => {
  if (!an(n)) return
  console.log(`--- ${n} ${titel}`)
  try { await fn() } catch (e) {
    ergebnisse.push(false)
    if (letzte) { await letzte.screenshot({ path: join(ORDNER, `fehler-${n}.png`), fullPage: true }).catch(() => {}); console.log(letzte.url(), (await letzte.locator('body').innerText().catch(() => '')).slice(0, 1200)) }
    console.log(`NICHT  Abschnitt ${n} abgebrochen: ${String(e.message).slice(0, 600)}`)
  }
}

async function konto() {
  const k = { email: `${randomUUID()}@example.invalid`, passwort: randomUUID() }
  const j = await (await fetch(`${AUTH}/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: k.email, password: k.passwort, data: { display_name: 'Probe' } }) })).json()
  return Object.assign(k, { id: j.user.id })
}
async function geraet(dist) {
  const o = await ort(dist)
  const context = await browser.newContext({ baseURL: o.url, ignoreHTTPSErrors: true, serviceWorkers: 'allow', locale: 'de-DE', viewport: { width: 412, height: 915 }, reducedMotion: 'reduce' })
  const g = { ...o, o, context, fehler: [] }
  const page = (letzte = g.page = await context.newPage())
  page.on('pageerror', (e) => g.fehler.push(e.message))
  await page.goto('/icon-192.png')
  await page.evaluate((werte) => { for (const [k, v] of Object.entries(werte)) localStorage.setItem(k, v) }, {
    'kydon.theme': 'dark', 'kydon.locale': 'de', 'kydon.intro': 'off', 'kydon.whatsnew.seen': '9999-12-31', 'kydon.mode': 'guest', 'kydon.sync.enabled': 'on', 'kydon.device': randomUUID(),
    'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }),
  })
  return g
}
const jetzt = () => new Date().toISOString()
const bestand = (g) => g.page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') ?? 'null'))
async function anmelden(g, k) {
  await g.page.goto('/')
  await g.page.locator('input[type=email]').fill(k.email)
  await g.page.locator('input[type=password]').fill(k.passwort)
  await g.page.locator('form button[type=submit]').click()
  await g.page.waitForFunction((e) => (localStorage.getItem('kydon.account.v1') ?? '').includes(e), k.email, { timeout: 30_000 })
  await warte(1500)
}
/** Den Bestand ändern, wie es eine Eingabe täte; die App liest ihn beim nächsten Aufruf. */
async function aendern(g, fn) {
  let s = await bestand(g)
  if (!s) { await g.page.goto('/'); await g.page.waitForFunction(() => localStorage.getItem('kydon.data.v1') != null, null, { timeout: 8000 }).catch(() => {}); s = await bestand(g) }
  s ??= structuredClone(LEER)
  fn(s.athletes.find((a) => a.id === s.activeAthleteId) ?? s.athletes[0], s)
  await g.page.goto('/icon-192.png')
  await g.page.evaluate((v) => localStorage.setItem('kydon.data.v1', v), JSON.stringify(s))
}
const LEER = { version: 48, testDays: [], branding: null, lastExportAt: null, role: null, activeAthleteId: 'athlete-1', athletes: [{ id: 'athlete-1', name: '', profile: {}, biometrics: [], assessments: [], results: [], observations: [], diary: [], workouts: [] }] }
const person = (id, name) => (p, s) => { if (s.activeAthleteId === p.id) s.activeAthleteId = id; p.id = id; p.name = name; p.profile = { ...p.profile, birthDate: '1990-01-01', onboardingCompletedAt: jetzt() } }
const einheit = (id, title) => ({ id, title, day: '2026-12-01', createdAt: jetzt(), updatedAt: jetzt(), exercises: [], durationMin: 30, rpe: 5 })
const eintragen = (id, title) => (p) => { p.workouts = [...(p.workouts ?? []), einheit(id, title)] }
const einheiten = async (g) => (await bestand(g))?.athletes.flatMap((a) => (a.workouts ?? []).map((w) => w.id)).sort() ?? []
async function abgleichen(g) {
  await g.page.goto('/profil')
  await g.page.getByRole('button', { name: 'Jetzt abgleichen' }).first().click({ timeout: 30_000 })
  await warte(2500)
  await g.page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /Jetzt abgleichen/i.test(b.textContent) && !b.disabled), null, { timeout: 30_000 }).catch(() => {})
}
const dort = (k) => psql(`select string_agg(entry_id, ',' order by entry_id) from public.athlete_series where owner_id='${k.id}' and kind='workout' and deleted_at is null`)
const personen = (k) => psql(`select count(*) from public.athlete_documents where owner_id='${k.id}' and deleted_at is null`)
const bis = async (fn, soll, ms = 60_000) => { const t = Date.now(); while (Date.now() - t < ms) { if ((await fn()) === soll) return Date.now() - t; await warte(250) } return null }

const PRODUKT = psql("select p from unnest(array['coach_club','coach_team','coach_pro','coach_business','coach']) p where public.coach_seats(p) >= 2 limit 1") || 'coach_club'
const BELEG = 'Prüfung am lokalen Stapel: alte Geräte füllen Geleertes wieder'
const sperren = () => psql(`select public.set_app_gate('documents', 58, '${BELEG}'); select public.set_app_gate('health', 58, '${BELEG}')`)
const freigeben = () => psql("select public.set_app_gate('documents', 0); select public.set_app_gate('health', 0)")
psql("alter role authenticator set pgrst.db_pre_request = 'public.check_app_version'; notify pgrst, 'reload config'", 'supabase_admin')
psql('insert into public.app_releases (schema_version) values (58) on conflict do nothing')
await warte(1500)

/** Ausgangslage: die alte App hat eine Person mit einer Einheit abgeglichen. */
async function altMitBestand(k) {
  const g = await geraet(ALT)
  await anmelden(g, k)
  await aendern(g, (p, s) => { person('person-a', 'Person A')(p, s); eintragen('w1', 'Alt eins')(p) })
  await abgleichen(g)
  await g.page.waitForFunction(() => navigator.serviceWorker.controller != null, null, { timeout: 60_000 })
  return g
}
/** Das neue Gerät meldet sich einmal, damit die Grenze gehoben werden darf (sonst weist die Datenbank das Heben ab). */
async function neuesGeraet(k) {
  const g = await geraet(NEU)
  await anmelden(g, k)
  await aendern(g, (p) => { p.profile = { ...p.profile, onboardingCompletedAt: jetzt() } })
  await abgleichen(g)
  return g
}
{ const k = await konto(); const g = await geraet(NEU); await anmelden(g, k); await aendern(g, (p, s) => person('person-v', 'Vorab')(p, s)); await abgleichen(g); pruefe('Der Fassungskopf der neuen App kommt an', psql(`select count(*) from public.app_sessions where user_id='${k.id}' and schema_version=58`), '1'); await g.context.close() }

await abschnitt('1', 'Abgewiesen: was die alte App zeigt, was aus ihrem Ungesendeten wird, und die Aktualisierung', async () => {
  const k = await konto()
  const g = await altMitBestand(k)
  pruefe('Ausgang: abgeglichen', [dort(k), await einheiten(g)], ['w1', ['w1']])
  sperren()
  abweisungen.length = 0
  await aendern(g, eintragen('w2', 'Ungesendet'))
  await g.page.goto('/')
  await warte(6000)
  notiz('von selbst abgewiesen', [...new Set(abweisungen)])
  pruefe('von selbst: kein Hinweis auf dem Bildschirm', await g.page.getByTestId('sync-attention').count(), 0)
  await abgleichen(g)
  const tafel = (await g.page.getByTestId('sync-panel').innerText()).replace(/\s+/g, ' ')
  notiz('Abgleich im Profil der alten App', tafel)
  await g.page.getByTestId('sync-panel').screenshot({ path: join(ORDNER, 'alt-abgewiesen.png') })
  pruefe('auch nach «Jetzt abgleichen» steht nirgends ein Fehler oder ein Grund', /aktualisier|zu alt|fehl|nicht geklappt|versuch/i.test(tafel), false)
  for (let i = 0; i < 3; i++) { await g.page.reload(); await warte(3500) }
  pruefe('nichts angekommen, auf dem Gerät alles da, auch nach dreimal Laden', [dort(k), await einheiten(g)], ['w1', ['w1', 'w2']])
  pruefe('angemeldet geblieben', await g.page.evaluate(() => localStorage.getItem('kydon.auth') != null), true)

  // Auslieferung: Das offene Fenster der alten App fragt beim Zurückkehren nach und lädt von selbst neu.
  await g.page.goto('/profil'); await warte(1500)
  g.o.ausliefern()
  await g.page.evaluate(() => { window.alt = 1; window.dispatchEvent(new Event('online')) })
  const ms = await bis(() => g.page.evaluate(() => window.alt ?? 0).catch(() => 1), 0)
  notiz('die alte App hat sich selbst ersetzt nach ms', ms)
  pruefe('die alte App ersetzt sich ohne Zutun', ms != null, true)
  const an = await bis(() => dort(k), 'w1,w2', 90_000)
  notiz('Ungesendetes im Konto nach weiteren ms', an)
  pruefe('danach geht das Ungesendete von selbst ins Konto', [dort(k), await einheiten(g)], ['w1,w2', ['w1', 'w2']])
  pruefe('ohne Rückfrage', await g.page.locator('[data-testid="sync-attention"]').count(), 0)
  pruefe('keine Seitenfehler', g.fehler, [])
  await g.context.close(); freigeben()
})

await abschnitt('2', 'Konto geleert: die alte App füllt es ohne Grenze wieder, mit Grenze nicht', async () => {
  for (const mit of [false, true]) {
    const k = await konto()
    const g = await altMitBestand(k)
    if (mit) sperren()
    // Wie «Alle Daten löschen, auch im Konto» am anderen Gerät: das Konto ist leer, dieses Gerät weiss davon nichts.
    psql(`delete from public.athlete_series where owner_id='${k.id}'; delete from public.athlete_documents where owner_id='${k.id}'`)
    await aendern(g, eintragen('w2', 'Ungesendet'))
    await abgleichen(g)
    pruefe(mit ? 'mit Grenze: das Konto bleibt leer' : 'ohne Grenze (Gegenprobe): die alte App hat es wieder gefüllt', personen(k), mit ? '0' : '1')
    if (mit) {
      pruefe('auf dem Gerät ist alles noch da', await einheiten(g), ['w1', 'w2'])
      g.o.ausliefern()
      await g.page.evaluate(() => { window.alt = 1; window.dispatchEvent(new Event('online')) })
      await bis(() => g.page.evaluate(() => window.alt ?? 0).catch(() => 1), 0)
      await g.page.goto('/profil'); await warte(8000)
      notiz('nach der Aktualisierung', { konto: personen(k), geraet: await einheiten(g), fragen: await g.page.locator('[data-testid$="-question"], [data-testid="sync-attention"]').evaluateAll((l) => l.map((x) => `${x.dataset.testid}:${x.dataset.kind ?? ''}: ${x.innerText.replace(/\s+/g, ' ').slice(0, 200)}`)) })
      pruefe('auch die neue App füllt es nicht von selbst; auf dem Gerät ist alles da', [personen(k), await einheiten(g)], ['0', ['w1', 'w2']])
    }
    await g.context.close(); freigeben()
  }
})

await abschnitt('3', 'Person auf einem neuen Gerät gelöscht, das alte trägt noch Ungesendetes', async () => {
  const k = await konto()
  const alt = await altMitBestand(k)
  const neu = await neuesGeraet(k)
  pruefe('Ausgang: beide tragen die Person', (await bestand(neu)).athletes.some((a) => a.name === 'Person A'), true)
  sperren()
  psql(`update public.athlete_documents set deleted_at=now(), document='{}'::jsonb where owner_id='${k.id}' and athlete_id='person-a'`)
  psql(`update public.athlete_series set deleted_at=now() where owner_id='${k.id}' and athlete_id='person-a'`)
  await aendern(alt, eintragen('w2', 'Ungesendet'))
  await abgleichen(alt)
  pruefe('alte App: nichts lebt wieder auf, das Ungesendete bleibt auf dem Gerät', [dort(k), await einheiten(alt)], ['', ['w1', 'w2']])
  alt.o.ausliefern()
  await alt.page.evaluate(() => { window.alt = 1; window.dispatchEvent(new Event('online')) })
  await bis(() => alt.page.evaluate(() => window.alt ?? 0).catch(() => 1), 0)
  await alt.page.goto('/profil'); await warte(8000)
  notiz('nach der Aktualisierung', { dort: dort(k), geraet: await einheiten(alt), hinweise: await alt.page.locator('[data-testid="sync-attention"], [data-testid^="sync-conflict"], [data-testid="sync-panel"]').evaluateAll((l) => l.map((x) => x.innerText.replace(/\s+/g, ' ').slice(0, 700))) })
  pruefe('nach der Aktualisierung: nichts lebt von selbst wieder auf, das Ungesendete ist noch da', [dort(k), (await einheiten(alt)).includes('w2')], ['', true])
  await alt.context.close(); await neu.context.close(); freigeben()
})

await abschnitt('4', 'Konto gelöscht: die alte App legt nichts wieder an, auch nicht unter einem neuen Konto', async () => {
  const k = await konto()
  const g = await altMitBestand(k)
  sperren()
  psql(`select public.begin_account_deletion('${k.id}'); select public.delete_account_data('${k.id}')`)
  psql(`delete from auth.users where id='${k.id}'`, 'supabase_admin')
  await aendern(g, eintragen('w2', 'Ungesendet'))
  await abgleichen(g).catch(() => {})
  notiz('Hinweis der alten App', await g.page.getByTestId('sync-attention').allInnerTexts())
  pruefe('kein Rest am Server, auf dem Gerät alles da', [personen(k), dort(k), await einheiten(g)], ['0', '', ['w1', 'w2']])
  await g.context.close(); freigeben()
})

await abschnitt('5', 'Rückfall: Grenze wieder 0, die alte App holt alles nach', async () => {
  const k = await konto()
  const g = await altMitBestand(k)
  sperren()
  await aendern(g, eintragen('w2', 'Ungesendet'))
  await abgleichen(g)
  pruefe('gesperrt', dort(k), 'w1')
  freigeben()
  await abgleichen(g)
  pruefe('wieder frei: ohne Zutun vollständig', dort(k), 'w1,w2')
  await g.context.close()
})

await abschnitt('6', 'Teamwechsel, während die alte App gesperrt ist: Sie räumt das Gerät nicht', async () => {
  const chef = await konto()
  psql(`insert into public.entitlements (user_id, product, source) values ('${chef.id}', '${PRODUKT}', 'manual'); insert into public.teams (owner_id, name) values ('${chef.id}', 'T')`)
  const rein = (k) => psql(`insert into public.team_members (team_id, user_id, role) select id, '${k.id}', 'coach' from public.teams where owner_id='${chef.id}'`)
  // a) Trainer im eigenen Bestand tritt am neuen Gerät einem Team bei, das alte trägt Ungesendetes.
  const a = await konto()
  const ga = await altMitBestand(a)
  // b) Trainer im Team wird entfernt, das alte Gerät trägt den Teambestand.
  const b = await konto()
  rein(b)
  const gb = await geraet(ALT)
  await anmelden(gb, b)
  await aendern(gb, (p, s) => person('person-t', 'Teamperson')(p, s))
  await abgleichen(gb) // Wechsel in den Teambestand: hier räumt die alte App, wie immer.
  await aendern(gb, (p, s) => { person('person-t', 'Teamperson')(p, s); eintragen('t1', 'Im Team')(p) })
  await abgleichen(gb)
  pruefe('Ausgang: b arbeitet im Bestand des Teams', dort(chef), 't1')
  sperren()
  rein(a)
  psql(`delete from public.team_members where user_id='${b.id}'`)
  await aendern(ga, eintragen('w2', 'Ungesendet')); await abgleichen(ga)
  await aendern(gb, eintragen('t2', 'Ungesendet')); await abgleichen(gb)
  pruefe('beide Geräte behalten alles', [await einheiten(ga), await einheiten(gb)], [['w1', 'w2'], ['t1', 't2']])
  pruefe('am Server kam nichts dazu', [dort(a), dort(chef)], ['w1', 't1'])
  for (const g of [ga, gb]) {
    g.o.ausliefern()
    await g.page.evaluate(() => { window.alt = 1; window.dispatchEvent(new Event('online')) })
    await bis(() => g.page.evaluate(() => window.alt ?? 0).catch(() => 1), 0)
    await g.page.goto('/profil'); await warte(10_000)
  }
  // Die neue App räumt beim Wechsel ebenfalls, legt Ungesendetes aber vorher in eine Sicherung, die im Profil steht.
  const sicherung = async (g) => {
    if (!(await g.page.getByTestId('sync-unsent-save').count())) return []
    const [datei] = await Promise.all([g.page.waitForEvent('download'), g.page.getByTestId('sync-unsent-save').first().click()])
    return [...new Set(readFileSync(await datei.path(), 'utf8').match(/"(?:w|t)\d"/g) ?? [])].sort()
  }
  const [sa, sb] = [await sicherung(ga), await sicherung(gb)]
  notiz('nach der Aktualisierung', { sicherungA: sa, sicherungB: sb, konten: [dort(a), dort(b), dort(chef)] })
  pruefe('a: Ungesendetes ging noch ins eigene Konto', dort(a), 'w1,w2')
  pruefe('b: Ungesendetes liegt in der Sicherung auf dem Gerät, nicht im fremden Bestand', [sb.includes('"t2"'), dort(chef)], [true, 't1'])
  await ga.context.close(); await gb.context.close(); freigeben()
})

/** Ein Team mit Inhaber, dazu «hinein» und «hinaus», wie es ein anderes Gerät täte. */
async function team() {
  const chef = await konto()
  psql(`insert into public.entitlements (user_id, product, source) values ('${chef.id}', '${PRODUKT}', 'manual'); insert into public.teams (owner_id, name) values ('${chef.id}', 'T')`)
  return {
    chef,
    hinein: (k) => psql(`insert into public.team_members (team_id, user_id, role) select id, '${k.id}', 'coach' from public.teams where owner_id='${chef.id}'`),
    hinaus: (k) => psql(`delete from public.team_members where user_id='${k.id}'`),
  }
}
/** Altes Gerät eines Trainers, das den Teambestand abgeglichen trägt. */
async function altImTeam(k) {
  const g = await geraet(ALT)
  await anmelden(g, k)
  await aendern(g, (p, s) => person('person-t', 'Teamperson')(p, s))
  await abgleichen(g) // Wechsel in den Teambestand: hier räumt die alte App, wie immer.
  await aendern(g, (p, s) => { person('person-t', 'Teamperson')(p, s); eintragen('t1', 'Im Team')(p) })
  await abgleichen(g)
  return g
}

await abschnitt('7', 'Teamwechsel VOR dem Heben, das alte Gerät hat danach nicht mehr abgeglichen', async () => {
  const t = await team()
  const a = await konto(); const ga = await altMitBestand(a)
  const b = await konto(); t.hinein(b); const gb = await altImTeam(b)
  t.hinein(a); t.hinaus(b)
  sperren()
  for (const n of [2, 3]) {
    await aendern(ga, eintragen(`w${n}`, 'Ungesendet')); await abgleichen(ga)
    await aendern(gb, eintragen(`t${n}`, 'Ungesendet')); await abgleichen(gb)
  }
  pruefe('beide Geräte behalten alles, auch nach mehreren Läufen', [await einheiten(ga), await einheiten(gb)], [['w1', 'w2', 'w3'], ['t1', 't2', 't3']])
  await ga.context.close(); await gb.context.close(); freigeben()
})

await abschnitt('8', 'Rückfall nach einem Teamwechsel während der Sperre: Grenze 0 löscht nichts', async () => {
  const t = await team()
  const a = await konto(); const ga = await altMitBestand(a)
  const b = await konto(); t.hinein(b); const gb = await altImTeam(b)
  sperren()
  t.hinein(a); t.hinaus(b)
  await aendern(ga, eintragen('w2', 'Ungesendet')); await abgleichen(ga)
  await aendern(gb, eintragen('t2', 'Ungesendet')); await abgleichen(gb)
  freigeben()
  for (const n of [3, 4]) {
    await aendern(ga, eintragen(`w${n}`, 'Danach')); await abgleichen(ga)
    await aendern(gb, eintragen(`t${n}`, 'Danach')); await abgleichen(gb)
  }
  pruefe('beide Geräte behalten alles', [await einheiten(ga), await einheiten(gb)], [['w1', 'w2', 'w3', 'w4'], ['t1', 't2', 't3', 't4']])
  pruefe('a: alles liegt im eigenen Konto; b: im Team kam nichts mehr dazu', [dort(a), dort(t.chef)], ['w1,w2,w3,w4', 't1'])
  gb.o.ausliefern()
  await gb.page.evaluate(() => { window.alt = 1; window.dispatchEvent(new Event('online')) })
  await bis(() => gb.page.evaluate(() => window.alt ?? 0).catch(() => 1), 0)
  await gb.page.goto('/profil'); await warte(10_000)
  const [datei] = await Promise.all([gb.page.waitForEvent('download'), gb.page.getByTestId('sync-unsent-save').first().click()])
  const inhalt = readFileSync(await datei.path(), 'utf8')
  pruefe('b: nach der Aktualisierung liegt das Ungesendete in der Sicherung', ['t2', 't3', 't4'].filter((x) => inhalt.includes(`"${x}"`)), ['t2', 't3', 't4'])
  await ga.context.close(); await gb.context.close()
})

psql("select public.set_app_gate('documents', 0); select public.set_app_gate('health', 0)")
psql("alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config'", 'supabase_admin')
await browser.close()
vermittler.close(); vermittler.closeAllConnections(); for (const s of offen) { s.close(); s.closeAllConnections() }
console.log(`${ergebnisse.filter(Boolean).length} von ${ergebnisse.length} bestanden`)
process.exitCode = ergebnisse.every(Boolean) ? 0 : 1
