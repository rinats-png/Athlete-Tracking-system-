// Zweite Nachprüfung, Stand a86dfa0d. Jeder Fall beschreibt das ERWARTETE Verhalten: rot heisst Befund (B…), grün heisst gehalten (H…).
// Nur lokaler Stapel aus ../stapel.sh (dieses Standes), erfundene Konten.
//   set -a; . <ordner>/stapel.env; set +a; node --experimental-strip-types --test zweite-nachpruefung.mjs
// Mit den SRV-1-Migrationen im Stapel: SSZ_SRV1=1. ALT_REV: Fassung der alten App, deren Abgleichsregeln (series.ts) echt mitlaufen.
import { execFileSync, spawn } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { SSZ_REST: REST, SSZ_AUTH: AUTH, SSZ_JWT: SECRET, SSZ_SRV1, ALT_REV = 'fcb5f5c8' } = process.env
const SRV1 = SSZ_SRV1 === '1'
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url')
const jwt = (claims) => {
  const head = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, ...claims })}`
  return `${head}.${createHmac('sha256', SECRET).update(head).digest('base64url')}`
}
const PSQL = ['exec', '-i', 'ssz_db', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq']
const sql = (q) => execFileSync('docker', PSQL, { input: q }).toString().trim()
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
/** Eine offene Transaktion der alten App (`request.path` wie bei PostgREST), die vor dem Festschreiben wartet. */
const langsam = (k, pfad, q, sekunden = 2) => new Promise((gut, schlecht) => {
  const p = spawn('docker', PSQL)
  let aus = ''
  p.stdout.on('data', (d) => (aus += d)); p.stderr.on('data', (d) => (aus += d))
  p.on('close', (c) => (c === 0 ? gut(aus) : schlecht(new Error(aus))))
  p.stdin.end(`begin; set local role authenticated;
    select set_config('request.jwt.claims', '{"sub":"${k.id}","role":"authenticated"}', true), set_config('request.headers', '{"x-client-info":"supabase-js-web/2.0.0"}', true), set_config('request.path', '${pfad}', true);
    ${q}; select pg_sleep(${sekunden}); commit;`)
})

async function konto() {
  const res = await fetch(`${AUTH}/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `${randomUUID()}@example.invalid`, password: randomUUID(), data: { display_name: 'Probe' } }) })
  const body = await res.json()
  assert.ok(body.access_token, JSON.stringify(body))
  return { id: body.user.id, token: body.access_token }
}
async function rest(k, method, path, { body, app = 'alt', prefer = 'return=representation' } = {}) {
  const res = await fetch(`${REST}/${path}`, { method, body: body && JSON.stringify(body), headers: { authorization: `Bearer ${k.token}`, 'content-type': 'application/json', prefer, 'x-client-info': app === 'alt' ? 'supabase-js-web/2.0.0' : 'kydon-schema/56' } })
  const text = await res.text()
  return { status: res.status, data: text ? JSON.parse(text) : null }
}
const okay = (r) => { assert.ok(r.status < 300, `${r.status} ${JSON.stringify(r.data)}`); return r.data }
const anon = { token: jwt({ role: 'anon' }) }
const vor = (tage) => new Date(Date.now() - tage * 86400000).toISOString()
const doc = (owner, id, version = 56, document = {}) => ({ owner_id: owner.id, athlete_id: id, schema_version: version, document, device_id: 'd1' })
const anlegen = async (k, id, version = 56, document = { createdAt: vor(200) }, app = 'neu') => okay(await rest(k, 'POST', 'athlete_documents', { body: doc(k, id, version, document), app }))[0]
const zeile = (owner, athlete, id, payload, kind = 'workout') => ({ owner_id: owner.id, athlete_id: athlete, kind, entry_id: id, day: '2026-01-05', payload, device_id: 'alt', deleted_at: null })
const REIHE = 'athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id'
const UPSERT = 'resolution=merge-duplicates,return=representation'
const alt = (k, rows) => rest(k, 'POST', REIHE, { body: rows, prefer: UPSERT })
const gesund = (owner, athlete, id) => ({ owner_id: owner.id, athlete_id: athlete, entry_id: id, payload: 'v1.abc.def', device_id: 'alt', deleted_at: null })
const akte = (k, rows) => rest(k, 'POST', 'health_entries?on_conflict=owner_id,athlete_id,entry_id', { body: rows, prefer: UPSERT })
const neu = async (k, athlete, id, payload, { kind = 'workout', expected = null, owner = k } = {}) =>
  okay(await rest(k, 'POST', 'rpc/push_series', { app: 'neu', body: { p_owner: owner.id, p_rows: [{ athlete_id: athlete, kind, entry_id: id, day: '2026-01-05', payload, device_id: 'neu', schema_version: 56, expected, deleted: false }] } }))[0]
