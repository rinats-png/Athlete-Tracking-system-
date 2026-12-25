// Serverschutz vor alten Apps: Messung über PostgREST mit RLS und allen Auslösern zusammen.
//   bash tests/real/serverschutz/stapel.sh <ordner>   und dann   set -a; . <ordner>/stapel.env; node --test tests/real/serverschutz/pruefung.mjs
// Ohne «.test» im Namen: Der normale Playwright-Lauf lädt sonst die Datei (testDir ./tests) und startet die Fälle ohne Stapel.
// SSZ_SRV1=1, wenn zusätzlich die drei SRV-1-Migrationen eingespielt sind (nur dann gibt es `health_layer_consents`).
import { execFile, execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { promisify } from 'node:util'
import assert from 'node:assert/strict'

const { SSZ_REST: REST, SSZ_AUTH: AUTH, SSZ_JWT: SECRET } = process.env
const DB = `${process.env.SSZ_PREFIX ?? 'ssz'}_db`
const SRV1 = process.env.SSZ_SRV1 === '1'
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url')
const jwt = (claims) => {
  const head = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, ...claims })}`
  return `${head}.${createHmac('sha256', SECRET).update(head).digest('base64url')}`
}
const sql = (q) => execFileSync('docker', ['exec', '-i', DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'], { input: q }).toString().trim()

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

const koerper = (over = {}) => ({
  profile: { restingHr: 48, heightCm: 180 },
  biometrics: [{ id: 'b1', measuredOn: '2026-01-01', bodyWeightKg: 80, bodyFatPercent: 14, restingHr: 48 }],
  assessments: [{ id: 'a1', readiness: { score: 3 } }],
  observations: [{ id: 'o1', key: 'sleep_h', value: 7 }, { id: 'o2', key: 'jump_cm', value: 40 }],
  insightState: [{ key: 'k1', ruleId: 'sleep_deviation' }],
  trainingBlocks: [{ id: 't1', completions: [{ sessionId: 's1', day: '2026-01-02', planDay: null, avgHr: 140, maxHr: 170, pain: true }] }],
  ...over,
})
const neueWerte = {
  profile: { restingHr: 55, heightCm: 181 },
  biometrics: [{ id: 'b1', measuredOn: '2026-01-01', bodyWeightKg: 81, bodyFatPercent: 20, restingHr: 48 }, { id: 'b2', measuredOn: '2026-02-01', bodyWeightKg: 82, bodyFatPercent: 21, restingHr: 60 }],
  assessments: [{ id: 'a1', readiness: { score: 1 } }, { id: 'a2', readiness: { score: 2 } }],
  observations: [{ id: 'o1', key: 'sleep_h', value: 4 }, { id: 'o2', key: 'jump_cm', value: 41 }, { id: 'o3', key: 'doms', value: 2 }],
  insightState: [{ key: 'k1', ruleId: 'sleep_deviation' }, { key: 'k2', ruleId: 'hrv_deviation' }, { key: 'k3', ruleId: 'plateau' }],
  trainingBlocks: [{ id: 't1', completions: [{ sessionId: 's1', day: '2026-01-02', planDay: null, avgHr: 150, maxHr: 170, pain: true }, { sessionId: 's2', day: '2026-01-03', planDay: null, avgHr: 130, maxHr: 160, pain: true }] }],
}
/** Erwartet: Leistung neu, gesundheitsnah nur, was schon dort stand (geändert: der alte Wert). */
const bereinigt = {
  profile: { restingHr: 48, heightCm: 181 },
  biometrics: [{ id: 'b1', measuredOn: '2026-01-01', bodyWeightKg: 81, bodyFatPercent: 14, restingHr: 48 }, { id: 'b2', measuredOn: '2026-02-01', bodyWeightKg: 82, bodyFatPercent: null, restingHr: null }],
  assessments: [{ id: 'a1', readiness: { score: 3 } }, { id: 'a2', readiness: null }],
  observations: [{ id: 'o1', key: 'sleep_h', value: 7 }, { id: 'o2', key: 'jump_cm', value: 41 }],
  insightState: [{ key: 'k1', ruleId: 'sleep_deviation' }, { key: 'k3', ruleId: 'plateau' }],
  trainingBlocks: [{ id: 't1', completions: [{ sessionId: 's1', day: '2026-01-02', planDay: null, avgHr: 140, maxHr: 170, pain: true }, { sessionId: 's2', day: '2026-01-03', planDay: null, avgHr: null, maxHr: null, pain: false }] }],
}

// --- Stufe A -----------------------------------------------------------------
test('A1: Schema 42 auf 56 ändert nichts, weder als Ändern noch als Einfügen mit Ersetzen, auch nicht den Zähler', async () => {
  const k = await konto()
  await anlegen(k, 'p', 56, { name: 'neu' })
  const vorher = [await lesen(k, 'p'), zaehler(k)]
  assert.deepEqual(await meinStand(k, 'p', 42, { name: 'alt' }), [])
  assert.deepEqual([await lesen(k, 'p'), zaehler(k)], vorher)
  assert.deepEqual(await einfuegenErsetzen(k, 'p', 42, { name: 'alt' }), [])
  assert.deepEqual(await lesen(k, 'p'), vorher[0])
  // Auf ein Dokument mit 42 geht es weiter durch.
  await anlegen(k, 'q', 42, { name: 'alt' }, 'alt')
  assert.equal((await meinStand(k, 'q', 42, { name: 'alt2' }))[0].document.name, 'alt2')
})

test('A2: kein Inhalt unter dem Grabstein; ausdrückliches Zurückholen bleibt frei', async () => {
  const k = await konto()
  await anlegen(k, 'p', 42, { name: 'x' }, 'alt')
  okay(await rest(k, 'PATCH', `athlete_documents?athlete_id=eq.p`, { body: { deleted_at: new Date().toISOString() }, app: 'neu' }))
  assert.deepEqual(await meinStand(k, 'p', 42, { name: 'wieder' }), [])
  assert.deepEqual(await einfuegenErsetzen(k, 'p', 42, { name: 'wieder' }), [])
  assert.deepEqual((await lesen(k, 'p')).document, {})
  const zurueck = okay(await rest(k, 'PATCH', `athlete_documents?athlete_id=eq.p`, { body: doc(k, 'p', 42, { name: 'zurück' }, { deleted_at: null }), app: 'neu' }))[0]
  assert.deepEqual([zurueck.deleted_at, zurueck.document.name], [null, 'zurück'])
})

// --- Migration B (SQL-Seite) ---------------------------------------------------
const zeile = (k, athlete, kind, id, payload) => ({ owner_id: k.id, athlete_id: athlete, kind, entry_id: id, day: '2026-01-05', payload, device_id: 'd1', deleted_at: null })
const reihe = async (k, rows, app = 'alt') => okay(await rest(k, 'POST', 'athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { body: rows, app, prefer: UPSERT }))
const gesund = (k, athlete, id) => ({ owner_id: k.id, athlete_id: athlete, entry_id: id, payload: 'v1.abc.def', device_id: 'd1', deleted_at: null })
const akte = async (k, rows, app = 'alt') => okay(await rest(k, 'POST', 'health_entries?on_conflict=owner_id,athlete_id,entry_id', { body: rows, app, prefer: UPSERT }))

test('B: Paket mit 200 Zeilen, darunter eine zu einer gelöschten Person: 199 leben, die eine ist Grabstein', async () => {
  const k = await konto()
  await anlegen(k, 'weg', 42, {}, 'alt')
  await anlegen(k, 'da', 42, {}, 'alt')
  okay(await rest(k, 'PATCH', `athlete_documents?athlete_id=eq.weg`, { body: { deleted_at: new Date().toISOString() }, app: 'neu' }))
  const rows = Array.from({ length: 200 }, (_, i) => zeile(k, i === 77 ? 'weg' : 'da', 'workout', `w${i}`, { n: i }))
  for (let lauf = 0; lauf < 2; lauf++) {
    await reihe(k, rows)
    assert.equal(sql(`select count(*) from public.athlete_series where owner_id='${k.id}' and deleted_at is null`), '199')
    assert.equal(sql(`select deleted_at is not null, payload from public.athlete_series where owner_id='${k.id}' and athlete_id='weg'`), 't|{}')
  }
  await akte(k, [gesund(k, 'da', 'h1'), gesund(k, 'weg', 'h2')])
  await akte(k, [gesund(k, 'da', 'h1'), gesund(k, 'weg', 'h2')])
  assert.equal(sql(`select string_agg(athlete_id || ':' || (deleted_at is null), ',' order by athlete_id) from public.health_entries where owner_id='${k.id}'`), 'da:true,weg:false')
})

test('B: delete_person meldet unbekannte Zeilen als Konflikt und löscht sonst', async () => {
  const k = await konto()
  const d = await anlegen(k, 'p', 56, { name: 'x' })
  await akte(k, [gesund(k, 'p', 'h1')], 'neu')
  const at = sql(`select to_json(updated_at)#>>'{}' from public.health_entries where owner_id='${k.id}'`)
  const ruf = async (extra) => okay(await rest(k, 'POST', 'rpc/delete_person', { app: 'neu', body: { p_owner: k.id, p_athlete_id: 'p', p_expected: d.revision, p_seen: d.revision, p_health: null, p_device: 'd1', ...extra } }))
  assert.equal((await ruf({})).why, 'health')
  assert.equal((await ruf({ p_expected: d.revision - 1 })).why, 'document')
  assert.equal((await ruf({ p_health: [{ id: 'h1', at }] })).status, 'ok')
  assert.equal(sql(`select deleted_at is not null from public.health_entries where owner_id='${k.id}'`), 't')
  const fremd = await konto()
  const r = await rest(fremd, 'POST', 'rpc/delete_person', { app: 'neu', body: { p_owner: k.id, p_athlete_id: 'p', p_expected: 1, p_seen: 1, p_health: null, p_device: 'x' } })
  assert.equal(r.status, 403, 'fremder Bestand')
})

