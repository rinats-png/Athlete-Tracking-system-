// Dritte Nachprüfung, Stand 4414968d. Wie zweite-nachpruefung.mjs: rot heisst Befund (D…), grün heisst gehalten (K…).
//   set -a; . <ordner>/stapel.env; set +a; node --experimental-strip-types --test dritte-nachpruefung.mjs
import { execFileSync, spawn } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { SSZ_REST: REST, SSZ_AUTH: AUTH, SSZ_JWT: SECRET, ALT_REV = 'fcb5f5c8' } = process.env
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
async function geraeumt(k, id = 'weg') {
  await anlegen(k, id)
  assert.equal(okay(await loeschen(k, id)).status, 'ok')
  sql(`update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${k.id}' and athlete_id='${id}'; select public.purge_expired()`)
}
const ordner = mkdtempSync(join(tmpdir(), 'altapp-'))
for (const [n, p] of [['series.ts', 'src/lib/supabase/series.ts'], ['health.ts', 'src/lib/health/sync.ts']]) writeFileSync(join(ordner, n), execFileSync('git', ['show', `${ALT_REV}:${p}`]))
const altAkte = await import(join(ordner, 'health.ts'))

// --- Sperren -----------------------------------------------------------------------------------------------------------
test('D1a: «Behalten» gegen «Übernehmen» derselben Zeile (Zeitpunkt erzwungen): keine Verklemmung', async () => {
  const k = await konto(); await anlegen(k, 'p')
  okay(await push(k, [neueZeile('p', 'w', { n: 'neu' })])); okay(await alt(k, [zeile(k, 'p', 'w', { n: 'alt' })]))
  const [h] = await offene(k)
  // Dieselben Sperren wie push_series (Zähler, dann Zeile FOR UPDATE), nur mit einer Pause dazwischen.
  const uebernehmen = sitzung(k, '/rpc/push_series', `select public.lock_sync_revision('${k.id}'); select 1 from public.athlete_series where owner_id='${k.id}' and entry_id='w' for update; select pg_sleep(1.5); update public.athlete_series set payload='{"n":"alt"}', schema_version=56 where owner_id='${k.id}' and entry_id='w'`, 'kydon-schema/56')
  await pause(800)
  const behalten = await rest(k, 'DELETE', `athlete_series_held?id=eq.${h.id}`, { app: 'neu' })
  const u = await uebernehmen
  console.log('Behalten', behalten.status, behalten.data?.code ?? '', '· Übernehmen', u.fehler ? u.aus.match(/ERROR:.*/)?.[0] : 'ok')
  assert.ok(behalten.status < 300 && !u.fehler)
})

test('D1b: dasselbe ohne erzwungenen Zeitpunkt, 100 Zeilen, zwei Geräte, 15 Durchgänge', async () => {
  const fehler = []
  for (let i = 0; i < 15; i++) {
    const k = await konto(); await anlegen(k, 'p')
    const ids = Array.from({ length: 100 }, (_, n) => `w${n}`)
    okay(await push(k, ids.map((id) => neueZeile('p', id, { n: 'neu' })))); okay(await alt(k, ids.map((id) => zeile(k, 'p', id, { n: 'alt' }))))
    const r = staende(k)
    const antworten = await Promise.all([push(k, ids.map((id) => neueZeile('p', id, { n: 'alt' }, r[id]))), pause(i * 2).then(() => rest(k, 'DELETE', `athlete_series_held?owner_id=eq.${k.id}`, { app: 'neu' }))])
    for (const a of antworten) if (a.status >= 300) fehler.push(`${a.status} ${a.data?.code}`)
  }
  console.log('Fehler:', JSON.stringify(fehler))
  assert.deepEqual(fehler, [])
})

