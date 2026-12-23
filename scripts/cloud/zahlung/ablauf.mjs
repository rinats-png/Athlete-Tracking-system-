// ablauf.mjs <arbeitsordner> – spielt Kauf, Webhook, Verwalten, Wechsel und Löschen gegen den lokalen
// Stapel durch und schreibt auf, was wirklich geschieht. Keine Erwartungen: derselbe Lauf gegen zwei
// Stände zeigt den Unterschied. Nur 127.0.0.1.
import { execFileSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'

const werk = process.argv[2]
const env = Object.fromEntries(readFileSync(`${werk}/zugang.env`, 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2)))
const API = env.API_URL, KEY = env.ANON_KEY, APP = 'https://baseline-diagnostics.netlify.app', FAKE = 'http://127.0.0.1:12111'
if (new URL(API).hostname !== '127.0.0.1') throw new Error('nur 127.0.0.1')

const sql = (q) => execFileSync('docker', ['exec', '-i', 'supabase_db_projekt', 'psql', '-U', 'postgres', '-qAtX', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8' }).trim()
const anbieter = async (body) => (await fetch(`${FAKE}/${body ? '_set' : '_log'}`, body ? { method: 'POST', body: JSON.stringify(body) } : undefined)).json()
const aufrufe = async () => (await anbieter()).log.map((l) => `${l.m} ${l.path.replace('/v1/', '')}`)

async function konto(role = 'athlete') {
  const res = await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email: `z.${crypto.randomUUID().slice(0, 12)}@pruef.test`, password: 'Pruef-12345678', data: { role, display_name: role } }) })
  const b = await res.json()
  return { id: b.user.id, token: b.access_token }
}
async function fn(name, k, body) {
  const res = await fetch(`${API}/functions/v1/${name}`, { method: 'POST', headers: { apikey: KEY, origin: APP, 'content-type': 'application/json', authorization: `Bearer ${k.token}` }, body: body ? JSON.stringify(body) : undefined })
  const t = await res.text()
  return `${res.status} ${t.replace(/"removed":\{[^}]*\}/, '"removed":…')}`
}
async function hook(type, object, { secret = 'whsec_nachgestellt', alter = 0 } = {}) {
  const raw = JSON.stringify({ type, data: { object } }), t = Math.floor(Date.now() / 1000) - alter
  const res = await fetch(`${API}/functions/v1/stripe-webhook`, { method: 'POST', headers: { 'Stripe-Signature': `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}` }, body: raw })
  return `${res.status} ${await res.text()}`
}
const zeilen = (k) => sql(`select coalesce(string_agg(product||':'||status||coalesce(' sub='||stripe_subscription_id,'')||coalesce(' vorgemerkt='||scheduled_product,''), ' | ' order by product),'—') from public.entitlements where user_id='${k.id}'`)
const jetzt = () => Math.floor(Date.now() / 1000)
const abo = (id, k, product, mehr = {}) => ({ id, object: 'subscription', status: 'active', customer: `cus_${id}`, start_date: jetzt() - 100, metadata: { user_id: k.id, product }, schedule: null,
  items: { data: [{ id: `si_${id}`, current_period_start: jetzt() - 100, current_period_end: jetzt() + 86400 * 300, price: { id: `price_${product}_y`, recurring: { interval: 'year' } } }] }, ...mehr })
const kasse = (id, k, product, mehr = {}) => ({ mode: 'subscription', subscription: id, customer: `cus_${id}`, payment_status: 'paid', metadata: { user_id: k.id, product, interval: 'yearly' }, ...mehr })
async function kauf(k, id, product) { await anbieter({ subs: { [id]: abo(id, k, product) } }); await hook('checkout.session.completed', kasse(id, k, product)); await hook('customer.subscription.updated', abo(id, k, product)) }
const z = (label, wert) => console.log(`  ${label.padEnd(58)} ${wert}`)
const teil = async (titel, f) => { await anbieter({ reset: true, fail: {} }); console.log(`\n## ${titel}`); try { await f() } catch (e) { z('ABBRUCH DES PRÜFLAUFS', e.message.split('\n')[0]) } }

