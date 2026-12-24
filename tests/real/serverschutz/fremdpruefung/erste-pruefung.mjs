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
const team = async () => {
  const o = await konto(), c = await konto()
  sql(`insert into public.entitlements (user_id, product, status, source) values ('${o.id}','coach_club','active','manual')`)
  sql(`with t as (insert into public.teams (owner_id, name) values ('${o.id}','T') returning id) insert into public.team_members (team_id, user_id, role) select id, '${c.id}', 'coach' from t`)
  return [o, c]
}
const loeschen = async (wer, eigner, id, extra = {}) => { const d = JSON.parse(sql(`select json_build_object('r', revision) from public.athlete_documents where owner_id='${eigner.id}' and athlete_id='${id}'`)); const r = await rest(wer, 'POST', 'rpc/delete_person', { app: 'neu', body: { p_owner: eigner.id, p_athlete_id: id, p_expected: d.r, p_seen: Number(zaehler(eigner)), p_health: null, p_device: 'd9', ...extra } }); return r.status < 300 ? r.data : r }
const leben = (k) => sql(`select 'dok ' || coalesce(string_agg(athlete_id || '=' || case when deleted_at is null then 'lebt' else 'weg' end, ' '), '-') from public.athlete_documents where owner_id='${k.id}'`) + ' | ' + sql(`select 'reihe ' || coalesce(string_agg(entry_id || '=' || case when deleted_at is null then 'lebt' else 'weg' end || payload::text, ' '), '-') from public.athlete_series where owner_id='${k.id}'`) + ' | ' + sql(`select 'akte ' || coalesce(string_agg(entry_id || '=' || case when deleted_at is null then 'lebt' else 'weg' end, ' '), '-') from public.health_entries where owner_id='${k.id}'`)

