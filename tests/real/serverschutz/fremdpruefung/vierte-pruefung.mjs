// Vierte Prüfung, Stand 3653db6f. Rot heisst Befund (E…), grün heisst gehalten (K…); M… misst nur.
//   set -a; . <ordner>/stapel.env; set +a; node --experimental-strip-types --test vierte-pruefung.mjs
import { execFileSync, spawn } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { SSZ_REST: REST, SSZ_AUTH: AUTH, SSZ_JWT: SECRET } = process.env
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url')
const jwt = (claims) => {
  const head = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, ...claims })}`
  return `${head}.${createHmac('sha256', SECRET).update(head).digest('base64url')}`
}
const PSQL = ['exec', '-i', 'ssz_db', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq']
const sql = (q) => execFileSync('docker', PSQL, { input: q }).toString().trim()
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
/** Eine Transaktion als angemeldeter Nutzer; liefert { fehler, aus }. */
const sitzung = (k, pfad, q, kopf = 'supabase-js-web/2.0.0') => new Promise((gut) => {
  const p = spawn('docker', PSQL)
  let aus = ''
  p.stdout.on('data', (d) => (aus += d)); p.stderr.on('data', (d) => (aus += d))
  p.on('close', (c) => gut({ fehler: c !== 0, aus }))
  p.stdin.end(`begin; set local role authenticated;
    select set_config('request.jwt.claims', '{"sub":"${k.id}","role":"authenticated"}', true), set_config('request.headers', '{"x-client-info":"${kopf}"}', true), set_config('request.path', '${pfad}', true);
    ${q}; commit;`)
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
const anlegen = async (k, id, document = { createdAt: vor(200) }) => okay(await rest(k, 'POST', 'athlete_documents', { body: { owner_id: k.id, athlete_id: id, schema_version: 56, document, device_id: 'd1' }, app: 'neu' }))[0]
const zeile = (owner, athlete, id, payload, kind = 'workout') => ({ owner_id: owner.id, athlete_id: athlete, kind, entry_id: id, day: '2026-01-05', payload, device_id: 'alt', deleted_at: null })
const UPSERT = 'resolution=merge-duplicates,return=representation'
const alt = (k, rows) => rest(k, 'POST', 'athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { body: rows, prefer: UPSERT })
const neueZeile = (athlete, id, payload, expected = null, kind = 'workout') => ({ athlete_id: athlete, kind, entry_id: id, day: '2026-01-05', payload, device_id: 'neu', schema_version: 56, expected, deleted: false })
const push = (k, rows) => rest(k, 'POST', 'rpc/push_series', { app: 'neu', body: { p_owner: k.id, p_rows: rows } })
const offene = async (k) => okay(await rest(k, 'GET', 'athlete_series_held?select=id,entry_id,payload&order=held_at', { app: 'neu' }))
const staende = (k) => Object.fromEntries(sql(`select entry_id, revision from public.athlete_series where owner_id='${k.id}'`).split('\n').filter(Boolean).map((z) => { const [a, b] = z.split('|'); return [a, Number(b)] }))
const loeschen = (k, id, seen) => rest(k, 'POST', 'rpc/delete_person', { app: 'neu', body: {
  p_owner: k.id, p_athlete_id: id, p_expected: Number(sql(`select revision from public.athlete_documents where owner_id='${k.id}' and athlete_id='${id}'`)),
  p_seen: seen ?? Number(sql(`select revision from public.sync_revisions where owner_id='${k.id}'`)), p_health: null, p_device: 'd9' } })
/** Erst Revision und Lesestand holen (das blockiert), dann nur noch senden: für Gleichzeitigkeit. */
const loeschenBereit = (k, id) => {
  const [exp, seen] = sql(`select (select revision from public.athlete_documents where owner_id='${k.id}' and athlete_id='${id}'), revision from public.sync_revisions where owner_id='${k.id}'`).split('|').map(Number)
  return () => rest(k, 'POST', 'rpc/delete_person', { app: 'neu', body: { p_owner: k.id, p_athlete_id: id, p_expected: exp, p_seen: seen, p_health: null, p_device: 'd9' } })
}
async function geraeumt(k, id = 'weg') {
  await anlegen(k, id)
  assert.equal(okay(await loeschen(k, id)).status, 'ok')
  sql(`update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${k.id}' and athlete_id='${id}'; select public.purge_expired()`)
}

