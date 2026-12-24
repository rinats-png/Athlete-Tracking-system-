// Die Edge Function `delete-account`, unverändert ausgeführt, gegen den echten Stapel; nur der Zahlungsanbieter ist nachgestellt.
//   set -a; . <ordner>/stapel.env; node --experimental-strip-types --test tests/real/serverschutz/konto-funktion.mjs
// Geprüft wird die Reihenfolge: erst die Daten, dann das Abo, zuletzt das Anmeldekonto.
import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const { SSZ_REST: REST, SSZ_AUTH: AUTH, SSZ_JWT: SECRET } = process.env
const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url')
const jwt = (claims) => { const h = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, ...claims })}`; return `${h}.${createHmac('sha256', SECRET).update(h).digest('base64url')}` }
const sql = (q) => execFileSync('docker', ['exec', '-i', `${process.env.SSZ_PREFIX ?? 'ssz'}_db`, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'], { input: q }).toString().trim()

const umgebung = {}; const folge = []; let stripeAntwort = () => 200; let stoerung = null; let abo = 'active'
const dienste = createServer((req, res) => {
  if (req.url.startsWith('/storage/')) { res.setHeader('content-type', 'application/json'); return res.end('[]') }
  const [ziel, pfad] = req.url.startsWith('/auth/v1') ? [AUTH, req.url.slice(8)] : [REST, req.url.slice(8)]
  if (/delete_account_data|begin_account/.test(pfad)) folge.push('daten')
  if (req.method === 'DELETE' && pfad.startsWith('/admin/users')) folge.push('konto')
  const antwort = stoerung?.(req.method, pfad)
  if (antwort) { res.statusCode = antwort[0]; res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(antwort[1])) }
  const u = new URL(ziel + pfad)
  const weiter = request(u, { method: req.method, headers: { ...req.headers, host: u.host } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res) })
  weiter.on('error', () => { res.statusCode = 502; res.end() }); req.pipe(weiter)
})
let serve; let ordner; const echt = globalThis.fetch
before(async () => {
  await new Promise((r) => dienste.listen(0, '127.0.0.1', r))
  Object.assign(umgebung, { SUPABASE_URL: `http://127.0.0.1:${dienste.address().port}`, SUPABASE_SERVICE_ROLE_KEY: jwt({ role: 'service_role' }), SUPABASE_ANON_KEY: jwt({ role: 'anon' }), STRIPE_SECRET_KEY: 'sk_test_nachbau' })
  ordner = mkdtempSync(join(process.env.TMPDIR ?? '/tmp', 'konto-'))
  cpSync(join(wurzel, 'supabase/functions'), join(ordner, 'functions'), { recursive: true }); symlinkSync(join(wurzel, 'node_modules'), join(ordner, 'node_modules')); writeFileSync(join(ordner, 'package.json'), '{"type":"module"}')
  const datei = join(ordner, 'functions/delete-account/index.ts')
  writeFileSync(datei, readFileSync(datei, 'utf8').replace(/https:\/\/esm\.sh\/(@supabase\/supabase-js)@2/, '$1'))
  globalThis.Deno = { env: { get: (k) => umgebung[k] }, serve: (f) => (serve = f) }
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith('https://api.stripe.com')) return echt(url, init)
    const pfad = String(url).slice('https://api.stripe.com/v1/'.length); const m = init?.method ?? 'GET'; const status = stripeAntwort(m, pfad)
    if (status !== 200) return new Response('{"error":{}}', { status })
    if (m === 'DELETE') { folge.push('abo'); abo = 'canceled' }
    return new Response(JSON.stringify(/^subscriptions\/[^?]/.test(pfad) ? { id: 'sub_1', status: abo } : { data: [], has_more: false }), { status: 200 })
  }
  await import(datei)
})
after(() => { globalThis.fetch = echt; dienste.closeAllConnections(); dienste.close(); rmSync(ordner, { recursive: true, force: true }) })

