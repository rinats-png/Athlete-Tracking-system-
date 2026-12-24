/*
 * KL-1 Kontolöschung am lokalen Stapel (Datenbank, Anmeldedienst, Dateiablage, Edge-Laufzeit echt; Zahlungsanbieter: kl1-anbieter.mjs).
 *   STAPEL=<ordner mit zugang.env> node scripts/fremdpruefung/kl1-echt.mjs [E1 E2 …]
 * Aufbau: scripts/cloud/zahlung/aufbau.sh auf ccae8b3d, danach Docker-Netz nach aussen sperren.
 */
import { createHmac } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(`${process.env.STAPEL}/zugang.env`, 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2)))
const API = env.API_URL, KEY = env.ANON_KEY
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(API)) throw new Error('nur lokal')
const PSQL = ['exec', '-i', 'supabase_db_projekt', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qAtX', '-v', 'ON_ERROR_STOP=1']
const sql = (q) => execFileSync('docker', PSQL, { encoding: 'utf8', input: q }).trim()
const warte = (ms) => new Promise((r) => setTimeout(r, ms))
const J = { 'content-type': 'application/json' }
const stelle = (j) => fetch('http://127.0.0.1:12111/_set', { method: 'POST', body: JSON.stringify(j) })
const stand = async () => (await fetch('http://127.0.0.1:12111/_log')).json()
const konto = async (role = 'athlete') => { const email = `r.${crypto.randomUUID().slice(0, 12)}@pruef.test`; const s = await (await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { apikey: KEY, ...J }, body: JSON.stringify({ email, password: 'Pruef-12345678', data: { role, display_name: 'P' } }) })).json(); return { id: s.user.id, t: s.access_token, r: s.refresh_token, email } }
const kopf = (k) => ({ apikey: KEY, authorization: `Bearer ${k.t}`, ...J, origin: 'https://kydon.app' })
const rest = async (k, pfad, method, body, prefer = '') => { const r = await fetch(`${API}/rest/v1/${pfad}`, { method, headers: { ...kopf(k), prefer: `return=representation${prefer}` }, body: body && JSON.stringify(body) }); const x = await r.text(); return { s: r.status, b: x ? JSON.parse(x) : null } }
const rpc = (k, n, b = {}) => rest(k, `rpc/${n}`, 'POST', b)
const loesche = async (k, signal) => { const r = await fetch(`${API}/functions/v1/delete-account`, { method: 'POST', headers: kopf(k), signal }); return { s: r.status, b: await r.json().catch(() => null) } }
const werBin = async (k) => { const r = await fetch(`${API}/auth/v1/user`, { headers: kopf(k) }); const b = await r.json(); return `${r.status} ${b.error_code ?? (b.app_metadata?.data_deleted ? 'data_deleted' : 'aktiv')}` }
const tabellen = sql(`select n.nspname||'.'||quote_ident(c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind in ('r','p') and n.nspname in ('public','auth','storage') order by 1`).split('\n')
const reste = (id) => sql(tabellen.map((t) => `select '${t}', count(*) from ${t} x where x::text like '%${id}%'`).join(' union all ')).split('\n').filter((l) => !l.endsWith('|0') && !l.startsWith('auth.audit_log')).join(', ') || 'keine Zeile'
const spreng = (an) => sql(an ? `create or replace function public.zz_nein() returns trigger language plpgsql as $$ begin raise exception 'nachgestellt'; end $$; create trigger zz_nein before delete on auth.users for each row execute function public.zz_nein()` : 'drop trigger if exists zz_nein on auth.users')
const zeig = (...a) => console.log('  ', ...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))))
const abo = (k, n = 'sub_1', cus = 'cus_1', extra = {}) => ({ [n]: { id: n, status: 'active', customer: cus, metadata: { user_id: k.id, product: 'athlete_pro' }, items: { data: [{ price: { id: 'price_athlete_pro_y' } }] }, ...extra } })
const zeile = (k, n = 'sub_1', cus = 'cus_1') => sql(`insert into entitlements(user_id,product,status,source,stripe_customer_id,stripe_subscription_id) values('${k.id}','athlete_pro','active','stripe','${cus}','${n}')`)
const voll = async (k) => {
  const id = k.id
  sql(`insert into accounts(id) values('${id}') on conflict do nothing;
   insert into profiles(id,display_name) values('${id}','P') on conflict do nothing;
   insert into athlete_documents(owner_id,athlete_id,schema_version,document) values('${id}','a1',1,'{}');
   insert into athlete_series(owner_id,athlete_id,kind,entry_id,day,payload) values('${id}','a1','workout','e1','2026-12-01','{}');
   insert into health_entries(owner_id,athlete_id,entry_id,payload) values('${id}','a1',repeat('ab',16),'v1.'||repeat('QUJD',12));
   insert into shared_checkins(owner_id,day,energy) values('${id}',current_date,3);
   insert into push_subscriptions(user_id,endpoint,p256dh,auth) values('${id}','https://push.example/${id}','p','a');
   insert into push_due(user_id,due_at) values('${id}',now()); insert into push_agenda(user_id,kind,due_at) values('${id}','competition',now());
   insert into push_prefs(user_id,notify_coach) values('${id}',true); insert into health_connections(user_id,provider) values('${id}','health_connect');
   insert into athletes(user_id,created_by,first_name) values('${id}','${id}','Eigen') on conflict do nothing;
   with a as (insert into athletes(created_by,first_name) values('${id}','Betreut') returning id) insert into coach_athlete_links(coach_id,athlete_id,status) select '${id}',id,'active' from a;`)
}
const team = async (k) => { sql(`insert into entitlements(user_id,product,status,source) values('${k.id}','coach_club','active','manual') on conflict do nothing`); const r = await rpc(k, 'create_team', { p_name: 'T' }); return r }
const faelle = {
  E1: ['volles Konto mit Team ohne Mitglieder und laufendem Abo', async () => {
    const k = await konto('coach'); await voll(k); zeig('Team', (await team(k)).s); zeile(k); await stelle({ subs: abo(k) })
    zeig('vorher:', reste(k.id)); zeig(await loesche(k)); zeig('Reste:', reste(k.id)); zeig('Abo:', (await stand()).subs.sub_1.status, '| Konto:', await werBin(k)) }],
  E2: ['halber Abbruch: Anmeldekonto lässt sich nicht löschen', async () => {
    const k = await konto('coach'); await voll(k); await team(k); zeile(k); await stelle({ subs: abo(k) }); spreng(true)
    zeig(await loesche(k)); zeig('Reste:', reste(k.id)); zeig('Konto:', await werBin(k))
    zeig('altes Gerät schreibt Dokument:', (await rest(k, 'athlete_documents', 'POST', { owner_id: k.id, athlete_id: 'a1', schema_version: 1, document: {} })).s)
    spreng(false); zeig('zweiter Anlauf', await loesche(k)); zeig('Reste:', reste(k.id)) }],
  E3: ['zwei Fenster gleichzeitig (5 Konten)', async () => {
    for (let i = 0; i < 5; i++) { const k = await konto(); await voll(k); const a = loesche(k); await warte(i * 60); const b = await loesche(k); const x = await a; zeig(`Versatz ${i * 60} ms:`, `${x.s} ${x.b?.error ?? 'ok'} / ${b.s} ${b.b?.error ?? 'ok'}`, '| Konto', await werBin(k), '| Reste', reste(k.id)) } }],
  E4: ['Antwort verloren: der Browser bricht ab, während beim Anbieter gewartet wird', async () => {
    const k = await konto(); await voll(k); zeile(k); await stelle({ subs: abo(k), delay: { 'GET /v1/subscriptions': 1500 } })
    await loesche(k, AbortSignal.timeout(700)).catch((e) => zeig('Abbruch', e.name)); await warte(5000); zeig('Konto', await werBin(k), '| Reste', reste(k.id), '| Abo', (await stand()).subs.sub_1.status) }],
  E5: ['Teaminhaber mit Mitglied: nichts darf sich ändern', async () => {
    const k = await konto('coach'), m = await konto('coach'); await voll(k); await team(k); zeile(k); await stelle({ subs: abo(k) })
    const inv = (await rpc(k, 'create_team_invite', { p_email: null })).b; zeig('Einladung', inv); const tok = inv?.token ?? inv?.[0]?.token ?? inv
    zeig('Beitritt', await rpc(m, 'accept_team_invite', { p_token: tok }))
    const v = reste(k.id); zeig(await loesche(k)); zeig('unverändert:', v === reste(k.id), '| Abo', (await stand()).subs.sub_1.status, '| Konto', await werBin(k)); zeig('Mitglied:', reste(m.id)) }],
  E6: ['Beitritt, während die Funktion beim Anbieter wartet: spätes Nein, danach lebt das Konto weiter', async () => {
    const k = await konto('coach'), m = await konto('coach'); await voll(k); await team(k); zeile(k); await stelle({ subs: abo(k), delay: { 'GET /v1/subscriptions': 2500 } })
    const inv = (await rpc(k, 'create_team_invite', { p_email: null })).b; const tok = inv?.token ?? inv?.[0]?.token ?? inv
    const l = loesche(k); await warte(1500); zeig('Beitritt', (await rpc(m, 'accept_team_invite', { p_token: tok })).s); zeig(await l)
    const mark = sql(`select count(*) from security_events where event='account_deleted' and detail->>'account'=encode(sha256(convert_to('${k.id}','utf8')),'hex')`)
    zeig('Konto', await werBin(k), '| Daten da:', sql(`select count(*) from athlete_documents where owner_id='${k.id}'`), '| Vermerk «account_deleted» trotz Nein:', mark) }],
  E7: ['Beitritt zwischen letzter Teamprüfung und Löschen des Teams', async () => {
    const k = await konto('coach'), m = await konto('coach'); await voll(k); await team(k); const inv = (await rpc(k, 'create_team_invite', { p_email: null })).b; const tok = inv?.token ?? inv?.[0]?.token ?? inv
    sql(`create or replace function public.zz_schlaf() returns trigger language plpgsql as $$ begin perform pg_sleep(3); return old; end $$; create trigger zz_schlaf before delete on athlete_documents for each row execute function public.zz_schlaf()`)
    const l = loesche(k); await warte(1800); zeig('Beitritt mit alter Einladung', (await rpc(m, 'accept_team_invite', { p_token: tok }))); const neu = await rpc(k, 'create_team_invite', { p_email: null }); zeig('neue Einladung währenddessen', neu.s); const t2 = neu.b?.token ?? neu.b?.[0]?.token ?? neu.b; if (neu.s === 200) zeig('Beitritt mit neuer', (await rpc(m, 'accept_team_invite', { p_token: t2 })).s)
    zeig(await l); sql('drop trigger zz_schlaf on athlete_documents'); zeig('Mitglied danach:', reste(m.id)) }],
  E8: ['offene Kasse, angelegt mit create-checkout DIESES Stands', async () => {
    const k = await konto(); const r = await fetch(`${API}/functions/v1/create-checkout`, { method: 'POST', headers: kopf(k), body: JSON.stringify({ plan: 'pro', interval: 'yearly' }) }); zeig('Kasse', r.status)
    zeig(await loesche(k)); zeig('Kasse nach der Löschung:', Object.values((await stand()).sessions)); zeig('Aufrufe:', (await stand()).log) }],
  E9: ['eben bezahltes Abo, dessen Meldung noch nicht verarbeitet ist (Kunde vom Anbieter angelegt, ohne Kennzeichnung)', async () => {
    const k = await konto(); await stelle({ customers: { cus_9: { id: 'cus_9', email: k.email, metadata: {} } }, subs: abo(k, 'sub_9', 'cus_9'), sessions: { cs_9: { id: 'cs_9', status: 'complete', customer: 'cus_9', subscription: 'sub_9', created: Math.floor(Date.now() / 1000) - 60, metadata: { user_id: k.id } } } }); zeig(await loesche(k)); zeig('Abo nach der Löschung:', (await stand()).subs.sub_9.status) }],
  E10: ['Anbieter antwortet mit Fehler: nichts darf gelöscht sein', async () => {
    for (const [n, f] of [['Suche 401', { 'GET /v1/customers/search': 401 }], ['Beenden 500', { 'DELETE /v1/subscriptions': 500 }], ['Beenden 429', { 'DELETE /v1/subscriptions': 429 }]]) { await stelle({ reset: true }); const k = await konto(); await voll(k); zeile(k); await stelle({ subs: abo(k), fail: f }); const v = reste(k.id); const l = await loesche(k); zeig(n, l, '| unverändert:', v === reste(k.id), '| Abo', (await stand()).subs.sub_1.status) } }],
  E11: ['zwei Abos, das zweite lässt sich nicht beenden', async () => {
    const k = await konto(); await voll(k); zeile(k); await stelle({ subs: { ...abo(k), ...abo(k, 'sub_2') }, fail: { 'DELETE /v1/subscriptions/sub_2': 500 } }); zeig(await loesche(k)); const s = (await stand()).subs; zeig('Abos', s.sub_1.status, s.sub_2.status, '| Zeile:', sql(`select status from entitlements where user_id='${k.id}'`), '| Konto', await werBin(k)) }],
  E12: ['fremde Kennung im Körper, ohne Anmeldung, falscher Schlüssel', async () => {
    const k = await konto(), o = await konto(); await voll(o); const v = reste(o.id)
    const r = await fetch(`${API}/functions/v1/delete-account?user_id=${o.id}`, { method: 'POST', headers: kopf(k), body: JSON.stringify({ user_id: o.id, userId: o.id }) }); zeig(r.status, '| fremdes Konto unverändert:', v === reste(o.id), '| eigenes', await werBin(k))
    for (const a of [undefined, `Bearer ${KEY}`, 'Bearer x']) { const h = { apikey: KEY, ...J, ...(a ? { authorization: a } : {}) }; zeig('Kopf', a?.slice(0, 12) ?? 'keiner', (await fetch(`${API}/functions/v1/delete-account`, { method: 'POST', headers: h })).status) } }],
  E13: ['Dateien: Berichte, auch in Unterordnern, Logo, Bild', async () => {
    const k = await konto('coach'); await voll(k); const o = await konto(); const [a, b] = sql(`select string_agg(id::text, ' ') from athletes where created_by='${k.id}'`).split(' ')
    const S = /SERVICE_ROLE_KEY":"([^"]+)/.exec(readFileSync(`${process.env.STAPEL}/start.log`, 'utf8'))[1]
    for (const [bk, n] of [['reports', `${a}/b.pdf`], ['reports', `${b}/unter/b.pdf`], ['branding', `${k.id}/logo.png`], ['avatars', `${k.id}.png`], ['avatars', `${o.id}.png`]]) { const r = await fetch(`${API}/storage/v1/object/${bk}/${n}`, { method: 'POST', headers: { authorization: `Bearer ${S}`, 'content-type': n.endsWith('pdf') ? 'application/pdf' : 'image/png' }, body: 'x' }); if (r.status !== 200) zeig('Ablage', n, r.status, await r.text()) }
    zeig(await loesche(k)); zeig('übrig:', sql(`select bucket_id||'/'||name from storage.objects where name ~ '${[a, b, k.id, o.id].join('|')}'`).replaceAll(k.id, 'ICH').replaceAll(o.id, 'FREMD').replaceAll(a, 'A').replaceAll(b, 'B').replace(/\n/g, ' ; ')) }],
}
faelle.E14 = ['die offene Kasse wird nach der Löschung bezahlt: was macht der Webhook DIESES Stands?', async () => {
    const k = await konto(); await fetch(`${API}/functions/v1/create-checkout`, { method: 'POST', headers: kopf(k), body: JSON.stringify({ plan: 'pro', interval: 'yearly' }) }); zeig('Löschung', (await loesche(k)).s)
    const s = (await stand()).sessions.cs_1; zeig('Kasse', s.status); if (s.status !== 'open') return zeig('nicht mehr zahlbar, Webhook entfällt'); await stelle({ subs: abo(k, 'sub_neu', 'cus_neu') })
    const melde = async (type, object) => { const roh = JSON.stringify({ id: 'evt', type, data: { object } }), t = Math.floor(Date.now() / 1000); const r = await fetch(`${API}/functions/v1/stripe-webhook`, { method: 'POST', headers: { 'Stripe-Signature': `t=${t},v1=${createHmac('sha256', 'whsec_nachgestellt').update(`${t}.${roh}`).digest('hex')}` }, body: roh }); return `${r.status} ${await r.text()}` }
    zeig('checkout.session.completed:', await melde('checkout.session.completed', { ...s, status: 'complete', payment_status: 'paid', customer: 'cus_neu', subscription: 'sub_neu' }))
    zeig('subscription.updated:', await melde('customer.subscription.updated', (await stand()).subs.sub_neu)); zeig('Abo läuft weiter:', (await stand()).subs.sub_neu.status) }]
const kasse = (k) => fetch(`${API}/functions/v1/create-checkout`, { method: 'POST', headers: kopf(k), body: JSON.stringify({ plan: 'pro', interval: 'yearly' }) })
const fertig = (k, id, sub, alt = 0) => ({ [id]: { id, status: 'complete', customer: `cus_${id}`, subscription: sub, created: Math.floor(Date.now() / 1000) - alt, metadata: { user_id: k.id } } })
const fremde = (n, status) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`x_${status}_${i}`, { id: `x_${status}_${i}`, status, customer: null, created: Math.floor(Date.now() / 1000), metadata: { user_id: 'fremd' } }]))
faelle.E15 = ['neue Kasse aus dem zweiten Fenster, während die Löschung schon beim Anbieter wartet', async () => {
    for (const [wo, n] of [['Käufe lesen', 'GET /v1/subscriptions'], ['Abo beenden', 'DELETE /v1/subscriptions']]) {
      await stelle({ reset: true }); const k = await konto(); zeile(k); await stelle({ subs: abo(k), delay: { [n]: 2000 } })
      const l = loesche(k); await warte(1300); zeig(wo, '| Kasse', (await kasse(k)).status, '| Löschung', (await l).s); zeig('Kasse danach:', Object.values((await stand()).sessions).map((s) => s.status)) } }]