const stand = (k, id) => Number(sql(`select revision from public.athlete_series where owner_id='${k.id}' and entry_id='${id}'`))
const offene = async (k) => okay(await rest(k, 'GET', 'athlete_series_held?select=id,entry_id,payload&order=held_at', { app: 'neu' }))
const zahl = (k) => Number(sql(`select count(*) from public.athlete_series_held where owner_id='${k.id}'`))
const inhalt = (k, id) => sql(`select payload->>'n', deleted_at is null from public.athlete_series where owner_id='${k.id}' and entry_id='${id}'`)
const loeschen = async (k, owner, id) => okay(await rest(k, 'POST', 'rpc/delete_person', { app: 'neu', body: {
  p_owner: owner.id, p_athlete_id: id, p_expected: Number(sql(`select revision from public.athlete_documents where owner_id='${owner.id}' and athlete_id='${id}'`)),
  p_seen: Number(sql(`select revision from public.sync_revisions where owner_id='${owner.id}'`)), p_health: null, p_device: 'd9' } }))
/** Person anlegen, löschen, 91 Tage später räumen. Danach gilt der Bestand als «schon einmal geräumt». */
async function geraeumt(k, id = 'weg') {
  await anlegen(k, id)
  assert.equal((await loeschen(k, k, id)).status, 'ok')
  sql(`update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${k.id}' and athlete_id='${id}'; select public.purge_expired()`)
}
async function team() {
  const inhaber = await konto(); const trainer = await konto()
  sql(`insert into public.entitlements (user_id, product, status) values ('${inhaber.id}', 'coach_team', 'active')`)
  sql(`with t as (insert into public.teams (owner_id) values ('${inhaber.id}') returning id) insert into public.team_members (team_id, user_id, role) select id, '${trainer.id}', 'coach' from t`)
  return { inhaber, trainer }
}
const zusage = async (k) => okay(await rest(k, 'POST', 'sensitive_consents', { app: 'neu', body: { user_id: k.id, version: '2026-10-13', age_confirmed: true } }))
const widerruf = async (k) => okay(await rest(k, 'PATCH', `sensitive_consents?user_id=eq.${k.id}`, { app: 'neu', body: { withdrawn_at: new Date().toISOString() } }))
const heikel = (n) => ({ trigger: 'sleep_below_baseline', metric: { kind: 'diary', key: 'sleepHours' }, decision: n, updatedAt: vor(0) })

const ordner = mkdtempSync(join(tmpdir(), 'altapp-'))
writeFileSync(join(ordner, 'series.ts'), execFileSync('git', ['show', `${ALT_REV}:src/lib/supabase/series.ts`]))
const altApp = await import(join(ordner, 'series.ts'))

// --- Fremder Zugriff ---------------------------------------------------------------------------------------------------
test('B1: Ein fremdes Konto erfährt aus der Antwort nichts über einen fremden Bestand (Einfügen)', async () => {
  const opfer = await konto(); const leer = await konto(); const fremd = await konto()
  await geraeumt(opfer)
  await anlegen(opfer, 'da')
  const frage = async (owner, id) => ({
    dokument: (await rest(fremd, 'POST', 'athlete_documents', { body: doc(owner, id, 42, { createdAt: vor(200) }) })).status,
    zeile: (await alt(fremd, [zeile(owner, id, 'x', {})])).status,
    akte: (await akte(fremd, [gesund(owner, id, 'x')])).status,
  })
  const antworten = { nieGeraeumt: await frage(leer, 'da'), personFehlt: await frage(opfer, 'gibtsnicht'), personDa: await frage(opfer, 'da') }
  console.log(JSON.stringify(antworten))
  const erwartet = { dokument: 403, zeile: 403, akte: 403 }
  assert.deepEqual(antworten, { nieGeraeumt: erwartet, personFehlt: erwartet, personDa: erwartet })
})

