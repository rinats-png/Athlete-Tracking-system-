// Fassungsgrenze (20261224100000_app_gate) am lokalen Stapel mit allen Migrationen dieses Stands: Anmeldedienst, PostgREST, Datenbank.
//   SSZ_PREFIX=<name> bash tests/real/serverschutz/stapel.sh <ordner>; set -a; . <ordner>/stapel.env; set +a; node --test tests/real/alteApps/grenze.mjs
// Schaltet die Prüfung vor jeder Anfrage im Stapel ein und am Ende wieder aus. Nie gegen etwas anderes als den eigenen Stapel.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { after, test } from 'node:test'

const { SSZ_REST: REST, SSZ_AUTH: AUTH, SSZ_PREFIX: N } = process.env
for (const u of [REST, AUTH]) if (!/^http:\/\/(127|172|192\.168|10)\.[\d.]+:\d+$/.test(u ?? '')) throw new Error('nur der lokale Stapel')
const psql = (q, rolle = 'postgres') => execFileSync('docker', ['exec', '-i', `${N}_db`, 'psql', '-U', rolle, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt'], { input: q, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim()
const fehler = (q) => { try { psql(q); return null } catch (e) { return String(e.stderr) } }
const warte = (ms) => new Promise((r) => setTimeout(r, ms))
/** Kopf der ausgelieferten App, der Sofortkorrektur (beide ohne Nummer) und dieser App. */
const ALT = 'supabase-js-web/2.45.0', NEU = 'kydon-schema/58'
const BELEG = 'Prüffall: Widerrufenes kommt von alten Geräten zurück'

async function konto() {
  const r = await (await fetch(`${AUTH}/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `${randomUUID()}@example.invalid`, password: randomUUID(), data: { display_name: 'P' } }) })).json()
  assert.ok(r.access_token, JSON.stringify(r))
  return { id: r.user.id, token: r.access_token }
}
async function ruf(k, methode, pfad, body, app = NEU, prefer = 'resolution=merge-duplicates,return=representation') {
  const r = await fetch(`${REST}${pfad}`, { method: methode, headers: { authorization: `Bearer ${k.token}`, 'content-type': 'application/json', prefer, 'x-client-info': app }, body: body === undefined ? undefined : JSON.stringify(body) })
  const t = await r.text()
  return { status: r.status, body: t ? JSON.parse(t) : null }
}
const dok = (k, a, document, app) => ruf(k, 'POST', '/athlete_documents?on_conflict=owner_id,athlete_id', { owner_id: k.id, athlete_id: a, schema_version: app === ALT ? 48 : 58, document }, app)
const checkin = (k, app) => ruf(k, 'POST', '/shared_checkins?on_conflict=owner_id,day', { owner_id: k.id, day: new Date().toISOString().slice(0, 10), energy: 3, updated_at: new Date().toISOString() }, app)
const wo = (t, k, a) => `/${t}?owner_id=eq.${k.id}&athlete_id=eq.${a}`
const grenze = (a, m) => psql(`select public.set_app_gate('${a}', ${m}, '${BELEG}')`)
const aus = () => { psql("select public.set_app_gate('documents', 0); select public.set_app_gate('health', 0)"); psql("alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config'", 'supabase_admin') }
after(aus)

test('1 eingespielt, nicht eingeschaltet: niemand wird abgewiesen, die Grenze lässt sich nicht heben', async () => {
  const k = await konto()
  assert.equal((await dok(k, 'a', { name: 'A' }, ALT)).status, 201)
  assert.equal((await checkin(k, ALT)).status, 201)
  assert.match(fehler(`select public.set_app_gate('documents', 58, '${BELEG}')`), /nicht eingeschaltet/)
})

test('2 eingeschaltet mit Grenze 0: weiter niemand; heben erst nach Auslieferung UND einer gemeldeten neuen App', async () => {
  psql("alter role authenticator set pgrst.db_pre_request = 'public.check_app_version'; notify pgrst, 'reload config'", 'supabase_admin')
  await warte(1500)
  const k = await konto()
  assert.equal((await dok(k, 'a', { name: 'A' }, ALT)).status, 201)
  assert.match(fehler(`select public.set_app_gate('documents', 58, '${BELEG}')`), /nicht als ausgeliefert/)
  psql('insert into public.app_releases (schema_version) values (58) on conflict do nothing')
  assert.match(fehler(`select public.set_app_gate('documents', 58, '${BELEG}')`), /Noch kein Gerät/)
  assert.equal((await dok(k, 'a', { name: 'A', neu: 1 }, NEU)).status, 200)
  assert.match(fehler("select public.set_app_gate('documents', 58)"), /Übergangsfrist/)
  assert.equal(fehler(`begin; select public.set_app_gate('documents', 58, '${BELEG}'); rollback`), null)
})

test('3 gesperrt: die alte App liest und schreibt nichts mehr, die neue alles; Löschen, Widerruf und Austritt bleiben frei', async () => {
  const k = await konto()
  await dok(k, 'a', { name: 'A' }, NEU); await dok(k, 'b', { name: 'B' }, NEU); await checkin(k, NEU)
  await ruf(k, 'POST', '/health_entries', { owner_id: k.id, athlete_id: 'a', entry_id: 'x', payload: 'v1.x', device_id: 'p' }, NEU)
  grenze('documents', 58); grenze('health', 58)
  for (const app of [ALT, 'kydon-schema/57', 'kydon-schema/x', '']) {
    const st = {
      dokumente: (await ruf(k, 'GET', '/athlete_documents', undefined, app)).status, reihen: (await ruf(k, 'GET', '/athlete_series', undefined, app)).status,
      gesundheit: (await ruf(k, 'GET', '/health_entries', undefined, app)).status, anlegen: (await dok(k, 'n', { name: 'N' }, app)).status,
      reihe: (await ruf(k, 'POST', '/athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { owner_id: k.id, athlete_id: 'a', kind: 'workout', entry_id: 'w', day: '2026-12-01', payload: { id: 'w' }, device_id: 'p' }, app)).status,
      eintrag: (await ruf(k, 'POST', '/health_entries', { owner_id: k.id, athlete_id: 'a', entry_id: 'y', payload: 'v1.y', device_id: 'p' }, app)).status,
      checkin: (await checkin(k, app)).status, checkinAendern: (await ruf(k, 'PATCH', `/shared_checkins?owner_id=eq.${k.id}`, { energy: 5 }, app)).status,
      aendern: (await ruf(k, 'PATCH', wo('athlete_documents', k, 'a'), { document: { name: 'X' } }, app)).status,
      beitritt: (await ruf(k, 'POST', '/rpc/accept_team_invite', { p_token: 'x' }, app)).status,
    }
    assert.deepEqual([...new Set(Object.values(st))], [426], `${app}: ${JSON.stringify(st)}`)
  }
  assert.equal((await ruf(k, 'GET', '/athlete_documents', undefined, NEU)).body.length, 2)
  assert.equal((await checkin(k, NEU)).status, 200)
  // Frei: Bestandsfrage, Konto, Einwilligung und Widerruf, Freigabe beenden, Zweitschrift löschen, Person als gelöscht vermerken, Team verlassen.
  assert.equal((await ruf(k, 'POST', '/rpc/my_pool_owner', {}, ALT)).status, 200)
  assert.equal((await ruf(k, 'GET', '/accounts', undefined, ALT)).status, 200)
  assert.equal((await ruf(k, 'GET', '/shared_checkins', undefined, ALT)).status, 200)
  assert.equal((await ruf(k, 'DELETE', `/shared_checkins?owner_id=eq.${k.id}`, undefined, ALT)).body.length, 1)
  assert.equal((await ruf(k, 'DELETE', `/health_entries?owner_id=eq.${k.id}`, undefined, ALT)).body.length, 1)
  assert.equal((await ruf(k, 'POST', '/rpc/withdraw_health', { p_athlete_id: null }, ALT)).body.status, 'ok')
  // Eine Bedingung der Function, keine Abweisung wegen der Fassung.
  assert.notEqual((await ruf(k, 'POST', '/rpc/leave_team', {}, ALT)).status, 426)
  // Wie die ausgelieferte App es schickt: ohne Rückgabe, denn Lesen ist gesperrt.
  assert.ok((await ruf(k, 'PATCH', wo('athlete_documents', k, 'b'), { deleted_at: new Date().toISOString(), device_id: 'alt' }, ALT, 'return=minimal')).status < 300)
  assert.equal(psql(`select count(*) from public.athlete_documents where owner_id='${k.id}' and deleted_at is null`), '1')
  assert.equal((await ruf(k, 'PATCH', wo('athlete_documents', k, 'b'), { deleted_at: null }, ALT)).status, 426, 'wiederbeleben')
})

test('4 Rückfall: Grenze 0 wirkt sofort, die alte App gleicht wieder ab', async () => {
  const k = await konto()
  assert.equal((await dok(k, 'a', { name: 'A' }, ALT)).status, 426)
  psql("select public.set_app_gate('documents', 0)")
  assert.equal((await dok(k, 'a', { name: 'A' }, ALT)).status, 201)
  assert.equal((await checkin(k, ALT)).status, 426, 'der andere Bereich bleibt für sich')
  aus(); await warte(1500)
  assert.equal((await checkin(k, ALT)).status, 201)
  assert.match(psql("select string_agg(area || min_schema, ',' order by id) from public.app_gate_log"), /documents58,health58,documents0/)
})

test('5 Zählung: ein täglicher Lauf löscht nach 60 Tagen, auch bei Konten, die nie wiederkommen', async () => {
  const k = await konto()
  psql(`insert into public.app_sessions (session_id, user_id, schema_version, last_seen) values
    ('${randomUUID()}', '${k.id}', 58, current_date - 61), ('${randomUUID()}', '${k.id}', 58, current_date - 60)`)
  const lauf = psql("select command from cron.job where jobname = 'app-sessions-purge-daily' and active and schedule ~ '^[0-9]+ [0-9]+ [*] [*] [*]$'")
  assert.notEqual(lauf, '', 'kein täglicher Löschlauf')
  psql(lauf)
  assert.equal(psql(`select count(*) from public.app_sessions where user_id='${k.id}'`), '1')
})

test('6 Bestandsantwort je Sitzung: gilt vom letzten Abgleich an, nicht vom Tag des Hebens', async () => {
  const chef = await konto(), k = await konto()
  psql(`insert into public.entitlements (user_id, product, source) values ('${chef.id}', 'coach_club', 'manual'); insert into public.teams (owner_id, name) values ('${chef.id}', 'T')`)
  const hinein = (x) => psql(`insert into public.team_members (team_id, user_id, role) select id, '${x.id}', 'coach' from public.teams where owner_id='${chef.id}'`)
  const pool = async (x, app) => { const r = await ruf(x, 'POST', '/rpc/my_pool_owner', {}, app); assert.equal(r.status, 200, JSON.stringify(r)); return r.body }
  psql("alter role authenticator set pgrst.db_pre_request = 'public.check_app_version'; notify pgrst, 'reload config'", 'supabase_admin'); await warte(1500)
  assert.equal(await pool(k, ALT), k.id)
  const team = await konto(); hinein(team)
  assert.equal(await pool(team, ALT), chef.id)
  hinein(k) // am anderen Gerät, vor dem Heben
  psql(`delete from public.team_members where user_id='${team.id}'`)
  grenze('documents', 58)
  for (let i = 0; i < 2; i++) assert.deepEqual([await pool(k, ALT), await pool(team, ALT)], [k.id, chef.id], 'gesperrt: wie beim letzten Abgleich')
  psql("select public.set_app_gate('documents', 0)")
  assert.deepEqual([await pool(k, ALT), await pool(team, ALT)], [k.id, chef.id], 'nach dem Rückfall ebenso')
  assert.deepEqual([await pool(k, NEU), await pool(team, NEU)], [chef.id, team.id], 'die neue App bekommt den wirklichen Bestand')
  assert.deepEqual([await pool(k, ALT), await pool(team, ALT)], [chef.id, team.id], 'danach gilt er auch für dieses Gerät')
  // Ohne Sperre ändert sich nichts: Ein Wechsel kommt beim nächsten Abgleich an.
  psql(`delete from public.team_members where user_id='${k.id}'`)
  assert.equal(await pool(k, ALT), k.id)
  // Der gelöschte Inhaber darf das Gerät nicht leeren.
  hinein(k); assert.equal(await pool(k, ALT), chef.id)
  grenze('documents', 58)
  psql(`delete from auth.users where id='${chef.id}'`, 'supabase_admin')
  assert.equal(await pool(k, ALT), chef.id)
  aus(); await warte(1500)
})

test('7 Sitzung ohne Vermerk: ältere arbeiten im Bestand vom Tag des Einspielens, jüngere im eigenen', async () => {
  const alt = await konto(), chef = randomUUID()
  psql(`insert into public.app_gate_pools (user_id, owner_id) values ('${alt.id}', '${chef}')`)
  psql("alter role authenticator set pgrst.db_pre_request = 'public.check_app_version'; notify pgrst, 'reload config'", 'supabase_admin'); await warte(1500)
  grenze('documents', 58)
  const pool = async () => (await ruf(alt, 'POST', '/rpc/my_pool_owner', {}, ALT)).body
  assert.equal(await pool(), chef)
  psql(`delete from public.app_session_pools where user_id='${alt.id}'; update public.app_gate_pools set noted_at = now() - interval '1 day' where user_id='${alt.id}'`)
  assert.equal(await pool(), alt.id)
  // Der Vermerk geht mit der Anmeldung, nicht nach einer Frist.
  psql(`insert into public.app_session_pools (session_id, user_id, owner_id) values ('${randomUUID()}', '${alt.id}', '${chef}')`)
  psql(`insert into public.app_session_pools (session_id, user_id, owner_id) select id, user_id, '${chef}' from auth.sessions where user_id='${alt.id}' on conflict (session_id) do nothing`)
  psql('select public.purge_app_sessions()')
  assert.equal(psql(`select count(*) from public.app_session_pools where user_id='${alt.id}'`), '1')
  aus(); await warte(1500)
})
