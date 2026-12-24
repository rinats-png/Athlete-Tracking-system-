// Betreiberentscheidungen vom 24.12.2026, 13:00, am Stapel: Löschen und Widerruf, Löschvermerke, Löschen im Team, Kontolöschung, Korrekturweg.
//   set -a; . <ordner>/stapel.env; node --test tests/real/serverschutz/entscheidungen.mjs
// SSZ_STAND=main: Stapel nur mit den Migrationen der ausgelieferten App (bis 20261005110000), 20261224125000 und …130000; dann laufen nur die Fälle G…, R1 bis R3 und R7.
import { execFileSync, spawn } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { SSZ_REST: REST, SSZ_AUTH: AUTH, SSZ_JWT: SECRET } = process.env
const MAIN = process.env.SSZ_STAND === 'main'
const voll = { skip: MAIN }
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url')
const jwt = (claims) => { const h = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, ...claims })}`; return `${h}.${createHmac('sha256', SECRET).update(h).digest('base64url')}` }
const PSQL = ['exec', '-i', `${process.env.SSZ_PREFIX ?? 'ssz'}_db`, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq']
const sql = (q) => execFileSync('docker', PSQL, { input: q }).toString().trim()
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
async function konto() {
  const res = await fetch(`${AUTH}/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `${randomUUID()}@example.invalid`, password: randomUUID(), data: { display_name: 'Probe' } }) })
  const body = await res.json(); assert.ok(body.access_token, JSON.stringify(body))
  return { id: body.user.id, token: body.access_token }
}
const dienst = { token: jwt({ role: 'service_role' }) }
async function rest(k, method, path, { body, app = 'alt', prefer = 'return=representation' } = {}) {
  const res = await fetch(`${REST}/${path}`, { method, body: body && JSON.stringify(body), headers: { authorization: `Bearer ${k.token}`, 'content-type': 'application/json', prefer, 'x-client-info': app === 'alt' ? 'supabase-js-web/2.0.0' : 'kydon-schema/60' } })
  const text = await res.text(); return { status: res.status, data: text ? JSON.parse(text) : null }
}
const okay = (r) => { assert.ok(r.status < 300, `${r.status} ${JSON.stringify(r.data)}`); return r.data }
const rpc = (k, name, body = {}, app = 'alt') => rest(k, 'POST', `rpc/${name}`, { body, app })
const UPSERT = 'resolution=merge-duplicates,return=representation'
const vor = (tage) => new Date(Date.now() - tage * 86400000).toISOString()

const eintrag = (k, person, id, payload = `v1.SU5IQUxU.${id}`) => ({ owner_id: k.id, athlete_id: person, entry_id: id, payload, device_id: 'g1', deleted_at: null })
/** Wie die ausgelieferte App: einfügen mit Ersetzen, höchstens 100 je Paket. */
const hoch = (k, rows, app = 'alt') => rest(k, 'POST', 'health_entries?on_conflict=owner_id,athlete_id,entry_id', { body: rows, app, prefer: UPSERT })
const zeilen = (k) => sql(`select athlete_id||'/'||entry_id||'|'||(deleted_at is null)||'|'||payload from public.health_entries where owner_id='${k.id}' order by 1`).split('\n').filter(Boolean)
const freigabe = (k, trainer, person, category) => sql(`insert into public.health_shares (owner_id, coach_id, athlete_id, category, envelope, payload) values ('${k.id}','${trainer.id}','${person}','${category}','${'x'.repeat(120)}','v1.a.b')`)
const stand = async (k) => okay(await rpc(k, 'my_health_state'))
const doc = (k, id, document = { name: 'Probe', createdAt: vor(5) }, mehr = {}) => rest(k, 'POST', 'athlete_documents', { app: 'neu', body: { owner_id: k.id, athlete_id: id, schema_version: MAIN ? 42 : 58, document, device_id: 'd1', ...mehr } })

const teilen = (chef, mitglied) => sql(`insert into public.entitlements (user_id, product, status) values ('${chef.id}', 'coach_team', 'active');
  with t as (insert into public.teams (owner_id) values ('${chef.id}') returning id) insert into public.team_members (team_id, user_id, role) select id, '${mitglied.id}', 'coach' from t`)

// --- G: Gesundheitsschicht, auch auf dem Stand der ausgelieferten App ----------------------------------------------------
test('G1: Löschen leert den Inhalt sofort, andere Geräte erfahren die Kennung, alte Geräte beleben nichts, der Nachweis stimmt', async () => {
  const k = await konto(); const t = await konto()
  okay(await hoch(k, ['a', 'b', 'c'].map((e) => eintrag(k, 'athlete-1', e)))); freigabe(k, t, 'athlete-1', 'lab'); freigabe(k, t, 'athlete-1', 'cycle')
  const r = okay(await rpc(k, 'delete_health_entries', { p_athlete_id: 'athlete-1', p_entries: [{ id: 'a', payload: 'v1.kennung.a' }, { id: 'b' }, { id: 'nie' }], p_share: 'lab' }))
  assert.deepEqual([r.status, r.deleted, r.already, r.missing, r.shares], ['ok', 2, 0, 1, 1])
  assert.deepEqual(zeilen(k), ['athlete-1/a|false|v1.kennung.a', 'athlete-1/b|false|v1.', 'athlete-1/c|true|v1.SU5IQUxU.c'])
  assert.equal(sql(`select string_agg(category, ',') from public.health_shares where owner_id='${k.id}'`), 'cycle')
  // Ein zweites, altes Gerät holt den Vermerk (jünger als sein letzter Abgleich) und lädt danach alles noch einmal hoch.
  const geholt = okay(await rest(k, 'GET', `health_entries?owner_id=eq.${k.id}&deleted_at=not.is.null&updated_at=gt.${encodeURIComponent(vor(1))}&select=entry_id,payload`))
  assert.equal(geholt.length, 2)
  okay(await hoch(k, ['a', 'b', 'c'].map((e) => eintrag(k, 'athlete-1', e, 'v1.wieder.da'))))
  assert.deepEqual(zeilen(k).map((z) => z.split('|')[1]), ['false', 'false', 'true'])
  const s = await stand(k)
  assert.deepEqual(s.persons, [{ athlete_id: 'athlete-1', live: 1, deleted: 2, shares: 1 }])
  assert.deepEqual(s.deletions.map((d) => [d.reason, d.entries, d.shares]), [['deleted', 2, 1]])
  const nochmal = okay(await rpc(k, 'delete_health_entries', { p_athlete_id: 'athlete-1', p_entries: [{ id: 'a' }] })); assert.deepEqual([nochmal.deleted, nochmal.already], [0, 1])
})

test('G2: derselbe Eintrag, neu erfasst: nach «reopen» nimmt der Server ihn wieder an', async () => {
  const k = await konto(); okay(await hoch(k, [eintrag(k, 'p', 'tag')])); okay(await rpc(k, 'delete_health_entries', { p_athlete_id: 'p', p_entries: [{ id: 'tag' }] }))
  assert.equal(okay(await rpc(k, 'reopen_health_entries', { p_athlete_id: 'p', p_ids: ['tag'] })).reopened, 1)
  okay(await hoch(k, [eintrag(k, 'p', 'tag', 'v1.neu.x')])); assert.deepEqual(zeilen(k), ['p/tag|true|v1.neu.x'])
})

test('G3: Widerruf je Person entfernt alles ganz, alte Geräte laden nichts mehr hoch, andere Personen im selben Paket schon; neu nur nach Erlaubnis', async () => {
  const k = await konto(); const t = await konto()
  okay(await hoch(k, [eintrag(k, 'p', 'a'), eintrag(k, 'q', 'a')])); freigabe(k, t, 'p', 'lab')
  const w = okay(await rpc(k, 'withdraw_health', { p_athlete_id: 'p' })); assert.deepEqual([w.status, w.entries, w.shares, w.remaining], ['ok', 1, 1, 0])
  okay(await hoch(k, [eintrag(k, 'p', 'a'), eintrag(k, 'p', 'neu'), eintrag(k, 'q', 'b')]))
  assert.deepEqual(zeilen(k).map((z) => z.split('|')[0]), ['q/a', 'q/b'])
  const neu = await hoch(k, [eintrag(k, 'p', 'x')], 'neu'); assert.deepEqual([neu.status, neu.data.hint], [403, 'consent_withdrawn'])
  assert.equal(okay(await rpc(k, 'allow_health', { p_athlete_id: 'p', p_seen: null })).status, 'withdrawn')
  assert.equal(okay(await rpc(k, 'allow_health', { p_athlete_id: 'p', p_seen: w.withdrawn_at })).status, 'ok')
  okay(await hoch(k, [eintrag(k, 'p', 'x')])); assert.equal(zeilen(k).length, 3)
  const s = (await stand(k)).withdrawals[0]; assert.ok(s.withdrawn_at && s.lifted_at)
})