test('K1: altes Gerät, neue App, Löschen und Widerruf gleichzeitig, 20 Durchgänge: keine Verklemmung, kein stiller Verlust', async () => {
  const fehler = []; const ergebnis = {}
  for (let i = 0; i < 20; i++) {
    const k = await konto(); await anlegen(k, 'p')
    okay(await rest(k, 'POST', 'sensitive_consents', { app: 'neu', body: { user_id: k.id, version: '2026-10-13', age_confirmed: true } }))
    const ids = Array.from({ length: 60 }, (_, n) => `e${n}`)
    okay(await push(k, ids.map((id) => neueZeile('p', id, { decision: 'neu' }, null, 'decision'))))
    const r = staende(k); const seen = Number(sql(`select revision from public.sync_revisions where owner_id='${k.id}'`))
    const heikel = { trigger: 'sleep_below_baseline', decision: 'alt' }
    const [a, p, l, w] = await Promise.all([
      alt(k, [...ids].reverse().map((id) => zeile(k, 'p', id, heikel, 'decision'))),
      pause(i % 7).then(() => push(k, ids.map((id) => neueZeile('p', id, { decision: 'neu2' }, r[id], 'decision')))),
      pause((i * 3) % 11).then(() => loeschen(k, 'p', seen)),
      pause((i * 5) % 13).then(() => rest(k, 'PATCH', `sensitive_consents?user_id=eq.${k.id}`, { app: 'neu', body: { withdrawn_at: new Date().toISOString() } })),
    ])
    for (const [n, x] of Object.entries({ a, p, l, w })) if (x.status >= 300) fehler.push(`${n} ${x.status} ${x.data?.code}`)
    ergebnis[`${l.data?.status}/${l.data?.why ?? ''}`] = (ergebnis[`${l.data?.status}/${l.data?.why ?? ''}`] ?? 0) + 1
    const h = sql(`select count(*), count(*) filter (where payload->>'trigger' like 'sleep%') from public.athlete_series_held where owner_id='${k.id}'`)
    if (l.data?.status !== 'ok') assert.equal(h, '60|0')
  }
  console.log(JSON.stringify({ fehler, ergebnis }))
  assert.deepEqual(fehler, [])
})

test('D6a: Widerruf gegen ein Paket, dessen spätere Zeile die Einwilligung liest (nur mit SRV-1, Zeitpunkt erzwungen): keine Verklemmung', { skip: process.env.SSZ_SRV1 !== '1' }, async () => {
  sql(`update public.consent_rules set enforced=true where area='sensitive'; update public.app_gates set min_schema=53 where area='documents'`)
  try {
    const k = await konto(); await anlegen(k, 'p')
    okay(await rest(k, 'POST', 'sensitive_consents', { app: 'neu', body: { user_id: k.id, version: '2026-10-13', age_confirmed: true } }))
    const ein = (id, kind, payload) => `insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload) values ('${k.id}','p','${kind}','${id}','2026-01-05','${JSON.stringify(payload)}')`
    const paket = sitzung(k, '/athlete_series', `${ein('w', 'workout', { n: 1 })}; select pg_sleep(1.5); ${ein('t', 'diary', { id: 't', sleepHours: 7, sessions: [] })}`)
    await pause(800)
    const w = await rest(k, 'PATCH', `sensitive_consents?user_id=eq.${k.id}`, { app: 'neu', body: { withdrawn_at: new Date().toISOString() } })
    const p = await paket
    console.log('Widerruf', w.status, w.data?.code ?? '', '· Paket', p.fehler ? p.aus.match(/ERROR:.*/)?.[0] : 'ok')
    assert.ok(w.status < 300 && !p.aus.includes('deadlock'))
  } finally { sql(`update public.consent_rules set enforced=false where area='sensitive'; update public.app_gates set min_schema=0 where area='documents'`) }
})

test('D6b: Widerruf gegen Tagebuch-Paket mit eingeschalteter Einwilligungsregel (nur mit SRV-1): keine Verklemmung', { skip: process.env.SSZ_SRV1 !== '1' }, async () => {
  sql(`update public.consent_rules set enforced=true where area='sensitive'; update public.app_gates set min_schema=53 where area='documents'`)
  try {
    const fehler = []; const wer = { widerruf: 0, paket: 0 }
    for (let i = 0; i < 15; i++) {
      const k = await konto(); await anlegen(k, 'p')
      okay(await rest(k, 'POST', 'sensitive_consents', { app: 'neu', body: { user_id: k.id, version: '2026-10-13', age_confirmed: true } }))
      const rows = Array.from({ length: 150 }, (_, n) => neueZeile('p', `t${n}`, { id: `t${n}`, sleepHours: 7, sessions: [] }, null, 'diary'))
      const [p, w] = await Promise.all([push(k, rows), pause(i * 3).then(() => rest(k, 'PATCH', `sensitive_consents?user_id=eq.${k.id}`, { app: 'neu', body: { withdrawn_at: new Date().toISOString() } }))])
      if (p.data?.code === '40P01') wer.paket++
      if (w.data?.code === '40P01') wer.widerruf++
      for (const x of [p, w]) if (x.status >= 300 && x.data?.code !== 'PT403') fehler.push(`${x.status} ${x.data?.code}`)
    }
    console.log('Fehler:', JSON.stringify({ fehler, wer }))
    assert.deepEqual(fehler, [])
  } finally { sql(`update public.consent_rules set enforced=false where area='sensitive'; update public.app_gates set min_schema=0 where area='documents'`) }
})

