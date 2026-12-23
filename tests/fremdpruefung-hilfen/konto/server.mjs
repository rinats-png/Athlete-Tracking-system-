// server.mjs <arbeitsordner> [Muster]: Kontolöschung an jeder Abbruchstelle, direkt an der Funktion.
// Lokaler Stapel aus scripts/cloud/zahlung/aufbau.sh (cloud/b-zahlung-konto); nur 127.0.0.1. ZA = Ordner jenes Stands,
// SV = Bestandsfassung. Schreibt auf, was geschieht; keine Erwartungen.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(process.argv[2] + '/zugang.env', 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2)))
const SV = Number(process.env.SV ?? 40)
const API = env.API_URL, KEY = env.ANON_KEY, FAKE = 'http://127.0.0.1:12111'
if (new URL(API).hostname !== '127.0.0.1') throw new Error('nur 127.0.0.1')
const sql = (q) => execFileSync('docker', ['exec', '-i', 'supabase_db_projekt', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qAtX', '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: q }).trim()
const fake = async (b) => (await fetch(`${FAKE}/${b ? '_set' : '_log'}`, b ? { method: 'POST', body: JSON.stringify(b) } : undefined)).json()
const z = (l, w) => console.log(`  ${l.padEnd(62)} ${typeof w === 'string' ? w : JSON.stringify(w)}`)
async function konto(role = 'athlete') {
  const email = `z.${crypto.randomUUID().slice(0, 12)}@pruef.test`
  const r = await (await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'Pruef-12345678', data: { role, display_name: role } }) })).json()
  return { id: r.user.id, token: r.access_token, email, refresh: r.refresh_token }
}
const rest = async (k, m, p, b, pref) => { const r = await fetch(`${API}/rest/v1/${p}`, { method: m, headers: { apikey: KEY, authorization: `Bearer ${k.token}`, 'content-type': 'application/json', ...(pref ? { prefer: pref } : {}) }, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); return `${r.status} ${t.slice(0, 160)}` }
const doc = (k, id = 'a1') => rest(k, 'POST', 'athlete_documents', { owner_id: k.id, athlete_id: id, document: { id }, schema_version: SV }, 'return=minimal')
const reihe = (k, id = 'e1') => rest(k, 'POST', 'athlete_series', { owner_id: k.id, athlete_id: 'a1', kind: 'diary', entry_id: id, day: '2026-12-01', payload: { id }, device_id: 'g1' }, 'return=minimal')
async function weg(k, signal) { const t0 = Date.now(); try { const r = await fetch(`${API}/functions/v1/delete-account`, { method: 'POST', signal, headers: { apikey: KEY, origin: 'https://baseline-diagnostics.netlify.app', authorization: `Bearer ${k.token}` } }); return `${r.status} ${(await r.text()).replace(/"removed":\{[^}]*\}/, '"removed":…').slice(0, 160)} (${Date.now() - t0} ms)` } catch (e) { return `ABBRUCH ${e.name} (${Date.now() - t0} ms)` } }
const stand = (k) => sql(`select 'Anmeldekonto '||(select count(*) from auth.users where id='${k.id}')||', Dokumente '||(select count(*) from athlete_documents where owner_id='${k.id}')||', Reihen '||(select count(*) from athlete_series where owner_id='${k.id}')||', Konto '||(select count(*) from accounts where id='${k.id}')||', Freischaltung '||coalesce((select string_agg(status::text,',') from entitlements where user_id='${k.id}'),'—')`)
const abo = async (k, id, status = 'active', product = 'athlete_plus') => { await fake({ subs: { [id]: { id, object: 'subscription', status, customer: `cus_${k.id.slice(0, 6)}`, metadata: { user_id: k.id, product, app: 'kydon' }, items: { data: [{ id: 'si', price: { id: `price_${product}_y` } }] } } } }); sql(`insert into entitlements(user_id,product,status,stripe_subscription_id,stripe_customer_id,current_period_end) values('${k.id}','${product}','${['active','trialing','past_due'].includes(status) ? status : 'expired'}','${id}','cus_${k.id.slice(0, 6)}',now()+interval '1 year')`) }
const abos = async () => Object.values((await fake()).subs).map((s) => `${s.id}:${s.status}`).join(' ')
const NUR = process.argv[3]
const teil = async (t, f) => { if (NUR && !new RegExp(NUR).test(t)) return; console.log(`\n## ${t}`); await fake({ reset: true, fail: {} }); try { await f() } catch (e) { z('PRÜFLAUF BRACH AB', String(e.message).split('\n').slice(0, 3).join(' / ')) } }
const sperre = (tab, an, was = 'delete') => sql(an ? `create or replace function public.zz_sperre() returns trigger language plpgsql as $$ begin raise exception 'Prüfsperre'; end $$; create trigger zz_sperre before ${was} on ${tab} for each row execute function public.zz_sperre();` : `drop trigger if exists zz_sperre on ${tab}`)
/** Jede Spalte jeder Tabelle nach der Kennung oder Adresse absuchen. */
const spuren = (k) => sql(`create or replace function pg_temp.s(a text, b text) returns setof text language plpgsql as $$ declare t record; n bigint; begin for t in select table_schema s, table_name n from information_schema.tables where table_type='BASE TABLE' and table_schema in ('public','auth','storage') loop execute format('select count(*) from %I.%I x where x::text ilike %L or x::text ilike %L', t.s, t.n, '%'||a||'%', '%'||b||'%') into n; if n>0 then return next t.s||'.'||t.n||'='||n; end if; end loop; end $$; select coalesce(string_agg(s,', '),'keine') from pg_temp.s('${k.id}','${k.email}') s`)

await teil('Ohne Abo', async () => { const k = await konto(); z('Dokument / Reihe', [await doc(k), await reihe(k)]); z('löschen', await weg(k)); z('Stand', stand(k)); z('noch einmal', await weg(k)); z('Spuren', spuren(k))
  z('altes Token schreibt Dokument', await doc(k)); z('altes Token schreibt Reihe', await reihe(k)); z('altes Token liest', await rest(k, 'GET', 'athlete_documents?select=athlete_id')); z('Spuren danach', spuren(k))
  const r = await fetch(`${API}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: k.refresh }) }); z('Token erneuern', `${r.status} ${(await r.text()).slice(0, 120)}`) })
await teil('Zwei Fenster gleichzeitig (8-mal)', async () => { const out = {}; for (let i = 0; i < 8; i++) { const k = await konto(); await doc(k); const r = (await Promise.all([weg(k), weg(k)])).map((x) => x.replace(/ \(.*/, '')).sort().join(' + '); const s = stand(k); out[`${r} → ${s}`] = (out[`${r} → ${s}`] ?? 0) + 1 } for (const [a, b] of Object.entries(out)) z(`${b}×`, a) })
for (const st of ['active', 'trialing', 'past_due', 'unpaid', 'paused', 'incomplete', 'canceled']) await teil(`Abo ${st}`, async () => { const k = await konto(); await abo(k, `sub_${st}`, st); z('löschen', await weg(k)); z('Stand', stand(k)); z('Abos', await abos()) })
await teil('Zahlungsdienst antwortet 500, dann wieder da', async () => { const k = await konto(); await doc(k); await abo(k, 'sub_1'); await fake({ fail: { 'DELETE /v1/sub': 500, 'GET /v1/sub': 500 } }); z('löschen', await weg(k)); z('Stand', stand(k)); await fake({ fail: {} }); z('zweiter Versuch', await weg(k)); z('Stand', stand(k)); z('Abos', await abos()) })
await teil('Zwei Abos, das zweite scheitert', async () => { const k = await konto('coach'); await doc(k); await abo(k, 'sub_a'); await abo(k, 'sub_b', 'active', 'coach_start'); await fake({ fail: { 'DELETE /v1/subscriptions/sub_b': 500 } }); z('löschen', await weg(k)); z('Stand', stand(k)); z('Abos', await abos()) })
await teil('Abo beendet, dann scheitern die Daten', async () => { const k = await konto(); await doc(k); await abo(k, 'sub_1'); sperre('public.athlete_documents', true); try { z('löschen', await weg(k)); z('Stand', stand(k)); z('Abos', await abos()) } finally { sperre('public.athlete_documents', false) } z('zweiter Versuch', await weg(k)); z('Stand', stand(k)) })
await teil('Anmeldekonto lässt sich nicht löschen (halb)', async () => { const k = await konto(); await doc(k); await reihe(k); sperre('auth.users', true); try { z('löschen', await weg(k)); z('Stand', stand(k)); z('zweites Gerät schreibt', [await doc(k), await reihe(k)]); z('Stand', stand(k)); z('Rolle / Pool', await rest(k, 'POST', 'rpc/my_pool_owner', {})) } finally { sperre('auth.users', false) } z('zweiter Versuch', await weg(k)); z('Stand', stand(k)); z('Spuren', spuren(k)) })
await teil('Aufrufer bricht nach 150 ms ab, Löschen dauert 1,5 s', async () => { const k = await konto(); await doc(k); sql(`create or replace function public.zz_langsam() returns trigger language plpgsql as $$ begin perform pg_sleep(1.5); return old; end $$; create trigger zz_langsam before delete on public.athlete_documents for each row execute function public.zz_langsam()`); try { z('löschen', await weg(k, AbortSignal.timeout(700))); await new Promise((r) => setTimeout(r, 4000)); z('Stand 4 s später', stand(k)) } finally { sql('drop trigger zz_langsam on public.athlete_documents') } })
await teil('Zahlungsdienst gar nicht erreichbar (Verbindung abgewiesen)', async () => { const k = await konto(); await doc(k); await abo(k, 'sub_1'); execFileSync('pkill', ['-f', 'zahlung/anbieter.mjs']); z('löschen', await weg(k)); z('Stand', stand(k)); globalThis.k9 = k })

{ const { spawn } = await import('node:child_process'); spawn('node', [process.env.ZA + '/scripts/cloud/zahlung/anbieter.mjs'], { detached: true, stdio: 'ignore' }).unref(); await new Promise((r) => setTimeout(r, 1000)) }
await teil('Trainer mit eigener Testdefinition, zu der ein fremder Athlet Ergebnisse hat', async () => {
  const t = await konto('coach'), a = await konto()
  z('darf ein Trainer das selbst anlegen?', await rest(t, 'POST', 'test_definitions', { slug: 'zz', category: 'endurance', dimension: 'endurance', primary_metric: 'distance_m', primary_unit: 'm', owner_coach_id: t.id, is_system: false }))
  z('Dokument', await doc(t))
  const d = sql(`with c as (select category,dimension,primary_metric,primary_unit from test_definitions limit 1) insert into test_definitions(slug,category,dimension,primary_metric,primary_unit,owner_coach_id,is_system) select 'zz-'||substr('${t.id}',1,8),category,dimension,primary_metric,primary_unit,'${t.id}',false from c returning id`)
  const at = sql(`insert into athletes(user_id,created_by,first_name,last_name) values('${a.id}','${a.id}','A','B') on conflict do nothing returning id`) || sql(`select id from athletes where user_id='${a.id}'`)
  sql(`insert into test_results(athlete_id,test_definition_id,created_by) values('${at}','${d}','${a.id}')`)
  z('löschen', await weg(t)); z('Stand', stand(t)) })
await teil('Teaminhaber löscht, Mitglied bleibt', async () => {
  const t = await konto('coach'), m = await konto('coach')
  sql(`insert into entitlements(user_id,product,status,current_period_end) values('${t.id}','coach_team','active',now()+interval '1 year')`)
  await doc(t, 'team-athlet')
  sql(`with x as (insert into teams(owner_id,name) values('${t.id}','T') returning id) insert into team_members(team_id,user_id,role) select id,'${m.id}','coach' from x`)
  z('Bestand des Mitglieds vorher', (await rest(m, 'POST', 'rpc/my_pool_owner', {})) + ` Inhaber ${t.id.slice(0, 6)}`); z('Mitglied sieht', await rest(m, 'GET', 'athlete_documents?select=athlete_id'))
  z('Inhaber löscht', await weg(t)); z('Bestand des Mitglieds danach', (await rest(m, 'POST', 'rpc/my_pool_owner', {})) + ` ich ${m.id.slice(0, 6)}`); z('Mitglied sieht', await rest(m, 'GET', 'athlete_documents?select=athlete_id')); z('Inhaber', stand(t)); z('Spuren Inhaber', spuren(t))
  z('Mitglied schreibt in den Bestand des Inhabers', await rest(m, 'POST', 'athlete_documents', { owner_id: t.id, athlete_id: 'x', document: {}, schema_version: SV })) })
await teil('Halb gelöschter Teaminhaber: das Mitglied gleicht ab', async () => {
  const t = await konto('coach'), m = await konto('coach')
  sql(`insert into entitlements(user_id,product,status,current_period_end) values('${t.id}','coach_team','active',now()+interval '1 year')`); await doc(t, 'team-athlet')
  sql(`with x as (insert into teams(owner_id,name) values('${t.id}','T') returning id) insert into team_members(team_id,user_id,role) select id,'${m.id}','coach' from x`)
  sperre('auth.users', true); try { z('Inhaber löscht', await weg(t)); z('Mitglied arbeitet im Bestand', (await rest(m, 'POST', 'rpc/my_pool_owner', {})) + ` Inhaber ${t.id.slice(0, 6)}`); z('Mitglied schreibt dorthin', await rest(m, 'POST', 'athlete_documents', { owner_id: t.id, athlete_id: 'team-athlet', document: {}, schema_version: SV }, 'return=minimal')); z('Stand', stand(t)) } finally { sperre('auth.users', false) }
  z('zweiter Versuch', await weg(t)); z('Stand', stand(t)) })
