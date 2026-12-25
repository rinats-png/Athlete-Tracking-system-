// Fünfte Prüfung, Stand b6c4185a: Löschen, Widerruf, Korrekturweg, Vermerke, Team, Kontolöschung. Rot heisst Befund (F…), grün heisst gehalten (K…).
//   set -a; . <ordner>/stapel.env; set +a; node --test fuenfte-pruefung.mjs       SSZ_STAND=main: nur …130000 auf dem Stand der ausgelieferten App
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

// --- Rechte ------------------------------------------------------------------------------------------------------------
test('K1: interne Funktionen und Tabellen: weder angemeldet noch anonym aufrufbar oder beschreibbar', async () => {
  const k = await konto(); const o = await konto(); const offen = []
  const funktionen = { health_withdrawn_at: { p_owner: o.id, p_athlete_id: 'p' }, lock_health_alone: { p_athlete_id: 'p' }, ...(MAIN ? {} : { begin_account_deletion: { p_user_id: o.id }, delete_account_data: { p_user_id: o.id }, refuse_if_deleted: { p_owner: o.id }, clear_old_grants: { p_user_id: o.id }, ensure_account_rows: { p_user_id: o.id, p_meta: {} }, account_lock_key: { p_owner: o.id }, open_offer: { p_code: 'x' }, purge_expired: {}, tombstone_days: {} }) }
  for (const wer of [k, anon]) for (const [n, b] of Object.entries(funktionen)) { const r = await rpc(wer, n, b); if (r.status < 400) offen.push(n) }
  for (const n of ['delete_health_entries', 'reopen_health_entries', 'withdraw_health', 'allow_health', 'my_health_state', ...(MAIN ? [] : ['offer_person', 'cancel_person_offer', 'preview_person_move', 'accept_person', 'my_account_deletion', 'my_data_deleted_at', 'resume_account', 'my_sensitive_state'])]) {
    const b = { delete_health_entries: { p_athlete_id: 'p', p_entries: [] }, reopen_health_entries: { p_athlete_id: 'p', p_ids: [] }, allow_health: { p_athlete_id: null, p_seen: null }, offer_person: { p_athlete_id: 'p' }, cancel_person_offer: { p_athlete_id: 'p' }, preview_person_move: { p_code: 'x' }, accept_person: { p_code: 'x' } }[n] ?? {}
    if ((await rpc(anon, n, b)).status < 400) offen.push(`anon ${n}`)
  }
  const zeilen = { health_deletions: { owner_id: k.id, athlete_id: 'p', reason: 'deleted', entries: 1, shares: 0 }, health_withdrawals: { owner_id: k.id, athlete_id: 'p', withdrawn_at: vor(0) }, ...(MAIN ? {} : { person_moves: { person_uid: 'x'.repeat(10), from_owner: k.id, from_athlete: 'p' }, account_deletions: { user_id: k.id } }) }
  for (const wer of [k, anon]) for (const [t, b] of Object.entries(zeilen)) for (const [m, p] of [['POST', t], ['PATCH', `${t}?${t === 'account_deletions' ? 'user_id' : t === 'person_moves' ? 'from_owner' : 'owner_id'}=eq.${k.id}`], ['DELETE', `${t}?${t === 'account_deletions' ? 'user_id' : t === 'person_moves' ? 'from_owner' : 'owner_id'}=eq.${k.id}`]]) if ((await rest(wer, m, p, { body: m === 'DELETE' ? undefined : b })).status < 400) offen.push(`${m} ${t}`)
  assert.deepEqual(offen, [])
})