test('B2: … auch nicht, ob jemand die Einwilligung in die Gesundheitsschicht widerrufen hat (nur mit SRV-1)', { skip: !SRV1 }, async () => {
  const opfer = await konto(); const fremd = await konto()
  for (const id of ['widerrufen', 'nie']) await anlegen(opfer, id)
  okay(await rest(opfer, 'POST', 'rpc/withdraw_health_consent', { app: 'neu', body: { p_athlete_id: 'widerrufen' } }))
  const s = async (id) => (await akte(fremd, [gesund(opfer, id, 'x')])).status
  const antworten = [await s('widerrufen'), await s('nie')]
  console.log(antworten)
  assert.deepEqual(antworten, [403, 403])
})

test('H1: Aufgehobenes lesen und löschen nur Inhaber und Coach im Team; Schreiben niemand', async () => {
  const { inhaber, trainer } = await team(); const fremd = await konto(); const mitleser = await konto()
  // Ein verbundener Trainer (coach_athlete_links) ist nicht im Team und liest auch die Trainingszeilen nicht.
  sql(`insert into public.coach_athlete_links (coach_id, athlete_id, status) select '${mitleser.id}', id, 'active' from public.athletes where user_id='${inhaber.id}'`)
  await anlegen(inhaber, 'p')
  await neu(inhaber, 'p', 'w', { n: 'neu' })
  okay(await alt(trainer, [zeile(inhaber, 'p', 'w', { n: 'alt' })]))
  assert.equal(zahl(inhaber), 1)
  assert.deepEqual([(await offene(inhaber)).length, (await offene(trainer)).length, (await offene(fremd)).length, (await offene(mitleser)).length], [1, 1, 0, 0])
  // Auch nicht eingebettet und nicht über die Zahl im Kopf.
  assert.deepEqual(okay(await rest(fremd, 'GET', 'athlete_series?select=entry_id,athlete_series_held(payload)')), [])
  const kopf = await fetch(`${REST}/athlete_series_held?owner_id=eq.${inhaber.id}`, { method: 'HEAD', headers: { authorization: `Bearer ${fremd.token}`, prefer: 'count=exact' } })
  assert.equal(kopf.headers.get('content-range'), '*/0')
  for (const m of ['GET', 'DELETE']) assert.equal((await rest(anon, m, `athlete_series_held?owner_id=eq.${inhaber.id}`)).status, 401)
  for (const k of [inhaber, trainer, fremd]) {
    assert.equal((await rest(k, 'POST', 'athlete_series_held', { body: { owner_id: inhaber.id, athlete_id: 'p', kind: 'workout', entry_id: 'w', day: '2026-01-05', payload: { n: 1 } } })).status, 403)
    assert.equal((await rest(k, 'PATCH', `athlete_series_held?owner_id=eq.${inhaber.id}`, { body: { payload: {} } })).status, 403)
  }
  for (const k of [fremd, mitleser]) assert.deepEqual(okay(await rest(k, 'DELETE', `athlete_series_held?owner_id=eq.${inhaber.id}`)), [])
  sql(`delete from public.team_members where user_id='${trainer.id}'`)
  assert.deepEqual([await offene(trainer), okay(await rest(trainer, 'DELETE', `athlete_series_held?owner_id=eq.${inhaber.id}`))], [[], []])
  assert.equal(zahl(inhaber), 1)
})

// --- Gleichzeitigkeit ---------------------------------------------------------------------------------------------------
test('B3: Löschen einer Person, während ein altes Gerät eine geschützte Zeile schreibt: bleibt offen (Betreiberentscheidung 4)', async () => {
  const k = await konto()
  await anlegen(k, 'p')
  await neu(k, 'p', 'w', { n: 'neu' })
  const schreiben = langsam(k, '/athlete_series', `update public.athlete_series set payload='{"n":"EINGABE"}' where owner_id='${k.id}' and entry_id='w'`)
  await pause(900)
  const antwort = await loeschen(k, k, 'p')
  await schreiben
  console.log(JSON.stringify(antwort), 'aufgehoben:', zahl(k))
  assert.equal(antwort.status, 'conflict', 'die Eingabe lag schon vor')
  assert.equal(zahl(k), 1)
})