// --- Stufe B -----------------------------------------------------------------
test('S1: nach Widerruf kommen keine neuen gesundheitsnahen Angaben, Ändern und Einfügen mit Ersetzen gleich', async () => {
  for (const weg of [meinStand, einfuegenErsetzen]) {
    const k = await konto()
    await anlegen(k, 'p', 42, koerper(), 'alt')
    await widerrufen(k)
    await weg(k, 'p', 42, neueWerte)
    assert.deepEqual((await lesen(k, 'p')).document, bereinigt, weg.name)
  }
})

test('S1: nach dem Räumen (nichts mehr dort) schreibt die alte App nichts davon zurück; neue Person ebenso', async () => {
  const k = await konto()
  await anlegen(k, 'p', 42, { profile: { restingHr: null }, biometrics: [], observations: [] }, 'alt')
  await widerrufen(k)
  await meinStand(k, 'p', 42, neueWerte)
  await anlegen(k, 'q', 42, neueWerte, 'alt')
  for (const id of ['p', 'q']) {
    const d = (await lesen(k, id)).document
    assert.equal(d.profile.restingHr, null)
    assert.ok(d.biometrics.every((b) => b.bodyFatPercent === null && b.restingHr === null))
    assert.deepEqual(d.observations.map((o) => o.key), ['jump_cm'])
    assert.deepEqual(d.insightState.map((s) => s.ruleId), ['plateau'])
    assert.ok(d.trainingBlocks[0].completions.every((c) => c.avgHr === null && c.pain === false))
  }
})

