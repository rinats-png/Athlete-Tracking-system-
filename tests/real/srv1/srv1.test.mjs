// Prüffälle zu SRV-1 am echten lokalen Stapel (stapel.sh): Anmeldedienst, PostgREST und Datenbank, keine Nachbauten.
//   set -a; . <arbeitsordner>/srv1.env; set +a; node --test tests/real/srv1/srv1.test.mjs
// Braucht B ab 990d8d98 und den geholten Zweig origin/cloud/b-trainerfreigabe (P1).
// Spielt die Ergänzung zur Löschsperre selbst ein, NACHDEM die Lücke ohne sie gezeigt ist. Für einen zweiten Lauf den Stapel neu bauen.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const { SRV1_REST: REST, SRV1_AUTH: AUTH, SRV1_REPO: REPO, SRV1_JWT: JWT } = process.env
for (const u of [REST, AUTH]) if (!/^http:\/\/(127|172|192\.168|10)\.[\d.]+:\d+$/.test(u ?? '')) throw new Error('nur der lokale Stapel')

const psql = (q, rolle = 'postgres') => execFileSync('docker', ['exec', '-i', 'srv1_db', 'psql', '-U', rolle, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt'], { input: q, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim()
const sqlFehler = (q) => { try { psql(q); return null } catch (e) { return String(e.stderr) } }
const warte = (ms) => new Promise((r) => setTimeout(r, ms))
const NEU = 'kydon-schema/53', ALT = 'supabase-js-web/2.45.0', KUENFTIG = 'kydon-schema/60'
const VERSION = '2026-12-24'

let n = 0
async function konto(rolle = 'athlete') {
  const email = `srv1.${Date.now().toString(36)}.${n++}@pruef.test`
  const r = await (await fetch(`${AUTH}/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'Pruef-lokal-1', data: { display_name: 'P', role: rolle } }) })).json()
  assert.ok(r.access_token, JSON.stringify(r))
  return { id: r.user.id, email, token: r.access_token, refresh: r.refresh_token }
}
async function ruf(k, methode, pfad, body, kopf = {}) {
  const { app = KUENFTIG, ...mehr } = kopf
  const r = await fetch(`${REST}${pfad}`, { method: methode, headers: { ...(k ? { authorization: `Bearer ${k.token}` } : {}), 'content-type': 'application/json', prefer: 'return=representation', 'x-client-info': app, ...mehr }, body: body === undefined ? undefined : JSON.stringify(body) })
  const t = await r.text()
  return { status: r.status, body: t ? JSON.parse(t) : null, kopf: r.headers }
}
const rpc = (k, name, a = {}, kopf) => ruf(k, 'POST', `/rpc/${name}`, a, kopf)
const UPSERT = { prefer: 'resolution=merge-duplicates,return=representation' }
const gesund = (k, a, id, mehr = {}, kopf = {}) => ruf(k, 'POST', '/health_entries?on_conflict=owner_id,athlete_id,entry_id', { owner_id: k.id, athlete_id: a, entry_id: id, payload: 'v1.x', device_id: 'p', deleted_at: null, ...mehr }, { ...UPSERT, ...kopf })
const dok = (k, a, document, kopf = {}, owner = k.id) => ruf(k, 'POST', '/athlete_documents?on_conflict=owner_id,athlete_id', { owner_id: owner, athlete_id: a, schema_version: 53, document }, { ...UPSERT, ...kopf })
const tag = (k, a, payload, expected = null, kopf) => rpc(k, 'push_series', { p_owner: k.id, p_rows: [{ athlete_id: a, kind: 'diary', entry_id: 'e1', day: '2026-12-01', payload, device_id: 'p', schema_version: 53, expected, deleted: false }] }, kopf)
const zusage = (k, mehr = {}) => ruf(k, 'POST', '/sensitive_consents?on_conflict=user_id', { user_id: k.id, version: '2026-10-13', age_confirmed: true, withdrawn_at: null, ...mehr }, UPSERT)
const grenze = (a, m, grund = 'Prüffall: belegte Gefahr, Widerrufenes kommt wieder') => psql(`select public.set_app_gate('${a}', ${m}, '${grund}')`)
const zeilen = (k, a) => Number(psql(`select count(*) from public.health_entries where owner_id='${k.id}' and athlete_id='${a}'`))

// --- Löschsperre --------------------------------------------------------------------------------------
const sperrSchreiben = async (k) => ({
  ki: (await ruf(k, 'POST', '/ai_consents?on_conflict=user_id', { user_id: k.id, version: 'x', age_confirmed: true, withdrawn_at: null }, UPSERT)).status,
  nah: (await zusage(k)).status,
  termin: (await ruf(k, 'POST', '/push_due?on_conflict=user_id', { user_id: k.id, due_at: '2027-01-01T00:00:00Z' }, UPSERT)).status,
  agenda: (await ruf(k, 'POST', '/push_agenda?on_conflict=user_id,kind', { user_id: k.id, kind: psql("select (regexp_match(pg_get_constraintdef(oid), '''([a-z_]+)'''))[1] from pg_constraint where conrelid='public.push_agenda'::regclass and contype='c' and pg_get_constraintdef(oid) like '%kind%'"), due_at: '2027-01-01T00:00:00Z' }, UPSERT)).status,
  training: (await ruf(k, 'POST', '/push_training', { user_id: k.id, due_at: '2027-01-01T00:00:00Z' })).status,
  quelle: (await ruf(k, 'POST', '/health_connections?on_conflict=user_id,provider', { user_id: k.id, provider: 'apple_health' }, UPSERT)).status,
  freigabe: (await ruf(k, 'POST', '/health_shares?on_conflict=owner_id,coach_id,athlete_id,category', { owner_id: k.id, coach_id: trainer.id, athlete_id: 'a', category: 'lab', envelope: 'e'.repeat(120), payload: 'v1.x' }, UPSERT)).status,
})
let trainer
test('L1 vorher: während der Löschsperre nimmt der Server Zusagen, Termine und Freigaben an', async () => {
  trainer = await konto('coach')
  const k = await konto()
  psql(`select public.begin_account_deletion('${k.id}')`)
  assert.deepEqual(await sperrSchreiben(k), { ki: 201, nah: 201, termin: 201, agenda: 201, training: 201, quelle: 201, freigabe: 201 })
})
test('L2 mit der Ergänzung: alles 403, Widerruf und Löschen gehen, der Server selbst schreibt weiter, danach geht es wieder', async () => {
  const datei = readFileSync(join(REPO, 'docs/sprint/entwuerfe/loeschsperre-ergaenzung.sql'), 'utf8')
  psql(datei); psql(datei)
  const k = await konto()
  const vor = await sperrSchreiben(k)
  psql("select public.set_consent_rule('health', false, '{" + VERSION + "}', 60)")
  assert.equal((await rpc(k, 'grant_health_consent', { p_athlete_id: 'a', p_version: VERSION, p_age_confirmed: true })).body.status, 'ok')
  psql(`select public.begin_account_deletion('${k.id}')`)
  assert.deepEqual(Object.values(vor), Array(7).fill(201), 'ohne Sperre unverändert')
  assert.deepEqual(Object.values(await sperrSchreiben(k)), Array(7).fill(403))
  assert.equal((await rpc(k, 'grant_health_consent', { p_athlete_id: 'b', p_version: VERSION, p_age_confirmed: true })).status, 403)
  const jetzt = new Date().toISOString()
  for (const t of ['ai_consents', 'sensitive_consents']) assert.equal((await ruf(k, 'PATCH', `/${t}?user_id=eq.${k.id}`, { withdrawn_at: jetzt })).body.length, 1, `${t}: Widerruf`)
  assert.equal((await rpc(k, 'withdraw_health_consent', { p_athlete_id: 'a' })).body.shares, 1, 'Widerruf nimmt die Freigabe mit')
  assert.equal((await rpc(k, 'withdraw_health_consent', { p_athlete_id: 'c' })).body.status, 'ok', 'auch ohne Nachweis')
  psql(`update public.push_due set sent_for = due_at where user_id = '${k.id}'`)
  for (const t of ['push_due', 'push_agenda', 'push_training', 'health_connections']) assert.ok((await ruf(k, 'DELETE', `/${t}?user_id=eq.${k.id}`)).body.length > 0, `${t}: löschen`)
  await rpc(k, 'resume_account')
  // Über einen Widerruf hinweg gilt nur eine bewusste neue Zusage gegen den gelesenen Stand (Z1 bis Z3).
  const { ki, nah, ...rest } = await sperrSchreiben(k)
  assert.deepEqual([ki, nah], [403, 403], 'blind über den Widerruf')
  for (const t of ['ai_consents', 'sensitive_consents']) assert.equal((await gegen(k, t, zeit(1), psql(`select withdrawn_at from public.${t} where user_id = '${k.id}'`))).body.length, 1, t)
  assert.ok(Object.values(rest).every((s) => s < 300), 'nach «Konto weiter nutzen»')
})
test('L3 Kontodaten löschen: geltende Zusage weg, Widerruf bleibt', async () => {
  const k = await konto()
  await rpc(k, 'grant_health_consent', { p_athlete_id: 'a', p_version: VERSION, p_age_confirmed: true })
  await rpc(k, 'withdraw_health_consent', { p_athlete_id: 'b' })
  psql(`select public.begin_account_deletion('${k.id}')`); psql(`select public.delete_account_data('${k.id}')`)
  assert.equal(psql(`select string_agg(athlete_id || ':' || coalesce(ended_by,'gilt'), ',') from public.health_layer_consents where owner_id='${k.id}'`), 'b:withdrawn')
})

// --- Fassungsgrenze --------------------------------------------------------------------------------------
test('G1 ausgeliefert, aber nicht eingeschaltet: niemand wird abgewiesen, nichts lässt sich heben', async () => {
  const k = await konto()
  assert.equal((await dok(k, 'a', { results: [] }, { app: ALT })).status, 201)
  assert.match(sqlFehler("select public.set_app_gate('documents', 53)"), /nicht eingeschaltet/)
  psql("alter role authenticator set pgrst.db_pre_request = 'public.check_app_version'; notify pgrst, 'reload config'", 'supabase_admin')
  await warte(1500)
  assert.equal((await dok(k, 'a', { results: [] }, { app: ALT })).status, 200, 'Grenze 0')
})
test('G2 heben nur nach 14 Tagen und unter 2 %; früher nur mit Beleg; ohne Auslieferung nie', async () => {
  const heben = (g = 'null') => sqlFehler(`begin; select public.set_app_gate('documents', 53, ${g}); rollback;`)
  assert.match(heben("'Prüffall: belegte Gefahr, Widerrufenes'"), /nicht als ausgeliefert/)
  psql("insert into public.app_releases values (53, now() - interval '13 days'), (60, now())")
  assert.match(heben(), /Übergangsfrist/)
  assert.equal(heben("'Prüffall: belegte Gefahr, Widerrufenes'"), null)
  assert.match(heben("'kurz'"), /Übergangsfrist/)
  psql("update public.app_releases set released_at = now() - interval '15 days' where schema_version = 53")
  assert.match(heben(), /Anteil alter Geräte/)
  // 100 Sitzungen: 1 von 100 alt geht, 2 von 100 (genau 2 %) nicht.
  const k = await konto()
  const probe = (alt) => sqlFehler(`begin; delete from public.app_sessions; delete from auth.sessions;
    insert into auth.sessions (id, user_id, created_at) select gen_random_uuid(), '${k.id}', now() from generate_series(1, 100);
    insert into auth.sessions (id, user_id, created_at, refreshed_at) select gen_random_uuid(), '${k.id}', now() - interval '40 days', (now() - interval '8 days') at time zone 'utc' from generate_series(1, 50);
    insert into public.app_sessions select id, user_id, 53 from auth.sessions where created_at > now() - interval '1 day' order by id limit ${100 - alt};
    select public.set_app_gate('documents', 53); rollback;`)
  assert.equal(probe(1), null, '1 %, die 50 seit 8 Tagen stillen zählen nicht')
  assert.match(probe(2), /Anteil alter Geräte: 0.0200/)
})
test('G3 zählen: je Sitzung einmal, Lesen zählt nicht, Aktualisieren zählt um', async () => {
  const k = await konto()
  const steht = () => psql(`select string_agg(schema_version::text, ',') from public.app_sessions where user_id='${k.id}'`)
  await ruf(k, 'GET', '/accounts', undefined, { app: NEU }); assert.equal(steht(), '')
  await rpc(k, 'note_app_version', {}, { app: ALT }); assert.equal(steht(), '')
  await rpc(k, 'note_app_version', {}, { app: NEU }); await rpc(k, 'note_app_version', {}, { app: NEU }); assert.equal(steht(), '53')
  await rpc(k, 'note_app_version', {}, { app: KUENFTIG }); assert.equal(steht(), '60')
  assert.equal((await ruf(k, 'GET', '/app_sessions')).status, 403)
  assert.equal((await rpc(k, 'set_app_gate', { p_area: 'documents', p_min_schema: 0 })).status, 403)
})
test('G4 Grenze 53: die alte App liest und schreibt nicht mehr, alles Übrige bleibt erreichbar', async () => {
  const k = await konto()
  await dok(k, 'a', { results: [1] }); await gesund(k, 'a', 'x')
  await ruf(k, 'POST', '/health_shares', { owner_id: k.id, coach_id: trainer.id, athlete_id: 'a', category: 'lab', envelope: 'e'.repeat(120), payload: 'v1.x' })
  grenze('documents', 53); grenze('health', 53)
  const st = async (m, p, b, app) => (await ruf(k, m, p, b, { app })).status
  for (const app of [ALT, 'kydon-schema/52', 'kydon-schema/x', '']) {
    assert.equal(await st('GET', '/athlete_documents', undefined, app), 426)
    assert.equal(await st('GET', '/athlete_series', undefined, app), 426)
    assert.equal(await st('GET', '/health_entries', undefined, app), 426)
    assert.equal((await tag(k, 'a', {}, null, { app })).status, 426)
    assert.equal((await gesund(k, 'a', 'y', {}, { app })).status, 426)
  }
  assert.equal(await st('GET', '/athlete_documents', undefined, NEU), 200)
  assert.equal((await tag(k, 'a', { weightKg: 70 }, null, { app: NEU })).status, 200)
  // Frei für die alte App: Bestandsfrage, Konto, Widerruf, Zusage, Freigabe beenden, Zweitschrift löschen.
  assert.equal((await rpc(k, 'my_pool_owner', {}, { app: ALT })).status, 200)
  assert.equal(await st('GET', '/accounts', undefined, ALT), 200)
  assert.equal((await zusage(k)).status, 201)
  assert.equal((await ruf(k, 'PATCH', `/sensitive_consents?user_id=eq.${k.id}`, { withdrawn_at: new Date().toISOString() }, { app: ALT })).body.length, 1)
  assert.equal((await ruf(k, 'DELETE', `/health_shares?owner_id=eq.${k.id}`, undefined, { app: ALT })).body.length, 1)
  assert.equal((await ruf(k, 'DELETE', `/health_entries?owner_id=eq.${k.id}`, undefined, { app: ALT })).body.length, 1)
  // Anmeldung: eigener Dienst, die Prüfung erreicht ihn nicht. Der Service-Schlüssel ist ausgenommen.
  for (const [art, b] of [['password', { email: k.email, password: 'Pruef-lokal-1' }], ['refresh_token', { refresh_token: k.refresh }]])
    assert.equal((await fetch(`${AUTH}/token?grant_type=${art}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).status, 200)
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const t = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ role: 'service_role', exp: 4e9 })}`
  assert.equal((await ruf({ token: `${t}.${createHmac('sha256', JWT).update(t).digest('base64url')}` }, 'GET', '/athlete_documents?limit=1', undefined, { app: ALT })).status, 200)
})
test('G5 der Browser kann die 426 lesen: dieselben Freigaben wie bei 200', async () => {
  const k = await konto()
  const kopf = async (app) => { const r = await ruf(k, 'GET', '/athlete_documents', undefined, { app, origin: 'http://127.0.0.1:4803' }); return [r.status, r.kopf.get('access-control-allow-origin')] }
  const [a, frei] = await kopf(NEU), [b, zu] = await kopf(ALT)
  assert.deepEqual([a, b, zu], [200, 426, frei]); assert.ok(frei)
})
test('G6 nur der betroffene Bereich: Gesundheitsschicht gesperrt, Messwerte gehen weiter', async () => {
  const k = await konto()
  psql("select public.set_app_gate('documents', 0)")
  assert.equal((await dok(k, 'a', { results: [] }, { app: ALT })).status, 201)
  assert.equal((await ruf(k, 'GET', '/health_entries', undefined, { app: ALT })).status, 426)
})
test('G7 ein Fehler in der Prüfung lässt die Anfrage durch', async () => {
  const k = await konto()
  psql('alter table public.app_sessions rename to app_sessions_weg')
  try { assert.equal((await dok(k, 'a', { results: [] }, { app: NEU })).status, 201) } finally { psql('alter table public.app_sessions_weg rename to app_sessions') }
  assert.equal((await ruf(k, 'GET', '/health_entries', undefined, { app: ALT })).status, 426, 'danach gilt sie wieder')
})

// --- Gesundheitsnahe Angaben im Klartext ------------------------------------------------------------------
test('S0 die Regel lässt sich nicht ohne Fassungsgrenze einschalten und ruht, wenn die Grenze sinkt', async () => {
  psql("select public.set_app_gate('documents', 0)")
  assert.match(sqlFehler("select public.set_consent_rule('sensitive', true)"), /Fassungsgrenze/)
  grenze('documents', 53); psql("select public.set_consent_rule('sensitive', true)")
  const k = await konto()
  assert.equal((await dok(k, 'a', { profile: { restingHr: 50 } })).status, 403)
  psql("select public.set_app_gate('documents', 0)")
  assert.equal((await dok(k, 'a', { profile: { restingHr: 50 } })).status, 201)
  grenze('documents', 53)
})
test('S1 ohne, mit, nach Widerruf, falsche Fassung, ohne Altersbestätigung', async () => {
  const k = await konto()
  const r = await dok(k, 'a', { profile: { restingHr: 50 } })
  assert.deepEqual([r.status, r.body.hint, r.body.details], [403, 'consent_required', 'sensitive'])
  assert.equal((await tag(k, 'a', { sleepHours: 7.5 })).status, 403)
  assert.equal((await dok(k, 'a', { profile: { restingHr: null }, results: [{ score: 3 }] })).status, 201, 'Leistungsdaten gehen')
  assert.equal((await tag(k, 'a', { weightKg: 70, sleepHours: null })).status, 200)
  await zusage(k, { version: '2025-01-01' }); assert.equal((await tag(k, 'b', { stress: 3 })).status, 403)
  await zusage(k, { age_confirmed: false }); assert.equal((await tag(k, 'b', { stress: 3 })).status, 403)
  await zusage(k); assert.equal((await tag(k, 'b', { stress: 3 })).status, 200)
  assert.equal((await dok(k, 'c', { profile: { restingHr: 50 } })).status, 201)
  await ruf(k, 'PATCH', `/sensitive_consents?user_id=eq.${k.id}`, { withdrawn_at: new Date().toISOString() })
  assert.equal((await dok(k, 'c', { profile: { restingHr: 51 } })).status, 403)
  assert.equal((await dok(k, 'c', { profile: { restingHr: 50 }, results: [1] })).status, 200, 'Unverändertes darf mit zurück')
  assert.equal((await dok(k, 'c', { profile: {}, results: [1] })).status, 200, 'räumen geht')
  assert.equal((await dok(k, 'c', { profile: { restingHr: 50 } })).status, 403, 'und kommt nicht wieder')
})
test('S2 Team: gefragt wird, wer schreibt', async () => {
  const inhaber = await konto('coach'), t = await konto('coach')
  psql(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${inhaber.id}', 'coach_team', 'active', 'pruefung', now())`)
  await rpc(inhaber, 'create_team', { p_name: 'P' })
  await rpc(t, 'accept_team_invite', { p_token: (await rpc(inhaber, 'create_team_invite')).body })
  await zusage(inhaber, { kind: 'coach' })
  assert.equal((await dok(inhaber, 'a', { profile: { restingHr: 50 } })).status, 201)
  assert.equal((await dok(t, 'a', { profile: { restingHr: 50 }, results: [1] }, {}, inhaber.id)).status, 200, 'unverändert')
  assert.equal((await dok(t, 'a', { profile: { restingHr: 60 } }, {}, inhaber.id)).status, 403)
})
test('S3 dieselbe Liste wie die App (src/domain/sensitiveData.ts)', async () => {
  const datei = join(mkdtempSync(join(tmpdir(), 'srv1-')), 'app.mjs')
  await build({ stdin: { contents: "export { athleteWithoutSensitive, SENSITIVE_OBSERVATION_KEYS } from '@/domain/sensitiveData'", resolveDir: REPO }, bundle: true, format: 'esm', platform: 'node', outfile: datei, alias: { '@': join(REPO, 'src') }, logLevel: 'error' })
  const app = await import(pathToFileURL(datei))
  const voll = {
    profile: { restingHr: 50, maxHr: 190 }, biometrics: [{ id: 'b', measuredOn: '2026-12-01', bodyWeightKg: 70, bodyFatPercent: 12, restingHr: 51 }],
    assessments: [{ id: 'as', readiness: { sleep: 3 } }], observations: [...app.SENSITIVE_OBSERVATION_KEYS, 'body_mass_kg'].map((key) => ({ id: key, key, value: 1 })),
    diary: [{ id: 'd', day: '2026-12-01', weightKg: 70, sleepHours: 7, sleepQuality: 3, energy: 3, stress: 3, soreness: 3, sessions: [{ id: 's', giScore: 0, energyFeel: 3, carbs: 60 }] }],
    trainingBlocks: [{ id: 't', completions: [{ sessionId: 'x', day: '2026-12-01', avgHr: 140, maxHr: 170, pain: true }] }],
  }
  const liste = (d) => JSON.parse(psql(`select coalesce(json_agg(x), '[]') from public.sensitive_in_document('${JSON.stringify(d)}') x`))
  assert.deepEqual(liste(app.athleteWithoutSensitive(voll)), [], 'was die App ohne Zusage schickt, geht durch')
  // Umgekehrt: jedes Feld, das die App entfernt, erkennt der Server.
  const blaetter = (v, p = '') => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, w]) => blaetter(w, `${p}/${Array.isArray(v) && w?.id ? w.id : k}`)) : v == null || v === false ? [] : [p])
  const ohne = new Set(blaetter(app.athleteWithoutSensitive(voll)))
  const entfernt = new Set(blaetter(voll).filter((p) => !ohne.has(p)).map((p) => (p.startsWith('/observations/') ? p.split('/').slice(0, 3).join('/') : p)))
  assert.equal(liste(voll).length, entfernt.size, [...entfernt].join(' '))
})