faelle.E16 = ['zweites Abo derselben Stufe beim zweiten Kunden, älter als vier Tage; die Zeile kennt nur das neuere', async () => {
    const k = await konto(); zeile(k, 'sub_neu', 'cus_neu')
    await stelle({ subs: { ...abo(k, 'sub_alt', 'cus_alt'), ...abo(k, 'sub_neu', 'cus_neu') }, sessions: { ...fertig(k, 'cs_alt', 'sub_alt', 30 * 86400), ...fertig(k, 'cs_neu', 'sub_neu', 20 * 86400) } })
    zeig((await loesche(k)).s); const s = (await stand()).subs; zeig('altes Abo:', s.sub_alt.status, '| neues:', s.sub_neu.status) }]
faelle.E17 = ['viele fremde Kassen: Seiten und Obergrenze', async () => {
    for (const n of [150, 1999, 2001]) { await stelle({ reset: true }); const k = await konto(); await voll(k); await kasse(k); const eigene = (await stand()).sessions.cs_1; await stelle({ reset: true }); await stelle({ sessions: { cs_1: eigene, ...fertig(k, 'cs_2', 'sub_9'), ...fremde(n, 'open'), ...fremde(n, 'complete') }, subs: abo(k, 'sub_9', 'cus_cs_2') })
      const v = reste(k.id), t = Date.now(), l = await loesche(k), z = await stand(); zeig(n, l.s, l.b?.error ?? 'ok', `${Date.now() - t} ms`, '| Kasse', z.sessions.cs_1.status, '| Abo', z.subs.sub_9.status, '| fremde geschlossen', Object.values(z.sessions).filter((s) => s.metadata.user_id === 'fremd' && s.status === 'expired').length, l.s === 200 ? '' : `| unverändert ${v === reste(k.id)}`) } }]