test('Gegenprobe: ohne Widerruf und mit dem Kopf der neuen App bleibt alles, wie geschickt', async () => {
  const ohne = await konto()
  await anlegen(ohne, 'p', 42, koerper(), 'alt')
  await meinStand(ohne, 'p', 42, neueWerte)
  assert.deepEqual((await lesen(ohne, 'p')).document, neueWerte)
  const neu = await konto()
  await anlegen(neu, 'p', 56, koerper())
  await widerrufen(neu)
  await meinStand(neu, 'p', 56, neueWerte, 'neu')
  assert.deepEqual((await lesen(neu, 'p')).document, neueWerte)
})

test('S2: Entscheidung behält Anlass und Metrik nicht neu; 200 Zeilen kommen an', async () => {
  const k = await konto()
  await widerrufen(k)
  const e = (trigger, metric) => ({ trigger, metric, decision: 'x' })
  await anlegen(k, 'p', 42, {}, 'alt')
  const rows = Array.from({ length: 200 }, (_, i) => zeile(k, 'p', 'decision', `e${i}`, i === 5 ? e('sleep_below_baseline', { kind: 'diary', key: 'stress' }) : e('plateau', { kind: 'test', key: 'cmj' })))
  for (let lauf = 0; lauf < 2; lauf++) {
    await reihe(k, rows)
    assert.equal(sql(`select count(*) from public.athlete_series where owner_id='${k.id}'`), '200')
    assert.equal(sql(`select payload->>'trigger', payload->'metric' from public.athlete_series where owner_id='${k.id}' and entry_id='e5'`), 'other|null')
    assert.equal(sql(`select count(*) from public.athlete_series where owner_id='${k.id}' and payload->>'trigger'='plateau' and payload->'metric'->>'key'='cmj'`), '199')
  }
})

test('S2b: Tagebuch nach Widerruf (series_day_lists, vorhanden): keine neuen Schlafangaben', async () => {
  const k = await konto()
  await widerrufen(k)
  await anlegen(k, 'p', 42, {}, 'alt')
  await reihe(k, [zeile(k, 'p', 'diary', 't1', { id: 't1', day: '2026-01-05', sleepHours: 5, weightKg: 80, sessions: [] })])
  assert.equal(sql(`select payload->>'sleepHours' is null, payload->>'weightKg' from public.athlete_series where owner_id='${k.id}'`), 't|80')
})

test('S4: alter Schreiber hebt keinen Widerruf auf, der neue schon', async () => {
  for (const table of ['sensitive_consents', 'ai_consents']) {
    const k = await konto()
    await widerrufen(k, table)
    const jetzt = new Date().toISOString()
    assert.deepEqual(okay(await rest(k, 'PATCH', `${table}?user_id=eq.${k.id}`, { body: { withdrawn_at: null, granted_at: jetzt } })), [])
    const upsert = await rest(k, 'POST', `${table}?on_conflict=user_id`, { body: { user_id: k.id, version: '2026-10-13', age_confirmed: true, granted_at: jetzt, withdrawn_at: null }, prefer: UPSERT })
    if (!SRV1) assert.deepEqual(okay(upsert), [])
    assert.equal(sql(`select withdrawn_at is not null from public.${table} where user_id='${k.id}'`), 't')
    assert.equal(okay(await rest(k, 'PATCH', `${table}?user_id=eq.${k.id}`, { body: { withdrawn_at: null, granted_at: jetzt }, app: 'neu' })).length, 1)
  }
})

test('S3: Gesundheitszeilen und Abschrift einer Person mit widerrufener Zweitschrift werden übersprungen, der Rest kommt an', { skip: !SRV1 }, async () => {
  const k = await konto()
  await anlegen(k, 'nein', 42, {}, 'alt')
  await anlegen(k, 'ja', 42, {}, 'alt')
  sql(`insert into public.health_layer_consents (owner_id, athlete_id, ended_at, ended_by) values ('${k.id}','nein', now(), 'withdrawn')`)
  const rows = Array.from({ length: 200 }, (_, i) => gesund(k, i === 9 ? 'nein' : 'ja', `h${i}`))
  await akte(k, rows)
  await akte(k, rows)
  assert.equal(sql(`select count(*) from public.health_entries where owner_id='${k.id}'`), '199')
  // Die neue App wird hier nicht übersprungen (für sie gilt die Regel aus SRV-1, hier aus).
  await akte(k, [gesund(k, 'nein', 'n1')], 'neu')
  assert.equal(sql(`select count(*) from public.health_entries where owner_id='${k.id}' and athlete_id='nein'`), '1')
})