// --- Verschlüsselte Gesundheitsschicht -------------------------------------------------------------------------
const zusagen = (k, a, gesehen = null, v = VERSION) => rpc(k, 'grant_health_consent', { p_athlete_id: a, p_version: v, p_age_confirmed: true, p_seen_withdrawal: gesehen })
const widerrufen = (k, a) => rpc(k, 'withdraw_health_consent', { p_athlete_id: a })
test('H0 einschalten verlangt die Grenze der Fassung, die den Nachweis schreibt', () => {
  assert.match(sqlFehler("select public.set_consent_rule('health', true)"), /Fassungsgrenze/)
  grenze('health', 60); psql("select public.set_consent_rule('health', true)")
})
test('H1 abweisen ohne Zusage, je Person; `sensitive_consents` gilt hier nicht', async () => {
  const k = await konto()
  await zusage(k)
  const r = await gesund(k, 'a', 'x')
  assert.deepEqual([r.status, r.body.hint, r.body.details], [403, 'consent_required', 'health'])
  assert.equal((await rpc(k, 'grant_health_consent', { p_athlete_id: 'a', p_version: VERSION, p_age_confirmed: false })).body.status, 'age')
  assert.equal((await zusagen(k, 'a', null, 'alt')).body.status, 'version')
  assert.equal((await zusagen(k, 'a')).body.status, 'ok'); assert.equal((await zusagen(k, 'a')).body.status, 'same')
  assert.equal((await gesund(k, 'a', 'x')).status, 201)
  assert.equal((await gesund(k, 'b', 'x')).status, 403, 'andere Person')
  assert.equal((await ruf(k, 'POST', '/health_shares', { owner_id: k.id, coach_id: trainer.id, athlete_id: 'b', category: 'lab', envelope: 'e'.repeat(120), payload: 'v1.x' })).status, 403)
  assert.equal((await ruf(k, 'POST', '/health_layer_consents', { owner_id: k.id, athlete_id: 'b', version: VERSION, granted_at: new Date().toISOString() })).status, 403, 'kein direkter Schreibzugriff')
  const fremd = await konto()
  assert.deepEqual((await ruf(fremd, 'GET', '/health_layer_consents')).body, [])
})
test('H2 Widerruf: sofort, nimmt Zweitschrift und Freigabe mit, zweites Gerät schreibt nicht zurück, alte Zusage ohne Netz hebt ihn nicht auf', async () => {
  const k = await konto()
  await zusagen(k, 'a'); await gesund(k, 'a', 'x'); await zusagen(k, 'b'); await gesund(k, 'b', 'x')
  await ruf(k, 'POST', '/health_shares', { owner_id: k.id, coach_id: trainer.id, athlete_id: 'a', category: 'lab', envelope: 'e'.repeat(120), payload: 'v1.x' })
  const w = (await widerrufen(k, 'a')).body
  assert.deepEqual([w.entries, w.shares, zeilen(k, 'a'), zeilen(k, 'b')], [1, 1, 0, 1])
  assert.equal((await gesund(k, 'a', 'x')).status, 403)
  const z = (await zusagen(k, 'a')).body
  assert.deepEqual([z.status, z.withdrawn_at], ['withdrawn', w.withdrawn_at])
  const w2 = (await widerrufen(k, 'a')).body
  assert.ok(w2.withdrawn_at > w.withdrawn_at, 'jeder Widerruf zählt')
  assert.equal((await zusagen(k, 'a', w2.withdrawn_at)).body.status, 'ok')
  assert.equal(zeilen(k, 'a'), 0, 'eine neue Zusage bringt nichts zurück')
})
test('H3 Bestand ohne Nachweis: lesen, löschen und vermerken gehen; Inhalt und Wiederbeleben nicht', async () => {
  const k = await konto()
  psql("select public.set_consent_rule('health', false)")
  for (const id of ['x', 'y', 'z']) await gesund(k, 'a', id, { payload: `v1.${'g'.repeat(9000)}` })
  psql("select public.set_consent_rule('health', true)")
  const wo = (id) => `/health_entries?owner_id=eq.${k.id}&entry_id=eq.${id}`
  assert.equal((await ruf(k, 'GET', '/health_entries')).body.length, 3)
  assert.equal((await ruf(k, 'PATCH', wo('x'), { payload: 'v1.neu' })).status, 403)
  assert.equal((await ruf(k, 'PATCH', wo('x'), { deleted_at: new Date().toISOString() })).status, 200)
  assert.equal((await ruf(k, 'PATCH', wo('x'), { deleted_at: null })).status, 403)
  assert.equal((await gesund(k, 'a', 'm', { payload: 'v1.widerrufe', deleted_at: new Date().toISOString() })).status, 201, 'Vermerk über Widerrufe')
  assert.equal((await gesund(k, 'a', 'g', { payload: `v1.${'g'.repeat(9000)}`, deleted_at: new Date().toISOString() })).status, 403, 'kein Inhalt als Vermerk getarnt')
  assert.equal((await ruf(k, 'PATCH', wo('y'), { athlete_id: 'b' })).status, 403, 'nicht auf eine andere Person umhängen')
  assert.equal((await ruf(k, 'DELETE', wo('z'))).body.length, 1)
  assert.equal((await dok(k, 'a', {})).status, 201)
  assert.equal((await ruf(k, 'PATCH', `/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.a`, { deleted_at: new Date().toISOString() })).status, 200, 'Person löschen')
  assert.equal((await widerrufen(k, 'a')).body.entries, 3)
})
test('H4 neue Textfassung: alte Zusage gilt nicht mehr, neue löst sie ab, Verlauf bleibt', async () => {
  const k = await konto()
  await zusagen(k, 'a')
  psql("select public.set_consent_rule('health', true, '{2027-01-01}')")
  assert.equal((await gesund(k, 'a', 'x')).status, 403)
  assert.equal((await zusagen(k, 'a', null, '2027-01-01')).body.status, 'ok')
  assert.equal((await gesund(k, 'a', 'x')).status, 201)
  assert.equal(psql(`select string_agg(coalesce(ended_by, 'gilt'), ',' order by id) from public.health_layer_consents where owner_id='${k.id}'`), 'replaced,gilt')
  psql(`select public.set_consent_rule('health', true, '{${VERSION}}')`)
})