test('K2: Trainer und Fremde erreichen mit den Gesundheitsfunktionen nie Zeilen des Inhabers', async () => {
  const { inhaber, trainer } = MAIN ? { inhaber: await konto(), trainer: await konto() } : await team(); await anlegen(inhaber, 'p'); okay(await gesund(inhaber, 'p', ['h1']))
  for (const wer of [trainer, await konto()]) {
    okay(await rpc(wer, 'delete_health_entries', { p_athlete_id: 'p', p_entries: [{ id: 'h1' }] })); okay(await rpc(wer, 'reopen_health_entries', { p_athlete_id: 'p', p_ids: ['h1'] })); okay(await rpc(wer, 'withdraw_health', { p_athlete_id: 'p' })); okay(await rpc(wer, 'withdraw_health', {}))
    assert.equal(leben('health_entries', inhaber, 'p'), 1); assert.equal(okay(await rpc(wer, 'my_health_state')).persons.length, 0)
  }
  okay(await gesund(inhaber, 'p', ['h2'])); assert.equal(leben('health_entries', inhaber, 'p'), 2)
})

test('F1a: Mitglied im Team: eine Person verschwindet auf keinem Umweg aus dem Bestand des Inhabers (Inhaberwechsel, Umbenennen, Ausleeren)', voll, async () => {
  const funde = []
  for (const [wie, body] of Object.entries({ inhaberwechsel: (t) => ({ owner_id: t.id }), umbenennen: () => ({ athlete_id: 'weggeschoben' }), ausleeren: () => ({ document: { id: 'p' } }), 'nur name': () => ({ document: { name: '' } }), null: () => ({ document: {}, schema_version: 99 }) })) {
    const { inhaber, trainer } = await team(); await anlegen(inhaber, 'p'); okay(await reihen(inhaber, [zeile(inhaber, 'p', 'w', { n: 1 })]))
    const r = await rest(trainer, 'PATCH', `athlete_documents?owner_id=eq.${inhaber.id}&athlete_id=eq.p`, { body: body(trainer) })
    const steht = sql(`select count(*) from public.athlete_documents where owner_id='${inhaber.id}' and athlete_id='p' and deleted_at is null and document->>'name' = 'Person p'`)
    if (steht !== '1') funde.push(`${wie}: ${r.status}, beim Mitglied ${zahl('athlete_documents', trainer)}`)
  }
  console.log('Umwege:', JSON.stringify(funde)); assert.deepEqual(funde, [])
})

test('F1b: Mitglied im Team: alle Trainingszeilen einer Person löschen oder in das eigene Konto ziehen', voll, async () => {
  const funde = []
  for (const [wie, body] of Object.entries({ vermerk: () => ({ deleted_at: vor(0) }), inhaberwechsel: (t) => ({ owner_id: t.id }) })) {
    const { inhaber, trainer } = await team(); await anlegen(inhaber, 'p'); okay(await reihen(inhaber, ['a', 'b', 'c'].map((e) => zeile(inhaber, 'p', e, { n: 1 }))))
    const r = await rest(trainer, 'PATCH', `athlete_series?owner_id=eq.${inhaber.id}&athlete_id=eq.p`, { body: body(trainer), app: 'alt' })
    funde.push(`${wie}: ${r.status}, beim Inhaber ${leben('athlete_series', inhaber, 'p')} von 3, beim Mitglied ${zahl('athlete_series', trainer)}`)
  }
  console.log(JSON.stringify(funde)); assert.ok(!funde.some((f) => f.startsWith('inhaberwechsel: 20') && /Mitglied 3/.test(f)))
})

test('F2: ein fremder Schreibversuch verrät nicht, dass ein Konto gerade gelöscht wird', voll, async () => {
  const a = await konto(); const b = await konto(); const f = await konto(); await anlegen(a, 'p'); await anlegen(b, 'p'); okay(await rpc(dienst, 'delete_account_data', { p_user_id: a.id }))
  const antwort = async (k) => { const r = await rest(f, 'POST', 'athlete_documents', { body: dok(k, 'x') }); return `${r.status} ${r.data?.message}` }
  const [weg, da] = [await antwort(a), await antwort(b)]; console.log(weg, '|', da); assert.equal(weg, da)
})