faelle.E18 = ['bezahlt, während die Löschung läuft: zwischen Kassenliste und Schliessen', async () => {
    const k = await konto(); await kasse(k); await stelle({ delay: { 'POST /v1/checkout/sessions/cs_1/expire': 2000 } }); const l = loesche(k); await warte(1500); const s = (await stand()).sessions.cs_1
    await stelle({ sessions: { cs_1: { ...s, status: 'complete', customer: 'cus_x', subscription: 'sub_x' } }, subs: abo(k, 'sub_x', 'cus_x') }); zeig((await l).s, '| Abo', (await stand()).subs.sub_x.status, '| Aufrufe', (await stand()).log) }]
faelle.E19 = ['Kassen- oder Kaufliste nicht lesbar: nichts darf gelöscht sein', async () => {
    const k = await konto(); await voll(k); await stelle({ sessions: fertig(k, 'cs_1', 'sub_1'), subs: abo(k), fail: { 'GET /v1/checkout/sessions': 429 } }); const v = reste(k.id); zeig(await loesche(k), '| unverändert', v === reste(k.id), '| Abo', (await stand()).subs.sub_1.status) }]
const wahl = process.argv.slice(2)
for (const [n, [titel, f]] of Object.entries(faelle)) { if (wahl.length && !wahl.includes(n)) continue; console.log(`\n## ${n} ${titel}`); await stelle({ reset: true }); try { await f() } catch (e) { zeig('FEHLER', String(e?.stderr ?? e?.message ?? e).slice(0, 600)) } finally { sql('set client_min_messages=warning; drop trigger if exists zz_nein on auth.users; drop trigger if exists zz_schlaf on athlete_documents') } }