const vermerken = (k, a, kopf) => ruf(k, 'PATCH', `/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.${a}`, { deleted_at: new Date().toISOString() }, kopf)
async function personWeg(k, a) {
  const revision = Number(psql(`select revision from public.athlete_documents where owner_id='${k.id}' and athlete_id='${a}'`))
  const health = JSON.parse(psql(`select coalesce(json_agg(json_build_object('id', entry_id, 'at', updated_at)), '[]') from public.health_entries where owner_id='${k.id}' and athlete_id='${a}'`))
  return rpc(k, 'delete_person', { p_owner: k.id, p_athlete_id: a, p_expected: revision, p_seen: 1e9, p_health: health, p_device: 'p' })
}
const verlauf = (k, a) => psql(`select string_agg(coalesce(ended_by, 'gilt'), ',' order by id) from public.health_layer_consents where owner_id='${k.id}' and athlete_id='${a}'`)
const lebend = (k, a) => Number(psql(`select count(*) from public.health_entries where owner_id='${k.id}' and athlete_id='${a}' and deleted_at is null`))
test('H5 Person gelöscht: ihre Zusage endet auf jedem Weg, die der anderen gilt weiter; eine alte Zusage ohne Netz öffnet sie nicht wieder', async () => {
  const k = await konto()
  const wege = { rpc: () => personWeg(k, 'rpc'), vermerk: () => vermerken(k, 'vermerk'), entfernt: () => ruf(k, 'DELETE', `/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.entfernt`) }
  for (const a of [...Object.keys(wege), 'bleibt']) { await dok(k, a, { results: [] }); await zusagen(k, a); assert.equal((await gesund(k, a, 'x')).status, 201) }
  const enden = {}
  for (const [a, weg] of Object.entries(wege)) { const r = await weg(); assert.equal(r.status, 200, JSON.stringify(r.body)); enden[a] = verlauf(k, a) }
  assert.deepEqual(enden, { rpc: 'person_deleted', vermerk: 'person_deleted', entfernt: 'person_deleted' })
  assert.equal(verlauf(k, 'bleibt'), 'gilt')
  assert.equal((await zusagen(k, 'rpc')).body.status, 'deleted', 'gelöscht: keine neue Zusage')
  assert.equal((await gesund(k, 'rpc', 'spaet')).status, 403); assert.equal(lebend(k, 'rpc'), 0)
  // Kommt die Person zurück, wird neu gefragt; das Gerät muss das Ende kennen.
  assert.equal((await ruf(k, 'PATCH', `/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.rpc`, { deleted_at: null })).body.length, 1)
  const z = (await zusagen(k, 'rpc')).body
  assert.equal(z.status, 'withdrawn'); assert.equal((await zusagen(k, 'rpc', z.withdrawn_at)).body.status, 'ok')
  assert.equal((await gesund(k, 'rpc', 'x')).status, 200); assert.equal(lebend(k, 'rpc'), 1)
})
test('H6 Kontodaten gelöscht: von gelöschten Personen bleibt kein Nachweis, ein Widerruf schon', async () => {
  const k = await konto()
  for (const a of ['a', 'b', 'c']) { await dok(k, a, {}); await zusagen(k, a) }
  await vermerken(k, 'a'); await widerrufen(k, 'c')
  psql(`select public.begin_account_deletion('${k.id}')`)
  psql(`delete from public.athlete_documents where owner_id='${k.id}'; delete from public.accounts where id='${k.id}'`)
  assert.equal(psql(`select string_agg(athlete_id || ':' || coalesce(ended_by, 'gilt'), ',' order by id) from public.health_layer_consents where owner_id='${k.id}'`), 'c:withdrawn')
})