// F8b steht unten; F8 erzwingt den Zeitpunkt, F8b misst denselben Fall mit dem echten Aufruf `withdraw_plan_assignment`.
// --- Löschen, Widerruf, Wiederauftauchen ---------------------------------------------------------------------------------
test('F3: gelöscht, dann der beschriebene Weg «Widerruf, neu einwilligen, erlauben»: ein altes Gerät bringt den gelöschten Eintrag nicht zurück', async () => {
  const k = await konto(); await anlegen(k, 'p'); okay(await gesund(k, 'p', ['h1', 'h2']))
  okay(await rpc(k, 'delete_health_entries', { p_athlete_id: 'p', p_entries: [{ id: 'h1' }] })); okay(await gesund(k, 'p', ['h1'])); assert.equal(leben('health_entries', k, 'p'), 1)
  const w = okay(await rpc(k, 'withdraw_health', {})); okay(await gesund(k, 'p', ['h1', 'h2'])); assert.equal(zahl('health_entries', k), 0)
  assert.equal(okay(await rpc(k, 'allow_health', { p_athlete_id: null, p_seen: w.withdrawn_at })).status, 'ok')
  okay(await gesund(k, 'p', ['h1', 'h2']))
  const da = sql(`select string_agg(entry_id, ',' order by entry_id) from public.health_entries where owner_id='${k.id}' and deleted_at is null`); console.log('nach der neuen Erlaubnis lebend:', da); assert.equal(da, 'h2')
})

test('F4: auf dem bisherigen Weg gelöschte Gesundheitszeilen (Vermerk der alten App, gelöschte Person) tragen keinen Inhalt mehr', async () => {
  const k = await konto(); await anlegen(k, 'p'); await anlegen(k, 'q'); okay(await gesund(k, 'p', ['h1'])); okay(await gesund(k, 'q', ['h1']))
  okay(await rest(k, 'PATCH', `health_entries?owner_id=eq.${k.id}&athlete_id=eq.p`, { app: 'alt', body: { deleted_at: vor(0), device_id: 'alt' } }))
  if (!MAIN) okay(await rest(k, 'PATCH', `athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.q`, { body: { deleted_at: vor(0) } }))
  const rest_ = sql(`select string_agg(athlete_id || ':' || payload, ', ' order by athlete_id) from public.health_entries where owner_id='${k.id}' and deleted_at is not null and payload like '%INHALT%'`)
  console.log('Vermerke mit Chiffrat:', rest_ || 'keine'); assert.equal(rest_, '')
})

test('F5: der gelöschte Vermerk nimmt keinen neuen Inhalt an, auch nicht als Löschvermerk der alten App', async () => {
  const k = await konto(); await anlegen(k, 'p'); okay(await gesund(k, 'p', ['h1'])); okay(await rpc(k, 'delete_health_entries', { p_athlete_id: 'p', p_entries: [{ id: 'h1' }] }))
  await rest(k, 'PATCH', `health_entries?owner_id=eq.${k.id}`, { app: 'alt', body: { deleted_at: vor(0), payload: 'v1.INHALT.xx' } })
  assert.equal(zahl('health_entries', k, "and payload like '%INHALT%'"), 0)
})

test('K3: 91 Tage nach dem Löschen: was ein altes Gerät zurückbringt', async () => {
  const k = await konto(); await anlegen(k, 'p'); okay(await gesund(k, 'p', ['h1'])); okay(await rpc(k, 'delete_health_entries', { p_athlete_id: 'p', p_entries: [{ id: 'h1' }] }))
  sql(`alter table public.health_entries disable trigger user; update public.health_entries set deleted_at = now() - interval '91 days' where owner_id='${k.id}'; alter table public.health_entries enable trigger user; update public.health_deletions set at = now() - interval '91 days' where owner_id='${k.id}'; select public.purge_expired()`)
  okay(await gesund(k, 'p', ['h1'])); console.log('Messung: nach der Frist wieder lebend:', leben('health_entries', k, 'p'), '· Nachweis noch da:', zahl('health_deletions', k))
})

test('K4: Antwort an die alte App nach einem Widerruf (Messung: Erfolg ohne Wirkung)', async () => {
  const k = await konto(); await anlegen(k, 'p'); okay(await rpc(k, 'withdraw_health', { p_athlete_id: 'p' }))
  const a = await gesund(k, 'p', ['h1']); const n = await gesund(k, 'p', ['h1'], 'neu'); console.log('alt', a.status, JSON.stringify(a.data), '· neu', n.status, n.data?.hint); assert.equal(zahl('health_entries', k), 0); assert.equal(n.status, 403)
})