test('G4: Widerruf fürs ganze Konto gilt auch für Personen, die erst später dazukommen; erlaubt wird einzeln oder ganz', async () => {
  const k = await konto(); okay(await hoch(k, [eintrag(k, 'p', 'a'), eintrag(k, 'q', 'a')]))
  const w = okay(await rpc(k, 'withdraw_health')); assert.equal(w.entries, 2)
  okay(await hoch(k, [eintrag(k, 'p', 'a'), eintrag(k, 'spaeter', 'a')])); assert.deepEqual(zeilen(k), [])
  okay(await rpc(k, 'allow_health', { p_athlete_id: 'p', p_seen: w.withdrawn_at }))
  okay(await hoch(k, [eintrag(k, 'p', 'a'), eintrag(k, 'q', 'a')])); assert.deepEqual(zeilen(k).map((z) => z.split('|')[0]), ['p/a'])
  const w2 = okay(await rpc(k, 'withdraw_health')); okay(await hoch(k, [eintrag(k, 'p', 'a')])); assert.deepEqual(zeilen(k), [])  // jünger als die Erlaubnis
  assert.equal(okay(await rpc(k, 'allow_health', { p_athlete_id: null, p_seen: w2.withdrawn_at })).status, 'ok')
  okay(await hoch(k, [eintrag(k, 'p', 'a'), eintrag(k, 'q', 'a')])); assert.equal(zeilen(k).length, 2)
})

test('G5: Rechte: ohne Anmeldung nichts, fremde Zeilen unberührt, Nachweise liest nur das Konto und schreibt niemand; Inhalt im Vermerk wird abgewiesen', async () => {
  const k = await konto(); const f = await konto(); okay(await hoch(k, [eintrag(k, 'p', 'a')]))
  okay(await rpc(f, 'delete_health_entries', { p_athlete_id: 'p', p_entries: [{ id: 'a' }] })); okay(await rpc(f, 'withdraw_health')); assert.equal(zeilen(k).length, 1)
  const anon = { token: jwt({ role: 'anon' }) }
  for (const [n, b] of [['delete_health_entries', { p_athlete_id: 'p', p_entries: [] }], ['withdraw_health', {}], ['allow_health', { p_athlete_id: 'p', p_seen: null }], ['my_health_state', {}]]) assert.ok((await rpc(anon, n, b)).status >= 400, n)
  okay(await rpc(k, 'withdraw_health', { p_athlete_id: 'p' }))
  for (const t of ['health_deletions', 'health_withdrawals']) {
    assert.equal(okay(await rest(k, 'GET', t)).length, 1); assert.ok(okay(await rest(f, 'GET', t)).every((z) => z.owner_id === f.id))
    assert.ok((await rest(k, 'PATCH', `${t}?owner_id=eq.${k.id}`, { body: { athlete_id: 'x' } })).status >= 400); assert.ok((await rest(k, 'DELETE', `${t}?owner_id=eq.${k.id}`)).status >= 400)
  }
  for (const wer of [k, f, anon]) assert.ok((await rest(wer, 'GET', 'health_erased')).status >= 400)
  for (const e of [[{ id: 'a', payload: `v1.${'x'.repeat(600)}` }], [{ id: 'a', payload: 'klartext' }], [{}], { id: 'a' }]) assert.ok((await rpc(k, 'delete_health_entries', { p_athlete_id: 'p', p_entries: e })).status >= 400)
})

test('G6: Löschen und Widerruf gegen laufendes Hochladen, 20 Durchgänge: keine Verklemmung, nach dem Widerruf liegt nichts da', async () => {
  const fehler = []
  for (let i = 0; i < 20; i++) {
    const k = await konto(); const ids = Array.from({ length: 80 }, (_, n) => `e${n}`); okay(await hoch(k, ids.map((e) => eintrag(k, 'p', e))))
    // Beide Geräte in derselben Folge: Zwei Pakete in Gegenfolge verklemmen sich untereinander, das war schon vorher so.
    const lauf = [hoch(k, ids.map((e) => eintrag(k, 'p', e))), pause(i % 7).then(() => rpc(k, 'delete_health_entries', { p_athlete_id: 'p', p_entries: ids.slice(0, 40).map((id) => ({ id })) })), pause(i % 11).then(() => rpc(k, 'withdraw_health', { p_athlete_id: 'p' })), hoch(k, ids.map((e) => eintrag(k, 'p', e)))]
    for (const r of await Promise.all(lauf)) if (r.status >= 300) fehler.push(`${r.status} ${r.data?.code}`)
    if (zeilen(k).length) fehler.push('Rest')
  }
  assert.deepEqual(fehler, [])
})

test('G7: mit den drei SRV-1-Dateien: Widerruf beendet dort die Einwilligung, eine neue Einwilligung hebt den Widerruf auf', { skip: process.env.SSZ_SRV1 !== '1' }, async () => {
  const k = await konto(); const alt = sql(`select versions from public.consent_rules where area='health'`); sql(`update public.consent_rules set versions='{probe}' where area='health'`)
  const ja = (seen) => rpc(k, 'grant_health_consent', { p_athlete_id: 'p', p_version: 'probe', p_age_confirmed: true, p_seen_withdrawal: seen }, 'neu')
  try {
    assert.equal(okay(await ja(null)).status, 'ok'); okay(await hoch(k, [eintrag(k, 'p', 'a'), eintrag(k, 'p', 'weg')], 'neu')); okay(await rpc(k, 'delete_health_entries', { p_athlete_id: 'p', p_entries: [{ id: 'weg', payload: 'v1.kennung.x' }] })); okay(await rpc(k, 'withdraw_health'))
    assert.deepEqual(zeilen(k), [])
    const ende = sql(`select ended_at from public.health_layer_consents where owner_id='${k.id}' and ended_by='withdrawn'`); assert.ok(ende); assert.equal((await hoch(k, [eintrag(k, 'p', 'a')], 'neu')).status, 403)
    assert.equal(okay(await ja(new Date(ende).toISOString())).status, 'ok'); okay(await hoch(k, [eintrag(k, 'p', 'a'), eintrag(k, 'p', 'weg')], 'neu')); assert.deepEqual(zeilen(k), ['p/a|true|v1.SU5IQUxU.a', 'p/weg|false|v1.kennung.x'])  // F3 auf dem Weg von SRV-1
    okay(await rpc(k, 'withdraw_health_consent', { p_athlete_id: 'p' }, 'neu')); assert.deepEqual([zeilen(k).length, (await stand(k)).markers], [0, 1])
  } finally { sql(`update public.consent_rules set versions='${alt}' where area='health'`) }
})