// --- athlete_series_settled ------------------------------------------------------------------------------------------
test('K2: Prüfwerte: niemand liest oder schreibt sie, auch nicht eingebettet; sie gehen mit Zeile, Räumung und Konto', async () => {
  const k = await konto(); const fremd = await konto(); await anlegen(k, 'p')
  const setzen = async (id) => {
    okay(await push(k, [neueZeile('p', id, { n: 'neu' })])); okay(await alt(k, [zeile(k, 'p', id, { n: 'alt' })]))
    okay(await rest(k, 'DELETE', `athlete_series_held?entry_id=eq.${id}`, { app: 'neu' }))
  }
  const zahl = () => Number(sql(`select count(*) from public.athlete_series_settled where owner_id='${k.id}'`))
  await setzen('a'); await setzen('b')
  assert.equal(zahl(), 2)
  const eintrag = { owner_id: k.id, athlete_id: 'p', kind: 'workout', entry_id: 'a', print: 'x' }
  for (const wer of [k, fremd, anon]) {
    // Eingebettet darf auch eine leere Liste kommen; Inhalt nie.
    const s = []
    for (const [m, pfad, body] of [['GET', 'athlete_series_settled'], ['POST', 'athlete_series_settled', eintrag], ['PATCH', 'athlete_series_settled?print=neq.y', { print: 'y' }], ['DELETE', 'athlete_series_settled?print=neq.y'], ['GET', 'athlete_series?select=entry_id,athlete_series_settled(print)']]) { const r = await rest(wer, m, pfad, { body }); s.push(pfad.includes('select=') && r.status === 200 && r.data.length === 0 ? (wer === anon ? 401 : 403) : r.status) }
    assert.ok(s.every((x) => x === (wer === anon ? 401 : 403)), s.join())
  }
  sql(`delete from public.athlete_series where owner_id='${k.id}' and entry_id='a'`)
  assert.equal(zahl(), 1)
  sql(`select public.delete_account_data('${k.id}')`)
  assert.equal(zahl(), 0)
})

test('K3: der Prüfwert verschluckt keine andere Eingabe: anderer Tag, Inhalt oder Zeitstempel fragt wieder', async () => {
  const k = await konto(); await anlegen(k, 'p')
  okay(await push(k, [neueZeile('p', 'w', { n: 'neu', updatedAt: '1' })]))
  const z = zeile(k, 'p', 'w', { n: 'alt', updatedAt: '2' })
  okay(await alt(k, [z])); okay(await rest(k, 'DELETE', 'athlete_series_held?entry_id=eq.w', { app: 'neu' }))
  for (const [body, offen] of [[z, 0], [{ ...z, day: '2026-01-06' }, 1], [{ ...z, payload: { ...z.payload, updatedAt: '3' } }, 2], [{ ...z, payload: { ...z.payload, note: 'x' } }, 3]]) {
    okay(await alt(k, [body])); assert.equal((await offene(k)).length, offen)
  }
})

test('D2: Widerruf, dann «Behalten»: die Wiederholung des alten Geräts fragt nicht noch einmal', async () => {
  const k = await konto(); await anlegen(k, 'p')
  okay(await rest(k, 'POST', 'sensitive_consents', { app: 'neu', body: { user_id: k.id, version: '2026-10-13', age_confirmed: true } }))
  okay(await push(k, [neueZeile('p', 'e', { decision: 'neu', trigger: 'plateau' }, null, 'decision')]))
  const z = zeile(k, 'p', 'e', { decision: 'alt', trigger: 'sleep_below_baseline', updatedAt: '2' }, 'decision')
  okay(await alt(k, [z]))
  okay(await rest(k, 'PATCH', `sensitive_consents?user_id=eq.${k.id}`, { app: 'neu', body: { withdrawn_at: new Date().toISOString() } }))
  okay(await rest(k, 'DELETE', 'athlete_series_held?entry_id=eq.e', { app: 'neu' }))
  okay(await alt(k, [z]))
  const o = await offene(k)
  console.log(JSON.stringify(o.map((h) => h.payload)))
  assert.equal(o.length, 0)
})