test('Rechte: Vorgaben', async () => {
  const [a, b] = [await konto(), await konto()]
  await anlegen(a, 'p', 56, {})
  const body = { p_owner: a.id, p_athlete_id: 'p', p_expected: 1, p_seen: 1, p_health: null, p_device: 'x' }
  const anon = await fetch(`${REST}/rpc/delete_person`, { method: 'POST', headers: { apikey: jwt({ role: 'anon' }), authorization: `Bearer ${jwt({ role: 'anon' })}`, 'content-type': 'application/json' }, body: JSON.stringify(body) })
  zeig('anon ruft delete_person', anon.status)
  zeig('fremdes Konto, vorhandene Person', (await rest(b, 'POST', 'rpc/delete_person', { app: 'neu', body })).status)
  zeig('fremdes Konto, erfundene Person', (await rest(b, 'POST', 'rpc/delete_person', { app: 'neu', body: { ...body, p_athlete_id: 'gibtsnicht' } })).status)
  zeig('unberührt', leben(a))
  for (const f of ['stale_writer_withdrew', 'writer_is_stale', 'without_new_sensitive', 'as_list', 'keep_fields', 'health_after_person', 'series_after_person', 'stale_document_guard']) zeig(`rpc/${f} als angemeldet`, (await rest(b, 'POST', `rpc/${f}`, { app: 'neu', body: {} })).status)
  zeig('NULL-Revision', (await rest(a, 'POST', 'rpc/delete_person', { app: 'neu', body: { ...body, p_expected: null } })).status)
})
test('Team: Trainer löscht, Inhaber hat lebende Gesundheitszeilen', async () => {
  const [o, c] = await team()
  await anlegen(o, 'p', 56, { n: 1 })
  await akte(o, [gesund(o, 'p', 'h1')], 'neu')
  zeig('Inhaber ohne Angabe', await loeschen(o, o, 'p'))
  zeig('Trainer ohne Angabe', await loeschen(c, o, 'p'))
  zeig('danach', leben(o))
})
test('Direkter Weg der heutigen App (PATCH deleted_at) prüft Reihen nicht', async () => {
  const k = await konto()
  const d = await anlegen(k, 'p', 52, { n: 1 })
  const seen = Number(zaehler(k))
  await reihe(k, [zeile(k, 'p', 'workout', 'w1', { neu: 1 })])
  zeig('delete_person', await loeschen(k, k, 'p', { p_seen: seen }))
  zeig('PATCH', okay(await rest(k, 'PATCH', `athlete_documents?athlete_id=eq.p&revision=eq.${d.revision}`, { body: { deleted_at: new Date().toISOString(), device_id: 'd2' }, app: 'neu' })).length)
  zeig('danach', leben(k))
})
test('Wiederholung: offen, gelesen, dann gelöscht; verlorene Antwort', async () => {
  const k = await konto()
  await anlegen(k, 'p', 56, {})
  const seen = Number(zaehler(k))
  await reihe(k, [zeile(k, 'p', 'workout', 'w1', { neu: 1 })])
  zeig('1', await loeschen(k, k, 'p', { p_seen: seen }))
  zeig('Stand nach Konflikt', leben(k))
  zeig('2 gleich noch einmal', await loeschen(k, k, 'p', { p_seen: seen }))
  zeig('3 nach dem Lesen', await loeschen(k, k, 'p'))
  zeig('4 Wiederholung', await loeschen(k, k, 'p'))
  zeig('Stand', leben(k))
})
test('Späte Zeilen: alte App, neue App; Räumfrist', async () => {
  const k = await konto()
  await anlegen(k, 'p', 56, {})
  await loeschen(k, k, 'p')
  zeig('alte App', (await reihe(k, [zeile(k, 'p', 'workout', 'w1', { nie: 'gesehen' })])).map((r) => [r.deleted_at != null, r.payload]))
  zeig('push_series', okay(await rest(k, 'POST', 'rpc/push_series', { app: 'neu', body: { p_owner: k.id, p_rows: [{ athlete_id: 'p', kind: 'workout', entry_id: 'w2', day: '2026-01-05', payload: { a: 1 }, expected: null }] } })))
  zeig('neue App, Akte direkt', (await akte(k, [gesund(k, 'p', 'h9')], 'neu')).map((r) => r.deleted_at != null))
  sql(`update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${k.id}'; select public.purge_expired()`)
  zeig('nach 91 Tagen', leben(k))
  await reihe(k, [zeile(k, 'p', 'workout', 'w1', { nie: 'gesehen' })])
  await akte(k, [gesund(k, 'p', 'h9')])
  const r = await rest(k, 'POST', 'athlete_documents', { body: doc(k, 'p', 42, { name: 'wieder da' }), app: 'alt' })
  zeig('alte App legt neu an', r.status)
  zeig('Stand', leben(k))
})
test('Stufe B: Randformen', async () => {
  const k = await konto(); await widerrufen(k)
  const form = async (n, d) => { const r = await rest(k, 'POST', 'athlete_documents', { body: doc(k, n, 42, d) }); zeig(n, [r.status, r.status < 300 ? r.data[0].document : r.data.message]) }
  await form('block-ohne-completions', { trainingBlocks: [{ id: 't' }] })
  await form('block-skalar', { trainingBlocks: [5] })
  await form('beobachtung-ohne-key', { observations: [{ id: 'x' }, 7] })
  await form('biometrics-null', { biometrics: null, profile: null, assessments: [null] })
  await form('skalar', 5)
  // Zusammenspiel: ein Wert, den die alte App ändert, samt Nebenfeldern
  await form('schmerz', { trainingBlocks: [{ id: 't', completions: [{ sessionId: 's', day: '2026-01-01', pain: true, rpe: 8, note: 'x', avgHr: 150 }] }], observations: [{ id: 'o', key: 'doms', value: 3 }, { id: 'p', key: 'jump_cm', value: 30 }] })
  zeig('nie eingewilligt, alte App', (await (async () => { const n = await konto(); await anlegen(n, 'p', 42, { profile: { restingHr: 50 } }, 'alt'); return (await lesen(n, 'p')).document })()))
})
test('Alte App, einzelner Eintrag: überschreibt neuere Fassung', async () => {
  const k = await konto(); await anlegen(k, 'p', 42, {}, 'alt')
  const neu = async (rows) => okay(await rest(k, 'POST', 'rpc/push_series', { app: 'neu', body: { p_owner: k.id, p_rows: rows } }))
  await neu([{ athlete_id: 'p', kind: 'workout', entry_id: 'w1', day: '2026-01-05', payload: { v: 'neu', neuesFeld: 1 }, expected: null, schema_version: 56, device_id: 'n' }])
  await reihe(k, [zeile(k, 'p', 'workout', 'w1', { v: 'alt' })])
  zeig('danach', leben(k))
})
// --- Gleichzeitigkeit: zwei Sitzungen mit Rolle und Kennung -----------------------------------------
const sitzung = (k, app) => { const p = spawn('docker', ['exec', '-i', 'ssz_db', 'psql', '-U', 'postgres', '-d', 'postgres', '-Atq'], {}); let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); const h = JSON.stringify({ 'x-client-info': app === 'neu' ? 'kydon-schema/56' : 'supabase-js-web/2' })
  p.stdin.write(`begin; set local role authenticated; select set_config('request.jwt.claims','${JSON.stringify({ sub: k.id, role: 'authenticated' })}',true), set_config('request.headers','${h}',true) \\g /dev/null\n`)
  return { sag: (s) => p.stdin.write(s + '\n'), ende: () => new Promise((r) => { p.on('close', () => r(out.trim())); p.stdin.end('commit;\n') }) } }