test('G8: ausdrücklich Gelöschtes überlebt Widerruf und neue Erlaubnis, je Person und ganz; seine Frist läuft weiter; «reopen» öffnet ihn; die neue Phrase räumt alles', async () => {
  const k = await konto()
  for (const wer of ['p', null]) {
    okay(await hoch(k, [eintrag(k, 'p', 'a'), eintrag(k, 'p', 'b')])); okay(await rpc(k, 'delete_health_entries', { p_athlete_id: 'p', p_entries: [{ id: 'a', payload: 'v1.kennung.a' }] }))
    sql(`update public.health_entries set updated_at = updated_at where owner_id='${k.id}'`); const seit = sql(`select deleted_at from public.health_entries where owner_id='${k.id}' and entry_id='a'`)
    const w = okay(await rpc(k, 'withdraw_health', { p_athlete_id: wer })); assert.equal(w.remaining, 0); assert.deepEqual(zeilen(k), []); assert.equal((await stand(k)).markers, 1)
    okay(await rpc(k, 'allow_health', { p_athlete_id: wer, p_seen: w.withdrawn_at })); assert.deepEqual(zeilen(k), ['p/a|false|v1.kennung.a']); assert.equal((await stand(k)).markers, 0)
    okay(await hoch(k, [eintrag(k, 'p', 'a'), eintrag(k, 'p', 'b')])); assert.deepEqual(zeilen(k).map((z) => z.split('|')[1]), ['false', 'true'])
    await rest(k, 'PATCH', `health_entries?owner_id=eq.${k.id}&entry_id=eq.a`, { body: { deleted_at: '2099-01-01T00:00:00Z', erased: false, payload: 'v1.INHALT.x' } })
    assert.equal(sql(`select deleted_at || '|' || erased || '|' || payload from public.health_entries where owner_id='${k.id}' and entry_id='a'`), `${seit}|true|v1.kennung.a`)
    assert.equal(okay(await rpc(k, 'reopen_health_entries', { p_athlete_id: 'p', p_ids: ['a'] })).reopened, 1); okay(await hoch(k, [eintrag(k, 'p', 'a')])); assert.equal(zeilen(k).filter((z) => z.includes('|true|')).length, 2)
  }
  okay(await rest(k, 'PATCH', `health_entries?owner_id=eq.${k.id}&entry_id=eq.b`, { body: { deleted_at: '2099-01-01T00:00:00Z', erased: true, payload: 'v1.INHALT.x' } }))
  assert.equal(sql(`select (deleted_at <= now()) || '|' || payload from public.health_entries where owner_id='${k.id}' and entry_id='b'`), 'true|v1.')
  okay(await rpc(k, 'delete_health_entries', { p_athlete_id: 'p', p_entries: [{ id: 'a' }] })); okay(await rest(k, 'DELETE', `health_entries?owner_id=eq.${k.id}`)); assert.deepEqual(zeilen(k), [])
})

test('G9: Trainer im Team: Die Zuordnung bleibt fest, normales Ändern geht', async () => {
  const chef = await konto(); const t = await konto(); teilen(chef, t); const voller = { id: 'p', name: 'Probe', createdAt: vor(5), assessments: [{ id: 'x' }], sport: 'run' }
  okay(await rest(chef, 'POST', 'athlete_documents', { body: { owner_id: chef.id, athlete_id: 'p', schema_version: 42, document: voller, device_id: 'd' } })); okay(await reihe(chef, 'p', 'w', { n: 1 }))
  const wo = `?owner_id=eq.${chef.id}&athlete_id=eq.p`; const nein = async (k, tab, body, hint) => { const r = await rest(k, 'PATCH', `${tab}${wo}`, { body }); assert.deepEqual([r.status, r.data?.hint], [403, hint], JSON.stringify(body)) }
  for (const k of [t, chef]) for (const [tab, body] of [['athlete_documents', { athlete_id: 'q' }], ['athlete_series', { athlete_id: 'q' }], ['athlete_series', { entry_id: 'z' }], ['athlete_series', { kind: 'diary' }]]) await nein(k, tab, body, 'person_stays')
  for (const tab of ['athlete_documents', 'athlete_series']) await nein(t, tab, { owner_id: t.id }, 'person_stays')
  for (const document of [{}, { id: 'p' }, { name: 'x', y: 1 }, { id: 'p', name: 'Probe', createdAt: voller.createdAt }]) await nein(t, 'athlete_documents', { document }, 'owner_only')
  // Berichtigt nach der sechsten Prüfung (S1): Ein leerer Name ist erlaubt, vorher stand er hier unter den Abweisungen.
  assert.equal(okay(await rest(t, 'PATCH', `athlete_documents${wo}`, { body: { document: { ...voller, name: ' ' } } })).length, 1)
  assert.equal(okay(await rest(t, 'POST', 'athlete_documents?on_conflict=owner_id,athlete_id', { app: 'neu', prefer: UPSERT, body: { owner_id: chef.id, athlete_id: 'p', schema_version: 58, document: { ...voller, assessments: [] }, device_id: 't' } }))[0].document.assessments.length, 0)
  okay(await reihe(chef, 'p', 'w', { n: 2 })); assert.equal(sql(`select count(*) from public.athlete_documents where owner_id='${t.id}'`), '0')
})