// --- Stufe C, C3 (Zeilen älter als die Person) ------------------------------------------------------------------------
test('D3: DIESELBE Person auf zwei Geräten: ältere echte Trainings des alten Geräts entfallen nicht mit Erfolgsmeldung', async () => {
  // Jeder frische Bestand heisst athlete-1. Neues Telefon zuerst angemeldet (Person «ab heute»), das alte mit den Trainings danach.
  const k = await konto()
  await anlegen(k, 'athlete-1', { name: 'Ich', createdAt: vor(1) })
  // Vor über 90 Tagen einmal irgendein Training gelöscht: mehr braucht es nicht für «geräumt».
  sql(`insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload, deleted_at) values ('${k.id}','athlete-1','workout','x','2026-01-01','{}', now() - interval '91 days'); select public.purge_expired()`)
  const rows = Array.from({ length: 30 }, (_, i) => zeile(k, 'athlete-1', `w${i}`, { id: `w${i}`, n: i, createdAt: vor(60 - i), updatedAt: vor(60 - i) }, i % 3 ? 'workout' : 'diary'))
  const r = await rest(k, 'POST', 'athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { body: rows, prefer: 'resolution=merge-duplicates,return=minimal' })
  const da = sql(`select count(*) from public.athlete_series where owner_id='${k.id}'`)
  console.log('Antwort', r.status, '· gespeichert', da, 'von 30 · aufgehoben', (await offene(k)).length)
  assert.ok(r.status >= 300 || da === '30')
})

test('D4: ein altes Gerät mit nachgehender Uhr: heute eingegebenes Training zu einer bekannten Person entfällt nicht still', async () => {
  const k = await konto(); await geraeumt(k)
  await anlegen(k, 'p', { createdAt: vor(3) })
  const r = await alt(k, [zeile(k, 'p', 'w', { id: 'w', createdAt: vor(5), updatedAt: vor(5) })])
  console.log('Antwort', r.status, '· zurück', r.data.length)
  assert.ok(r.status >= 300 || r.data.length === 1)
})

// --- Stufe C, C2 (Gesundheitszeilen: 409) ------------------------------------------------------------------------------
test('D5: eine Person ohne Dokument hält den Gesundheitsabgleich der alten App für andere Personen nicht an', async () => {
  const k = await konto(); await geraeumt(k, 'weg'); await anlegen(k, 'da')
  const leer = { consents: [], labs: [], symptoms: [], cycle: [], selfImage: [], meds: [], photos: [], trainingKcalPerDay: null, updatedAt: null }
  // «weg» hat keine einzige Gesundheitsangabe; «da» hat einen Laborwert.
  const personen = [{ id: 'weg', health: leer, peakWeeks: [] }, { id: 'da', health: { ...leer, labs: [{ id: 'l1', updatedAt: vor(1) }] }, peakWeeks: [] }]
  const gesendet = {}
  // Schleife wie syncHealthOnce: je Person ein Paket, beim ersten Fehler Abbruch.
  for (const a of personen) {
    const plan = altAkte.planHealthPush(altAkte.healthRecords(a), [], a.id, null)
    const r = await rest(k, 'POST', 'health_entries?on_conflict=owner_id,athlete_id,entry_id', { prefer: 'resolution=merge-duplicates,return=minimal', body: plan.upserts.map((e) => ({ owner_id: k.id, athlete_id: a.id, entry_id: e.entryId, payload: 'v1.abc.def', device_id: 'alt', deleted_at: null })) })
    gesendet[a.id] = `${plan.upserts.length} Zeilen, ${r.status}`
    if (r.status >= 300) break
  }
  const da = sql(`select count(*) from public.health_entries where owner_id='${k.id}' and athlete_id='da'`)
  console.log(JSON.stringify(gesendet), '· gespeichert für «da»:', da)
  assert.equal(da, '2')
})
