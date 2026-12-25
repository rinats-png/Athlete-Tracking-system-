// Serverschutz vor alten Apps: Messung über PostgREST mit RLS und allen Auslösern zusammen.
//   bash tests/real/serverschutz/stapel.sh <ordner>   und dann   set -a; . <ordner>/stapel.env; node --test tests/real/serverschutz/
// SSZ_SRV1=1, wenn zusätzlich die drei SRV-1-Migrationen eingespielt sind (nur dann gibt es `health_layer_consents`).
import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { SSZ_REST: REST, SSZ_AUTH: AUTH, SSZ_JWT: SECRET } = process.env
const SRV1 = process.env.SSZ_SRV1 === '1'
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url')
const jwt = (claims) => {
  const head = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, ...claims })}`
  return `${head}.${createHmac('sha256', SECRET).update(head).digest('base64url')}`
}
const sql = (q) => execFileSync('docker', ['exec', '-i', 'ssz_db', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'], { input: q }).toString().trim()

async function konto() {
  const res = await fetch(`${AUTH}/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `${randomUUID()}@example.invalid`, password: randomUUID(), data: { display_name: 'Probe' } }) })
  const body = await res.json()
  assert.ok(body.access_token, JSON.stringify(body))
  return { id: body.user.id, token: body.access_token }
}
/** `alt`: wie die ausgelieferte App (Kopf der Bibliothek). `neu`: mit dem Kopf `kydon-schema/<n>`. */
async function rest(k, method, path, { body, app = 'alt', prefer = 'return=representation' } = {}) {
  const res = await fetch(`${REST}/${path}`, {
    method,
    headers: { apikey: jwt({ role: 'anon' }), authorization: `Bearer ${k.token}`, 'content-type': 'application/json', prefer, 'x-client-info': app === 'alt' ? 'supabase-js-web/2.0.0' : 'kydon-schema/56' },
    body: body && JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, data: text ? JSON.parse(text) : null }
}
const okay = (r) => { assert.ok(r.status < 300, `${r.status} ${JSON.stringify(r.data)}`); return r.data }

const UPSERT = 'resolution=merge-duplicates,return=representation'
const doc = (k, id, version, document, extra = {}) => ({ owner_id: k.id, athlete_id: id, schema_version: version, document, device_id: extra.device ?? 'd1', ...(extra.deleted_at === undefined ? {} : { deleted_at: extra.deleted_at }) })
const anlegen = async (k, id, version, document, app = 'neu') => okay(await rest(k, 'POST', 'athlete_documents', { body: doc(k, id, version, document), app }))[0]
/** «Mein Stand gilt»: ändern gegen den gelesenen Zeitpunkt, wie die alte App. */
const meinStand = async (k, id, version, document, app = 'alt') => {
  const at = (await lesen(k, id)).updated_at
  return okay(await rest(k, 'PATCH', `athlete_documents?athlete_id=eq.${id}&owner_id=eq.${k.id}&updated_at=eq.${encodeURIComponent(at)}`, { body: doc(k, id, version, document), app }))
}
const einfuegenErsetzen = async (k, id, version, document, app = 'alt') => okay(await rest(k, 'POST', 'athlete_documents?on_conflict=owner_id,athlete_id', { body: doc(k, id, version, document), app, prefer: UPSERT }))
const lesen = async (k, id) => okay(await rest(k, 'GET', `athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.${id}`, { app: 'neu' }))[0]
const zaehler = (k) => sql(`select revision from public.sync_revisions where owner_id = '${k.id}'`)

const widerrufen = async (k, table = 'sensitive_consents') => sql(`insert into public.${table} (user_id, version, age_confirmed, withdrawn_at) values ('${k.id}', '2026-10-13', true, now() - interval '1 minute')`)

const zeile = (k, athlete, kind, id, payload) => ({ owner_id: k.id, athlete_id: athlete, kind, entry_id: id, day: '2026-01-05', payload, device_id: 'd1', deleted_at: null })
const reihe = async (k, rows, app = 'alt') => okay(await rest(k, 'POST', 'athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { body: rows, app, prefer: UPSERT }))
const gesund = (k, athlete, id) => ({ owner_id: k.id, athlete_id: athlete, entry_id: id, payload: 'v1.abc.def', device_id: 'd1', deleted_at: null })
const akte = async (k, rows, app = 'alt') => okay(await rest(k, 'POST', 'health_entries?on_conflict=owner_id,athlete_id,entry_id', { body: rows, app, prefer: UPSERT }))
import { spawn } from 'node:child_process'
const zeig = (n, v) => console.log(`${n}: ${JSON.stringify(v)}`)
const push = async (k, eigner, rows) => { const r = await rest(k, 'POST', 'rpc/push_series', { app: 'neu', body: { p_owner: eigner.id, p_rows: rows } }); return r.data }
const nz = (a, kind, id, payload, x = {}) => ({ athlete_id: a, kind, entry_id: id, day: '2026-01-05', payload, expected: null, schema_version: 56, device_id: 'n', ...x })
const reihen = (k) => sql(`select coalesce(string_agg(kind||':'||entry_id||'='||(case when deleted_at is null then 'lebt' else 'weg' end)||payload::text,' ' order by entry_id),'-') from public.athlete_series where owner_id='${k.id}'`)
const raeumen = (k, id) => sql(`update public.athlete_documents set deleted_at=now() where owner_id='${k.id}' and athlete_id='${id}'; update public.athlete_documents set deleted_at=now()-interval '91 days' where owner_id='${k.id}' and athlete_id='${id}'; select public.purge_expired()`)
test('Merker: push_series ohne Dokument', async () => {
  const k = await konto(); await anlegen(k, 'p', 56, {}); raeumen(k, 'p')
  zeig('push_series antwortet', await push(k, k, [nz('p', 'workout', 'w1', { a: 1 })])); zeig('gespeichert', reihen(k))
  zeig('neue App, Akte', await akte(k, [gesund(k, 'p', 'h1')], 'neu'))
  zeig('Einfügen 43', okay(await rest(k, 'POST', 'athlete_documents', { body: doc(k, 'p', 43, { x: 1 }) })).length)
})
test('A3 je Art, Wiederaufleben, Tagebuch', async () => {
  const k = await konto(); await anlegen(k, 'p', 42, {}, 'alt')
  await push(k, k, ['workout', 'decision', 'meal', 'diary'].map((a) => nz('p', a, a, a === 'diary' ? { id: a, day: '2026-01-05', weightKg: 70, sessions: [] } : { v: 'neu' })))
  await reihe(k, ['workout', 'decision', 'meal'].map((a) => zeile(k, 'p', a, a, { v: 'alt' })))
  zeig('nach alter App', reihen(k).slice(0, 300))
  const rev = Number(sql(`select revision from public.athlete_series where owner_id='${k.id}' and kind='workout'`))
  zeig('neue App löscht', await push(k, k, [nz('p', 'workout', 'workout', null, { deleted: true, expected: rev })]))
  await reihe(k, [zeile(k, 'p', 'workout', 'workout', { v: 'alt' })]); zeig('alte App belebt', reihen(k).split(' ').filter((x) => x.startsWith('workout')))
  await reihe(k, [zeile(k, 'p', 'workout', 'workout', { v: 'alt, zweite Änderung' })]); zeig('alte App ändert ihre EIGENE wiederbelebte Zeile', reihen(k).match(/workout:workout=.*$/)?.[0])
})
test('Team', async () => {
  const o = await konto(), c = await konto()
  sql(`insert into public.entitlements (user_id, product, status) values ('${o.id}','coach_team','active'); with t as (insert into public.teams (owner_id) values ('${o.id}') returning id) insert into public.team_members (team_id,user_id,role) select id,'${c.id}','coach' from t`)
  await anlegen(o, 'p', 56, {}); await akte(o, [gesund(o, 'p', 'h1')], 'neu')
  const body = { p_owner: o.id, p_athlete_id: 'p', p_health: null }
  zeig('Trainer fragt direkt', (await rest(c, 'POST', 'rpc/person_health_unseen', { app: 'neu', body })).data)
  const a = await fetch(`${REST}/rpc/person_health_unseen`, { method: 'POST', headers: { authorization: `Bearer ${jwt({ role: 'anon' })}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }); zeig('anon', a.status)
  zeig('Trainer liest Gesundheitszeilen', okay(await rest(c, 'GET', `health_entries?owner_id=eq.${o.id}`)).length)
  sql(`delete from public.team_members where user_id='${c.id}'`); zeig('ausgeschieden', (await rest(c, 'POST', 'rpc/person_health_unseen', { app: 'neu', body })).status)
  sql(`insert into public.team_members (team_id,user_id,role) select id,'${c.id}','coach' from public.teams where owner_id='${o.id}'`)
  const sitz = (k) => { const p = spawn('docker', ['exec', '-i', 'ssz_db', 'psql', '-U', 'postgres', '-d', 'postgres', '-Atq']); let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.stdin.write(`begin; set local role authenticated; select set_config('request.jwt.claims','${JSON.stringify({ sub: k.id, role: 'authenticated' })}',true) \\g /dev/null\n`); return { sag: (s) => p.stdin.write(s + '\n'), ende: () => new Promise((r) => { p.on('close', () => r(out.trim())); p.stdin.end('commit;\n') }) } }
  const w = (ms) => new Promise((r) => setTimeout(r, ms))
  for (const zuerst of ['Akte', 'Löschen']) { const id = zuerst === 'Akte' ? 'x' : 'y'; const d = await anlegen(o, id, 56, {})
    const seen = zaehler(o), s = sitz(o), l = sitz(c); const A = [s, `insert into public.health_entries (owner_id,athlete_id,entry_id,payload,device_id) values ('${o.id}','${id}','h-${id}','v1.a.b','d1');`], L = [l, `select public.delete_person('${o.id}','${id}',${d.revision},${seen},null,'d9');`]
    const [e, z] = zuerst === 'Akte' ? [A, L] : [L, A]; await w(300); e[0].sag(e[1]); await w(700); z[0].sag(z[1]); await w(700); const r1 = await e[0].ende(), r2 = await z[0].ende()
    zeig(`Team gleichzeitig, ${zuerst} zuerst`, [r1, r2, sql(`select (select deleted_at is null from public.athlete_documents where owner_id='${o.id}' and athlete_id='${id}')||'/'||(select deleted_at is null from public.health_entries where entry_id='h-${id}' and owner_id='${o.id}')`)]) }
})