// --- V: Löschvermerke ohne Inhalt ------------------------------------------------------------------------------------------
const reihe = (k, person, id, payload, mehr = {}) => rest(k, 'POST', 'athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { prefer: UPSERT, body: [{ owner_id: k.id, athlete_id: person, kind: 'workout', entry_id: id, day: '2026-01-05', payload, device_id: 'g1', deleted_at: null, ...mehr }] })
const personWeg = async (k, owner, id, health = null) => {
  const [exp, seen] = sql(`select (select revision from public.athlete_documents where owner_id='${owner.id}' and athlete_id='${id}'), revision from public.sync_revisions where owner_id='${owner.id}'`).split('|').map(Number)
  return okay(await rpc(k, 'delete_person', { p_owner: owner.id, p_athlete_id: id, p_expected: exp, p_seen: seen, p_health: health, p_device: 'd9' }, 'neu'))
}
test('V1: Trainingszeile und Person gelöscht: kein Vermerk trägt Inhalt; die Zeile mit den Einwilligungen bleibt nur, wenn die App sie nennt', voll, async () => {
  const k = await konto(); okay(await doc(k, 'p')); okay(await reihe(k, 'p', 'w', { geheim: 1 }))
  okay(await rest(k, 'PATCH', `athlete_series?owner_id=eq.${k.id}&entry_id=eq.w`, { body: { deleted_at: vor(0) } }))
  assert.equal(sql(`select payload from public.athlete_series where owner_id='${k.id}'`), '{}')
  okay(await hoch(k, [eintrag(k, 'p', 'meta'), eintrag(k, 'p', 'labor')]))
  const h = okay(await rest(k, 'GET', `health_entries?owner_id=eq.${k.id}&select=entry_id,updated_at`)).map((z) => ({ id: z.entry_id, at: z.updated_at, ...(z.entry_id === 'meta' ? { keep: true } : {}) }))
  assert.equal((await personWeg(k, k, 'p', h)).status, 'ok')
  assert.deepEqual(zeilen(k), ['p/labor|false|v1.', 'p/meta|false|v1.SU5IQUxU.meta'])
  okay(await hoch(k, [eintrag(k, 'p', 'meta', 'v1.alt.alt'), eintrag(k, 'p', 'spaet')]))  // ein altes Gerät danach
  assert.deepEqual(zeilen(k), ['p/labor|false|v1.', 'p/meta|false|v1.SU5IQUxU.meta', 'p/spaet|false|v1.'])
})

test('V1b: Person gelöscht ohne «keep», mit zweien oder auf dem direkten Weg: kein Vermerk trägt Chiffrat', voll, async () => {
  for (const keep of [0, 2, null]) {
    const k = await konto(); okay(await doc(k, 'p')); okay(await hoch(k, [eintrag(k, 'p', 'a'), eintrag(k, 'p', 'b')]))
    if (keep === null) okay(await rest(k, 'PATCH', `athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.p`, { app: 'neu', body: { deleted_at: vor(0) } }))
    else assert.equal((await personWeg(k, k, 'p', okay(await rest(k, 'GET', `health_entries?owner_id=eq.${k.id}&select=entry_id,updated_at`)).map((z) => ({ id: z.entry_id, at: z.updated_at, ...(keep ? { keep: true } : {}) })))).status, 'ok')
    assert.deepEqual(zeilen(k), ['p/a|false|v1.', 'p/b|false|v1.'])
  }
})

test('V2: Frist bleibt 90 Tage: nach 89 Tagen steht der Vermerk, nach 91 nicht mehr, der Nachweis der Löschung ebenso', voll, async () => {
  const k = await konto(); okay(await doc(k, 'x')); okay(await doc(k, 'y')); await personWeg(k, k, 'x'); await personWeg(k, k, 'y')
  okay(await hoch(k, [eintrag(k, 'z', 'a'), eintrag(k, 'z', 'b')])); okay(await rpc(k, 'delete_health_entries', { p_athlete_id: 'z', p_entries: [{ id: 'a' }] })); okay(await rpc(k, 'delete_health_entries', { p_athlete_id: 'z', p_entries: [{ id: 'b' }] }))
  sql(`update public.athlete_documents set deleted_at = now() - (case athlete_id when 'x' then 89 else 91 end) * interval '1 day' where owner_id='${k.id}';
       update public.health_entries set deleted_at = now() - (case entry_id when 'a' then 89 else 91 end) * interval '1 day' where owner_id='${k.id}';
       update public.health_deletions set at = now() - interval '91 days' where owner_id='${k.id}' and id = (select max(id) from public.health_deletions where owner_id='${k.id}')`)
  sql('select public.purge_expired()')
  assert.equal(sql(`select string_agg(athlete_id, ',') from public.athlete_documents where owner_id='${k.id}'`), 'x'); assert.deepEqual(zeilen(k).map((z) => z.split('|')[0]), ['z/a'])
  assert.equal(sql(`select count(*) from public.health_deletions where owner_id='${k.id}'`), '1')
})

test('V3: Nachweis zum Widerruf gesundheitsnaher Angaben zählt, was im eigenen Bestand noch steht, und null nach dem Räumen', voll, async () => {
  const k = await konto(); okay(await doc(k, 'p', { name: 'x', createdAt: vor(3), profile: { restingHr: 50 } })); okay(await reihe(k, 'p', 't', { id: 't', sleepHours: 7, sessions: [] }, { kind: 'diary' }))
  sql(`insert into public.sensitive_consents (user_id, version, age_confirmed, withdrawn_at) values ('${k.id}', '2026-10-13', true, now())`)
  const a = okay(await rpc(k, 'my_sensitive_state')); assert.deepEqual([a.documents, a.series, a.held, a.cleared, a.withdrawn_at !== null], [1, 1, 0, false, true])
  sql(`update public.athlete_documents set document = document #- '{profile,restingHr}' where owner_id='${k.id}'; update public.athlete_series set payload = payload - 'sleepHours' where owner_id='${k.id}'; update public.sensitive_consents set cleared_withdrawal = withdrawn_at where user_id='${k.id}'`)
  const b = okay(await rpc(k, 'my_sensitive_state')); assert.deepEqual([b.documents, b.series, b.cleared], [0, 0, true])
})

// --- T: Endgültig löschen im Team ----------------------------------------------------------------------------------------------
test('T1: Trainer im Team löscht auf keinem Weg eine Person, arbeitet sonst weiter; der Inhaber kann es; eigene Rechte des Trainers bleiben', voll, async () => {
  const chef = await konto(); const t = await konto(); teilen(chef, t); okay(await doc(chef, 'p'))
  const wo = `athlete_documents?owner_id=eq.${chef.id}&athlete_id=eq.p`
  assert.equal((await personWeg(t, chef, 'p')).status, 'owner_only')
  for (const [app, body] of [['neu', { deleted_at: vor(0) }], ['alt', { deleted_at: vor(0) }], ['neu', { document: {} }]]) { const r = await rest(t, 'PATCH', wo, { app, body }); assert.deepEqual([r.status, r.data.hint], [403, 'owner_only']) }
  const einfuegen = await rest(t, 'POST', 'athlete_documents?on_conflict=owner_id,athlete_id', { app: 'neu', prefer: UPSERT, body: { owner_id: chef.id, athlete_id: 'p', schema_version: 58, document: {}, device_id: 'x', deleted_at: vor(0) } }); assert.equal(einfuegen.status, 403)
  await rest(t, 'DELETE', wo, { app: 'neu' }); assert.equal(sql(`select deleted_at is null and document <> '{}' from public.athlete_documents where owner_id='${chef.id}'`), 't')
  assert.equal(okay(await rest(t, 'PATCH', wo, { app: 'neu', body: { document: { name: 'neu' } } }))[0].document.name, 'neu')
  okay(await hoch(t, [eintrag(t, 'ich', 'a')])); assert.equal(okay(await rpc(t, 'withdraw_health')).entries, 1)
  okay(await rpc(dienst, 'delete_account_data', { p_user_id: t.id })); assert.equal((await personWeg(chef, chef, 'p')).status, 'ok')
})

// --- K: Konto ----------------------------------------------------------------------------------------------------------------
test('K1: nach dem Löschen der Daten nimmt das Konto nichts mehr an, auch nicht von alten Geräten; «weiter nutzen» öffnet es, der Widerruf bleibt', voll, async () => {
  const k = await konto(); okay(await doc(k, 'p')); okay(await hoch(k, [eintrag(k, 'p', 'a')])); okay(await rpc(k, 'withdraw_health', { p_athlete_id: 'p' }))
  assert.equal(okay(await rpc(k, 'my_account_deletion')), false); okay(await rpc(dienst, 'delete_account_data', { p_user_id: k.id }))
  assert.equal(okay(await rpc(k, 'my_account_deletion')), true); const seit = okay(await rpc(k, 'my_data_deleted_at')); assert.ok(seit)
  for (const r of [await doc(k, 'p'), await reihe(k, 'p', 'w', {}), await hoch(k, [eintrag(k, 'q', 'a')]), await rest(k, 'POST', 'push_training', { body: { user_id: k.id, due_at: new Date(Date.now() + 86400000).toISOString() } }), await rest(k, 'POST', 'ai_consents', { body: { user_id: k.id, version: '1', age_confirmed: true } })]) assert.equal(r.status, 403, JSON.stringify(r.data))
  okay(await rpc(k, 'resume_account')); assert.equal(okay(await rpc(k, 'my_account_deletion')), false); assert.equal(okay(await rpc(k, 'my_data_deleted_at')), seit)
  okay(await doc(k, 'p')); okay(await hoch(k, [eintrag(k, 'p', 'a')])); assert.deepEqual(zeilen(k), []); assert.equal(sql(`select count(*) from public.accounts where id='${k.id}'`), '1')
  assert.ok((await rpc(k, 'begin_account_deletion', { p_user_id: k.id })).status >= 400); assert.ok((await rpc(k, 'delete_account_data', { p_user_id: k.id })).status >= 400)
})

test('K3: ein Schreiber hält den Bestand 10 Sekunden: die Löschung wartet länger als die 8 Sekunden der Schnittstelle und gelingt', voll, async () => {
  const k = await konto(); okay(await doc(k, 'p'))
  const halten = spawn('docker', PSQL); halten.stdin.end(`begin; select pg_advisory_xact_lock_shared(public.account_lock_key('${k.id}')); select pg_sleep(10); commit;`)
  await pause(1500); const start = Date.now(); const r = await rpc(dienst, 'delete_account_data', { p_user_id: k.id }); assert.ok(Date.now() - start > 8000, `${Date.now() - start} ms`); okay(r)
  assert.equal(sql(`select count(*) from public.athlete_documents where owner_id='${k.id}'`), '0')
})

test('K2: zwei Kontolöschungen, Räumlauf, Widerruf und Schreiber zugleich, 25 Durchgänge: keine Löschung scheitert', voll, async () => {
  let schief = 0; let rest1 = 0
  for (let i = 0; i < 25; i++) {
    const chef = await konto(); const t = await konto(); teilen(chef, t); okay(await doc(chef, 'p')); okay(await doc(chef, 'weg')); await personWeg(chef, chef, 'weg'); okay(await doc(t, 'q'))
    sql(`update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id='${chef.id}' and athlete_id='weg'`)
    const viele = (k, o, p) => rest(k, 'POST', 'athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { prefer: UPSERT, body: Array.from({ length: 80 }, (_, n) => ({ owner_id: o.id, athlete_id: p, kind: 'workout', entry_id: `w${n}`, day: '2026-01-05', payload: { n }, device_id: 'x', deleted_at: null })) })
    const nebenbei = [viele(t, chef, 'p'), viele(chef, chef, 'p'), viele(t, t, 'q'), hoch(chef, [eintrag(chef, 'p', 'a')]), rpc(chef, 'withdraw_health'), rpc(dienst, 'purge_expired')]
    const weg = await Promise.all([chef, t].map((k, j) => pause((i + j * 3) % 15).then(() => rpc(dienst, 'delete_account_data', { p_user_id: k.id }))))
    schief += weg.filter((r) => r.status >= 300).length; await Promise.all(nebenbei)
    rest1 += Number(sql(`select (select count(*) from public.athlete_documents where owner_id in ('${chef.id}','${t.id}')) + (select count(*) from public.athlete_series where owner_id in ('${chef.id}','${t.id}')) + (select count(*) from public.health_entries where owner_id in ('${chef.id}','${t.id}'))`))
  }
  assert.deepEqual([schief, rest1], [0, 0])
})

// --- P: Person im falschen Konto --------------------------------------------------------------------------------------------------
const uid = (k, id) => sql(`select person_uid from public.athlete_documents where owner_id='${k.id}' and athlete_id='${id}' and deleted_at is null`)
const PRUEFUNG = { identity_from: true, identity_to: true, entitled: true }
const antrag = (k, code, platz) => rpc(k, 'request_person_move', { p_code: code, ...(platz ? { p_athlete_id: platz } : {}) }, 'neu')
const entscheid = (move, ja = true, mehr = {}) => rpc(dienst, 'decide_person_move', { p_move: move, p_approve: ja, p_operator: 'op1', p_case: 'fall-1', p_checks: PRUEFUNG, ...mehr }, 'neu')
const bild = (...k) => sql(k.map((x) => `select 'd', owner_id, athlete_id, document::text, (deleted_at is null)::text from public.athlete_documents where owner_id='${x.id}' union all select 's', owner_id, athlete_id, payload::text, (deleted_at is null)::text from public.athlete_series where owner_id='${x.id}'`).join(' union all ') + ' order by 1, 2, 3, 4')

test('P1: anbieten, ansehen, beantragen: nichts bewegt sich; erst die Genehmigung des Betreibers mit allen Prüfungen zieht um, Kennung bleibt, Protokoll für beide, Rückweg', voll, async () => {
  const a = await konto(); const b = await konto(); const f = await konto(); okay(await doc(a, 'athlete-1', { name: 'Umzug', createdAt: vor(4) })); okay(await reihe(a, 'athlete-1', 'w', { n: 1 })); okay(await doc(b, 'athlete-1', { name: 'Eigene', createdAt: vor(9) }))
  const o = okay(await rpc(a, 'offer_person', { p_athlete_id: 'athlete-1' }, 'neu')); assert.equal(o.status, 'ok'); assert.equal(uid(a, 'athlete-1'), o.person_uid); const vorher = bild(a, b)
  assert.equal(okay(await antrag(b, randomUUID())).status, 'code')
  const v = okay(await rpc(b, 'preview_person_move', { p_code: o.code }, 'neu')); assert.deepEqual([v.name, v.series], ['Umzug', 1])
  assert.deepEqual(okay(await antrag(b, o.code)), { status: 'conflict', why: 'place' })
  const r = okay(await antrag(b, o.code, 'neu-1')); assert.deepEqual([r.status, r.person_uid], ['requested', o.person_uid]); assert.equal(okay(await antrag(f, o.code, 'neu-2')).status, 'code')  // einmal
  assert.equal(bild(a, b), vorher)
  // Kein Nutzer entscheidet, auch keine der beiden Seiten.
  for (const k of [a, b, f, { token: jwt({ role: 'anon' }) }]) { assert.ok((await rpc(k, 'decide_person_move', { p_move: r.move, p_approve: true, p_operator: 'x', p_case: 'x', p_checks: PRUEFUNG })).status >= 400); assert.ok((await rpc(k, 'review_person_move', { p_move: r.move })).status >= 400) }
  const s = okay(await rpc(dienst, 'review_person_move', { p_move: r.move })); assert.deepEqual([s.status, s.name, s.from_owner, s.to_owner, s.blocked], ['ok', 'Umzug', a.id, b.id, null])
  for (const p_checks of [{}, null, { ...PRUEFUNG, entitled: false }, { ...PRUEFUNG, identity_from: 'true' }, { identity_from: true, identity_to: true }]) assert.equal(okay(await entscheid(r.move, true, { p_checks })).status, 'unchecked')
  for (const m of [{ p_operator: null }, { p_case: null }, { p_operator: 'vor.nach@example.invalid' }, { p_case: 'Name der Person' }]) assert.ok((await entscheid(r.move, true, m)).status >= 400)
  assert.equal(bild(a, b), vorher)
  const e = okay(await entscheid(r.move)); assert.deepEqual([e.status, e.series, e.person_uid, e.athlete_id], ['ok', 1, o.person_uid, 'neu-1']); assert.equal(okay(await entscheid(r.move)).status, 'closed')
  assert.equal(sql(`select document->>'name' from public.athlete_documents where owner_id='${b.id}' and athlete_id='athlete-1'`), 'Eigene')
  assert.equal(uid(b, 'neu-1'), o.person_uid); assert.equal(sql(`select payload from public.athlete_series where owner_id='${b.id}'`), '{"n": 1}')
  assert.equal(sql(`select deleted_at is not null, document from public.athlete_documents where owner_id='${a.id}'`), 't|{}'); assert.equal(sql(`select deleted_at is not null, payload from public.athlete_series where owner_id='${a.id}'`), 't|{}')
  for (const [k, n] of [[a, 1], [b, 1], [f, 0]]) assert.equal(okay(await rest(k, 'GET', 'person_moves?select=id,person_uid,requested_at,accepted_at,rejected_at', { app: 'neu' })).length, n)
  for (const spalte of ['code_hash', 'operator_ref', 'case_ref', 'checks']) assert.ok((await rest(a, 'GET', `person_moves?select=${spalte}`, { app: 'neu' })).status >= 400); assert.ok((await rest(a, 'DELETE', `person_moves?id=eq.${r.move}`)).status >= 400)
  assert.equal(sql(`select operator_ref||case_ref||(checks = '${JSON.stringify(PRUEFUNG)}')||(code_hash is null) from public.person_moves where id='${r.move}'`), 'op1fall-1truetrue')
  // Umkehrbar, auf demselben Weg: zurück auf den alten Platz.
  const z = okay(await rpc(b, 'offer_person', { p_athlete_id: 'neu-1' }, 'neu')); const zr = okay(await antrag(a, z.code, 'athlete-1')); assert.equal(zr.status, 'requested'); assert.equal(okay(await entscheid(zr.move)).status, 'ok'); assert.equal(uid(a, 'athlete-1'), o.person_uid)
  assert.equal(sql(`select count(*) from public.athlete_series where owner_id='${a.id}' and deleted_at is null`), '1')
  assert.equal((await rest(a, 'PATCH', `athlete_documents?owner_id=eq.${a.id}&athlete_id=eq.athlete-1`, { app: 'neu', body: { person_uid: randomUUID() } })).status, 400)
})

test('P2: im Zweifel bleibt alles stehen, beim Antrag und noch einmal beim Entscheiden: Gesundheitszeilen, dieselbe Person, Widerruf, abgelaufen, zurückgezogen, Teammitglied, eigenes Angebot', voll, async () => {
  const a = await konto(); const b = await konto(); okay(await doc(a, 'p', { name: 'x', createdAt: vor(4), profile: { restingHr: 44 } })); okay(await hoch(a, [eintrag(a, 'p', 'h')]))
  const biete = async (mehr = {}) => okay(await rpc(a, 'offer_person', { p_athlete_id: 'p', ...mehr }, 'neu')).code; const art = (r) => r.why ?? r.status; const nimm = async (k, code) => art(okay(await antrag(k, code)))
  let c = await biete(); assert.equal(await nimm(b, c), 'health'); assert.equal(await nimm(a, c), 'same')
  const c2 = await biete({ p_drop_health: true }); assert.equal(await nimm(b, c), 'code'); c = c2
  sql(`insert into public.sensitive_consents (user_id, version, age_confirmed, withdrawn_at) values ('${b.id}', '2026-10-13', true, now())`); assert.equal(await nimm(b, c), 'consent'); sql(`delete from public.sensitive_consents where user_id='${b.id}'`)
  okay(await doc(b, 'zwilling', { name: 'y' }, { person_uid: uid(a, 'p') })); assert.equal(await nimm(b, c), 'person'); sql(`delete from public.athlete_documents where owner_id='${b.id}'`)
  const chef = await konto(); const t = await konto(); teilen(chef, t); assert.equal(await nimm(t, c), 'team'); assert.equal(okay(await rpc(t, 'offer_person', { p_athlete_id: 'p' }, 'neu')).status, 'gone')
  sql(`update public.person_moves set expires_at = now() where from_owner='${a.id}' and cancelled_at is null`); assert.equal(await nimm(b, c), 'code')
  c = await biete({ p_drop_health: true }); assert.equal(okay(await rpc(a, 'cancel_person_offer', { p_athlete_id: 'p' }, 'neu')).status, 'ok'); assert.equal(await nimm(b, c), 'code')
  assert.equal(sql(`select count(*) from public.athlete_documents where owner_id='${b.id}'`), '0'); assert.equal(zeilen(a).length, 1)
  c = await biete({ p_drop_health: true }); assert.equal(await nimm(b, c), 'consent')  // nie zugesagt (F6)
  sql(`insert into public.sensitive_consents (user_id, version, age_confirmed) values ('${b.id}', '2026-10-13', true)`); const { move, status } = okay(await antrag(b, c)); assert.equal(status, 'requested')
  // Zwischen Antrag und Entscheidung ändert sich etwas: Es zählt der Stand beim Entscheiden.
  const halt = async (davor, danach, erwartet) => { sql(davor); assert.equal(art(okay(await rpc(dienst, 'review_person_move', { p_move: move })).blocked), erwartet); assert.equal(art(okay(await entscheid(move))), erwartet); sql(danach) }
  await halt(`update public.sensitive_consents set withdrawn_at = now() where user_id='${b.id}'`, `update public.sensitive_consents set withdrawn_at = null where user_id='${b.id}'`, 'consent')
  okay(await doc(b, 'p', { name: 'inzwischen' })); await halt('select 1', `delete from public.athlete_documents where owner_id='${b.id}'`, 'place'); assert.equal(zeilen(a).length, 1)
  assert.equal(art(okay(await entscheid(move))), 'ok'); assert.deepEqual([zeilen(a).length, zeilen(b).length], [0, 0])
})

test('P3: zwei Konten beantragen denselben Code zugleich, zwei Entscheide zugleich, während das alte Gerät schreibt, 15 Durchgänge: genau eines bekommt die Person, keine Verklemmung', voll, async () => {
  for (let i = 0; i < 15; i++) {
    const [a, b, c] = await Promise.all([konto(), konto(), konto()]); okay(await doc(a, 'p')); okay(await reihe(a, 'p', 'w', { n: 1 }))
    const { code } = okay(await rpc(a, 'offer_person', { p_athlete_id: 'p' }, 'neu'))
    const rs = (await Promise.all([antrag(b, code), antrag(c, code)])).map(okay); assert.deepEqual(rs.map((r) => r.status).sort(), ['code', 'requested']); const { move } = rs.find((r) => r.move)
    const [e1, e2, s] = await Promise.all([entscheid(move), entscheid(move), reihe(a, 'p', 'w2', { n: 2 })]); assert.deepEqual([okay(e1).status, okay(e2).status].sort(), ['closed', 'ok']); okay(s)
    assert.equal(sql(`select count(*) from public.athlete_documents where owner_id in ('${a.id}','${b.id}','${c.id}') and deleted_at is null`), '1')
    assert.equal(sql(`select count(*) from public.athlete_series where owner_id='${a.id}' and deleted_at is null`), '0')
  }
})

test('P4: ablehnen, zurückziehen durch beide Seiten, abgelaufen: es bewegt sich nie etwas, auch nicht durch ein späteres Genehmigen; die Ablehnung steht im Protokoll', voll, async () => {
  const a = await konto(); const b = await konto(); okay(await doc(a, 'p')); okay(await reihe(a, 'p', 'w', { n: 1 })); const vorher = bild(a, b).replaceAll(/\s/g, '')
  const neu = async () => okay(await antrag(b, okay(await rpc(a, 'offer_person', { p_athlete_id: 'p' }, 'neu')).code)).move
  const zu = async (move, status = 'closed') => { assert.equal(okay(await entscheid(move)).status, status); assert.equal(okay(await rpc(dienst, 'review_person_move', { p_move: move })).status, status); assert.equal(bild(a, b).replaceAll(/\s/g, ''), vorher) }
  const m1 = await neu(); assert.equal(okay(await entscheid(m1, false, { p_checks: { identity_from: true } })).status, 'rejected'); await zu(m1)
  assert.equal(okay(await rest(b, 'GET', `person_moves?select=rejected_at&id=eq.${m1}`))[0].rejected_at !== null, true); assert.equal(sql(`select checks->>'identity_to' from public.person_moves where id='${m1}'`), 'false')
  const m2 = await neu(); assert.equal(okay(await rpc(a, 'withdraw_person_request', { p_move: m2 })).status, 'same'); assert.equal(okay(await rpc(b, 'withdraw_person_request', { p_move: m2 })).status, 'ok'); await zu(m2)
  const m3 = await neu(); assert.equal(okay(await rpc(a, 'cancel_person_offer', { p_athlete_id: 'p' })).status, 'ok'); await zu(m3)
  const m4 = await neu(); sql(`update public.person_moves set expires_at = now() where id='${m4}'`); await zu(m4, 'expired')
  okay(await rpc(a, 'offer_person', { p_athlete_id: 'p' }, 'neu')); const offen = sql(`select id from public.person_moves where from_owner='${a.id}' and requested_at is null and cancelled_at is null`); await zu(offen, 'gone'); await zu(randomUUID(), 'gone')  // ohne Antrag des Zielkontos nie
})

// --- R: Was ein Trainer löscht, holt nur der Inhaber zurück (Entscheidung 6), auch auf dem Stand der ausgelieferten App ----------
const imTeam = async (document = { id: 'p', name: 'Probe', createdAt: vor(5), focuses: [{ id: 'f' , kind: 'run' }], assessments: [{ id: 'a', kg: 1, title: 'x' }, { id: 'b', kg: 2 }] }) => {
  const chef = await konto(); const t = await konto(); teilen(chef, t); okay(await rest(chef, 'POST', 'athlete_documents', { body: { owner_id: chef.id, athlete_id: 'p', schema_version: 42, document, device_id: 'd' } }))
  return { chef, t, wo: `?owner_id=eq.${chef.id}&athlete_id=eq.p` }
}
const inhalte = (k) => sql(`select entry_id||'|'||(deleted_at is null)||'|'||for_owner||'|'||payload from public.athlete_series where owner_id='${k.id}' order by 1`).split('\n').filter(Boolean)
const holen = async (k, name = 'restore_trainer_deleted', mehr = {}) => okay(await rpc(k, name, { p_athlete_id: 'p', ...mehr }))
const teile = (k) => Number(sql(`select count(*) from public.athlete_kept where owner_id='${k.id}'`))
const dokument = (k) => JSON.parse(sql(`select document from public.athlete_documents where owner_id='${k.id}' and athlete_id='p'`))

test('R1: Trainer löscht Trainingszeilen, auch rück- und vordatiert: Zeitpunkt vom Server, Inhalt bleibt für den Inhaber; nur er holt zurück oder löscht endgültig', async () => {
  const { chef, t, wo } = await imTeam(); for (const id of ['a', 'b', 'c', 'd']) okay(await reihe(chef, 'p', id, { id, n: 1 }))
  const weg = async (k, id, wann) => okay(await rest(k, 'PATCH', `athlete_series${wo}&entry_id=eq.${id}`, { body: { deleted_at: wann } }))[0].deleted_at
  for (const [id, wann] of [['a', vor(400)], ['b', vor(-400)]]) { const erst = await weg(t, id, wann); assert.ok(Math.abs(Date.now() - Date.parse(erst)) < 60000, erst); await pause(20); assert.equal(await weg(t, id, vor(300)), erst) }
  okay(await rest(t, 'PATCH', `athlete_series${wo}&entry_id=eq.c`, { body: { deleted_at: vor(0), payload: {}, for_owner: false } }))  // Löschen mit Leeren in einem
  assert.ok(Math.abs(Date.now() - Date.parse(await weg(chef, 'd', vor(400)))) < 60000)
  assert.deepEqual(inhalte(chef).slice(0, 3), ['a', 'b', 'c'].map((i) => `${i}|false|true|{"n": 1, "id": "${i}"}`)); assert.equal(inhalte(chef)[3].split('|')[2], 'false')
  sql('select public.purge_expired()'); assert.equal(inhalte(chef).length, 4)
  for (const name of ['restore_trainer_deleted', 'finalize_trainer_deleted']) { const r = await holen(t, name); assert.equal((r.rows ?? 0) + (r.parts ?? 0), 0) }
  assert.equal(inhalte(chef).filter((z) => z.includes('|false|true|')).length, 3)
  assert.deepEqual(await holen(chef, 'finalize_trainer_deleted', { p_rows: [{ kind: 'workout', entry_id: 'c' }] }), { status: 'ok', rows: 1, parts: 0 }); assert.ok(inhalte(chef).includes('c|false|false|{}'))
  assert.deepEqual(await holen(chef, undefined, { p_rows: [{ kind: 'workout', entry_id: 'a' }] }), { status: 'ok', rows: 1, parts: 0 })
  assert.deepEqual(await holen(chef), { status: 'ok', rows: 1, parts: 0 })
  assert.deepEqual(inhalte(chef).slice(0, 3), ['a|true|false|{"n": 1, "id": "a"}', 'b|true|false|{"n": 1, "id": "b"}', 'c|false|false|{}']); assert.equal(inhalte(chef)[3].split('|')[1], 'false')  // eigenes Löschen bleibt
  assert.deepEqual([...new Set(sql(`select device_id from public.athlete_series where owner_id='${chef.id}' and deleted_at is null`).split('\n'))], [''])
})

test('R2: Trainer leert das Dokument mit einem Platzhalter oder leert eine Zeile: nur der Inhaber sieht das Verlorene und holt es zurück, Neueres bleibt; was er selbst löscht, fällt auch dort', async () => {
  const { chef, t, wo } = await imTeam(); const alt = dokument(chef); okay(await reihe(chef, 'p', 'w', { id: 'w', n: 1, sets: [1, 2] }))
  const setze = async (k, document) => okay(await rest(k, 'PATCH', `athlete_documents${wo}`, { body: { document } }))
  await setze(t, { id: 'p', name: '', createdAt: alt.createdAt, y: 1, assessments: [{ id: 'a' }] }); okay(await rest(t, 'PATCH', `athlete_series${wo}`, { body: { payload: { id: 'w', n: 2 } } }))
  assert.equal(teile(chef), 2); assert.equal(okay(await rest(t, 'GET', 'athlete_kept')).length, 0); assert.equal(okay(await rest(chef, 'GET', 'athlete_kept')).length, 2)
  await rest(t, 'DELETE', `athlete_kept?owner_id=eq.${chef.id}`); for (const m of ['POST', 'PATCH']) assert.ok((await rest(chef, m, m === 'POST' ? 'athlete_kept' : `athlete_kept?owner_id=eq.${chef.id}`, { body: { owner_id: chef.id, athlete_id: 'p', lost: {} } })).status >= 400); assert.equal(teile(chef), 2)
  await setze(chef, { ...dokument(chef), name: 'Neuer', assessments: [{ id: 'a', kg: 9 }, { id: 'c', kg: 3 }] })
  assert.deepEqual(await holen(chef), { status: 'ok', rows: 0, parts: 2 }); assert.equal(teile(chef), 0)
  assert.deepEqual(dokument(chef), { ...alt, y: 1, name: 'Neuer', assessments: [{ id: 'a', kg: 9, title: 'x' }, { id: 'c', kg: 3 }, { id: 'b', kg: 2 }] }); assert.deepEqual(JSON.parse(inhalte(chef)[0].split('|')[3]), { id: 'w', n: 2, sets: [1, 2] })
  // Der Inhaber löscht selbst: nichts wird aufgehoben, und schon Aufgehobenes dazu fällt.
  await setze(t, { ...dokument(chef), assessments: [{ id: 'a' }, { id: 'c', kg: 3 }, { id: 'b', kg: 2 }] }); assert.equal(teile(chef), 1); await setze(chef, { ...dokument(chef), assessments: [{ id: 'c', kg: 3 }] }); assert.equal(teile(chef), 0)
  okay(await rest(t, 'PATCH', `athlete_series${wo}`, { body: { payload: { id: 'w' } } })); assert.equal(teile(chef), 1); okay(await rest(chef, 'PATCH', `athlete_series${wo}`, { body: { deleted_at: vor(0) } })); assert.equal(teile(chef), 0)
})

test('R3: 90 Tage und nicht länger: nach 91 holt niemand mehr etwas zurück, der Räumlauf entfernt es; nach 89 geht es noch', async () => {
  const { chef, t, wo } = await imTeam(); for (const id of ['a', 'b']) okay(await reihe(chef, 'p', id, { id, n: 1 }))
  okay(await rest(t, 'PATCH', `athlete_series${wo}`, { body: { deleted_at: vor(0) } })); okay(await rest(t, 'PATCH', `athlete_documents${wo}`, { body: { document: { ...dokument(chef), focuses: [] } } }))
  sql(`update public.athlete_series set deleted_at = now() - (case entry_id when 'a' then 89 else 91 end) * interval '1 day' where owner_id='${chef.id}'; update public.athlete_kept set kept_at = now() - interval '91 days' where owner_id='${chef.id}'`)
  assert.equal(okay(await rest(chef, 'GET', 'athlete_kept')).length, 0); assert.deepEqual(await holen(chef), { status: 'ok', rows: 1, parts: 0 })
  sql('select public.purge_expired(); select public.purge_kept()'); assert.deepEqual(inhalte(chef), ['a|true|false|{"n": 1, "id": "a"}']); assert.equal(teile(chef), 0)
})

test('R4: Datenschutz: Person löschen und Konto löschen leeren sofort auch, was für den Inhaber aufgehoben ist; nach einem Widerruf steht dort nichts Gesundheitsnahes', voll, async () => {
  const vorbereiten = async () => {
    const x = await imTeam({ id: 'p', name: 'Probe', createdAt: vor(5), focuses: [{ id: 'f', kind: 'run' }], profile: { restingHr: 50 } })
    for (const [id, art, inhalt] of [['w', 'workout', { id: 'w', n: 1 }], ['t', 'diary', { id: 't', sleepHours: 7, steps: 900, sessions: [] }], ['u', 'diary', { id: 'u', sleepHours: 8, steps: 800, sessions: [] }]]) okay(await reihe(x.chef, 'p', id, inhalt, { kind: art }))
    okay(await rpc(x.t, 'push_series', { p_owner: x.chef.id, p_rows: ['w', 't'].map((id) => ({ athlete_id: 'p', kind: id === 'w' ? 'workout' : 'diary', entry_id: id, day: '2026-01-05', deleted: true, device_id: 't', schema_version: 60, expected: Number(sql(`select revision from public.athlete_series where owner_id='${x.chef.id}' and entry_id='${id}'`)) })) }, 'neu'))
    okay(await rest(x.t, 'PATCH', `athlete_documents${x.wo}`, { app: 'neu', body: { document: { ...dokument(x.chef), focuses: [], profile: {} } } }))
    assert.deepEqual([inhalte(x.chef).filter((z) => z.includes('|false|true|')).length, teile(x.chef)], [2, 1]); return x
  }
  const a = await vorbereiten(); assert.equal((await personWeg(a.chef, a.chef, 'p')).status, 'ok'); assert.ok(inhalte(a.chef).every((z) => z.endsWith('|false|false|{}'))); assert.equal(teile(a.chef), 0); assert.equal((await holen(a.chef)).status, 'gone')
  const b = await vorbereiten(); okay(await rpc(dienst, 'delete_account_data', { p_user_id: b.chef.id })); assert.equal(teile(b.chef) + inhalte(b.chef).length, 0)
  const c = await vorbereiten(); sql(`insert into public.sensitive_consents (user_id, version, age_confirmed, withdrawn_at) values ('${c.chef.id}', '2026-10-13', true, now())`)
  okay(await rest(c.t, 'PATCH', `athlete_series${c.wo}&entry_id=eq.u`, { app: 'neu', body: { deleted_at: vor(0), device_id: 'neu9' } }))
  const liegt = sql(`select (select string_agg(payload::text, '') from public.athlete_series where owner_id='${c.chef.id}' and for_owner)||(select string_agg(lost::text, '') from public.athlete_kept where owner_id='${c.chef.id}')`)
  assert.ok(!/sleepHours|restingHr/.test(liegt), liegt); assert.ok(/steps/.test(liegt) && /focuses/.test(liegt), liegt)
  assert.equal((await holen(c.chef)).status, 'ok'); assert.equal(teile(c.chef), 0); assert.equal(dokument(c.chef).focuses[0].kind, 'run'); assert.ok(inhalte(c.chef).find((z) => z.startsWith('t|true|false|') && z.includes('steps')))
})

test('R5: Trainer löscht, Inhaber holt zurück und löscht endgültig, alles zugleich, 15 Durchgänge: keine Verklemmung, nichts bleibt halb', voll, async () => {
  const { chef, t, wo } = await imTeam(); for (let n = 0; n < 15; n++) {
    okay(await reihe(chef, 'p', 'w', { id: 'w', n, sets: [1] })); okay(await rest(chef, 'PATCH', `athlete_documents${wo}`, { app: 'neu', body: { document: { ...dokument(chef), focuses: [{ id: `s${n}`, kind: 'run' }] } } }))
    const r = await Promise.all([rest(t, 'PATCH', `athlete_series${wo}`, { app: 'neu', body: { deleted_at: vor(0) } }), rest(t, 'PATCH', `athlete_documents${wo}`, { app: 'neu', body: { document: { ...dokument(chef), focuses: [] } } }), rpc(chef, 'restore_trainer_deleted', { p_athlete_id: 'p' }), rpc(chef, n % 3 ? 'restore_trainer_deleted' : 'finalize_trainer_deleted', { p_athlete_id: 'p' })])
    r.forEach(okay); sql('select public.purge_kept()')
  }
  assert.ok(inhalte(chef).every((z) => !z.includes('|true|true|')))
})

test('R6: Tagebuch mit Feldlisten: eine normale Änderung des Trainers hebt keine Buchführung auf, ein geleertes Feld kommt zurück, auch wenn eine alte App den ganzen Tag löscht', voll, async () => {
  const { chef, t, wo } = await imTeam(); const tag = () => JSON.parse(inhalte(chef)[0].split('|')[3]); const setze = async (app, body) => okay(await rest(t, 'PATCH', `athlete_series${wo}`, { app, body: { device_id: 't', ...body } }))
  okay(await reihe(chef, 'p', 'w', { id: 'w', mood: 'gut', steps: 9000, sessions: [{ id: 's', rpe: 5 }] }, { kind: 'diary' })); assert.ok(tag().felder)
  await setze('alt', { payload: { id: 'w', mood: 'ok', steps: 9000, sessions: [{ id: 's', rpe: 6 }] } }); assert.equal(teile(chef), 0)
  await setze('alt', { payload: { id: 'w', mood: 'ok', sessions: [] } }); assert.equal(sql(`select lost - 'updatedAt' from public.athlete_kept where owner_id='${chef.id}'`), '{"steps": 9000, "sessions": [{"id": "s", "rpe": 6}]}')
  assert.equal((await holen(chef)).parts, 1); assert.deepEqual([tag().mood, tag().steps, tag().sessions[0].rpe], ['ok', 9000, 6]); assert.ok(JSON.stringify(tag().felder).includes('9000'))
  await setze('alt', { deleted_at: vor(400) }); await holen(chef); assert.deepEqual([tag().mood, tag().steps, tag().sessions[0].rpe, inhalte(chef)[0].split('|')[1]], ['ok', 9000, 6, 'true'])
})

test('R7: Was nie aufgehoben wird, ohne jeden Widerruf: Gesundheitsinhalte und Freitext, weder aus dem Dokument noch aus Zeilen; Entscheidungen gar nicht; Training und Tests schon', async () => {
  const GEHEIM = 'GEHEIM'; const c = (n) => ({ sessionId: `s${n}`, day: '2026-01-05', rpe: 5, avgHr: 141, maxHr: 191, pain: true, note: GEHEIM })
  const { chef, t, wo } = await imTeam({ id: 'p', name: 'Probe', createdAt: vor(5), profile: { sport: 'run', restingHr: 41, notes: GEHEIM }, notes: GEHEIM, biometrics: [{ id: 'k', bodyFatPercent: 12 }], observations: [{ id: 'o', key: 'doms', value: GEHEIM }],
    health: { labs: [{ id: 'l', name: GEHEIM }], symptoms: [{ id: 'y' }] }, diary: [{ id: 'd', sleepHours: 5, note: GEHEIM }], workouts: [{ id: 'w0' }], decisions: [{ id: 'e', rationale: GEHEIM }], peakWeeks: [{ id: 'q', note: GEHEIM }], consent: { by: GEHEIM },
    results: [{ id: 'r', score: 7, notes: GEHEIM, photo: GEHEIM, metrics: { cmj_cm: 40, resting_hr_bpm: 41 }, context: { readiness: { sleepMinutes: 300, fatigue: 9 }, abortReason: GEHEIM } }], trainingBlocks: [{ id: 'b', completions: [c(1), c(2)] }] })
  for (const [id, kind, inhalt] of [['w', 'workout', { id: 'w', note: GEHEIM, exercises: [{ name: 'Kniebeuge', note: GEHEIM }] }], ['d1', 'diary', { id: 'd1', steps: 700, sleepHours: 5, sleepQuality: 1, energy: 1, stress: 5, soreness: 5, note: GEHEIM, sessions: [{ id: 'x', rpe: 4, giScore: 3, energyFeel: 1, note: GEHEIM }] }], ['e1', 'decision', { id: 'e1', trigger: 'pain', rationale: GEHEIM }], ['m', 'meal', { id: 'm', items: [{ kcal: 500 }], note: GEHEIM }]]) okay(await reihe(chef, 'p', id, inhalt, { kind }))
  okay(await rest(t, 'PATCH', `athlete_series${wo}&entry_id=eq.w`, { body: { payload: { id: 'w' } } })); okay(await rest(t, 'PATCH', `athlete_series${wo}&entry_id=neq.w`, { body: { deleted_at: vor(0) } }))
  okay(await rest(t, 'PATCH', `athlete_documents${wo}`, { body: { document: { id: 'p', name: 'Probe', createdAt: vor(5), y: 1, trainingBlocks: [{ id: 'b', completions: [c(1)] }] } } }))
  const liegt = sql(`select (select string_agg(payload::text, '') from public.athlete_series where owner_id='${chef.id}' and for_owner)||(select string_agg(lost::text, '') from public.athlete_kept where owner_id='${chef.id}')`)
  assert.doesNotMatch(liegt, /GEHEIM|sleep|energy|stress|soreness|giScore|Hr"|pain|bodyFat|resting|readiness|fatigue|health|profile|biometrics|observations|consent|peakWeeks|decisions|"diary"|"workouts"|s1/)
  for (const da of ['Kniebeuge', '"steps": 700', '"rpe": 4', '"kcal": 500', '"score": 7', 'cmj_cm', '"s2"']) assert.ok(liegt.includes(da), `${da}: ${liegt}`)
  assert.ok(inhalte(chef).includes('e1|false|false|{}'))
  // Leer wiederbeleben und erneut löschen lässt das Aufgehobene stehen; der Inhaber holt Zeile und Teile zurück.
  okay(await reihe(chef, 'p', 'z', { id: 'z', n: 7 })); for (const body of [{ deleted_at: vor(0) }, { deleted_at: null, payload: { id: 'z' } }, { deleted_at: vor(0) }]) okay(await rest(t, 'PATCH', `athlete_series${wo}&entry_id=eq.z`, { body }))
  assert.equal((await holen(chef)).status, 'ok'); assert.deepEqual(dokument(chef).trainingBlocks[0].completions.map((x) => x.sessionId), ['s1', 's2']); assert.equal(dokument(chef).results[0].score, 7); assert.ok(inhalte(chef).includes('z|true|false|{"n": 7, "id": "z"}'), JSON.stringify(inhalte(chef)))
})