test('H7 ein Gerät, das den Widerruf nur auf Millisekunden kennt, kann neu zusagen; ein früherer Widerruf genügt weiter nicht', async () => {
  const k = await konto()
  const w1 = (await widerrufen(k, 'a')).body.withdrawn_at
  await warte(5)
  const w2 = (await widerrufen(k, 'a')).body.withdrawn_at
  assert.equal((await zusagen(k, 'a', new Date(w1).toISOString())).body.status, 'withdrawn')
  assert.equal((await zusagen(k, 'a', new Date(w2).toISOString())).body.status, 'ok')
})
test('G8 über der Grenze: eine abgewiesene App kann Personen und Einträge löschen, aber nichts ändern, anlegen oder wiederbeleben', async () => {
  const k = await konto()
  const alt = { app: 'kydon-schema/59' }
  for (const a of ['a', 'b', 'c']) { await dok(k, a, { results: [1] }); await zusagen(k, a); await gesund(k, a, 'x'); await gesund(k, a, 'y'); await tag(k, a, { weightKg: 70 }) }
  grenze('documents', 60)
  const wo = (t, a, mehr = '') => `/${t}?owner_id=eq.${k.id}&athlete_id=eq.${a}${mehr}`
  const an = async (pfad, body) => { const r = await ruf(k, 'PATCH', pfad, body, alt); return r.status === 200 ? r.body.length : r.status }
  const jetzt = new Date().toISOString()
  // Alles, was kein reines Löschen ist: abgewiesen, und es steht unverändert da.
  const nein = {
    dokument: await an(wo('athlete_documents', 'a'), { document: { results: [2] } }), getarnt: await an(wo('athlete_documents', 'a'), { deleted_at: jetzt, document: { results: [2] } }),
    tag: await an(wo('athlete_series', 'a'), { payload: { weightKg: 71 } }), tagGetarnt: await an(wo('athlete_series', 'a'), { deleted_at: jetzt, payload: { weightKg: 71 } }),
    eintrag: await an(wo('health_entries', 'a'), { payload: 'v1.neu' }), eintragGetarnt: await an(wo('health_entries', 'a'), { deleted_at: jetzt, payload: `v1.${'g'.repeat(9000)}` }),
    umhaengen: await an(wo('health_entries', 'a'), { deleted_at: jetzt, athlete_id: 'z' }), lesen: (await ruf(k, 'GET', '/athlete_documents', undefined, alt)).status,
    anlegen: (await dok(k, 'n', {}, alt)).status, reihe: (await tag(k, 'a', {}, null, alt)).status, abschrift: await an(wo('health_shares', 'a'), { payload: 'v1.y' }),
  }
  assert.deepEqual([...new Set(Object.values(nein))], [426], JSON.stringify(nein))
  assert.equal(psql(`select document->>'results' from public.athlete_documents where owner_id='${k.id}' and athlete_id='a'`), '[1]')
  // Löschen: ein Eintrag, ein Tag, eine Person auf beiden Wegen.
  assert.equal(await an(wo('health_entries', 'a', '&entry_id=eq.x'), { deleted_at: jetzt, payload: 'v1.widerrufe' }), 1)
  assert.equal(await an(wo('athlete_series', 'a'), { deleted_at: jetzt }), 1)
  assert.equal(await an(wo('athlete_documents', 'b'), { deleted_at: jetzt, document: {} }), 1)
  const revision = Number(psql(`select revision from public.athlete_documents where owner_id='${k.id}' and athlete_id='c'`))
  const health = JSON.parse(psql(`select json_agg(json_build_object('id', entry_id, 'at', updated_at)) from public.health_entries where owner_id='${k.id}' and athlete_id='c'`))
  assert.equal((await rpc(k, 'delete_person', { p_owner: k.id, p_athlete_id: 'c', p_expected: revision, p_seen: 1e9, p_health: health, p_device: 'p' }, alt)).body.status, 'ok')
  assert.deepEqual(['a', 'b', 'c'].map((a) => [lebend(k, a), verlauf(k, a)]), [[1, 'gilt'], [0, 'person_deleted'], [0, 'person_deleted']])
  assert.equal(await an(wo('athlete_documents', 'b'), { deleted_at: null }), 426, 'wiederbeleben'); assert.equal(await an(wo('health_entries', 'a', '&entry_id=eq.x'), { deleted_at: null }), 426)
  grenze('documents', 53)
})