await teil('Kauf beginnen', async () => {
  const k = await konto()
  z('Kasse Plus jährlich', await fn('create-checkout', k, { plan: 'plus', interval: 'yearly' }))
  z('Rücksprung', JSON.stringify((await anbieter()).log.map((l) => [l.fields.success_url, l.fields.cancel_url])[0]))
  z('Stufe ohne hinterlegten Preis (Elite)', await fn('create-checkout', k, { plan: 'elite', interval: 'yearly' }))
  z('unsinnige Stufe', await fn('create-checkout', k, { plan: 'gratis', interval: 'yearly' }))
  z('Freischaltung nach angelegter/abgebrochener Kasse', zeilen(k))
  await anbieter({ fail: { 'POST /v1/checkout': 500 } })
  z('Anbieter gestört', await fn('create-checkout', k, { plan: 'plus', interval: 'yearly' }))
})

await teil('Webhook: Kauf, doppelt, verspätet, falsch', async () => {
  const k = await konto(), id = `sub_a_${k.id.slice(0, 8)}`
  await anbieter({ subs: { [id]: abo(id, k, 'athlete_plus') } })
  z('falsches Geheimnis', await hook('checkout.session.completed', kasse(id, k, 'athlete_plus'), { secret: 'falsch' }))
  z('Unterschrift 10 Minuten alt', await hook('checkout.session.completed', kasse(id, k, 'athlete_plus'), { alter: 600 }))
  z('  Freischaltung', zeilen(k))
  z('Kasse abgeschlossen', await hook('checkout.session.completed', kasse(id, k, 'athlete_plus'))); z('  Freischaltung', zeilen(k))
  z('dasselbe noch einmal', await hook('checkout.session.completed', kasse(id, k, 'athlete_plus'))); z('  Freischaltung', zeilen(k))
  z('zweite Kasse, gleiche Stufe (Doppelklick, zweites Gerät)', await fn('create-checkout', k, { plan: 'plus', interval: 'yearly' }))
  z('zweite Kasse, andere Stufe derselben Familie', await fn('create-checkout', k, { plan: 'pro', interval: 'yearly' }))
  const weg = abo(id, k, 'athlete_plus', { status: 'canceled' })
  await anbieter({ subs: { [id]: weg } })
  z('Kündigung wirksam (deleted)', await hook('customer.subscription.deleted', weg)); z('  Freischaltung', zeilen(k))
  z('verspätetes «updated: active» (älter)', await hook('customer.subscription.updated', abo(id, k, 'athlete_plus'))); z('  Freischaltung', zeilen(k))
  z('verspätetes «Kasse abgeschlossen»', await hook('checkout.session.completed', kasse(id, k, 'athlete_plus'))); z('  Freischaltung', zeilen(k))
  const s = await konto()
  z('Einmalkauf, noch unbezahlt', await hook('checkout.session.completed', { mode: 'payment', payment_status: 'unpaid', customer: 'cus_t', metadata: { user_id: s.id, product: 'athlete_termin', interval: 'once' } })); z('  Freischaltung', zeilen(s))
  z('Einmalkauf, verzögert bezahlt (async_payment_succeeded)', await hook('checkout.session.async_payment_succeeded', { mode: 'payment', payment_status: 'paid', customer: 'cus_t', metadata: { user_id: s.id, product: 'athlete_termin', interval: 'once' } })); z('  Freischaltung', zeilen(s))
  const u = await konto(), uid = `sub_u_${u.id.slice(0, 8)}`
  await anbieter({ subs: { [uid]: abo(uid, u, 'athlete_plus', { status: 'incomplete' }) } })
  z('Abo-Kasse, Lastschrift noch offen', await hook('checkout.session.completed', kasse(uid, u, 'athlete_plus', { payment_status: 'unpaid' }))); z('  Freischaltung', zeilen(u))
})

