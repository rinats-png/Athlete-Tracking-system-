// Sechste Prüfung, Stand e5a03944: neue Umgehungen nach F1 bis F8 und Abläufe der ausgelieferten App. Rot heisst Befund (S…), grün gehalten (L…).
//   set -a; . <ordner>/stapel.env; set +a; node --test sechste-pruefung.mjs       SSZ_STAND=main: nur …125000 (mit oder ohne …130000) auf dem Stand von main
import { execFileSync, spawn } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { SSZ_REST: REST, SSZ_AUTH: AUTH, SSZ_JWT: SECRET } = process.env
const MAIN = process.env.SSZ_STAND === 'main'; const SRV1 = process.env.SSZ_SRV1 === '1'; const voll = { skip: MAIN }
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url')
const jwt = (claims) => { const h = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, ...claims })}`; return `${h}.${createHmac('sha256', SECRET).update(h).digest('base64url')}` }
const PSQL = ['exec', '-i', `${process.env.SSZ_PREFIX ?? 'ssz'}_db`, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq']
const sql = (q) => execFileSync('docker', PSQL, { input: q }).toString().trim()
const nebenher = (q) => new Promise((gut) => { const p = spawn('docker', PSQL); let aus = ''; p.stdout.on('data', (d) => (aus += d)); p.stderr.on('data', (d) => (aus += d)); p.on('close', () => gut(aus)); p.stdin.end(q) })
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
async function konto() {
  const res = await fetch(`${AUTH}/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `${randomUUID()}@example.invalid`, password: randomUUID(), data: { display_name: 'Probe' } }) })
  const body = await res.json(); assert.ok(body.access_token, JSON.stringify(body)); return { id: body.user.id, token: body.access_token }
}
const dienst = { token: jwt({ role: 'service_role' }) }; const anon = { token: jwt({ role: 'anon' }) }
async function rest(k, method, path, { body, app = 'neu', prefer = 'return=representation' } = {}) {
  const res = await fetch(`${REST}/${path}`, { method, body: body && JSON.stringify(body), headers: { authorization: `Bearer ${k.token}`, 'content-type': 'application/json', prefer, 'x-client-info': app === 'alt' ? 'supabase-js-web/2.0.0' : 'kydon-schema/58' } })
  const text = await res.text(); return { status: res.status, data: text ? JSON.parse(text) : null }
}
const okay = (r) => { assert.ok(r.status < 300, `${r.status} ${JSON.stringify(r.data)}`); return r.data }
const rpc = (k, name, body = {}, app = 'neu') => rest(k, 'POST', `rpc/${name}`, { body, app })
const vor = (tage) => new Date(Date.now() - tage * 86400000).toISOString()
const dok = (k, id, document = { id, name: `Person ${id}`, createdAt: vor(200) }) => ({ owner_id: k.id, athlete_id: id, schema_version: 58, document, device_id: 'd1' })
const anlegen = async (k, id, document) => okay(await rest(k, 'POST', 'athlete_documents', { body: dok(k, id, document) }))[0]
const UPSERT = 'resolution=merge-duplicates,return=representation'
const zeile = (k, athlete, id, payload, kind = 'workout') => ({ owner_id: k.id, athlete_id: athlete, kind, entry_id: id, day: '2026-01-05', payload, device_id: 'alt', deleted_at: null })
const reihen = (k, rows, app = 'alt') => rest(k, 'POST', 'athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { body: rows, prefer: UPSERT, app })
const gesund = (k, athlete, ids, app = 'alt', inhalt = 'v1.INHALT.xx') => rest(k, 'POST', 'health_entries?on_conflict=owner_id,athlete_id,entry_id', { app, prefer: UPSERT, body: ids.map((e) => ({ owner_id: k.id, athlete_id: athlete, entry_id: e, payload: inhalt, device_id: 'alt', deleted_at: null })) })
const zahl = (tabelle, k, mehr = '') => Number(sql(`select count(*) from public.${tabelle} where owner_id='${k.id}' ${mehr}`))
const leben = (tabelle, k, id) => zahl(tabelle, k, `and athlete_id='${id}' and deleted_at is null`)
async function team() {
  const inhaber = await konto(); const trainer = await konto()
  sql(`insert into public.entitlements (user_id, product, status) values ('${inhaber.id}', 'coach_team', 'active'); with t as (insert into public.teams (owner_id) values ('${inhaber.id}') returning id) insert into public.team_members (team_id, user_id, role) select id, '${trainer.id}', 'coach' from t`)
  return { inhaber, trainer }
}
const angebot = async (k, id, weg = false) => okay(await rpc(k, 'offer_person', { p_athlete_id: id, p_drop_health: weg })).code


const voller = (id) => ({ id, name: `Person ${id}`, createdAt: vor(200), weightKg: 70, assessments: [{ id: 'a1' }], goals: [], sessions: [] })
const adoc = (k, owner, id, body) => rest(k, 'PATCH', `athlete_documents?owner_id=eq.${owner.id}&athlete_id=eq.${id}`, { app: 'alt', body })

test('L1: Abläufe der ausgelieferten App, Inhaber UND Trainer: anlegen, ändern (vergleichen und setzen), Reihen einfügen, ersetzen, vermerken, Person mit fast leerem Dokument', async () => {
  const { inhaber, trainer } = await team()
  for (const [k, id] of [[inhaber, 'i'], [trainer, 't']]) {
    const d = okay(await rest(k, 'POST', 'athlete_documents', { app: 'alt', body: { ...dok(inhaber, id, voller(id)), schema_version: 42 } }))[0]
    const u = okay(await rest(k, 'PATCH', `athlete_documents?owner_id=eq.${inhaber.id}&athlete_id=eq.${id}&updated_at=eq.${encodeURIComponent(d.updated_at)}`, { app: 'alt', body: { ...dok(inhaber, id, { ...voller(id), weightKg: 71 }), schema_version: 42 } })); assert.equal(u.length, 1)
    for (const n of [1, 2]) okay(await reihen(k, ['w1', 'w2'].map((e) => zeile(inhaber, id, e, { id: e, n })))); okay(await rest(k, 'PATCH', `athlete_series?owner_id=eq.${inhaber.id}&athlete_id=eq.${id}&kind=eq.workout&entry_id=eq.w1`, { app: 'alt', body: { deleted_at: vor(0), device_id: 'alt' } }))
    assert.equal(leben('athlete_series', inhaber, id), 1)
  }
  okay(await rest(inhaber, 'POST', 'athlete_documents', { body: dok(inhaber, 'leer', { id: 'leer', name: '' }) })); okay(await adoc(trainer, inhaber, 'leer', { document: { id: 'leer', name: 'Neu' } }))
  okay(await adoc(inhaber, inhaber, 'i', { document: { ...voller('i'), name: '' } }))
})

test('S1: Trainer leert das Namensfeld in der ausgelieferten App: der Abgleich bricht nicht ab (die App hört beim ersten Fehler ganz auf)', async () => {
  const { inhaber, trainer } = await team(); await anlegen(inhaber, 'p', voller('p')); const r = await adoc(trainer, inhaber, 'p', { document: { ...voller('p'), name: '' } }); console.log('S1', r.status, r.data?.hint); assert.ok(r.status < 300)
})

test('L2: Umhängen auf Umwegen: Ersetzen mit fremdem Schlüssel, Dokumentform, feste Personenkennung', async () => {
  const { inhaber, trainer } = await team(); await anlegen(inhaber, 'p', voller('p')); okay(await reihen(inhaber, [zeile(inhaber, 'p', 'w', { n: 1 })])); const f = []
  if (!MAIN) okay(await adoc(inhaber, inhaber, 'p', { person_uid: randomUUID() }))  // die erste Vergabe ist frei, danach fest
  for (const document of [[], 'x', 1, true, [{}], { name: null }]) { const r = await adoc(trainer, inhaber, 'p', { document }); if (r.status < 300) f.push(JSON.stringify(document)) }
  for (const wer of [trainer, inhaber]) for (const spalte of ['person_uid', 'id', 'revision', 'created_at']) { const vorher = sql(`select to_jsonb(d) ->> '${spalte}' from public.athlete_documents d where owner_id='${inhaber.id}' and athlete_id='p'`); await adoc(wer, inhaber, 'p', { [spalte]: spalte === 'revision' ? 999999 : spalte === 'created_at' ? vor(999) : randomUUID() }); if (spalte === 'person_uid' && sql(`select to_jsonb(d) ->> '${spalte}' from public.athlete_documents d where owner_id='${inhaber.id}' and athlete_id='p'`) !== vorher) f.push(spalte) }
  await rest(trainer, 'POST', 'athlete_documents?on_conflict=owner_id,athlete_id', { prefer: UPSERT, body: dok(inhaber, 'p', {}) }); await rest(trainer, 'DELETE', `athlete_documents?owner_id=eq.${inhaber.id}`); await rest(trainer, 'DELETE', `athlete_series?owner_id=eq.${inhaber.id}`)
  assert.deepEqual(f, []); assert.equal(sql(`select document->>'name' from public.athlete_documents where owner_id='${inhaber.id}' and athlete_id='p'`), 'Person p'); assert.equal(leben('athlete_series', inhaber, 'p'), 1)
})

test('S2: Trainer leert das Dokument mit einem beliebigen Restfeld: gesperrt?', async () => {
  const { inhaber, trainer } = await team(); await anlegen(inhaber, 'p', voller('p')); const r = await adoc(trainer, inhaber, 'p', { document: { name: 'x', y: 1 } }); console.log('S2', r.status); assert.ok(r.status >= 400)
})

test('S3: Trainer vermerkt alle Trainingszeilen einer Person (auch mit altem Datum): der Inhaber kann den Inhalt danach wiederbekommen', async () => {
  const funde = []
  for (const wann of [vor(0), vor(400)]) {
    const { inhaber, trainer } = await team(); await anlegen(inhaber, 'p', voller('p')); okay(await reihen(inhaber, ['a', 'b', 'c'].map((e) => zeile(inhaber, 'p', e, { id: e, n: 7 }))))
    const r = await rest(trainer, 'PATCH', `athlete_series?owner_id=eq.${inhaber.id}&athlete_id=eq.p`, { app: 'alt', body: { deleted_at: wann } })
    const inhalt = zahl('athlete_series', inhaber, "and payload->>'n' = '7'"); sql('select public.purge_expired()'); funde.push({ status: r.status, 'Inhalt noch da': inhalt, 'Zeilen nach dem Räumen': zahl('athlete_series', inhaber) })
  }
  console.log('S3', JSON.stringify(funde)); assert.ok(funde.every((x) => x['Inhalt noch da'] === 3 && x['Zeilen nach dem Räumen'] === 3))
})

test('L4: Annehmen mit «Gesundheitszeilen weg»: beim alten Konto bleibt auch von Gelöschtem nichts in health_erased', voll, async () => {
  const a = await konto(); const b = await konto(); await anlegen(a, 'p'); okay(await gesund(a, 'p', ['h1'])); okay(await rpc(a, 'delete_health_entries', { p_athlete_id: 'p', p_entries: [{ id: 'h1' }] }))
  assert.equal(okay(await rpc(b, 'accept_person', { p_code: await angebot(a, 'p', true) })).status, 'ok'); assert.equal(zahl('health_erased', a) + zahl('health_erased', b), 0)
})

test('L3: Löschstatus: gleiche Antwort in allen Tabellen, die ein Fremder zu schreiben versuchen kann', voll, async () => {
  const [a, b, f] = [await konto(), await konto(), await konto()]; okay(await rpc(dienst, 'delete_account_data', { p_user_id: a.id })); const funde = []
  const wege = { athlete_documents: (k) => dok(k, 'x'), athlete_series: (k) => zeile(k, 'x', 'w', {}), health_entries: (k) => ({ owner_id: k.id, athlete_id: 'x', entry_id: 'h', payload: 'v1.x', device_id: 'd' }), sensitive_consents: (k) => ({ user_id: k.id, version: '2026-10-13', age_confirmed: true }), ai_consents: (k) => ({ user_id: k.id, version: '1' }), shared_checkins: (k) => ({ owner_id: k.id }), calendar_feeds: (k) => ({ user_id: k.id }), push_due: (k) => ({ user_id: k.id }) }
  for (const [t, z] of Object.entries(wege)) for (const app of ['alt', 'neu']) { const s = []; for (const k of [a, b]) { const r = await rest(f, 'POST', t, { body: z(k), app }); s.push(`${r.status} ${r.data?.code} ${r.data?.message}`) } if (s[0] !== s[1]) funde.push(`${t} ${s.join(' | ')}`) }
  console.log('L3', JSON.stringify(funde)); assert.deepEqual(funde, [])
})