// --- Gleichzeitigkeit --------------------------------------------------------------------------------------------
/** Eine Sitzung an der Datenbank, die als dieses Konto schreibt und offen bleibt. */
function sitzung(k) {
  const p = spawn('docker', ['exec', '-i', 'srv1_db', 'psql', '-U', 'authenticator', '-h', '127.0.0.1', '-d', 'postgres', '-qAt'], { env: { ...process.env } })
  let aus = ''
  p.stdout.on('data', (d) => (aus += d)); p.stderr.on('data', (d) => (aus += d))
  const sende = async (q, bis = 'FERTIG') => { aus = ''; p.stdin.write(`${q}\n\\echo ${bis}\n`); for (let i = 0; i < 400 && !aus.includes(bis); i++) await warte(20); return aus }
  return { sende, start: () => sende(`begin; set local role authenticated; select set_config('request.jwt.claims', '${JSON.stringify({ sub: k.id, role: 'authenticated' })}', true);`), zu: () => p.stdin.end() }
}
test('N1 Schreiber vor dem Widerruf: der Widerruf wartet und nimmt die Zeile mit', async () => {
  const k = await konto()
  await zusagen(k, 'a'); await gesund(k, 'a', 'x')
  const s = sitzung(k); await s.start()
  assert.doesNotMatch(await s.sende(`update public.health_entries set payload='v1.spaet' where owner_id='${k.id}'; insert into public.health_entries(owner_id,athlete_id,entry_id,payload) values ('${k.id}','a','neu','v1.neu');`), /ERROR/)
  let fertig = false
  const w = widerrufen(k, 'a').then((r) => { fertig = true; return r })
  await warte(500); assert.equal(fertig, false, 'der Widerruf wartet')
  await s.sende('commit;'); s.zu()
  assert.equal((await w).body.entries, 2); assert.equal(zeilen(k, 'a'), 0)
})
test('N2 50 Läufe Schreiben gegen Widerruf: nie bleibt etwas, nie eine Verklemmung', async () => {
  const stand = {}
  await Promise.all(Array.from({ length: 50 }, async () => {
    const k = await konto()
    await zusagen(k, 'a'); await gesund(k, 'a', 'x')
    const r = await Promise.all([gesund(k, 'a', 'x', { payload: 'v1.a' }), ruf(k, 'PATCH', `/health_entries?owner_id=eq.${k.id}`, { payload: 'v1.b' }), widerrufen(k, 'a'), gesund(k, 'a', 'y')])
    for (const x of r) stand[x.status] = (stand[x.status] ?? 0) + 1
    assert.equal(r[2].status, 200, JSON.stringify(r[2].body)); assert.equal(zeilen(k, 'a'), 0)
  }))
  assert.deepEqual(Object.keys(stand).filter((s) => !['200', '201', '403'].includes(s)), [], JSON.stringify(stand))
})
const verklemmt = () => Number(execFileSync('sh', ['-c', 'docker logs srv1_db 2>&1 | grep -c "deadlock detected" || true'], { encoding: 'utf8' }))
test('N4 80 Läufe Person löschen gegen Schreiben, Zusage und Widerruf: gelöscht heisst nichts lebt und nichts gilt, nie eine Verklemmung', async () => {
  const vorher = verklemmt(), stand = {}
  for (let runde = 0; runde < 8; runde++) await Promise.all(Array.from({ length: 10 }, async (_, i) => {
    const k = await konto()
    await dok(k, 'a', {}); await zusagen(k, 'a'); await gesund(k, 'a', 'x'); await gesund(k, 'a', 't', { deleted_at: new Date().toISOString() })
    const wo = `/health_entries?owner_id=eq.${k.id}`
    const r = await Promise.all([
      i % 2 ? personWeg(k, 'a') : vermerken(k, 'a'), gesund(k, 'a', 'x', { payload: 'v1.a' }), gesund(k, 'a', 'neu'), ruf(k, 'PATCH', `${wo}&entry_id=eq.x`, { payload: 'v1.b' }),
      ruf(k, 'PATCH', `${wo}&entry_id=eq.t`, { deleted_at: null }), zusagen(k, 'a'), ...(i % 3 ? [] : [widerrufen(k, 'a')]),
    ])
    const weg = i % 2 ? r[0].body.status : r[0].status
    stand[weg] = (stand[weg] ?? 0) + 1
    assert.ok(r.every((x) => x.status < 500), JSON.stringify(r.map((x) => [x.status, x.body?.message])))
    if (weg === 200 || weg === 'ok') assert.deepEqual([lebend(k, 'a'), verlauf(k, 'a').includes('gilt')], [0, false], JSON.stringify(r.map((x) => x.status)))
  }))
  assert.equal(verklemmt() - vorher, 0, 'Verklemmungen'); assert.ok(stand[200] && stand.ok, JSON.stringify(stand))
})
test('N5 150 Läufe Wiederbeleben ohne Nutzlast gegen Widerruf: nie eine Verklemmung', async () => {
  const vorher = verklemmt()
  await Promise.all(Array.from({ length: 10 }, async () => {
    const k = await konto()
    let gesehen = null
    for (let i = 0; i < 15; i++) {
      await zusagen(k, 'a', gesehen); await gesund(k, 'a', 'x', { deleted_at: new Date().toISOString() })
      const [, w] = await Promise.all([ruf(k, 'PATCH', `/health_entries?owner_id=eq.${k.id}`, { deleted_at: null }), widerrufen(k, 'a')])
      assert.equal(w.status, 200, JSON.stringify(w.body)); gesehen = w.body.withdrawn_at
      assert.equal(zeilen(k, 'a'), 0)
    }
  }))
  assert.equal(verklemmt() - vorher, 0)
})
test('N3 gesundheitsnah: der Widerruf wartet auf den laufenden Schreiber, danach geht nichts mehr', async () => {
  const k = await konto()
  await zusage(k)
  const s = sitzung(k); await s.start()
  assert.doesNotMatch(await s.sende(`insert into public.athlete_documents(owner_id,athlete_id,schema_version,document) values ('${k.id}','a',53,'{"profile":{"restingHr":50}}');`), /ERROR/)
  let fertig = false
  const w = ruf(k, 'PATCH', `/sensitive_consents?user_id=eq.${k.id}`, { withdrawn_at: new Date().toISOString() }).then((r) => { fertig = true; return r })
  await warte(500); assert.equal(fertig, false)
  await s.sende('commit;'); s.zu()
  assert.equal((await w).body.length, 1)
  assert.equal((await dok(k, 'b', { profile: { restingHr: 50 } })).status, 403)
})

