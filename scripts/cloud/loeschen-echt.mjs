// loeschen-echt.mjs <zugang.env>: Kontolöschung am lokalen Stapel mit Edge Runtime, nur 127.0.0.1. Aufbau wie für
// `scripts/fremdpruefung/kasse-echt.mjs` (Zweig cloud/abnahme-abgleich); dessen Anbieter muss Kassen auch ohne Kunden auflisten.
import { execFileSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2)))
const API = env.API_URL, KEY = env.ANON_KEY, FAKE = 'http://127.0.0.1:12111'
if (new URL(API).hostname !== '127.0.0.1') throw new Error('nur 127.0.0.1')
const sql = (q) => execFileSync('docker', ['exec', '-i', 'supabase_db_projekt', 'psql', '-U', 'postgres', '-qAtX', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8' }).trim()
const set = async (b) => { await fetch(`${FAKE}/_set`, { method: 'POST', body: JSON.stringify(b) }) }
const stand = async () => (await fetch(`${FAKE}/_log`)).json()
async function konto() {
  const r = await (await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email: `k.${crypto.randomUUID().slice(0, 12)}@pruef.test`, password: 'Pruef-12345678', data: { role: 'athlete', display_name: 'P' } }) })).json()
  if (!r.user) throw new Error(JSON.stringify(r)); return { id: r.user.id, token: r.access_token }
}
const fn = async (name, k, body) => { const r = await fetch(`${API}/functions/v1/${name}`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json', authorization: `Bearer ${k.token}` }, body: body && JSON.stringify(body) }); const b = await r.json().catch(() => ({})); return { s: r.status, e: b.error ?? null, url: b.url } }
const hook = async (type, object) => { const raw = JSON.stringify({ type, data: { object } }), t = Math.floor(Date.now() / 1000); const r = await fetch(`${API}/functions/v1/stripe-webhook`, { method: 'POST', headers: { 'Stripe-Signature': `t=${t},v1=${createHmac('sha256', 'whsec_nachgestellt').update(`${t}.${raw}`).digest('hex')}` }, body: raw }); return r.status }
const zeilen = (k) => sqlZeilen(k).replaceAll(`-${k.id.slice(0, 8)}`, '')
const sqlZeilen = (k) => sql(`select coalesce(string_agg(product||':'||status||':'||coalesce(stripe_subscription_id,'-')||':'||coalesce(scheduled_product::text,'-'),' ' order by product),'keine') from entitlements where user_id='${k.id}'`)
const now = () => Math.floor(Date.now() / 1000)
const abo = (kurz, k, customer, status = 'active', product = 'athlete_plus', id = `${kurz}-${k.id.slice(0, 8)}`) => ({ id, status, customer, start_date: now(), metadata: { user_id: k.id, product, app: 'kydon' }, schedule: null, items: { data: [{ id: `si_${id}`, current_period_start: now() - 9, current_period_end: now() + 86400 * 300, price: { id: `price_${product}_y`, recurring: { interval: 'year' } } }] } })
const upd = async (s) => { await set({ subs: { [s.id]: s } }); return hook('customer.subscription.updated', s) }
const subsVon = (...l) => set({ subs: Object.fromEntries(l.map((x) => [x.id, x])) })
const status = async (kurz, k) => (await stand()).subs[`${kurz}-${k.id.slice(0, 8)}`]?.status
const plus = { plan: 'plus', interval: 'yearly' }
const offen = async () => Object.values((await stand()).sessions).filter((s) => s.status === 'open').length
let bad = 0
const pruef = (name, ist, soll) => { const ok = JSON.stringify(ist) === JSON.stringify(soll); if (!ok) bad++; console.log(ok ? 'ja  ' : 'NEIN', name, JSON.stringify(ist), ok ? '' : `erwartet ${JSON.stringify(soll)}`) }
const kunde = (k, ...ids) => set({ reset: true, customers: Object.fromEntries(ids.map((id) => [id, { id, user: k.id }])) })
const n = (t, c, id) => sql(`select count(*) from ${t} where ${c}='${id}'`)
const leben = (id) => sql(`select count(*) from auth.users where id='${id}'`)
const sess = (id, status, user, extra = {}) => ({ [id]: { id, status, created: now(), customer: null, metadata: { user_id: user, product: 'athlete_plus' }, ...extra } })
let k = await konto(), m = await konto(), f = await konto(), r
sql(`insert into calendar_feeds(user_id,token_hash,ics) values ('${k.id}',encode(sha256(random()::text::bytea),'hex'),'BEGIN:VCALENDAR'); insert into push_due(user_id,due_at) values ('${k.id}',now())`)
sql(`insert into teams(owner_id,name) values ('${k.id}','T'); insert into team_members(team_id,user_id,role) select id,'${k.id}','owner' from teams where owner_id='${k.id}' on conflict do nothing; insert into team_members(team_id,user_id,role) select id,'${m.id}','coach' from teams where owner_id='${k.id}'`)
await set({ reset: true, sessions: { ...sess('cs_o', 'open', k.id), ...sess('cs_f', 'open', f.id), ...sess('cs_c', 'complete', k.id, { subscription: `neu-${k.id.slice(0, 8)}` }) }, subs: Object.fromEntries([abo('neu', k, null), abo('fremd', f, null)].map((x) => [x.id, x])) })
r = await fn('delete-account', k); pruef('L1 Team mit Mitglied: nein, alles steht', [r.s, r.e, leben(k.id), n('calendar_feeds', 'user_id', k.id), await status('neu', k)], [409, 'team_has_members', '1', '1', 'active'])
sql(`delete from team_members where user_id='${m.id}'`)
pruef('L2 kein Löschvermerk nach dem Nein (INT-3)', sql(`select count(*) from security_events where event='account_deleted' and detail->>'account'=encode(sha256('${k.id}'::bytea),'hex')`), '0')
await set({ fail: { 'GET /v1/checkout/sessions': 500 } }); r = await fn('delete-account', k); pruef('L3 Kassen nicht lesbar: nichts gelöscht', [r.s, r.e, leben(k.id), n('push_due', 'user_id', k.id)], [502, 'billing_cancel_failed', '1', '1'])
await set({ fail: { nichts: 1 } }); r = await fn('delete-account', k); const st = await stand()
pruef('L4 gelöscht, Kasse zu, bezahltes Abo endet, Fremdes bleibt', [r.s, leben(k.id), st.sessions.cs_o.status, st.sessions.cs_f.status, await status('neu', k), await status('fremd', f)], [200, '0', 'expired', 'open', 'canceled', 'active'])
pruef('L5 keine wirkenden Reste', ['calendar_feeds', 'push_due'].map((t) => n(t, 'user_id', k.id)).concat(n('teams', 'owner_id', k.id)), ['0', '0', '0'])
// Halber Abbruch: das Anmeldekonto lässt sich nicht entfernen, die Daten sind weg.
k = await konto(); await set({ reset: true }); sql(`insert into calendar_feeds(user_id,token_hash,ics) values ('${k.id}',encode(sha256(random()::text::bytea),'hex'),'BEGIN:VCALENDAR'); insert into push_due(user_id,due_at) values ('${k.id}',now())`)
const admin = (q) => execFileSync('docker', ['exec', '-i', 'supabase_db_projekt', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qAtX', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8' }).trim()
admin(`create or replace function public.pruef_halt() returns trigger language plpgsql as $$ begin if old.id='${k.id}' then raise exception 'halt'; end if; return old; end $$; grant execute on function public.pruef_halt to public; create trigger pruef_halt before delete on auth.users for each row execute function public.pruef_halt()`)
r = await fn('delete-account', k); pruef('L6 halber Abbruch: gesagt, Vermerk am Konto, nichts wirkt weiter', [r.s, r.e, leben(k.id), sql(`select raw_app_meta_data->>'data_deleted' from auth.users where id='${k.id}'`), n('calendar_feeds', 'user_id', k.id), n('push_due', 'user_id', k.id)], [500, 'auth_delete_failed', '1', 'true', '0', '0'])
admin('drop trigger pruef_halt on auth.users; drop function public.pruef_halt()')
r = await fn('delete-account', k); pruef('L7 zweiter Anlauf', [r.s, leben(k.id)], [200, '0'])
k = await konto(); const zwei = await Promise.all([fn('delete-account', k), fn('delete-account', k)]); pruef('L8 zwei Fenster zugleich', [leben(k.id), zwei.some((x) => x.s === 200)], ['0', true]); console.log('     Antworten', zwei.map((x) => x.s + (x.e ?? '')).join(' '))
console.log(`${bad} nicht erfüllt`)