const SRV1 = process.env.SSZ_SRV1 === '1'
const dienst = { token: jwt({ role: 'service_role' }) }
const zahl = (tabelle, k, mehr = '') => Number(sql(`select count(*) from public.${tabelle} where owner_id='${k.id}' ${mehr}`))
const gesund = (k, athlete, id, app = 'alt') => rest(k, 'POST', 'health_entries?on_conflict=owner_id,athlete_id,entry_id', { app, prefer: UPSERT, body: [].concat(id).map((e) => ({ owner_id: k.id, athlete_id: athlete, entry_id: e, payload: 'v1.AAAA.BBBB', device_id: 'alt', deleted_at: null })) })
const kontoWeg = (k) => rest(dienst, 'POST', 'rpc/delete_account_data', { app: 'neu', body: { p_user_id: k.id } })
const authWeg = async (k) => (await fetch(`${AUTH}/admin/users/${k.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${dienst.token}`, 'content-type': 'application/json' }, body: '{}' })).status
const teilen = (chef, mitglied) => sql(`insert into public.entitlements (user_id, product, status) values ('${chef.id}', 'coach_team', 'active');
  with t as (insert into public.teams (owner_id) values ('${chef.id}') returning id) insert into public.team_members (team_id, user_id, role) select id, '${mitglied.id}', 'coach' from t`)
const quantil = (l, q) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))]
const dauer = async (f) => { const t = performance.now(); const r = await f(); return { ms: performance.now() - t, r } }
/** Bestand, in dem `athlete-1` geräumt wurde und neu lebt; geboren vor `tage` Tagen. */
async function wiederverwendet(tage = 10) {
  const k = await konto(); await geraeumt(k, 'athlete-1')
  await anlegen(k, 'athlete-1', { createdAt: vor(tage) })
  return k
}

// --- athlete-1 ---------------------------------------------------------------------------------------------------------
test('K1: athlete-1: ältere und undatierte Zeilen werden aufgehoben, jüngere geschrieben; Wiederholung verdoppelt nichts', async () => {
  const k = await wiederverwendet()
  const rows = [zeile(k, 'athlete-1', 'alt', { createdAt: vor(200) }), zeile(k, 'athlete-1', 'ohne', { n: 1 }), zeile(k, 'athlete-1', 'jung', { createdAt: vor(5) })]
  for (let i = 0; i < 3; i++) okay(await alt(k, rows))
  assert.deepEqual((await offene(k)).map((h) => h.entry_id).sort(), ['alt', 'ohne'])
  assert.deepEqual(Object.keys(staende(k)), ['jung'])
})

test('E1: altes Gerät führt die geräumte Person athlete-1 weiter und erfasst NACH Anlage der neuen Person: nichts davon landet ungefragt bei ihr', async () => {
  const k = await wiederverwendet()
  okay(await alt(k, [zeile(k, 'athlete-1', 'heute', { createdAt: vor(0), note: 'geräumte Person' })]))
  console.log('bei der neuen Person:', zahl('athlete_series', k), '· aufgehoben:', zahl('athlete_series_held', k))
  assert.equal(zahl('athlete_series', k), 0)
})