test('B4: Widerruf, während ein altes Gerät eine geschützte Entscheidung schreibt: danach steht nichts Gesundheitsnahes in Aufgehobenem', async () => {
  const k = await konto()
  await zusage(k)
  await anlegen(k, 'p')
  await neu(k, 'p', 'e', { decision: 'neu' }, { kind: 'decision' })
  const schreiben = langsam(k, '/athlete_series', `update public.athlete_series set payload='${JSON.stringify(heikel('alt'))}' where owner_id='${k.id}' and entry_id='e'`)
  await pause(900)
  await widerruf(k)
  await schreiben
  const o = await offene(k)
  console.log(JSON.stringify(o.map((h) => h.payload)))
  assert.ok(o.every((h) => h.payload.trigger !== 'sleep_below_baseline'))
})

test('H2: Zwei Geräte entscheiden gleichzeitig: keines verliert etwas unbemerkt', async () => {
  const k = await konto()
  await anlegen(k, 'p')
  for (let i = 0; i < 10; i++) {
    const id = `w${i}`
    await neu(k, 'p', id, { n: 'neu' })
    okay(await alt(k, [zeile(k, 'p', id, { n: 'A' })])); okay(await alt(k, [zeile(k, 'p', id, { n: 'B' })]))
    const o = (await offene(k)).filter((h) => h.entry_id === id)
    assert.equal(o.length, 2)
    const r = stand(k, id)
    // Zwei Geräte übernehmen Verschiedenes mit demselben Lesestand.
    const s = await Promise.all([neu(k, 'p', id, { n: 'A' }, { expected: r }), neu(k, 'p', id, { n: 'B' }, { expected: r })])
    assert.deepEqual(s.map((x) => x.status).sort(), ['conflict', 'ok'])
    const rest1 = (await offene(k)).filter((h) => h.entry_id === id)
    assert.deepEqual(rest1.map((h) => h.payload.n), [s[0].status === 'ok' ? 'B' : 'A'])
    // Dasselbe Übernehmen, nach verlorener Antwort wiederholt.
    assert.equal((await neu(k, 'p', id, { n: s[0].status === 'ok' ? 'A' : 'B' }, { expected: r })).status, 'same')
    // Übernehmen gegen Behalten: beide Vermerke sind weg, das Übernommene steht dort.
    await Promise.all([neu(k, 'p', id, rest1[0].payload, { expected: stand(k, id) }), rest(k, 'DELETE', `athlete_series_held?id=eq.${rest1[0].id}`, { app: 'neu' })])
    assert.equal(inhalt(k, id), `${rest1[0].payload.n}|t`)
    assert.equal(zahl(k), 0)
  }
})

// --- Entscheiden und Wiederholen ----------------------------------------------------------------------------------------
test('B5: «Behalten» gilt: Der nächste Abgleich des alten Geräts stellt dieselbe Frage nicht erneut', async () => {
  const k = await konto()
  await anlegen(k, 'p')
  await neu(k, 'p', 'w', { id: 'w', day: '2026-01-05', n: 'neu', updatedAt: vor(1) })
  const geraet = { id: 'p', diary: [], decisions: [], meals: [], workouts: [{ id: 'w', day: '2026-01-05', n: 'EINGABE', updatedAt: new Date(Date.now() + 50).toISOString() }] }
  // Ein Lauf der alten App: Regel aus ihrem eigenen series.ts, Lesestand = jüngste Serverzeit (sync.ts).
  let gelesenBis = vor(2)
  const abgleich = async () => {
    const fern = okay(await rest(k, 'GET', `athlete_series?select=*&updated_at=gt.${encodeURIComponent(gelesenBis)}`))
    const plan = altApp.planSeriesPush(altApp.mergeSeries(geraet, fern.filter((r) => r.device_id !== 'alt')).athlete, fern, gelesenBis, 'alt')
    if (plan.upserts.length) okay(await alt(k, plan.upserts.map((r) => ({ owner_id: k.id, ...r, deleted_at: null }))))
    gelesenBis = okay(await rest(k, 'GET', 'athlete_series?select=updated_at&order=updated_at.desc&limit=1'))[0].updated_at
    return plan.upserts.length
  }
  const folge = []
  for (let i = 0; i < 3; i++) {
    const gesendet = await abgleich()
    const o = await offene(k)
    folge.push({ gesendet, offen: o.length })
    for (const h of o) okay(await rest(k, 'DELETE', `athlete_series_held?id=eq.${h.id}`, { app: 'neu' }))
  }
  console.log(JSON.stringify(folge))
  assert.deepEqual(folge.map((f) => f.offen), [1, 0, 0])
})