test('S3: ohne SRV-1 gibt es keinen Nachweis, Gesundheitszeilen gehen durch', { skip: SRV1 }, async () => {
  const k = await konto()
  await akte(k, [gesund(k, 'p', 'h1')])
  await akte(k, [gesund(k, 'p', 'h1')])
  assert.equal(sql(`select count(*) from public.health_entries where owner_id='${k.id}'`), '1')
})

// --- Nach der Fremdprüfung: Trainingszeilen, Löschen im Team, Räumen nach 90 Tagen ----------------------------------
const hochladen = async (k, rows, owner = k.id) => okay(await rest(k, 'POST', 'rpc/push_series', { body: { p_owner: owner, p_rows: rows }, app: 'neu' }))
const neueZeile = (athlete, id, payload, expected = null) => ({ athlete_id: athlete, kind: 'workout', entry_id: id, day: '2026-01-05', payload, device_id: 'neu', schema_version: 56, expected, deleted: false })
const inhalt = (k, id) => sql(`select payload->>'n', deleted_at is null from public.athlete_series where owner_id='${k.id}' and entry_id='${id}'`)

test('A3: eine Trainingszeile der neuen App überschreibt die alte nicht; eigene Zeilen und Löschen gehen weiter', async () => {
  const k = await konto()
  await anlegen(k, 'p', 56, {})
  await hochladen(k, [neueZeile('p', 'w1', { n: 'neu', extra: 1 })])
  await reihe(k, [zeile(k, 'p', 'workout', 'a1', { n: 'alt' })])
  const rows = [zeile(k, 'p', 'workout', 'w1', { n: 'alt' }), zeile(k, 'p', 'workout', 'a1', { n: 'alt2' })]
  await reihe(k, rows)
  assert.equal(inhalt(k, 'w1'), 'neu|t')
  assert.equal(inhalt(k, 'a1'), 'alt2|t')
  // Die neue App ändert ihre Zeile weiterhin.
  const rev = Number(sql(`select revision from public.athlete_series where owner_id='${k.id}' and entry_id='w1'`))
  assert.equal((await hochladen(k, [neueZeile('p', 'w1', { n: 'neu2' }, rev)]))[0].status, 'ok')
  okay(await rest(k, 'PATCH', `athlete_series?owner_id=eq.${k.id}&entry_id=eq.w1`, { body: { deleted_at: new Date().toISOString(), device_id: 'd1' } }))
  assert.equal(inhalt(k, 'w1'), '|f')  // seit 20261224150000 trägt ein Löschvermerk keinen Inhalt mehr (vorher «neu2|f»)
})

async function team() {
  const inhaber = await konto()
  const trainer = await konto()
  sql(`insert into public.entitlements (user_id, product, status) values ('${inhaber.id}', 'coach_team', 'active')`)
  sql(`with t as (insert into public.teams (owner_id) values ('${inhaber.id}') returning id) insert into public.team_members (team_id, user_id, role) select id, '${trainer.id}', 'coach' from t`)
  return { inhaber, trainer }
}
const loeschen = async (k, owner, athlete, health = null) => {
  const stand = Number(sql(`select revision from public.athlete_documents where owner_id='${owner}' and athlete_id='${athlete}'`))
  const seen = Number(sql(`select revision from public.sync_revisions where owner_id='${owner}'`))
  return okay(await rest(k, 'POST', 'rpc/delete_person', { body: { p_owner: owner, p_athlete_id: athlete, p_expected: stand, p_seen: seen, p_health: health, p_device: 'd9' }, app: 'neu' }))
}

// Seit der Entscheidung vom 24.12., 13:00 löscht im Team nur der Inhaber; vorher bekam der Trainer hier «conflict» und «ok».
test('Team: der Trainer löscht keine Person; eine unbekannte Gesundheitszeile hält auch den Inhaber auf; Fremde erfahren nichts', async () => {
  const { inhaber, trainer } = await team()
  await anlegen(inhaber, 'p', 56, {})
  await anlegen(inhaber, 'q', 56, {})
  await akte(inhaber, [gesund(inhaber, 'p', 'h1')])
  for (const id of ['p', 'q']) assert.equal((await loeschen(trainer, inhaber.id, id)).status, 'owner_only')
  const antwort = await loeschen(inhaber, inhaber.id, 'p')
  assert.equal(antwort.status, 'conflict')
  assert.equal(antwort.why, 'health')
  assert.equal(sql(`select deleted_at is null from public.athlete_documents where owner_id='${inhaber.id}' and athlete_id='p'`), 't')
  assert.equal((await loeschen(inhaber, inhaber.id, 'q')).status, 'ok')
  const fremd = await konto()
  for (const id of ['p', 'gibtsnicht']) {
    const r = await rest(fremd, 'POST', 'rpc/person_health_unseen', { body: { p_owner: inhaber.id, p_athlete_id: id, p_health: null }, app: 'neu' })
    assert.equal(r.status, 403)
  }
})