test('K2: Aufgehobenes ohne Zeile: Fremde sehen und löschen nichts; «Behalten» fragt nicht wieder; geändert fragt es wieder', async () => {
  const k = await wiederverwendet(); const fremd = await konto()
  const z = zeile(k, 'athlete-1', 'w', { createdAt: vor(200), n: 1 }); okay(await alt(k, [z]))
  assert.equal((await rest(fremd, 'GET', `athlete_series_held?owner_id=eq.${k.id}`)).data.length, 0)
  await rest(fremd, 'DELETE', `athlete_series_held?owner_id=eq.${k.id}`); assert.ok((await rest(anon, 'GET', 'athlete_series_held')).status >= 401)
  assert.equal((await alt(fremd, [z])).status, 403)
  assert.equal(zahl('athlete_series_held', k), 1)
  okay(await rest(k, 'DELETE', `athlete_series_held?owner_id=eq.${k.id}`, { app: 'neu' })); okay(await alt(k, [z]))
  assert.equal(zahl('athlete_series_held', k), 0)
  okay(await alt(k, [{ ...z, payload: { ...z.payload, n: 2 } }])); assert.equal(zahl('athlete_series_held', k), 1)
})

test('K3: Aufgehobenes ohne Zeile und Prüfwerte enden mit Person (neuer und alter Weg), Räumung, delete_account_data und Auth-Löschung', async () => {
  for (const weg of ['neu', 'alt', 'raeumung', 'daten', 'auth']) {
    const k = await wiederverwendet()
    okay(await alt(k, [zeile(k, 'athlete-1', 'a', { createdAt: vor(200) })])); okay(await rest(k, 'DELETE', `athlete_series_held?owner_id=eq.${k.id}`, { app: 'neu' }))
    if (weg !== 'neu') okay(await alt(k, [zeile(k, 'athlete-1', 'b', { createdAt: vor(200) })]))
    if (weg === 'neu') {
      okay(await alt(k, [zeile(k, 'athlete-1', 'b', { createdAt: vor(200) })])); assert.equal((await loeschen(k, 'athlete-1')).data.why, 'held')
      okay(await rest(k, 'DELETE', `athlete_series_held?owner_id=eq.${k.id}`, { app: 'neu' })); assert.equal(okay(await loeschen(k, 'athlete-1')).status, 'ok')
    }
    if (weg === 'alt') okay(await rest(k, 'PATCH', 'athlete_documents?athlete_id=eq.athlete-1', { body: { deleted_at: new Date().toISOString() } }))
    if (weg === 'raeumung') sql(`delete from public.athlete_documents where owner_id='${k.id}'`)
    if (weg === 'daten') okay(await kontoWeg(k))
    if (weg === 'auth') assert.ok(await authWeg(k) < 300)
    assert.equal(zahl('athlete_series_held', k) + zahl('athlete_series_settled', k), 0, weg)
  }
})

test('E2: dieselbe Zeile auf dem alten Gerät 20-mal geändert: höchstens eine offene Frage', async () => {
  const k = await wiederverwendet()
  for (let i = 0; i < 20; i++) okay(await alt(k, [zeile(k, 'athlete-1', 'w', { createdAt: vor(200), updatedAt: vor(0), n: i })]))
  const n = zahl('athlete_series_held', k); console.log('offene Fragen zu einer Zeile:', n); assert.ok(n <= 1)
})

test('K4: Person im selben Augenblick gelöscht, während die alte App Zweifelhaftes schickt, 25 Durchgänge: nichts bleibt verwaist, keine Verklemmung', async () => {
  const fehler = []; const wie = {}
  for (let i = 0; i < 25; i++) {
    const k = await wiederverwendet(); const rows = Array.from({ length: 80 }, (_, n) => zeile(k, 'athlete-1', `w${n}`, { createdAt: vor(200), n }))
    const weg = loeschenBereit(k, 'athlete-1')
    const [a, l] = await Promise.all([pause(i % 2 ? 0 : i / 3).then(() => alt(k, rows)), pause(i % 2 ? i / 3 : 0).then(weg)])
    if (a.status >= 300 || l.status >= 300) fehler.push(`${a.status} ${l.status}`)
    const art = `${l.data.status}/${l.data.why ?? ''}`; wie[art] = (wie[art] ?? 0) + 1
    assert.equal(zahl('athlete_series_held', k), l.data.status === 'ok' ? 0 : 80)
    if (l.data.status === 'ok') assert.equal(zahl('athlete_series', k, 'and deleted_at is null'), 0)
  }
  console.log(JSON.stringify({ fehler, wie })); assert.deepEqual(fehler, [])
})