// --- Korrekturweg --------------------------------------------------------------------------------------------------------
test('K5: ohne Code, mit falschem Code oder als Trainer im Bestand des Inhabers bekommt niemand eine Person; der Rückweg geht', voll, async () => {
  const { inhaber, trainer } = await team(); const b = await konto(); await anlegen(inhaber, 'p'); okay(await reihen(inhaber, [zeile(inhaber, 'p', 'w', { n: 1 })]))
  assert.equal(okay(await rpc(trainer, 'offer_person', { p_athlete_id: 'p' })).status, 'gone')
  const uid = okay(await rpc(inhaber, 'offer_person', { p_athlete_id: 'p' })); for (const c of [uid.person_uid, inhaber.id, '', null]) assert.notEqual((await rpc(b, 'accept_person', { p_code: c })).data?.status, 'ok')
  assert.equal(okay(await rest(b, 'GET', 'person_moves?select=id')).length, 0); assert.ok((await rest(inhaber, 'GET', 'person_moves?select=code_hash')).status >= 400)
  assert.equal(okay(await rpc(trainer, 'accept_person', { p_code: uid.code })).status, 'team')
  assert.equal(okay(await rpc(b, 'accept_person', { p_code: uid.code })).status, 'ok'); assert.equal(okay(await rpc(b, 'accept_person', { p_code: uid.code })).status, 'code')
  // Alte Geräte des bisherigen Kontos: nichts lebt wieder auf, auch nach dem Räumen nicht.
  const altesGeraet = async () => { await rest(inhaber, 'POST', 'athlete_documents?on_conflict=owner_id,athlete_id', { app: 'alt', prefer: UPSERT, body: { ...dok(inhaber, 'p'), schema_version: 42, deleted_at: null } }); await reihen(inhaber, [zeile(inhaber, 'p', 'w', { n: 'alt' }), zeile(inhaber, 'p', 'w2', { n: 'alt' })]) }
  await altesGeraet(); assert.equal(leben('athlete_documents', inhaber, 'p') + leben('athlete_series', inhaber, 'p'), 0)
  const zurueck = okay(await rpc(inhaber, 'accept_person', { p_code: await angebot(b, 'p') })); assert.equal(zurueck.status, 'ok'); assert.equal(leben('athlete_series', inhaber, 'p'), 1); assert.equal(zurueck.person_uid, uid.person_uid)
  assert.equal(okay(await rpc(b, 'accept_person', { p_code: await angebot(inhaber, 'p') })).status, 'ok')
  sql(`update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${inhaber.id}' and athlete_id='p'; select public.purge_expired()`)
  await altesGeraet(); assert.equal(leben('athlete_documents', inhaber, 'p') + leben('athlete_series', inhaber, 'p'), 0)
})

test('F6: Einwilligungsregel eingeschaltet, Zielkonto hat NIE eingewilligt: gesundheitsnahe Angaben kommen nicht auf diesem Weg dorthin (nur mit SRV-1)', { skip: MAIN || !SRV1 }, async () => {
  const a = await konto(); const b = await konto(); await anlegen(a, 'p'); okay(await reihen(a, [zeile(a, 'p', 't', { id: 't', sleepHours: 5, sessions: [] }, 'diary')]))
  const code = await angebot(a, 'p')
  sql(`update public.consent_rules set enforced=true where area='sensitive'; update public.app_gates set min_schema=53 where area='documents'`)
  try {
    const direkt = await reihen(b, [zeile(b, 'x', 't', { id: 't', sleepHours: 5, sessions: [] }, 'diary')], 'neu'); const r = await rpc(b, 'accept_person', { p_code: code })
    console.log('direkt', direkt.status, direkt.data?.hint, '· Umzug', JSON.stringify(r.data)); assert.equal(zahl('athlete_series', b, "and payload->>'sleepHours' is not null"), 0)
  } finally { sql(`update public.consent_rules set enforced=false where area='sensitive'; update public.app_gates set min_schema=0 where area='documents'`) }
})