// --- Aufgehobene Eingaben alter Geräte ------------------------------------------------------------------------------
const offene = async (k, app = 'neu') => okay(await rest(k, 'GET', 'athlete_series_held?select=id,entry_id,day,payload&order=held_at', { app }))
const zeileStand = (k, id) => Number(sql(`select revision from public.athlete_series where owner_id='${k.id}' and entry_id='${id}'`))
const entschieden = async (k, id) => okay(await rest(k, 'DELETE', `athlete_series_held?id=eq.${id}`, { app: 'neu' }))

test('A3: ändert die neue App die Zeile nach dem alten Gerät, bleiben beide Fassungen, und jede lässt sich wählen', async () => {
  const k = await konto()
  await anlegen(k, 'p', 56, {})
  await hochladen(k, [neueZeile('p', 'w1', { title: 'A', durationMin: 30, updatedAt: '1' })])
  await reihe(k, [zeile(k, 'p', 'workout', 'w1', { title: 'ALT', durationMin: 30, updatedAt: '2' })])
  assert.equal((await hochladen(k, [neueZeile('p', 'w1', { title: 'A', durationMin: 45, updatedAt: '3' }, zeileStand(k, 'w1'))]))[0].status, 'ok')
  // Zweite, andere Eingabe des alten Geräts: ersetzt die erste nicht. Wiederholtes Senden verdoppelt nichts.
  for (let i = 0; i < 2; i++) await reihe(k, [zeile(k, 'p', 'workout', 'w1', { title: 'A', durationMin: 45, note: 'n', updatedAt: '4' })])
  const o = await offene(k)
  assert.deepEqual(o.map((h) => [h.payload.title, h.payload.durationMin, h.payload.note ?? null]), [['ALT', 30, null], ['A', 45, 'n']])
  // Übernehmen: schreiben wie jede Änderung der neuen App. Der gleiche Inhalt gilt damit als entschieden.
  assert.equal((await hochladen(k, [neueZeile('p', 'w1', { ...o[0].payload, updatedAt: '5' }, zeileStand(k, 'w1'))]))[0].status, 'ok')
  assert.deepEqual((await offene(k)).map((h) => h.id), [o[1].id])
  // Behalten: den Vermerk löschen.
  assert.equal((await entschieden(k, o[1].id)).length, 1)
  assert.deepEqual(await offene(k), [])
  assert.equal(sql(`select payload->>'title' from public.athlete_series where owner_id='${k.id}'`), 'ALT')
})