test('E3: Widerruf durch den Trainer eines Teams räumt seine aufgehobenen Schlafangaben im Bestand des Inhabers', async () => {
  const chef = await wiederverwendet(); const t = await konto(); teilen(chef, t)
  okay(await rest(t, 'POST', 'sensitive_consents', { app: 'neu', body: { user_id: t.id, version: '2026-10-13', age_confirmed: true } }))
  okay(await rest(t, 'POST', 'athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { prefer: UPSERT, body: [zeile(chef, 'athlete-1', 't', { id: 't', createdAt: vor(200), sleepHours: 5, sessions: [] }, 'diary')] }))
  okay(await rest(t, 'PATCH', `sensitive_consents?user_id=eq.${t.id}`, { app: 'neu', body: { withdrawn_at: new Date().toISOString() } }))
  assert.equal(sql(`select count(*) from public.athlete_series_held where owner_id='${chef.id}' and payload->>'sleepHours' is not null`), '0')
})

test('K5: Einwilligungsregel eingeschaltet wie vorgesehen (mit angeschlossener Fassungsgrenze): Aufheben umgeht sie nicht (nur mit SRV-1)', { skip: !SRV1 }, async () => {
  // Ohne die angeschlossene Grenze lässt `set_consent_rule` das Einschalten nicht zu; nur dann käme die Eingabe bis zum Aufheben.
  const k = await wiederverwendet()
  const z = zeile(k, 'athlete-1', 't', { id: 't', createdAt: vor(200), sleepHours: 5, sessions: [] }, 'diary')
  const anschluss = (wie) => execFileSync('docker', ['exec', 'ssz_db', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qc', `alter role authenticator ${wie}; notify pgrst, 'reload config'`])
  sql(`update public.consent_rules set enforced=true where area='sensitive'; update public.app_gates set min_schema=53 where area='documents'`); anschluss(`set pgrst.db_pre_request = 'public.check_app_version'`)
  try { await pause(1500); const r = await alt(k, [z]); console.log('Antwort', r.status, r.data?.code ?? '', '· aufgehoben', zahl('athlete_series_held', k)); assert.equal(r.status, 426); assert.equal(zahl('athlete_series_held', k), 0) } finally { anschluss('reset pgrst.db_pre_request'); sql(`update public.consent_rules set enforced=false where area='sensitive'; update public.app_gates set min_schema=0 where area='documents'`); await pause(1500) }
})

// --- Sperrfolge --------------------------------------------------------------------------------------------------------
test('K6: purge_expired gegen alte App, neue App, Löschen, Gesundheitszeilen und Widerruf, 20 Durchgänge: keine Verklemmung', async () => {
  const fehler = []
  for (let i = 0; i < 20; i++) {
    const ks = await Promise.all([konto(), konto(), konto()])
    for (const k of ks) {
      await anlegen(k, 'p'); await anlegen(k, 'weg'); okay(await push(k, Array.from({ length: 60 }, (_, n) => neueZeile('p', `w${n}`, { n })))); okay(await gesund(k, 'p', ['h1', 'h2', 'h3']))
      okay(await loeschen(k, 'weg'))
      sql(`update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${k.id}' and athlete_id='weg'; update public.athlete_series set deleted_at = now() - interval '91 days' where owner_id='${k.id}' and right(entry_id,1) in ('1','2'); update public.health_entries set deleted_at = now() - interval '91 days' where owner_id='${k.id}' and entry_id='h2'`)
    }
    const rows = (k) => Array.from({ length: 60 }, (_, n) => zeile(k, 'p', `w${59 - n}`, { n: `alt${n}` }))
    const weg = ks.map((k) => loeschenBereit(k, 'p'))
    const lauf = ks.flatMap((k, j) => [alt(k, rows(k)), pause(j + i % 5).then(() => push(k, Array.from({ length: 60 }, (_, n) => neueZeile('p', `x${n}`, { n })))), gesund(k, 'p', ['h3', 'h2', 'h1']), pause(i % 4).then(weg[j]), rest(k, 'POST', 'sensitive_consents', { app: 'neu', body: { user_id: k.id, version: '2026-10-13', age_confirmed: true, withdrawn_at: new Date().toISOString() } })])
    lauf.push(...[0, 5, 12].map((ms) => pause(ms + i % 3).then(() => rest(dienst, 'POST', 'rpc/purge_expired', { app: 'neu', body: {} }))))
    for (const r of await Promise.all(lauf)) if (r.status >= 300) fehler.push(`${r.status} ${r.data?.code} ${r.data?.message}`)
  }
  console.log('Fehler:', JSON.stringify(fehler)); assert.deepEqual(fehler, [])
})

test('E4: Kontolöschung gegen laufende Schreibanfragen, 40 Durchgänge: die Löschung selbst scheitert nie', async () => {
  const f = { loeschung: 0, schreiben: {} }; let rest1 = 0; let rest2 = 0
  for (let i = 0; i < 40; i++) {
    const k = await konto(); await anlegen(k, 'p'); const ids = Array.from({ length: 150 }, (_, n) => `w${n}`)
    okay(await push(k, ids.map((id) => neueZeile('p', id, { n: 'neu' })))); const r = staende(k)
    const schreiber = [alt(k, [...ids].reverse().map((id) => zeile(k, 'p', id, { n: 'alt' }))), push(k, ids.map((id) => neueZeile('p', id, { n: 'neu2' }, r[id]))), gesund(k, 'p', ['h1', 'h2'])]
    const l = await pause(i % 20).then(() => kontoWeg(k))
    for (const s of await Promise.all(schreiber)) if (s.status >= 300) f.schreiben[s.data?.code] = (f.schreiben[s.data?.code] ?? 0) + 1
    if (l.status >= 300) { f.loeschung++; f[l.data?.code] = (f[l.data?.code] ?? 0) + 1; okay(await kontoWeg(k)) }
    const uebrig = () => ['athlete_documents', 'athlete_series', 'athlete_series_held', 'athlete_series_settled', 'health_entries', 'sync_revisions'].reduce((n, t) => n + zahl(t, k), 0)
    if (uebrig() > 1) rest1++
    assert.ok(await authWeg(k) < 300); if (uebrig() > 0) rest2++
  }
  console.log(JSON.stringify({ ...f, 'Reste vor der Auth-Löschung': rest1, 'Reste danach': rest2 }))
  assert.equal(rest2, 0); assert.equal(f.loeschung, 0)
})

test('K7: Auth-Löschung gegen laufende Schreibanfragen, 25 Durchgänge: danach ist nichts übrig', async () => {
  let uebrig = 0; const status = {}
  for (let i = 0; i < 25; i++) {
    const k = await wiederverwendet()
    const s = [alt(k, Array.from({ length: 150 }, (_, n) => zeile(k, 'athlete-1', `w${n}`, { createdAt: vor(n % 2 ? 200 : 1), n }))), gesund(k, 'athlete-1', ['h1', 'h2'])]
    const a = await pause(i % 12).then(() => authWeg(k)); status[a] = (status[a] ?? 0) + 1; await Promise.all(s)
    if (a >= 300) assert.ok(await authWeg(k) < 300)
    uebrig += ['athlete_documents', 'athlete_series', 'athlete_series_held', 'athlete_series_settled', 'health_entries', 'sync_revisions'].reduce((n, t) => n + zahl(t, k), 0)
  }
  console.log(JSON.stringify({ status, uebrig })); assert.equal(uebrig, 0)
})

test('E5: die Kontolöschung eines Kontos wartet nicht auf einen fremden Bestand', async () => {
  const k = await konto(); await anlegen(k, 'p'); const b = await konto(); await anlegen(b, 'weg'); okay(await loeschen(b, 'weg'))
  sql(`update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${b.id}'`)
  const halter = sitzung(b, '/rpc/push_series', `select public.lock_sync_revision('${b.id}'); select pg_sleep(3)`, 'kydon-schema/56'); await pause(900)
  const { ms, r } = await dauer(() => kontoWeg(k)); await halter; okay(r); sql('select public.purge_expired()')
  console.log('Kontolöschung dauerte', Math.round(ms), 'ms'); assert.ok(ms < 1000)
})

test('M1: purge_expired wartet auf EINEN langsamen Bestand: wie lange stehen die anderen betroffenen Bestände?', async () => {
  const ks = (await Promise.all(Array.from({ length: 6 }, konto))).sort((a, b) => (a.id < b.id ? -1 : 1))
  for (const k of ks) { await anlegen(k, 'weg'); okay(await loeschen(k, 'weg')); await anlegen(k, 'p'); sql(`update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${k.id}' and athlete_id='weg'`) }
  const letzter = ks.at(-1)
  const halter = sitzung(letzter, '/rpc/push_series', `select public.lock_sync_revision('${letzter.id}'); select pg_sleep(4)`, 'kydon-schema/56'); await pause(900)
  const raeumen = rest(dienst, 'POST', 'rpc/purge_expired', { app: 'neu', body: {} }); await pause(300)
  const { ms, r } = await dauer(() => alt(ks[0], [zeile(ks[0], 'p', 'w', { n: 1 })])); await halter; okay(await raeumen); okay(r)
  console.log('unbeteiligter Bestand wartete', Math.round(ms), 'ms')
})

// --- Gesundheitszeilen -------------------------------------------------------------------------------------------------
test('E6: Gesundheitszeilen einer geräumten Person: wer kann sie wieder entfernen?', async () => {
  const k = await konto(); await geraeumt(k, 'weg'); okay(await gesund(k, 'weg', ['h1', 'h2']))
  const n = () => zahl('health_entries', k)
  const bericht = { angekommen: n(), sichtbarInhaber: okay(await rest(k, 'GET', 'health_entries', { app: 'neu' })).length, sichtbarFremde: okay(await rest(await konto(), 'GET', `health_entries?owner_id=eq.${k.id}`, { app: 'neu' })).length }
  bericht.delete_person = okay(await rest(k, 'POST', 'rpc/delete_person', { app: 'neu', body: { p_owner: k.id, p_athlete_id: 'weg', p_expected: 1, p_seen: 1e9, p_health: null, p_device: 'd9' } })).status; bericht.danach = n()
  sql(`update public.health_entries set updated_at = now() - interval '400 days' where owner_id='${k.id}'; select public.purge_expired()`); bericht.nachRaeumung = n()
  okay(await rest(k, 'POST', 'sensitive_consents', { app: 'neu', body: { user_id: k.id, version: '2026-10-13', age_confirmed: true, withdrawn_at: new Date().toISOString() } })); bericht.nachAllgemeinemWiderruf = n()
  if (SRV1) { okay(await rest(k, 'POST', 'rpc/withdraw_health_consent', { app: 'neu', body: { p_athlete_id: 'weg' } })); bericht.nachGesundheitswiderruf = n(); okay(await gesund(k, 'weg', ['h1'])); bericht.wiederNachWiderruf = n(); assert.equal(bericht.nachGesundheitswiderruf + bericht.wiederNachWiderruf, 0) }
  await rest(k, 'POST', 'health_entries', { app: 'neu', body: { owner_id: k.id, athlete_id: 'anders', entry_id: 'h', payload: 'v1.AAAA.BBBB' } })
  okay(await rest(k, 'DELETE', `health_entries?owner_id=eq.${k.id}`, { app: 'neu' })); bericht.nachAusschalten = n()
  okay(await gesund(k, 'weg2', ['h1'])); okay(await kontoWeg(k)); bericht.nachKontoloeschung = n()
  console.log(JSON.stringify(bericht)); assert.equal(bericht.nachAusschalten + bericht.nachKontoloeschung, 0); assert.equal(bericht.nachRaeumung, 0, 'ohne Frist')
})

test('E7: Gesundheitszeilen der geräumten Person athlete-1 erscheinen nicht unter der neuen Person', async () => {
  const k = await wiederverwendet(); okay(await gesund(k, 'athlete-1', ['h1']))
  assert.equal(zahl('health_entries', k, "and athlete_id='athlete-1' and deleted_at is null"), 0)
})

// --- Last --------------------------------------------------------------------------------------------------------------
// ACHTUNG: schaltet a0_lock_pool für alle ab und wieder an. Nur mit SSZ_LAST=1. Bricht der Lauf ab, bleibt die Sperre aus, und K4/K6 werden
// zu Unrecht rot; der Fall schaltet darum zu Beginn immer ein. Auf einem Stapel ohne die Migrationen misst er nur die Basis.
test('M2: grober Lasttest: n gleichzeitige Schreiber zu je zwei Paketen, abwechselnd mit und ohne a0_lock_pool', { skip: process.env.SSZ_LAST !== '1' }, async () => {
  const gibtEs = sql(`select count(*) from pg_trigger where tgname='a0_lock_pool'`) !== '0'
  const schalten = (wie) => gibtEs && sql(['athlete_documents', 'athlete_series', 'athlete_series_held', 'sensitive_consents'].map((t) => `alter table public.${t} ${wie} trigger a0_lock_pool`).join(';'))
  const messen = async (n, bestaende, groesse) => {
    const ks = await Promise.all(Array.from({ length: bestaende }, konto)); for (const k of ks) await anlegen(k, 'p')
    const zeiten = []; const codes = {}
    await Promise.all(Array.from({ length: n }, async (_, i) => { const k = ks[i % bestaende]; for (let w = 0; w < 2; w++) { const { ms, r } = await dauer(() => alt(k, Array.from({ length: groesse }, (_, z) => zeile(k, 'p', `g${i}-${w}-${z}`, { createdAt: vor(1), text: 'x'.repeat(400) })))); zeiten.push(ms); codes[r.status] = (codes[r.status] ?? 0) + 1 } }))
    return { zeiten, codes }
  }
  schalten('enable')
  try {
    for (const [n, b, g] of [[1, 1, 200], [4, 1, 200], [8, 1, 200], [8, 8, 200], [40, 1, 200], [40, 1, 1]]) {
      const summe = { enable: { z: [], c: {} }, disable: { z: [], c: {} } }
      for (let lauf = 0; lauf < 4; lauf++) for (const wie of lauf % 2 ? ['disable', 'enable'] : ['enable', 'disable']) {
        schalten(wie); const m = await messen(n, b, g); summe[wie].z.push(...m.zeiten); for (const [c, x] of Object.entries(m.codes)) summe[wie].c[c] = (summe[wie].c[c] ?? 0) + x
      }
      for (const wie of ['enable', 'disable']) { const { z, c } = summe[wie]; console.log(`${gibtEs ? (wie === 'enable' ? 'mit Sperre ' : 'ohne Sperre') : 'Basis'} | Schreiber ${n} | Bestände ${b} | Zeilen ${g} | p50 ${Math.round(quantil(z, 0.5))} ms | p95 ${Math.round(quantil(z, 0.95))} ms | ${JSON.stringify(c)}`) }
    }
  } finally { schalten('enable') }
})