const warte = (ms) => new Promise((r) => setTimeout(r, ms))
const dp = (k, r, s) => `select public.delete_person('${k.id}','p',${r},${s},null,'d9');`
const arten = {
  'Reihe einfügen (alte App)': (k) => `insert into public.athlete_series (owner_id,athlete_id,kind,entry_id,day,payload,device_id) values ('${k.id}','p','workout','w1','2026-01-05','{"a":1}','d1') on conflict (owner_id,athlete_id,kind,entry_id) do update set payload=excluded.payload, deleted_at=null;`,
  'Akte einfügen': (k) => `insert into public.health_entries (owner_id,athlete_id,entry_id,payload,device_id) values ('${k.id}','p','h1','v1.a.b','d1') on conflict (owner_id,athlete_id,entry_id) do update set payload=excluded.payload, deleted_at=null;`,
  'Dokument ändern (alte App)': (k) => `update public.athlete_documents set document='{"n":2}', schema_version=56 where owner_id='${k.id}' and athlete_id='p' and revision=1;`,
}
test('Gleichzeitig: Schreiben und delete_person, beide Reihenfolgen', async () => {
  await Promise.all(Object.entries(arten).flatMap(([n, f]) => [true, false].map(async (schreibtZuerst) => {
    const k = await konto(); await anlegen(k, 'p', 56, { n: 1 })
    const s = sitzung(k, 'alt'), l = sitzung(k, 'neu')
    const [a, b] = schreibtZuerst ? [[s, f(k)], [l, dp(k, 1, 1)]] : [[l, dp(k, 1, 1)], [s, f(k)]]
    await warte(300); a[0].sag(a[1]); await warte(900); b[0].sag(b[1]); await warte(900)
    const ea = a[0].ende(); await ea; const eb = await b[0].ende()
    zeig(`${n}, ${schreibtZuerst ? 'Schreiben' : 'Löschen'} zuerst`, [await ea, eb, leben(k)])
  })))
  for (const [n, vor, tun] of [['Akte ändern', 'Akte einfügen', (k) => `update public.health_entries set payload='v1.neu.x' where owner_id='${k.id}';`]]) for (const zuerst of [true, false]) {
    const k = await konto(); await anlegen(k, 'p', 56, { n: 1 }); await akte(k, [gesund(k, 'p', 'h1')], 'neu')
    const at = sql(`select to_json(updated_at)#>>'{}' from public.health_entries where owner_id='${k.id}'`)
    const d = `select public.delete_person('${k.id}','p',1,1,'[{"id":"h1","at":"${at}"}]','d9');`
    const s = sitzung(k, 'alt'), l = sitzung(k, 'neu'); const [a, b] = zuerst ? [[s, tun(k)], [l, d]] : [[l, d], [s, tun(k)]]
    await warte(300); a[0].sag(a[1]); await warte(900); b[0].sag(b[1]); await warte(900)
    const x = await a[0].ende(); zeig(`${n}, ${zuerst ? 'Schreiben' : 'Löschen'} zuerst`, [x, await b[0].ende(), leben(k)])
  }
})