test('F6b: ohne diese Regel: Zielkonto ohne jede Einwilligung bekommt Schlafangaben mit «ok» und ohne Hinweis', voll, async () => {
  const a = await konto(); const b = await konto(); await anlegen(a, 'p'); okay(await reihen(a, [zeile(a, 'p', 't', { id: 't', sleepHours: 5, sessions: [] }, 'diary')]))
  const v = okay(await rpc(b, 'preview_person_move', { p_code: await angebot(a, 'p') })); console.log('Vorschau nennt:', Object.keys(v).join(', '))
  const r = okay(await rpc(b, 'accept_person', { p_code: await angebot(a, 'p') })); console.log('Annehmen:', r.status); assert.ok(r.status !== 'ok' || 'sensitive' in v)
})

test('K6: Annehmen gegen Kontolöschung, Räumen, Löschen, Widerruf und gekreuztes Annehmen, 25 Durchgänge: nie doppelt, nie verloren, keine Verklemmung', voll, async () => {
  const fehler = []; const wie = {}
  for (let i = 0; i < 25; i++) {
    const [a, b] = [await konto(), await konto()]; await anlegen(a, 'pa'); await anlegen(b, 'pb'); for (const [k, p] of [[a, 'pa'], [b, 'pb']]) okay(await reihen(k, Array.from({ length: 60 }, (_, n) => zeile(k, p, `w${n}`, { n }))))
    const [ca, cb] = [await angebot(a, 'pa', true), await angebot(b, 'pb', true)]; const loeschtB = i % 3 === 0
    const lauf = { ab: rpc(b, 'accept_person', { p_code: ca }), ba: pause(i % 5).then(() => rpc(a, 'accept_person', { p_code: cb })), raeumen: rpc(dienst, 'purge_expired'), widerruf: pause(i % 4).then(() => rpc(a, 'withdraw_health', {})), gesund: gesund(a, 'pa', ['h1', 'h2']), schreiben: reihen(a, Array.from({ length: 60 }, (_, n) => zeile(a, 'pa', `w${59 - n}`, { n: 'alt' }))) }
    if (loeschtB) lauf.konto = pause(i % 7).then(() => rpc(dienst, 'delete_account_data', { p_user_id: b.id }))
    const e = {}; for (const [n, p] of Object.entries(lauf)) { e[n] = await p; if (e[n].status >= 300 && !(loeschtB && e[n].data?.code === '42501')) fehler.push(`${n} ${e[n].status} ${e[n].data?.code}`) }
    const pa = [leben('athlete_documents', a, 'pa'), leben('athlete_documents', b, 'pa')]; const art = `${loeschtB ? 'mit Kontolöschung ' : ''}${e.ab.data?.status ?? e.ab.status}`; wie[art] = (wie[art] ?? 0) + 1
    assert.ok(pa[0] + pa[1] <= 1, 'doppelt'); if (!loeschtB) assert.equal(pa[0] + pa[1], 1, 'verloren'); if (pa[1]) assert.equal(leben('athlete_series', b, 'pa'), 60); if (!pa[0]) assert.equal(leben('athlete_series', a, 'pa'), 0)
  }
  console.log(JSON.stringify({ fehler, wie })); assert.deepEqual(fehler, [])
})

test('F7: Kontolöschung des Empfängers direkt nach dem Annehmen: die Person ist danach nirgends (Messung: Rückweg weg?)', voll, async () => {
  const a = await konto(); const b = await konto(); await anlegen(a, 'p'); okay(await rpc(b, 'accept_person', { p_code: await angebot(a, 'p') })); okay(await rpc(dienst, 'delete_account_data', { p_user_id: b.id }))
  console.log('bei A lebend', leben('athlete_documents', a, 'p'), '· bei B', zahl('athlete_documents', b), '· Protokoll', okay(await rest(a, 'GET', 'person_moves?select=accepted_at')).length)
})

