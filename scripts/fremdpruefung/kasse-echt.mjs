// kasse-echt.mjs <zugang.env> – prüft die Kasse (`97fee6d5`) am lokalen Stapel, nur 127.0.0.1.
// Vorher: `scripts/cloud/zahlung/aufbau.sh 97fee6d5 <ordner>` von `ccae8b3d`; danach dessen Anbieter durch
// `kasse-anbieter.mjs` ersetzen (gleicher Port), denn jener kennt weder Kunden noch offene Kassen.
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
let k = await konto(); await set({ reset: true })
let r = await fn('create-checkout', k, plus); pruef('A1 erste Kasse', [r.s, await offen()], [200, 1])
r = await fn('create-checkout', k, plus); pruef('A2 zweite schliesst die erste', [r.s, await offen()], [200, 1])
let all = await Promise.all([1, 2, 3, 4].map(() => fn('create-checkout', k, plus))); pruef('A3 vier zugleich: höchstens eine offen, mind. eine Adresse', [await offen(), all.some((x) => x.s === 200)], [1, true]); console.log('     Antworten', all.map((x) => x.s + (x.e ?? '')).join(' '))
await set({ fail: { 'POST /v1/checkout/sessions/cs': 429 } }); r = await fn('create-checkout', k, plus); pruef('A4 M1 alte nicht schliessbar', [r.s, r.url ?? null], [409, null])
await set({ fail: { nichts: 1 } })
k = await konto(); await kunde(k, 'cus_a'); await subsVon(abo('a', k, 'cus_a'), abo('b', k, 'cus_a'))
await hook('customer.subscription.updated', abo('a', k, 'cus_a')); await hook('customer.subscription.updated', abo('b', k, 'cus_a'))
pruef('B1 zwei Abos, erstes eingetragen', zeilen(k), 'athlete_plus:active:a:-')
let s = await upd(abo('a', k, 'cus_a', 'canceled')); pruef('B2 M2 erstes endet', [s, zeilen(k)], [200, 'athlete_plus:active:b:-'])
pruef('B3 Vermerk zweites Abo', sql(`select count(*) from security_events where event='billing_duplicate_subscription' and detail->>'customers' like '%cus_a%'`) !== '0', true)
for (const st of ['unpaid', 'paused']) { k = await konto(); await kunde(k, 'cus_a'); await subsVon(abo('a', k, 'cus_a'), abo('b', k, 'cus_a')); await hook('customer.subscription.updated', abo('a', k, 'cus_a')); s = await upd(abo('a', k, 'cus_a', st)); pruef(`K1 ${st}, zweites bezahlt`, zeilen(k), 'athlete_plus:active:b:-'); await upd(abo('b', k, 'cus_a')); console.log('     nach dem nächsten Ereignis des zweiten', zeilen(k)) }
k = await konto(); await kunde(k, 'cus_1', 'cus_2'); await subsVon(abo('a', k, 'cus_1'), abo('b', k, 'cus_2')); await hook('customer.subscription.updated', abo('a', k, 'cus_1')); await hook('customer.subscription.updated', abo('b', k, 'cus_2')); await upd(abo('a', k, 'cus_1', 'canceled')); pruef('K2 zweites Abo am zweiten Kunden', zeilen(k), 'athlete_plus:active:b:-')
k = await konto(); await kunde(k, 'cus_a'); await subsVon(abo('a', k, 'cus_a', 'active', 'athlete_pro'), abo('b', k, 'cus_a', 'active', 'athlete_pro')); await hook('customer.subscription.updated', abo('a', k, 'cus_a', 'active', 'athlete_pro')); sql(`update entitlements set scheduled_product='athlete_plus', scheduled_at=now() where user_id='${k.id}'`); await upd(abo('a', k, 'cus_a', 'canceled', 'athlete_pro')); pruef('K3 Vormerkung des beendeten Abos', zeilen(k), 'athlete_pro:active:b:-')
k = await konto(); await kunde(k, 'cus_a'); await upd(abo('a', k, 'cus_a')); await upd(abo('a', k, 'cus_a', 'unpaid')); console.log('     Zeile', zeilen(k))
const x = [await fn('create-checkout', k, plus), await fn('create-checkout', k, { plan: 'pro', interval: 'yearly' }), await fn('change-plan', k, { action: 'preview', plan: 'pro' })].map((y) => y.e); console.log('     Kasse Plus / Kasse Pro / Wechsel Pro', x.join(' / ')); pruef('K4 unbezahltes Abo: irgendein Weg offen', x.some((y) => y === null), true); r = await fn('billing-portal', k); console.log('     Portal (Server)', r.s)
k = await konto(); await set({ reset: true }); await upd(abo('a', k, 'cus_weg')); await upd(abo('a', k, 'cus_weg', 'canceled')); console.log('     Zeile', zeilen(k)); r = await fn('create-checkout', k, plus); pruef('K5 Kunde beim Anbieter gelöscht: neuer Kauf', r.s, 200)
k = await konto(); await kunde(k, 'cus_a'); const c = { id: 'cs_t', status: 'complete', created: 1, customer: 'cus_a', mode: 'payment', metadata: { user_id: k.id, product: 'athlete_termin' }, payment_intent: { status: 'processing', latest_charge: null } }; await set({ sessions: { cs_t: c } })
r = await fn('create-checkout', k, { plan: 'termin', interval: 'once' }); pruef('M3 Lastschrift läuft', [r.s, r.e], [409, 'already_owned'])
c.payment_intent = { status: 'requires_payment_method' }; await set({ sessions: { cs_t: c } }); r = await fn('create-checkout', k, { plan: 'termin', interval: 'once' }); pruef('M3 gescheitert', r.s, 200)
k = await konto(); await kunde(k, 'cus_a'); await upd(abo('a', k, 'cus_a')); await set({ sessions: { cs_o: { id: 'cs_o', status: 'open', created: 1, customer: 'cus_a', metadata: { user_id: k.id, product: 'athlete_plus' } } }, fail: { 'POST /v1/checkout/sessions/cs_o': 429 } })
r = await fn('delete-account', k); pruef('D1 Löschen bei 429', [r.s, r.e, sql(`select count(*) from auth.users where id='${k.id}'`), await status('a', k)], [502, 'billing_cancel_failed', '1', 'active'])
await set({ fail: { nichts: 1 } }); r = await fn('delete-account', k); pruef('D2 zweiter Versuch', [r.s, sql(`select count(*) from auth.users where id='${k.id}'`), await status('a', k), await offen()], [200, '0', 'canceled', 0])
await subsVon(abo('spaet', k, 'cus_a')); s = await hook('checkout.session.completed', { mode: 'subscription', subscription: `spaet-${k.id.slice(0, 8)}`, customer: 'cus_a', metadata: { user_id: k.id, product: 'athlete_plus' } }); pruef('D3 spät bezahlt nach dem Löschen: Abo endet', [s, await status('spaet', k)], [200, 'canceled'])
// Nachprüfung 17b52735: die übergegangene Zeile gehört zum Kunden, an dem das laufende Abo hängt (Portal, Kündigen).
k = await konto(); await kunde(k, 'cus_1', 'cus_2'); await subsVon(abo('a', k, 'cus_1'), abo('b', k, 'cus_2')); await hook('customer.subscription.updated', abo('a', k, 'cus_1')); await upd(abo('a', k, 'cus_1', 'canceled'))
pruef('K6 Kunde der übergegangenen Zeile', sql(`select stripe_subscription_id like 'b-%', stripe_customer_id from entitlements where user_id='${k.id}'`), 't|cus_2')
await fn('billing-portal', k, {}); pruef('K6 das Portal öffnet den Kunden mit dem laufenden Abo', JSON.stringify((await stand()).log.filter((x) => JSON.stringify(x).includes('billing_portal')).at(-1) ?? null).match(/cus_\w+/)?.[0] ?? null, 'cus_2')
// Erst übergegangen, dann wird das erste wieder bezahlt, dann endet das zweite: der Zugang bleibt.
k = await konto(); await kunde(k, 'cus_a'); await subsVon(abo('a', k, 'cus_a'), abo('b', k, 'cus_a')); await hook('customer.subscription.updated', abo('a', k, 'cus_a')); await upd(abo('a', k, 'cus_a', 'unpaid')); await upd(abo('a', k, 'cus_a')); const zw = zeilen(k); await upd(abo('b', k, 'cus_a', 'canceled')); pruef('K7 hin und zurück', [zw, zeilen(k)], ['athlete_plus:active:b:-', 'athlete_plus:active:a:-'])
// Beide enden kurz nacheinander, die Ereignisse kommen vertauscht: kein Zugang ohne Zahlung.
k = await konto(); await kunde(k, 'cus_a'); await subsVon(abo('a', k, 'cus_a'), abo('b', k, 'cus_a')); await hook('customer.subscription.updated', abo('a', k, 'cus_a')); await subsVon(abo('a', k, 'cus_a', 'canceled'), abo('b', k, 'cus_a', 'canceled')); await hook('customer.subscription.deleted', abo('b', k, 'cus_a', 'canceled')); await hook('customer.subscription.deleted', abo('a', k, 'cus_a', 'canceled')); pruef('K8 beide beendet', zeilen(k).split(':')[1], 'canceled')
console.log(`${bad} nicht erfüllt`)