// --- Ein Widerruf bleibt stehen (20261224120000) -------------------------------------------------------------
const zeit = (min) => new Date(Date.now() + min * 60000).toISOString()
const TAFELN = ['sensitive_consents', 'ai_consents']
const blind = (k, t, granted_at) => ruf(k, 'POST', `/${t}?on_conflict=user_id`, { user_id: k.id, version: '2026-10-13', granted_at, withdrawn_at: null, age_confirmed: true }, UPSERT)
const gegen = (k, t, granted_at, wann) => ruf(k, 'PATCH', `/${t}?user_id=eq.${k.id}&withdrawn_at=${wann ? `eq.${encodeURIComponent(wann)}` : 'is.null'}`, { version: '2026-10-13', granted_at, withdrawn_at: null, age_confirmed: true })
const widerruf = async (k, t, at) => (await ruf(k, 'PATCH', `/${t}?user_id=eq.${k.id}&withdrawn_at=is.null`, { withdrawn_at: at })).body[0].withdrawn_at
const stand = (k, t) => psql(`select coalesce(withdrawn_at::text, 'gilt') from public.${t} where user_id = '${k.id}'`)
for (const t of TAFELN) {
  for (const [was, min] of [['älter als der Widerruf', -60], ['von einem Gerät, dessen Uhr zwei Stunden vorgeht', 120]])
    test(`Z1 ${t}: blind geschriebene Zusage, ${was}: der Widerruf bleibt`, async () => {
      const k = await konto()
      assert.ok((await blind(k, t, zeit(-90))).status < 300)
      const w = await widerruf(k, t, zeit(0))
      const r = await blind(k, t, zeit(min))
      assert.notEqual(stand(k, t), 'gilt')
      assert.deepEqual([r.status, r.body.hint], [403, 'consent_withdrawn'])
      assert.equal(psql(`select withdrawn_at = '${w}' from public.${t} where user_id = '${k.id}'`), 't')
    })
  test(`Z2 ${t}: Leeren allein oder dieselbe alte Zusage noch einmal hebt nichts auf`, async () => {
    const k = await konto(), alt = zeit(-90)
    await blind(k, t, alt)
    const w = await widerruf(k, t, zeit(0))
    assert.equal((await gegen(k, t, alt, w)).status, 403)
    assert.equal((await ruf(k, 'PATCH', `/${t}?user_id=eq.${k.id}`, { withdrawn_at: null })).status, 403)
    assert.notEqual(stand(k, t), 'gilt')
  })
  test(`Z5 ${t}: nachgehende Uhr: die neue Zusage gegen den gelesenen Stand gilt, mit der Zeit des Servers`, async () => {
    const k = await konto()
    await blind(k, t, zeit(-300))
    const w = await widerruf(k, t, zeit(0))
    assert.equal((await gegen(k, t, zeit(-120), w)).status, 200)
    assert.equal(psql(`select withdrawn_at is null and granted_at > now() - interval '1 minute' from public.${t} where user_id = '${k.id}'`), 't')
  })
  test(`Z3 ${t}: was erlaubt bleibt: anlegen, erneuern, widerrufen, bewusst neu zusagen, auch nach einem Widerruf mit vorgehender Uhr`, async () => {
    const k = await konto()
    assert.ok((await blind(k, t, zeit(-90))).status < 300)
    assert.ok((await blind(k, t, zeit(-80))).status < 300, 'geltende Zusage erneuern')
    let w = await widerruf(k, t, zeit(-10))
    assert.equal((await gegen(k, t, zeit(0), w)).body.length, 1)
    assert.equal(stand(k, t), 'gilt')
    w = await widerruf(k, t, zeit(120))
    await warte(50)
    assert.equal((await gegen(k, t, zeit(0), w)).status, 200, 'Widerruf zwei Stunden in der Zukunft sperrt nicht aus')
    assert.equal(stand(k, t), 'gilt')
  })
  test(`Z4 ${t}: 40 Läufe Widerruf gegen blinde Zusage: am Ende steht immer der Widerruf`, async () => {
    const k = await konto()
    for (let i = 0; i < 40; i++) {
      psql(`delete from public.${t} where user_id = '${k.id}'`)
      await blind(k, t, zeit(-90))
      const [a] = await Promise.all([ruf(k, 'PATCH', `/${t}?user_id=eq.${k.id}&withdrawn_at=is.null`, { withdrawn_at: zeit(0) }), blind(k, t, zeit(-1))])
      assert.equal(a.body.length, 1)
      assert.notEqual(stand(k, t), 'gilt', `Lauf ${i}`)
    }
  })
}