// F8: der Schreiber hält die Kontosperre (geteilt) aus einer früheren Anweisung derselben Transaktion; Schreiben geht sonst nur über Funktionen.
// --- Kontolöschung ---------------------------------------------------------------------------------------------------------
test('F8: Kontolöschung eines Trainers gegen sein eigenes Ändern einer Planzuweisung (Zeitpunkt erzwungen): keine Verklemmung', voll, async () => {
  const t = await konto(); const a = await konto()
  sql(`insert into public.plan_assignments (coach_id, athlete_id, payload) select '${t.id}', id, '{}' from public.athletes where user_id='${a.id}'`); assert.equal(sql(`select count(*) from public.plan_assignments where coach_id='${t.id}'`), '1')
  const schreiber = nebenher(`begin; select set_config('request.jwt.claims', '{"sub":"${t.id}","role":"authenticated"}', true); update public.sensitive_consents set version = version where user_id = '${t.id}'; select pg_sleep(1.5); update public.plan_assignments set status='withdrawn' where coach_id='${t.id}'; commit;`)
  await pause(700); const l = await rpc(dienst, 'delete_account_data', { p_user_id: t.id }); const s = await schreiber
  console.log('Löschung', l.status, l.data?.code ?? '', '· Schreiber', s.match(/ERROR:.*/)?.[0] ?? 'ok'); assert.ok(l.status < 300 && !s.includes('deadlock'))
})

test('K7: Kontolöschung gegen volle Schreiblast, 30 Durchgänge: scheitert nie, danach nichts übrig', voll, async () => {
  const f = {}; let uebrig = 0
  for (let i = 0; i < 30; i++) {
    const k = await konto(); await anlegen(k, 'p'); okay(await reihen(k, Array.from({ length: 150 }, (_, n) => zeile(k, 'p', `w${n}`, { n }))))
    const s = [reihen(k, Array.from({ length: 150 }, (_, n) => zeile(k, 'p', `w${149 - n}`, { n: 'x' }))), gesund(k, 'p', ['h1', 'h2']), rpc(k, 'withdraw_health', {}), rpc(k, 'offer_person', { p_athlete_id: 'p' }), rest(k, 'POST', 'sensitive_consents', { body: { user_id: k.id, version: '2026-10-13', age_confirmed: true } })]
    const l = await pause(i % 15).then(() => rpc(dienst, 'delete_account_data', { p_user_id: k.id })); for (const x of await Promise.all(s)) if (x.status >= 300 && x.data?.code !== '42501') f[`Schreiber ${x.data?.code}`] = (f[`Schreiber ${x.data?.code}`] ?? 0) + 1
    if (l.status >= 300) f[`Löschung ${l.data?.code}`] = (f[`Löschung ${l.data?.code}`] ?? 0) + 1
    uebrig += ['athlete_documents', 'athlete_series', 'athlete_series_held', 'health_entries'].reduce((n, t) => n + zahl(t, k), 0)
  }
  console.log(JSON.stringify({ f, uebrig })); assert.deepEqual(f, {}); assert.equal(uebrig, 0)
})

test('F8b: derselbe Fall ohne Eingriff: Trainer zieht Zuweisungen zurück, während sein Konto gelöscht wird, 40 Durchgänge (Messung)', voll, async () => {
  const f = {}
  for (let i = 0; i < 40; i++) {
    const t = await konto(); const a = await konto()
    const ids = sql(`insert into public.plan_assignments (coach_id, athlete_id, payload) select '${t.id}', id, '{}' from public.athletes, generate_series(1, 60) where user_id='${a.id}' returning id`).split('\n')
    const s = ids.slice(-10).map((id) => rpc(t, 'withdraw_plan_assignment', { p_id: id })); const l = await pause(i % 12).then(() => rpc(dienst, 'delete_account_data', { p_user_id: t.id }))
    for (const x of [l, ...(await Promise.all(s))]) if (x.status >= 300) { const n = `${x === l ? 'Löschung' : 'Schreiber'} ${x.data?.code}`; f[n] = (f[n] ?? 0) + 1 }
  }
  console.log('F8b', JSON.stringify(f)); assert.ok(!Object.keys(f).some((n) => n.endsWith('40P01')))
})