test('A3: Paket mit 200 Zeilen, eine geschützt: 199 geschrieben, die eine aufgehoben; scheitert eine Zeile, gilt keine', async () => {
  const k = await konto()
  await anlegen(k, 'p', 56, {})
  await hochladen(k, [neueZeile('p', 'w77', { n: 'neu' })])
  const rows = Array.from({ length: 200 }, (_, i) => zeile(k, 'p', 'workout', `w${i}`, { n: `alt${i}` }))
  const zahl = () => sql(`select count(*) filter (where payload->>'n' like 'alt%'), count(*) from public.athlete_series where owner_id='${k.id}'`)
  const kaputt = await rest(k, 'POST', 'athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { body: rows.map((r, i) => (i === 150 ? { ...r, payload: 'kein Objekt' } : r)), prefer: UPSERT })
  assert.ok(kaputt.status >= 400)
  assert.deepEqual([zahl(), (await offene(k)).length], ['0|1', 0])
  for (let lauf = 0; lauf < 2; lauf++) {
    assert.equal((await reihe(k, rows)).length, 199)
    assert.equal(zahl(), '199|200')
    assert.equal(inhalt(k, 'w77'), 'neu|t')
    assert.deepEqual((await offene(k)).map((h) => [h.entry_id, h.payload.n]), [['w77', 'alt77']])
  }
})

test('A3: ohne eigene Eingabe entsteht kein Vermerk; eine wiederbelebte Zeile gehört wieder der alten App', async () => {
  const k = await konto()
  await anlegen(k, 'p', 56, {})
  await hochladen(k, [neueZeile('p', 'w1', { n: 'neu', neuesFeld: 1, updatedAt: '1' })])
  await reihe(k, [zeile(k, 'p', 'workout', 'w1', { n: 'neu', updatedAt: '1' })])
  await reihe(k, [zeile(k, 'p', 'workout', 'w1', { n: 'neu', neuesFeld: 1, updatedAt: '2' })])
  assert.deepEqual(await offene(k), [])
  assert.equal(sql(`select payload->>'neuesFeld' from public.athlete_series where owner_id='${k.id}'`), '1')
  okay(await rest(k, 'PATCH', `athlete_series?entry_id=eq.w1`, { body: { deleted_at: new Date().toISOString() } }))
  await reihe(k, [zeile(k, 'p', 'workout', 'w1', { n: 'wieder' })])
  await reihe(k, [zeile(k, 'p', 'workout', 'w1', { n: 'wieder2' })])
  assert.equal(inhalt(k, 'w1'), 'wieder2|t')
})

test('Aufgehobenes: nur im eigenen Bestand sichtbar, nicht beschreibbar, geht mit Zeile, Person und Konto', async () => {
  const { inhaber, trainer } = await team()
  const fremd = await konto()
  const zahl = () => sql(`select count(*) from public.athlete_series_held where owner_id='${inhaber.id}'`)
  const vormerken = async (id, n) => {
    await hochladen(inhaber, [neueZeile('p', id, { n: 'neu' })])
    await reihe(trainer, [zeile(inhaber, 'p', 'workout', id, { n })])
  }
  await anlegen(inhaber, 'p', 56, {})
  await vormerken('w1', 'vom Trainer')
  assert.equal((await offene(inhaber)).length, 1)
  assert.equal((await offene(trainer)).length, 1)
  assert.deepEqual(await offene(fremd), [])
  assert.deepEqual(okay(await rest(fremd, 'DELETE', `athlete_series_held?owner_id=eq.${inhaber.id}`, {})), [])
  const [h] = await offene(inhaber)
  assert.ok((await rest(inhaber, 'PATCH', `athlete_series_held?id=eq.${h.id}`, { body: { payload: {} } })).status >= 400)
  assert.ok((await rest(inhaber, 'POST', 'athlete_series_held', { body: { owner_id: inhaber.id, athlete_id: 'p', kind: 'workout', entry_id: 'w1', day: '2026-01-05', payload: {} } })).status >= 400)
  const anon = await fetch(`${REST}/athlete_series_held`, { headers: { authorization: `Bearer ${jwt({ role: 'anon' })}` } })
  assert.equal(anon.status, 401)
  // Eine fremde Zeile lässt sich so nicht vormerken.
  assert.ok((await rest(fremd, 'POST', 'athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { body: [zeile(inhaber, 'p', 'workout', 'w1', { n: 'fremd' })], prefer: UPSERT })).status >= 400)
  assert.equal(zahl(), '1')
  // Die Person lässt sich nicht löschen, solange etwas offen ist.
  const nein = await loeschen(inhaber, inhaber.id, 'p')
  assert.deepEqual([nein.status, nein.why], ['conflict', 'held'])
  // Räumen einer gelöschten Zeile nimmt den Vermerk mit, aber erst dann.
  okay(await rest(inhaber, 'PATCH', `athlete_series?entry_id=eq.w1`, { body: { deleted_at: new Date().toISOString() } }))
  assert.equal(zahl(), '1')
  sql(`update public.athlete_series set deleted_at = now() - interval '91 days' where owner_id='${inhaber.id}'; select public.purge_expired()`)
  assert.equal(zahl(), '0')
  await vormerken('w2', 'x')
  okay(await rest(inhaber, 'PATCH', `athlete_documents?athlete_id=eq.p`, { body: { deleted_at: new Date().toISOString() }, app: 'neu' }))
  assert.equal(zahl(), '0')
  await anlegen(inhaber, 'q', 56, {})
  await hochladen(inhaber, [neueZeile('q', 'w3', { n: 'neu' })])
  await reihe(inhaber, [zeile(inhaber, 'q', 'workout', 'w3', { n: 'y' })])
  assert.equal(zahl(), '1')
  sql(`delete from auth.users where id='${inhaber.id}'`)
  assert.equal(zahl(), '0')
})

test('Aufgehobenes: ein Widerruf räumt Anlass und Metrik auch dort, der Rest der Entscheidung bleibt', async () => {
  const k = await konto()
  await anlegen(k, 'p', 56, {})
  await hochladen(k, [{ ...neueZeile('p', 'e1', { decision: 'neu' }), kind: 'decision' }])
  for (const trigger of ['sleep_below_baseline', 'stress_above_baseline']) await reihe(k, [zeile(k, 'p', 'decision', 'e1', { trigger, metric: { kind: 'diary', key: 'stress' }, decision: 'alt' })])
  assert.equal((await offene(k)).length, 2)
  await widerrufen(k)
  assert.deepEqual((await offene(k)).map((h) => h.payload), [{ trigger: 'other', metric: null, decision: 'alt' }])
})

test('C: Geräumtes legt die alte App nicht neu an und erfährt es; neue Personen mit derselben Kennung kommen an', async () => {
  const vor = (tage) => new Date(Date.now() - tage * 86400000).toISOString()
  const k = await konto()
  await anlegen(k, 'athlete-1', 56, { name: 'x', createdAt: vor(200) })
  await anlegen(k, 'bleibt', 56, {})
  assert.equal((await loeschen(k, k.id, 'athlete-1')).status, 'ok')
  sql(`update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${k.id}' and athlete_id='athlete-1'; select public.purge_expired()`)
  assert.equal(sql(`select count(*) from public.athlete_documents where owner_id='${k.id}' and athlete_id='athlete-1'`), '0')
  const einfuegen = (id, document, app = 'alt') => rest(k, 'POST', 'athlete_documents', { body: doc(k, id, app === 'alt' ? 42 : 56, document), app })
  assert.equal((await einfuegen('athlete-1', { name: 'alt', createdAt: vor(200) })).status, 409)
  await reihe(k, [zeile(k, 'athlete-1', 'workout', 'w1', { n: 1 }), zeile(k, 'bleibt', 'workout', 'w2', { n: 2 })])
  // Gesundheitszeilen kommen an: Verschlucken wäre still, Abweisen hielte die übrigen Personen auf.
  await akte(k, [gesund(k, 'athlete-1', 'h1'), gesund(k, 'bleibt', 'h2')])
  assert.equal(sql(`select string_agg(entry_id, ',') from public.athlete_series where owner_id='${k.id}'`), 'w2')
  assert.equal(sql(`select string_agg(entry_id, ',' order by entry_id) from public.health_entries where owner_id='${k.id}'`), 'h1,h2')
  // Vorhandene Dokumente alter Personen bleiben für die alte App schreibbar.
  assert.equal((await einfuegenErsetzen(k, 'bleibt', 56, { name: 'y', createdAt: vor(300) })).length, 1)
  // Eine andere, neue Person unter derselben Kennung.
  okay(await einfuegen('athlete-1', { name: 'Neu', createdAt: vor(0) }))
  await reihe(k, [zeile(k, 'athlete-1', 'workout', 'w9', { n: 9, createdAt: vor(0) }), zeile(k, 'athlete-1', 'workout', 'w1', { n: 1, createdAt: vor(150), updatedAt: vor(0) })])
  assert.equal(inhalt(k, 'w1'), '', 'die Zeile ist älter als diese Person')
  assert.deepEqual((await offene(k)).map((h) => [h.entry_id, h.payload.n]), [['w1', 1]])
  await reihe(k, [zeile(k, 'athlete-1', 'workout', 'w9', { n: 10 })])
  assert.equal((await lesen(k, 'athlete-1')).document.name, 'Neu')
  assert.equal(inhalt(k, 'w9'), '10|t')
  // Die neue App darf Altes zurückholen, und ein Bestand ohne Geräumtes ist nicht betroffen.
  okay(await einfuegen('sicherung', { createdAt: vor(400) }, 'neu'))
  const l = await konto()
  okay(await rest(l, 'POST', 'athlete_documents', { body: doc(l, 'athlete-1', 42, { createdAt: vor(400) }) }))
})

test('Entschiedenes: dieselbe Sendung fragt nicht wieder, eine neue Eingabe schon; der Prüfwert ist unlesbar und fällt mit der Zeile', async () => {
  const k = await konto()
  await anlegen(k, 'p', 56, {})
  await hochladen(k, [neueZeile('p', 'w1', { n: 'neu' })])
  const senden = (updatedAt) => reihe(k, [zeile(k, 'p', 'workout', 'w1', { n: 'alt', updatedAt })])
  await senden('1')
  await entschieden(k, (await offene(k))[0].id)
  await senden('1')
  assert.deepEqual(await offene(k), [])
  await senden('2')
  assert.equal((await offene(k)).length, 1)
  const werte = () => sql(`select count(*) from public.athlete_series_settled where owner_id='${k.id}'`)
  assert.equal(werte(), '1')
  for (const m of ['GET', 'DELETE']) assert.equal((await rest(k, m, 'athlete_series_settled?kind=eq.workout', {})).status, 403)
  okay(await rest(k, 'PATCH', 'athlete_series?entry_id=eq.w1', { body: { deleted_at: new Date().toISOString() } }))
  assert.equal(werte(), '0')
  // Räumen mit der Person ist keine Entscheidung.
  okay(await rest(k, 'PATCH', 'athlete_documents?athlete_id=eq.p', { body: { deleted_at: new Date().toISOString() }, app: 'neu' }))
  assert.equal(werte(), '0')
})

test('Widerruf wirkt auf Aufgehobenes auch, wenn das alte Gerät erst danach sendet', async () => {
  const k = await konto()
  await anlegen(k, 'p', 56, {})
  await hochladen(k, [{ ...neueZeile('p', 'e1', { decision: 'neu', trigger: 'plateau' }), kind: 'decision' }])
  await widerrufen(k)
  await reihe(k, [zeile(k, 'p', 'decision', 'e1', { trigger: 'sleep_below_baseline', metric: { kind: 'diary', key: 'stress' }, decision: 'alt' })])
  assert.deepEqual((await offene(k)).map((h) => h.payload), [{ trigger: 'plateau', metric: null, decision: 'alt' }])
})

test('Fremde und Trainer erfahren aus dem Einfügen nichts: gleiche Antwort mit und ohne Dokument, Räumung oder Konto', async () => {
  const { inhaber, trainer } = await team()
  const fremd = await konto()
  const leer = await konto()
  await anlegen(inhaber, 'da', 56, { createdAt: '2020-01-01T00:00:00.000Z' })
  await anlegen(inhaber, 'weg', 56, {})
  assert.equal((await loeschen(inhaber, inhaber.id, 'weg')).status, 'ok')
  sql(`update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${inhaber.id}' and athlete_id='weg'; select public.purge_expired()`)
  const antwort = async (k, owner, id) => {
    const r = [
      ...(k === trainer ? [] : [await rest(k, 'POST', 'athlete_documents', { body: doc(owner, id, 42, {}) }), await rest(k, 'POST', 'athlete_series', { body: zeile(owner, id, 'workout', 'x', {}) })]),
      await rest(k, 'POST', 'health_entries', { body: gesund(owner, id, 'x') }),
    ]
    return r.map((x) => [x.status, x.data])
  }
  for (const k of [fremd, trainer]) {
    const alle = [await antwort(k, inhaber, 'da'), await antwort(k, inhaber, 'weg'), await antwort(k, leer, 'da')]
    assert.ok(alle.flat().every(([status]) => status === 403), JSON.stringify(alle))
    assert.deepEqual([alle[1], alle[2]], [alle[0], alle[0]])
  }
})

test('C3: Zweifelhaftes von athlete-1 wird aufgehoben, übernommen oder verworfen und fragt danach nicht wieder; andere Kennungen nie', async () => {
  const vor = (tage) => new Date(Date.now() - tage * 86400000).toISOString()
  const k = await konto()
  await anlegen(k, 'athlete-1', 56, {})
  assert.equal((await loeschen(k, k.id, 'athlete-1')).status, 'ok')
  sql(`update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${k.id}'; select public.purge_expired()`)
  for (const id of ['athlete-1', 'zufall']) await anlegen(k, id, 56, { createdAt: vor(3) })
  const alte = (athlete, id, kind = 'workout', extra = {}) => zeile(k, athlete, kind, id, { id, createdAt: vor(5), updatedAt: vor(5), ...extra })
  const paket = [alte('athlete-1', 'a'), alte('athlete-1', 'b'), alte('zufall', 'c'), alte('athlete-1', 't', 'diary', { day: '2026-01-05', sleepHours: 5, sessions: [{ id: 's', giScore: 2 }] })]
  assert.equal((await reihe(k, paket)).length, 1)
  let o = await offene(k)
  assert.deepEqual(o.map((h) => h.entry_id).sort(), ['a', 'b', 't'])
  assert.equal((await loeschen(k, k.id, 'athlete-1')).why, 'held')
  // Der Widerruf räumt auch im aufgehobenen Tagebuchtag.
  await widerrufen(k)
  o = await offene(k)
  const tag = o.find((h) => h.entry_id === 't').payload
  assert.deepEqual([tag.sleepHours, tag.sessions], [null, [{ id: 's' }]])
  // Übernehmen: eine neue Zeile. Verwerfen: den Vermerk löschen. Danach dieselbe Sendung noch einmal.
  const a = o.find((h) => h.entry_id === 'a')
  assert.equal((await hochladen(k, [neueZeile('athlete-1', 'a', a.payload)]))[0].status, 'ok')
  for (const id of ['b', 't']) await entschieden(k, o.find((h) => h.entry_id === id).id)
  await reihe(k, paket)
  assert.deepEqual(await offene(k), [])
  assert.equal(sql(`select string_agg(entry_id, ',' order by entry_id) from public.athlete_series where owner_id='${k.id}' and deleted_at is null`), 'a,c')
})

test('Sperrfolge: jeder Schreibweg wartet auf den Zähler, bevor er eine Zeile sperrt', async () => {
  const k = await konto()
  await anlegen(k, 'p', 56, {})
  await hochladen(k, [neueZeile('p', 'w1', { n: 'neu' })])
  await reihe(k, [zeile(k, 'p', 'workout', 'w1', { n: 'alt' })])
  okay(await rest(k, 'POST', 'sensitive_consents', { app: 'neu', body: { user_id: k.id, version: '2026-10-13', age_confirmed: true } }))
  const jetzt = new Date().toISOString()
  // Eine Sitzung hält den Zähler zwei Sekunden und fasst dann alles an, was ein anderer Weg zu früh gesperrt hätte.
  const halten = promisify(execFile)('docker', ['exec', DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c',
    `begin; select 1 from public.sync_revisions where owner_id='${k.id}' for update; select pg_sleep(2);
     select 1 from public.athlete_documents where owner_id='${k.id}' for update nowait; select 1 from public.athlete_series where owner_id='${k.id}' for update nowait;
     select 1 from public.athlete_series_held where owner_id='${k.id}' for update nowait; select 1 from public.sensitive_consents where user_id='${k.id}' for update nowait; commit;`])
  await new Promise((r) => setTimeout(r, 700))
  const [, ...antworten] = await Promise.all([
    halten,
    rest(k, 'PATCH', `athlete_documents?athlete_id=eq.p`, { body: { device_id: 'x' } }),
    rest(k, 'PATCH', `athlete_series?entry_id=eq.w1`, { body: { device_id: 'x' } }),
    rest(k, 'DELETE', 'athlete_series_held?entry_id=eq.w1', { app: 'neu' }),
    rest(k, 'PATCH', `sensitive_consents?user_id=eq.${k.id}`, { body: { withdrawn_at: jetzt }, app: 'neu' }),
    rest(k, 'POST', 'rpc/delete_person', { app: 'neu', body: { p_owner: k.id, p_athlete_id: 'p', p_expected: 0, p_seen: 0, p_health: null, p_device: 'x' } }),
  ])
  assert.deepEqual(antworten.map((r) => r.status), [200, 200, 200, 200, 200])
})

test('Sperrfolge beim Räumen: auch `purge_expired` wartet auf den Zähler, bevor es Zeilen sperrt', async () => {
  const k = await konto()
  await anlegen(k, 'p', 56, {})
  await hochladen(k, [neueZeile('p', 'w1', { n: 'neu' })])
  await reihe(k, [zeile(k, 'p', 'workout', 'w1', { n: 'alt' })])
  sql(`update public.athlete_series set deleted_at = now() - interval '91 days' where owner_id='${k.id}'`)
  assert.equal((await offene(k)).length, 1)
  const psql = (text) => promisify(execFile)('docker', ['exec', DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', text])
  const halten = psql(`begin; select 1 from public.sync_revisions where owner_id='${k.id}' for update; select pg_sleep(2);
    select 1 from public.athlete_series where owner_id='${k.id}' for update nowait; select 1 from public.athlete_series_held where owner_id='${k.id}' for update nowait; commit;`)
  await new Promise((r) => setTimeout(r, 700))
  await Promise.all([halten, psql('select public.purge_expired()')])
  assert.equal((await offene(k)).length, 0)
})