async function konto() {
  folge.length = 0; abo = 'active'; stripeAntwort = () => 200; stoerung = null
  const body = await (await echt(`${AUTH}/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `${randomUUID()}@example.invalid`, password: randomUUID(), data: { display_name: 'Probe' } }) })).json()
  const id = body.user.id
  sql(`insert into public.entitlements (user_id, product, status, stripe_subscription_id, stripe_customer_id) values ('${id}', 'athlete_pro', 'active', 'sub_1', 'cus_${id}'); insert into public.athlete_documents (owner_id, athlete_id, schema_version, document) values ('${id}', 'p', 58, '{"name":"x"}')`)
  return { id, token: body.access_token }
}
const loeschen = async (k) => { const r = await serve(new Request('http://f/delete-account', { method: 'POST', headers: { Authorization: `Bearer ${k.token}` } })); return { status: r.status, ...(await r.json()) } }
const da = (k) => sql(`select (select count(*) from public.athlete_documents where owner_id='${k.id}'), (select count(*) from auth.users where id='${k.id}'), (select count(*) from public.entitlements where user_id='${k.id}')`)

test('Alles gelingt: Daten, dann Abo, dann Konto', async () => {
  const k = await konto(); const r = await loeschen(k); assert.equal(r.ok, true, JSON.stringify(r)); assert.deepEqual([...new Set(folge)], ['daten', 'abo', 'konto']); assert.equal(da(k), '0|0|0')
})
test('Datenlöschung scheitert: das Abo läuft weiter, das Konto steht unverändert', async () => {
  const k = await konto(); stoerung = (m, p) => p.includes('delete_account_data') && [500, { code: 'XX000', message: 'Störung' }]
  const r = await loeschen(k); assert.deepEqual([r.status, r.error], [500, 'delete_failed']); assert.equal(folge.includes('abo'), false); assert.equal(da(k), '1|1|1')
})
test('Verklemmung (40P01) und abgelaufene Frist (57014): die Löschung gelingt trotzdem', async () => {
  const k = await konto(); let n = 0; stoerung = (m, p) => p.includes('delete_account_data') && n++ < 2 && [500, { code: n === 1 ? '40P01' : '57014', message: 'abgebrochen' }]
  assert.equal((await loeschen(k)).ok, true); assert.equal(n, 3); assert.equal(da(k), '0|0|0')
})
test('Abo lässt sich nicht beenden: Daten weg, Konto und Kennung des Abos bleiben, die Antwort sagt es; ein zweiter Anlauf räumt fertig', async () => {
  const k = await konto(); stripeAntwort = (m) => (m === 'DELETE' ? 500 : 200)
  const r = await loeschen(k); assert.deepEqual([r.status, r.error, r.billing, r.data_deleted], [502, 'auth_delete_failed', 'cancel_failed', true]); assert.equal(da(k), '0|1|1')
  assert.equal(sql(`select resumed_at is null and data_deleted_at is not null from public.account_deletions where user_id='${k.id}'`), 't')
  stripeAntwort = () => 200; assert.equal((await loeschen(k)).ok, true); assert.equal(da(k), '0|0|0'); assert.equal(abo, 'canceled')
})
test('Zahlungsanbieter von Anfang an nicht erreichbar: es ändert sich nichts', async () => {
  const k = await konto(); stripeAntwort = () => 503; const r = await loeschen(k)
  assert.deepEqual([r.status, r.error, r.data_deleted], [502, 'billing_cancel_failed', undefined]); assert.equal(da(k), '1|1|1'); assert.equal(sql(`select count(*) from public.account_deletions where user_id='${k.id}'`), '0')
})
test('Team mit weiterem Mitglied: 409, nichts geändert', async () => {
  const k = await konto(); const t = await konto(); sql(`with t as (insert into public.teams (owner_id) values ('${k.id}') returning id) insert into public.team_members (team_id, user_id, role) select id, '${t.id}', 'coach' from t`)
  const r = await loeschen(k); assert.deepEqual([r.status, r.error], [409, 'team_has_members']); assert.deepEqual(folge, []); assert.equal(da(k), '1|1|1')
})