// --- Trainerfreigabe (TRF-1) während einer Löschsperre ----------------------------------------------------------
test('P1 Konto des Trainers gesperrt: der Athlet nimmt jede Planfreigabe zurück, der Trainer schreibt nichts', async () => {
  const datei = 'supabase/migrations/20261223190000_plan_share_consent.sql'
  psql(execFileSync('git', ['-C', REPO, 'show', `origin/cloud/b-trainerfreigabe:${datei}`], { encoding: 'utf8' }))
  const t = await konto('coach'), k = await konto()
  const aid = psql(`select id from public.athletes where user_id = '${k.id}'`)
  psql(`insert into public.coach_athlete_links (coach_id, athlete_id, status) values ('${t.id}', '${aid}', 'active')`)
  const bieten = () => rpc(t, 'offer_plan_assignment', { p_athlete_id: aid, p_name: 'x', p_payload: { format: 'kydon-plan' }, p_consent_attested: true })
  const ids = []
  for (let i = 0; i < 3; i++) {
    const id = (await bieten()).body
    assert.equal((await rpc(k, 'respond_plan_assignment', { p_id: id, p_accept: true, p_share_done: true, p_share_results: true, p_share_hr: true })).body, true)
    assert.equal((await rpc(k, 'set_plan_assignment_details', { p_id: id, p_on: true })).body, true)
    ids.push(id)
  }
  psql(`select public.begin_account_deletion('${t.id}')`)
  const antworten = [
    await rpc(k, 'set_plan_assignment_details', { p_id: ids[0], p_on: false }),
    await rpc(k, 'set_plan_assignment_share', { p_id: ids[1], p_done: false, p_results: false, p_hr: false }),
    await rpc(k, 'set_plan_shares', { p_id: ids[2], p_done: false, p_results: false, p_hr: false, p_details: false, p_text: 'pruef' }),
  ]
  assert.deepEqual(antworten.map((a) => [a.status, a.body]), Array(3).fill([200, true]))
  assert.equal(psql(`select string_agg(concat_ws(',', share_done::int, share_results::int, share_hr::int, share_details::int), ' ' order by array_position(array['${ids.join("','")}']::uuid[], id)) from public.plan_assignments where coach_id = '${t.id}'`), '1,1,1,0 0,0,0,0 0,0,0,0')
  assert.equal(psql(`select share_done::int || coalesce(text_version, '-') from public.plan_share_events where assignment_id = '${ids[2]}' order by id desc limit 1`), '0pruef', 'Nachweis des Widerrufs')
  assert.equal((await bieten()).status, 403)
  // Auch wenn das Konto des Athleten selbst gesperrt ist.
  const id = (psql(`update public.account_deletions set resumed_at = now() where user_id = '${t.id}'`), (await bieten()).body)
  await rpc(k, 'respond_plan_assignment', { p_id: id, p_accept: true, p_share_done: true, p_share_results: true, p_share_hr: true })
  psql(`select public.begin_account_deletion('${k.id}')`)
  assert.equal((await rpc(k, 'set_plan_assignment_share', { p_id: id, p_done: false, p_results: false, p_hr: false })).body, true)
})

