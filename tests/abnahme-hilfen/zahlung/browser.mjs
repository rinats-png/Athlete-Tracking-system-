// Z1, Z9, Z10, Z11: die gebaute App im echten Chromium gegen die echten Funktionen am lokalen Stapel,
// samt Voranfrage des Browsers. Beide Namen (App und Server) zeigen auf 127.0.0.1; nichts verlässt den Rechner.
//   node …/browser.mjs <arbeitsordner> <bau> <bestand.json> [alt]     alt: ausgelieferte Fassung, ohne Bezahlweg
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import { extname, join } from 'node:path'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , werk, bau, bestand, alt] = process.argv
const env = Object.fromEntries(readFileSync(`${werk}/zugang.env`, 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2)))
const API = env.API_URL, KEY = env.ANON_KEY, APP = 'baseline-diagnostics.netlify.app', DB = 'kydon-pruefung-platzhalter.supabase.co', GELD = 'http://127.0.0.1:12111'
const docker = (...a) => execFileSync('docker', a, { encoding: 'utf8' }).trim()
const sql = (q) => docker('exec', '-i', 'supabase_db_projekt', 'psql', '-U', 'postgres', '-qAtX', '-c', q)
const runtime = `http://${docker('inspect', '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}', 'supabase_edge_runtime_projekt')}:8081`
const tmp = mkdtempSync('/tmp/zk-'); execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=pruefung', '-keyout', `${tmp}/k`, '-out', `${tmp}/c`], { stdio: 'ignore' })
const csp = readFileSync(`${bau}/_headers`, 'utf8').match(/Content-Security-Policy: (.*)/)[1].replace(/[a-z]{20}\.supabase\.co/g, DB)
const arten = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.png': 'image/png' }
let modus = 'normal', fertig = false; const vor = []; const echt = []
const srv = https.createServer({ key: readFileSync(`${tmp}/k`), cert: readFileSync(`${tmp}/c`) }, (req, res) => {
  if (req.headers.host.startsWith(APP)) { const p = join(bau, decodeURIComponent(new URL(req.url, 'http://x').pathname)); const f = existsSync(p) && extname(p) ? p : `${bau}/index.html`; res.writeHead(200, { 'content-type': arten[extname(f)] ?? 'application/octet-stream', 'content-security-policy': csp }); return res.end(readFileSync(f)) }
  const fn = req.url.match(/^\/functions\/v1\/([^?]+)/)?.[1]
  if (fn && req.method === 'OPTIONS') vor.push({ fn, kopf: req.headers['access-control-request-headers'], origin: req.headers.origin })
  if (fn && req.method === 'POST') { echt.push(fn); if (modus === 'weg') { fertig = true; return req.socket.destroy() } }
  const ziel = new URL(fn ? runtime + req.url.replace('/functions/v1', '') : API + req.url), h = { ...req.headers, host: ziel.host }
  if (h.apikey === 'platzhalter') h.apikey = KEY
  if (h.authorization === 'Bearer platzhalter') h.authorization = `Bearer ${KEY}`
  const w = http.request(ziel, { method: req.method, headers: h }, (r) => { if (fn && req.method === 'POST' && modus === 'antwortweg') { r.resume(); r.on('end', () => { fertig = true; req.socket.destroy() }); return } res.writeHead(r.statusCode, r.headers); r.pipe(res) }); w.on('error', () => res.destroy()); req.pipe(w)
})
await new Promise((r) => srv.listen(4443, '127.0.0.1', r))
const geld = (p, b) => fetch(`${GELD}/${p}`, b ? { method: 'POST', body: JSON.stringify(b) } : undefined).then((r) => r.json())
let gut = 0, rot = 0; const soll = (nr, was, ok, ist = '') => { ok ? gut++ : rot++; console.log(`${ok ? 'ok    ' : 'MANGEL'} ${nr} ${was}${ist !== '' ? ` → ${typeof ist === 'string' ? ist : JSON.stringify(ist)}` : ''}`) }
const browser = await chromium.launch({ executablePath: process.env.KYDON_CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--no-proxy-server', '--ignore-certificate-errors', `--host-resolver-rules=MAP ${APP} 127.0.0.1:4443, MAP ${DB} 127.0.0.1:4443, MAP checkout.stripe.example 127.0.0.1:1, MAP * ~NOTFOUND`] })
async function konto(role = 'athlete') { const email = `b.${crypto.randomUUID().slice(0, 12)}@pruef.test`; const b = await (await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'Pruef-12345678', data: { role, display_name: 'Prueflauf' } }) })).json(); return { ...b, email, role } }
async function geraet(k, locale = 'de') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true, serviceWorkers: 'block', locale: 'de-DE' }), page = await ctx.newPage()
  await page.goto(`https://${APP}/impressum`)
  await page.evaluate(({ k, locale }) => { localStorage.setItem('kydon.auth', JSON.stringify({ access_token: k.access_token, refresh_token: k.refresh_token, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: k.user })); localStorage.setItem('kydon.account.v1', JSON.stringify({ name: 'Prueflauf', email: k.email, role: k.role, planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null })); localStorage.setItem('kydon.locale', locale); localStorage.setItem('kydon.whatsnew.seen', '9999-12-31'); localStorage.setItem('kydon.sync.enabled', 'off') }, { k, locale })
  // Leerer Bestand genau dieser Fassung (`emptyData()`), Einstieg durchlaufen.
  await page.evaluate((d) => { localStorage.setItem('kydon.data.v1', d); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.intro', 'off'); localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' })) }, readFileSync(bestand, 'utf8'))
  await page.goto(`https://${APP}/`); await page.waitForTimeout(800); return { ctx, page }
}
const aufruf = async (page, name, wie) => { const w = page.waitForResponse((r) => r.url().includes(`/functions/v1/${name}`) && r.request().method() === 'POST', { timeout: 20000 }).catch(() => null); await wie(); const r = await w; return r && r.status() }
const loeschen = async (page) => {
  await page.goto(`https://${APP}/profil`); await page.getByTestId('delete-account').click()
  const d = page.getByRole('alertdialog').filter({ has: page.getByTestId('delete-account-confirm') }).or(page.getByTestId('delete-account-confirm').locator('xpath=ancestor::*[self::div][2]')).first()
  const frage = (await d.innerText()).replace(/\s+/g, ' ')
  const feld = d.locator('input:visible'); for (let i = 0; i < await feld.count(); i++) { const f = feld.nth(i); if (await f.getAttribute('type') === 'checkbox') await f.check(); else await f.fill((frage.match(/[«"]([A-ZÄÖÜ]{4,})[»"]/) ?? [, 'LÖSCHEN'])[1]) }
  return frage
}
try {
  if (!alt) {
    await geld('_steuern', { neu: true }); const k = await konto(), { page } = await geraet(k)
    await page.goto(`https://${APP}/preise`); await page.waitForTimeout(1500)
    const knopf = page.getByRole('button', { name: /kaufen|wählen|abschliessen|holen/i }); console.log('        Knöpfe:', JSON.stringify(await page.getByRole('button').allInnerTexts()).slice(0, 700))
    let ziel = ''; page.on('request', (r) => { if (r.isNavigationRequest() && r.url().includes('stripe.example')) ziel = r.url() })
    const s = await aufruf(page, 'create-checkout', async () => knopf.first().click()); await page.waitForTimeout(800)
    soll('Z1', 'Kaufen: Voranfrage gelingt, Kasse öffnet sich', s === 200 && ziel !== '', `${s} ${ziel.slice(0, 40)}`)
    const id = ziel.split('/').pop(), p = await geld('_bezahlen', { id }); void p
    sql(`insert into public.entitlements(user_id,product,status,source,stripe_customer_id,stripe_subscription_id,billing_interval) values ('${k.user.id}','athlete_plus','active','stripe','${p.abo.customer}','${p.abo.id}','yearly')`)
    for (const [f, weg, name] of [['billing-portal', '/profil', /verwalten|Kundenportal|Rechnung/i], ['change-plan', '/preise', /wechseln|kaufen|wählen|Pro/i]]) {
      const g = await geraet(k); await g.page.goto(`https://${APP}${weg}`); await g.page.waitForTimeout(2500)
      const b = g.page.getByRole('button', { name }), n = await b.count(); let st = null, was = ''
      for (let i = 0; i < n && !st; i++) { was = await b.nth(i).innerText(); st = await Promise.race([aufruf(g.page, f, () => b.nth(i).click({ timeout: 3000 }).catch(() => {})), g.page.waitForTimeout(4000).then(() => null)]) }
      soll('Z1', `${f} aus ${weg}: Voranfrage gelingt`, st === 200, `${st} über «${was}» (${n} Knöpfe)`)
    }
  }
  const k = await konto(), { page } = await geraet(k)
  const frage = await loeschen(page); console.log('        Rückfrage:', frage.slice(0, 500))
  soll('Z7', 'vor der Bestätigung ist nichts gesendet', !echt.includes('delete-account'))
  // Nur was nach der Bestätigung NEU auf der Seite steht.
  const texte = async (pg) => (await pg.locator('body').innerText()).split('\n').map((x) => x.trim()).filter(Boolean)
  for (const [was, m] of [['Verbindung reisst beim Senden ab', 'weg'], ['Antwort geht verloren, Konto ist gelöscht', 'antwortweg']]) {
    const kk = await konto(), g = await geraet(kk); await loeschen(g.page); const vorher = await texte(g.page); modus = m; fertig = false; await g.page.getByTestId('delete-account-confirm').click(); for (let i = 0; i < 60 && !fertig; i++) await g.page.waitForTimeout(250); await g.page.waitForTimeout(2500); const z = (await texte(g.page)).filter((x) => !vorher.includes(x)); modus = 'normal'
    const da = sql(`select count(*) from auth.users where id='${kk.user.id}'`) === '1'; const sagtNichts = z.some((x) => /nichts (entfernt|gelöscht)|besteht noch/i.test(x))
    soll('Z10', `${was}: die App behauptet nichts Falsches`, z.length > 0 && da === (m === 'weg') && !(!da && sagtNichts), `Konto ${da ? 'da' : 'weg'}; ${JSON.stringify(z).slice(0, 420)}`)
  }
  const s = await aufruf(page, 'delete-account', () => page.getByTestId('delete-account-confirm').click()); await page.waitForTimeout(3000)
  soll(alt ? 'Z11' : 'Z1', 'Konto löschen: Voranfrage gelingt, Konto ist weg', s === 200 && sql(`select count(*) from auth.users where id='${k.user.id}'`) === '0', String(s))
  const rest = await page.evaluate(async (w) => { const t = []; for (const [n, st] of [['local', localStorage], ['session', sessionStorage]]) for (const [a, b] of Object.entries(st)) if (w.some((x) => `${a}${b}`.includes(x))) t.push(`${n}:${a}`); for (const d of await indexedDB.databases()) await new Promise((ok) => { const r = indexedDB.open(d.name); r.onsuccess = () => { const db = r.result, na = [...db.objectStoreNames]; if (!na.length) return ok(); let off = na.length; for (const s of na) { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { if (w.some((x) => JSON.stringify(q.result).includes(x))) t.push(`idb:${d.name}/${s}`); if (!--off) ok() } } }; r.onerror = ok }); return t }, [k.user.id, k.email, k.access_token.slice(-20), 'QBESTAND'])
  soll('Z9', 'auf dem Gerät keine Kennung, Adresse, Anmeldung oder Messung mehr', rest.length === 0, rest)
  soll('Z1', 'vom Browser wirklich verlangte Kopfzeilen', vor.length > 0, [...new Set(vor.map((v) => `${v.fn}: ${v.kopf}`))])
} catch (e) { for (const c of browser.contexts()) for (const q of c.pages()) console.log('        Seite:', q.url(), (await q.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300)); soll('Lauf', 'abgebrochen', false, e.message.slice(0, 500)) }
console.log(`\n${gut} erfüllt, ${rot} Mängel`); await browser.close(); srv.closeAllConnections(); srv.close(); process.exit(0)