test('B6: Offline-Eingabe des alten Geräts, danach ändert die neue App dieselbe Zeile: die Eingabe liegt nachher irgendwo', async () => {
  const k = await konto()
  await anlegen(k, 'p')
  await neu(k, 'p', 'w', { id: 'w', day: '2026-01-05', titel: 'A', dauer: 30, updatedAt: vor(3) })
  const geraet = { id: 'p', diary: [], decisions: [], meals: [], workouts: [{ id: 'w', day: '2026-01-05', titel: 'EINGABE', dauer: 30, updatedAt: vor(2) }] }
  await neu(k, 'p', 'w', { id: 'w', day: '2026-01-05', titel: 'A', dauer: 45, updatedAt: vor(1) }, { expected: stand(k, 'w') })
  const fern = okay(await rest(k, 'GET', 'athlete_series?select=*'))
  const danach = altApp.mergeSeries(geraet, fern).athlete
  const plan = altApp.planSeriesPush(danach, fern, null, 'alt')
  okay(await alt(k, plan.upserts.map((r) => ({ owner_id: k.id, ...r, deleted_at: null }))))
  console.log('Gerät:', danach.workouts[0].titel, '· gesendet:', plan.upserts[0]?.payload.titel, '· aufgehoben:', zahl(k))
  assert.ok(danach.workouts[0].titel === 'EINGABE' || zahl(k) === 1)
})

test('H3: gemischtes Paket mit 200 Zeilen: jede Sorte landet, wo sie hingehört, auch bei Wiederholung', async () => {
  const k = await konto()
  await geraeumt(k, 'geraeumt')
  await anlegen(k, 'p'); await anlegen(k, 'tot'); await anlegen(k, 'q')
  for (const i of [3, 4, 5]) await neu(k, 'p', `w${i}`, { n: 'neu', extra: 1, updatedAt: '1' })
  sql(`update public.athlete_series set deleted_at=now() where owner_id='${k.id}' and entry_id='w5'`)
  assert.equal((await loeschen(k, k, 'tot')).status, 'ok')
  const rows = Array.from({ length: 200 }, (_, i) => zeile(k, i === 1 ? 'geraeumt' : i === 2 ? 'tot' : i % 2 ? 'p' : 'q', `w${i}`, { n: `alt${i}` }))
  rows[4] = zeile(k, 'p', 'w4', { n: 'neu', updatedAt: '1' }) // nur ein Feld weniger: kein Vermerk
  for (let lauf = 0; lauf < 2; lauf++) {
    okay(await alt(k, rows))
    assert.deepEqual([inhalt(k, 'w3'), inhalt(k, 'w4'), inhalt(k, 'w1'), inhalt(k, 'w2')], ['neu|t', 'neu|t', '', '|f'])
    assert.equal(inhalt(k, 'w5'), 'alt5|t')
    assert.deepEqual((await offene(k)).map((h) => [h.entry_id, h.payload.n]), [['w3', 'alt3']])
    assert.equal(sql(`select count(*) from public.athlete_series where owner_id='${k.id}' and deleted_at is null and payload->>'n' like 'alt%'`), '196')
  }
})

// --- Räumen: Konto und Widerruf ----------------------------------------------------------------------------------------
test('H4: Kontolöschung (erster Schritt, delete_account_data) räumt Aufgehobenes, auch im Team, und nur das eigene', async () => {
  const { inhaber, trainer } = await team(); const anderer = await konto()
  for (const k of [inhaber, trainer, anderer]) {
    await anlegen(k, 'p'); await neu(k, 'p', 'w', { n: 'neu' }); okay(await alt(k, [zeile(k, 'p', 'w', { n: 'alt' })]))
  }
  okay(await alt(trainer, [zeile(inhaber, 'p', 'w', { n: 'vom Trainer' })]))
  assert.deepEqual([zahl(inhaber), zahl(trainer), zahl(anderer)], [2, 1, 1])
  sql(`select public.delete_account_data('${inhaber.id}')`)
  assert.deepEqual([zahl(inhaber), zahl(trainer), zahl(anderer)], [0, 1, 1])
})