await teil('Verwalten, Kündigung zum Periodenende, Zahlungsausfall', async () => {
  const k = await konto(), id = `sub_v_${k.id.slice(0, 8)}`
  z('Portal ohne Kauf', await fn('billing-portal', k))
  await kauf(k, id, 'athlete_plus')
  z('Portal mit Kauf', await fn('billing-portal', k))
  const ende = abo(id, k, 'athlete_plus', { cancel_at_period_end: true }); await anbieter({ subs: { [id]: ende } })
  z('Kündigung vorgemerkt', await hook('customer.subscription.updated', ende)); z('  Freischaltung', zeilen(k))
  const offen = abo(id, k, 'athlete_plus', { status: 'past_due' }); await anbieter({ subs: { [id]: offen } })
  z('Zahlung fehlgeschlagen (past_due)', await hook('customer.subscription.updated', offen)); z('  Freischaltung', zeilen(k))
  z('Portal im Zahlungsverzug', await fn('billing-portal', k))
})

await teil('Tarif wechseln', async () => {
  const k = await konto('coach'), id = `sub_w_${k.id.slice(0, 8)}`
  z('ohne Abo', await fn('change-plan', k, { action: 'preview', plan: 'coach_team' }))
  await kauf(k, id, 'coach_team')
  z('Vorschau hoch', await fn('change-plan', k, { action: 'preview', plan: 'coach_pro' }))
  await anbieter({ fail: { [`POST /v1/subscriptions/${id}`]: 402 } })
  z('hoch, Karte abgelehnt', await fn('change-plan', k, { action: 'apply', plan: 'coach_pro' })); z('  Freischaltung', zeilen(k))
  await anbieter({ fail: {} })
  z('hoch', await fn('change-plan', k, { action: 'apply', plan: 'coach_pro' })); z('  Freischaltung', zeilen(k))
  z('runter (zum Periodenende)', await fn('change-plan', k, { action: 'apply', plan: 'coach_start' })); z('  Freischaltung', zeilen(k))
  z('Vormerkung zurücknehmen', await fn('change-plan', k, { action: 'cancel' })); z('  Freischaltung', zeilen(k))
  const a = await konto(), aid = `sub_x_${a.id.slice(0, 8)}`; await kauf(a, aid, 'athlete_plus')
  z('Athlet Plus → Pro', await fn('change-plan', a, { action: 'preview', plan: 'pro' }))
})

await teil('Konto löschen mit laufendem Abo', async () => {
  const k = await konto(), id = `sub_l_${k.id.slice(0, 8)}`; await kauf(k, id, 'athlete_plus')
  await anbieter({ reset: true, subs: { [id]: abo(id, k, 'athlete_plus') }, fail: { 'DELETE /v1/subscriptions': 500 } })
  z('Anbieter verweigert das Beenden', await fn('delete-account', k))
  z('  Konto noch da / Abo beim Anbieter', `${sql(`select count(*) from auth.users where id='${k.id}'`)} / ${(await anbieter()).subs[id]?.status}; Aufrufe: ${(await aufrufe()).join(', ') || 'keine'}`)
  await anbieter({ reset: true, subs: { [id]: abo(id, k, 'athlete_plus') }, fail: {} })
  if (sql(`select count(*) from auth.users where id='${k.id}'`) === '1') z('Löschen mit erreichbarem Anbieter', await fn('delete-account', k))
  z('  Konto / Abo beim Anbieter', `${sql(`select count(*) from auth.users where id='${k.id}'`)} / ${(await anbieter()).subs[id]?.status}; Aufrufe: ${(await aufrufe()).join(', ') || 'keine'}`)
  z('  spätes «subscription.deleted» nach der Löschung', await hook('customer.subscription.deleted', abo(id, k, 'athlete_plus', { status: 'canceled' })))
  z('  spätes «subscription.updated» nach der Löschung', await hook('customer.subscription.updated', abo(id, k, 'athlete_plus', { status: 'canceled' })))
})