// --- Aus der Gegenprüfung -------------------------------------------------------------------------------------
test('C2 Löschvermerk mit neuen gesundheitsnahen Werten: abgewiesen; Wiederbeleben braucht die Zusage; Löschen geht immer', async () => {
  grenze('documents', 53); psql("select public.set_consent_rule('sensitive', true)")
  const k = await konto(), weg = new Date().toISOString(), PULS = { profile: { restingHr: 52 } }
  const reihe = (id, mehr) => ruf(k, 'POST', '/athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { owner_id: k.id, athlete_id: 'r', kind: 'diary', entry_id: id, day: '2026-12-01', device_id: 'p', schema_version: 53, ...mehr }, UPSERT)
  const vermerk = (a, document) => ruf(k, 'POST', '/athlete_documents?on_conflict=owner_id,athlete_id', { owner_id: k.id, athlete_id: a, schema_version: 53, document, deleted_at: weg }, UPSERT)
  assert.deepEqual([(await vermerk('v', PULS)).status, (await reihe('v', { payload: { sleepHours: 7 }, deleted_at: weg })).status], [403, 403])
  // Mit Zusage angelegt, dann widerrufen: löschen geht, samt altem Inhalt; wiederbeleben nicht.
  await zusage(k)
  await dok(k, 'a', PULS); await reihe('e', { payload: { sleepHours: 7 } })
  await ruf(k, 'PATCH', `/sensitive_consents?user_id=eq.${k.id}`, { withdrawn_at: weg })
  for (const t of ['athlete_documents', 'athlete_series']) {
    const an = (body) => ruf(k, 'PATCH', `/${t}?owner_id=eq.${k.id}&athlete_id=eq.${t === 'athlete_series' ? 'r' : 'a'}`, body)
    assert.equal((await an({ deleted_at: weg })).body.length, 1, `${t}: löschen`)
    // Beim Dokument leert ein Auslöser aus 20261011100000 den Inhalt; wiederbeleben lässt sich nur die leere Zeile.
    if (t === 'athlete_documents') assert.equal(psql(`select document from public.athlete_documents where owner_id = '${k.id}' and athlete_id = 'a'`), '{}')
    else assert.equal((await an({ deleted_at: null })).status, 403, `${t}: wiederbeleben`)
    assert.equal((await an(t === 'athlete_series' ? { deleted_at: null, payload: { weightKg: 70 } } : { deleted_at: null, document: { results: [] } })).body.length, 1, `${t}: ohne diese Werte`)
  }
})
test('C3 zweiter Widerruf ohne offenen Nachweis zählt: eine Zusage, die nur den ersten kennt, hebt ihn nicht auf', async () => {
  psql("update public.consent_rules set versions = '{" + VERSION + "}' where area = 'health'")
  const k = await konto()
  const ja = (seen) => rpc(k, 'grant_health_consent', { p_athlete_id: 'a', p_version: VERSION, p_age_confirmed: true, ...(seen ? { p_seen_withdrawal: seen } : {}) })
  const nein = async () => (await rpc(k, 'withdraw_health_consent', { p_athlete_id: 'a' })).body.withdrawn_at
  await ja()
  const eins = await nein(), zwei = await nein()
  assert.ok(zwei > eins, 'eigener Zeitpunkt')
  assert.equal((await ja(eins)).body.status, 'withdrawn')
  assert.equal((await ja(zwei)).body.status, 'ok')
})
test('C4 Fassungsgrenze auch für Abschriften: die alte App legt keine mehr an, sieht und beendet ihre eigenen aber weiter', async () => {
  const k = await konto()
  const teilen = (app, category) => ruf(k, 'POST', '/health_shares?on_conflict=owner_id,coach_id,athlete_id,category', { owner_id: k.id, coach_id: trainer.id, athlete_id: 'a', category, envelope: 'e'.repeat(120), payload: 'v1.x' }, { ...UPSERT, app })
  psql("select public.set_app_gate('health', 0)")
  assert.equal((await teilen(ALT, 'lab')).status, 201)
  grenze('health', 53)
  assert.equal((await teilen(ALT, 'lab')).status, 426)
  assert.equal((await ruf(k, 'PATCH', `/health_shares?owner_id=eq.${k.id}`, { payload: 'v1.y' }, { app: ALT })).status, 426)
  assert.equal((await ruf(k, 'GET', '/health_shares', undefined, { app: ALT })).body.length, 1)
  assert.equal((await ruf(k, 'DELETE', `/health_shares?owner_id=eq.${k.id}`, undefined, { app: ALT })).body.length, 1)
  psql("update public.consent_rules set enforced = false where area = 'health'")
  assert.equal((await teilen(NEU, 'lab')).status, 201)
})