test('B7: Das spätere «geräumt»-Zeichen nach einem Widerruf rührt neue Eingaben eines Trainers mit eigener Einwilligung nicht an', async () => {
  const { inhaber, trainer } = await team()
  await zusage(inhaber); await zusage(trainer)
  await anlegen(inhaber, 'p')
  await neu(inhaber, 'p', 'e', { decision: 'neu' }, { kind: 'decision' })
  await widerruf(inhaber)
  okay(await alt(trainer, [zeile(inhaber, 'p', 'e', heikel('vom Trainer'), 'decision')]))
  assert.equal((await offene(trainer))[0].payload.trigger, 'sleep_below_baseline')
  okay(await rest(inhaber, 'PATCH', `sensitive_consents?user_id=eq.${inhaber.id}`, { app: 'neu', body: { cleared_withdrawal: new Date().toISOString() } }))
  const [h] = await offene(trainer)
  console.log(JSON.stringify(h.payload))
  assert.equal(h.payload.trigger, 'sleep_below_baseline')
})

// --- Stufe C -------------------------------------------------------------------------------------------------------------
test('B8: Trainings einer geräumten Person tauchen nicht bei einer NEUEN Person mit derselben Kennung wieder auf', async () => {
  const k = await konto()
  await geraeumt(k, 'athlete-1')
  await anlegen(k, 'athlete-1', 56, { name: 'Andere Person', createdAt: vor(0) })
  // Das lange nicht benutzte alte Gerät: Beim Dokument Konflikt, die Zeilen schickt sync.ts trotzdem.
  okay(await alt(k, [zeile(k, 'athlete-1', 'alt1', { n: 'von der gelöschten Person' })]))
  console.log(inhalt(k, 'alt1'))
  assert.equal(inhalt(k, 'alt1'), '')
})

test('B9: Gesundheitszeilen einer neuen Person, deren Dokument die alte App nicht schickt, entfallen nicht mit Erfolgsmeldung', async () => {
  // Die alte App lädt eine Person ohne Namen, Training und Messwerte nicht hoch (placeholder.ts), ihre Gesundheitsschicht aber schon.
  const k = await konto()
  await geraeumt(k)
  const r = await rest(k, 'POST', 'health_entries?on_conflict=owner_id,athlete_id,entry_id', { body: [gesund(k, 'athlete-1', 'h1')], prefer: 'resolution=merge-duplicates,return=minimal' })
  const da = sql(`select count(*) from public.health_entries where owner_id='${k.id}'`)
  console.log('Antwort', r.status, '· gespeichert', da)
  assert.ok(r.status >= 400 || da === '1')
})

test('H5: Anlagedatum an der Grenze und in ungewöhnlicher Form', async () => {
  const k = await konto()
  await geraeumt(k)
  const s = async (createdAt) => (await rest(k, 'POST', 'athlete_documents', { body: doc(k, randomUUID(), 42, createdAt === undefined ? {} : { createdAt }) })).status
  assert.deepEqual([await s(vor(88.9)), await s(vor(89.1)), await s(vor(0)), await s(undefined), await s(null), await s(''), await s(1790000000000), await s(vor(1).slice(0, 10)), await s('2026-12-20T10:00:00+02:00')],
    [201, 409, 201, 409, 409, 409, 409, 201, 201])
})

test('B10: push_series meldet «ok» nur für Gespeichertes (App ohne Kopf, Person ohne Dokument)', async () => {
  const k = await konto()
  await geraeumt(k)
  const r = okay(await rest(k, 'POST', 'rpc/push_series', { app: 'alt', body: { p_owner: k.id, p_rows: [{ athlete_id: 'x', kind: 'workout', entry_id: 'w', day: '2026-01-05', payload: { n: 1 }, device_id: 'n', schema_version: 52, expected: null, deleted: false }] } }))[0]
  console.log(JSON.stringify(r))
  assert.ok(r.status !== 'ok' || stand(k, 'w') > 0)
})