await teil('Löschen: Trainer und Athlet, Team', async () => {
  const c = await konto('coach'), a = await konto(), m = await konto('coach')
  sql(`insert into public.profiles(id, display_name, is_coach) values ('${c.id}','t',true),('${a.id}','a',false),('${m.id}','m',true) on conflict (id) do nothing`)
  const eigen = sql(`insert into public.athletes(user_id, created_by, first_name) values ('${a.id}','${a.id}','Mit Konto') on conflict (user_id) do update set first_name='Mit Konto' returning id`)
  const klient = sql(`insert into public.athletes(user_id, created_by, first_name) values (null,'${c.id}','Ohne Konto') returning id`)
  sql(`insert into public.coach_athlete_links(coach_id, athlete_id, status, can_edit) values ('${c.id}','${eigen}','active',true),('${c.id}','${klient}','active',true) on conflict (coach_id, athlete_id) do update set status='active', can_edit=true`)
  const team = sql(`insert into public.teams(owner_id, name) values ('${c.id}','T') returning id`)
  sql(`insert into public.team_members(team_id, user_id, role) values ('${team}','${m.id}','coach')`)
  sql(`insert into public.athlete_documents(owner_id, athlete_id, schema_version, document) values ('${c.id}','x',1,'{}'),('${a.id}','y',1,'{}'),('${m.id}','z',1,'{}')`)
  const stand = () => sql(`select 'Konten '||(select count(*) from auth.users where id in ('${c.id}','${a.id}','${m.id}'))||', Athlet mit Konto '||(select count(*) from public.athletes where id='${eigen}')||', Klient ohne Konto '||(select count(*) from public.athletes where id='${klient}')||', Verknüpfungen '||(select count(*) from public.coach_athlete_links where coach_id='${c.id}')||', Team '||(select count(*) from public.teams where id='${team}')||'/Mitglieder '||(select count(*) from public.team_members where team_id='${team}')||', Dokumente Inhaber/Athlet/Mitglied '||(select count(*) from public.athlete_documents where owner_id='${c.id}')||'/'||(select count(*) from public.athlete_documents where owner_id='${a.id}')||'/'||(select count(*) from public.athlete_documents where owner_id='${m.id}')`)
  z('vorher', stand())
  const n = await konto('coach')
  sql(`insert into public.team_members(team_id, user_id, role) values ('${team}','${n.id}','coach')`)
  z('Team-Mitglied (nicht Inhaber) löscht', await fn('delete-account', n)); z('  danach', stand())
  z('Trainer (Team-Inhaber) löscht', await fn('delete-account', c)); z('  danach', stand())
  z('Athlet löscht', await fn('delete-account', a)); z('  danach', stand())
})

await teil('Zweites Löschen, Abbruch mitten im Löschen', async () => {
  const k = await konto()
  z('erstes Löschen', await fn('delete-account', k))
  z('zweites Löschen mit demselben Token', await fn('delete-account', k))
  z('  Schreiben mit dem alten Token danach', String((await fetch(`${API}/rest/v1/athlete_documents`, { method: 'POST', headers: { apikey: KEY, authorization: `Bearer ${k.token}`, 'content-type': 'application/json' }, body: JSON.stringify({ owner_id: k.id, athlete_id: 'q', schema_version: 1, document: {} }) })).status))
  // Der Anmeldeeintrag lässt sich nicht löschen (Sperre nur für diesen Prüffall).
  const h = await konto()
  sql(`insert into public.athlete_documents(owner_id, athlete_id, schema_version, document) values ('${h.id}','h',1,'{}')`)
  sql(`create or replace function public.pruef_sperre() returns trigger language plpgsql as $$ begin if old.id='${h.id}' then raise exception 'Prüfsperre'; end if; return old; end $$; create trigger pruef_sperre before delete on auth.users for each row execute function public.pruef_sperre()`)
  z('Anmeldeeintrag scheitert', await fn('delete-account', h))
  z('  Konto / Dokumente', `${sql(`select count(*) from auth.users where id='${h.id}'`)} / ${sql(`select count(*) from public.athlete_documents where owner_id='${h.id}'`)}`)
  z('  Schreiben danach (automatischer Abgleich möglich?)', String((await fetch(`${API}/rest/v1/athlete_documents`, { method: 'POST', headers: { apikey: KEY, authorization: `Bearer ${h.token}`, 'content-type': 'application/json' }, body: JSON.stringify({ owner_id: h.id, athlete_id: 'neu', schema_version: 1, document: {} }) })).status))
  sql('drop trigger pruef_sperre on auth.users; drop function public.pruef_sperre()')
  z('zweiter Anlauf', await fn('delete-account', h))
  z('  Konto / Dokumente', `${sql(`select count(*) from auth.users where id='${h.id}'`)} / ${sql(`select count(*) from public.athlete_documents where owner_id='${h.id}'`)}`)
})
