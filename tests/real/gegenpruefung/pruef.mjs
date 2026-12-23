import { execFileSync } from 'node:child_process'; import { createHmac } from 'node:crypto'
const B = 'http://127.0.0.1:54390', KEY = process.env.REAL_ANON_KEY
const sql = (q) => { const o = execFileSync('docker', ['exec', '-i', 'gp_db', 'psql', '-U', 'postgres', '-d', 'postgres', '-Atq', '-v', 'ON_ERROR_STOP=1'], { input: q }).toString().trim(); return o ? o.split('\n') : [] }
const ruf = async (m, p, tok, body, h = {}) => { try { const r = await fetch(B + p, { method: m, headers: { apikey: KEY, authorization: `Bearer ${tok ?? KEY}`, 'content-type': 'application/json', ...h }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t } return { s: r.status, b: j } } catch (e) { return { s: 0, b: 'Verbindung weg' } } }
const setze = (o) => ruf('POST', '/__setze', null, o); const stand = async () => (await ruf('GET', '/__stand')).b
let n = 0; const konto = async (role = 'athlete') => { const email = `k${Date.now()}${n++}@pruef.test`; const r = await ruf('POST', '/auth/v1/signup', null, { email, password: 'Pruef-123456-x', data: { display_name: 'Pruef', role, plan_id: '' } }); if (!r.b.access_token) throw Error(JSON.stringify(r)); return { id: r.b.user.id, tok: r.b.access_token, email } }
const spalten = sql(`select table_name||'.'||column_name from information_schema.columns c join information_schema.tables t using (table_schema,table_name) where table_schema='public' and table_type='BASE TABLE' and data_type in ('uuid','text','jsonb')`)
const reste = (id) => sql(spalten.filter((c) => !c.startsWith('security_events.')).map((c) => { const [t, s] = c.split('.'); return `select '${c}' where exists (select 1 from public.${t} where ${s}::text like '%${id}%')` }).join(' union all ') + `; select 'auth.users' where exists (select 1 from auth.users where id='${id}')`)
const doc = (k, a = 'a1') => ruf('POST', '/rest/v1/athlete_documents', k.tok, { owner_id: k.id, athlete_id: a, schema_version: 42, document: { id: a, x: 1 } })
const reihe = (k) => sql(`insert into public.athlete_series (owner_id,athlete_id,kind,entry_id,day,payload) values ('${k.id}','a1','diary','e1',current_date,'{}')`)
const abo = (k, id, st = 'active', p = 'athlete_plus') => sql(`insert into public.entitlements (user_id,product,status,stripe_customer_id,stripe_subscription_id) values ('${k.id}','${p}','${st}','cus_1','${id}')`)
const weg = (k, st = 'neu') => ruf('POST', `/functions/v1/delete-account`, k.tok)
const kurz = (r) => `${r.s} ${JSON.stringify(r.b).slice(0, 150)}`
let rot = 0; const soll = (name, ist, erw) => { const a = JSON.stringify(ist), e = JSON.stringify(erw); if (a !== e) rot++; console.log(`${a === e ? 'ok ' : 'ROT'} ${name}: ${a}${a === e ? '' : '  erwartet ' + e}`) }
sql(`delete from public.entitlements where stripe_subscription_id like 'sub_%'`)

for (const S of ['ohne', 'neu', 'alt']) {
  await setze({ stoer: { stand: S } }); const k = await konto(); soll(`${S}: Dokument anlegen`, (await doc(k)).s, 201); reihe(k)
  const vor = reste(k.id).length; const r = await weg(k); soll(`${S}: ohne Abo löschen (vorher ${vor} Fundstellen)`, [r.s, r.b.ok, r.b.removed?.documents, r.b.removed?.series], [200, true, 1, 1])
  soll(`${S}: nichts übrig`, reste(k.id), []); soll(`${S}: zweites Mal`, (await weg(k)).s, 401)
  soll(`${S}: Anmelden danach`, (await ruf('POST', '/auth/v1/token?grant_type=password', null, { email: k.email, password: 'Pruef-123456-x' })).s, 400)
  const wieder = await doc(k); soll(`${S}: anderes Gerät schreibt mit altem Token`, [wieder.s >= 400, reste(k.id)], [true, []])
  soll(`${S}: Adresse wieder frei`, (await ruf('POST', '/auth/v1/signup', null, { email: k.email, password: 'Pruef-123456-x' })).s, 200)
}
{ await setze({ stoer: { stand: 'ohne' }, abos: { sub_a: 'active' } }); const k = await konto(); await doc(k); abo(k, 'sub_a'); const v = reste(k.id); const r = await weg(k)
  soll('ohne Schlüssel, mit Abo', [r.s, r.b.error], [500, 'billing_cancel_failed']); soll('  alles noch da, Abo läuft', [JSON.stringify(reste(k.id)) === JSON.stringify(v), (await stand()).abos.sub_a], [true, 'active']) }
for (const s of ['active', 'trialing', 'past_due']) { await setze({ stoer: { stand: 'neu' }, abos: { sub_b: s } }); const k = await konto(); abo(k, 'sub_b', s); const r = await weg(k); soll(`Abo ${s}`, [r.s, (await stand()).abos.sub_b, reste(k.id)], [200, 'canceled', []]) }
{ await setze({ stoer: { stand: 'neu' }, abos: { sub_c: 'unpaid' } }); const k = await konto(); abo(k, 'sub_c', 'expired'); const r = await weg(k); soll('Abo bei uns expired, bei Stripe unpaid: bleibt dort', [r.s, (await stand()).abos.sub_c], [200, 'unpaid']) }
{ await setze({ stoer: { stand: 'neu' }, abos: {} }); const k = await konto(); abo(k, 'sub_fremd'); soll('Abo bei Stripe unbekannt (404)', (await weg(k)).s, 200) }
for (const c of [500, 401, 429]) { await setze({ stoer: { stand: 'neu', stripe: c }, abos: { sub_d: 'active' } }); const k = await konto(); await doc(k); abo(k, 'sub_d'); const v = reste(k.id).length; const r = await weg(k); soll(`Stripe antwortet ${c}`, [r.s, r.b.error, reste(k.id).length === v], [502, 'billing_cancel_failed', true]); await setze({ stoer: { stand: 'neu' }, abos: { sub_d: 'active' } }); soll('  zweiter Anlauf', [(await weg(k)).s, reste(k.id)], [200, []]) }
for (const [wo, f, d] of [['entitlements lesen', 'GET /rest/v1/entitlements', 'delete_failed'], ['Fachdaten', 'delete_account_data', 'delete_failed'], ['Anmeldeeintrag', 'DELETE /auth/v1/admin/users', 'auth_delete_failed']]) {
  await setze({ stoer: { stand: 'neu', [f]: 500 }, abos: { sub_e: 'active' } }); const k = await konto(); await doc(k); abo(k, 'sub_e'); const r = await weg(k); const da = reste(k.id)
  soll(`Abbruch bei: ${wo}`, [r.s, r.b.error], [500, d]); console.log(`      Abo ${(await stand()).abos.sub_e}, noch da: ${da.join(' ')}`)
  const neu = await doc(k, 'a2'); console.log(`      Schreiben im Halbzustand: ${neu.s}`)
  await setze({ stoer: { stand: 'neu' }, abos: (await stand()).abos }); soll('  zweiter Anlauf', [(await weg(k)).s, reste(k.id), (await stand()).abos.sub_e], [200, [], 'canceled']) }
{ await setze({ stoer: { stand: 'neu', 'danach DELETE /auth/v1/admin/users': 1 } }); const k = await konto(); await doc(k); const r = await weg(k); soll('Verbindung reisst nach dem Löschen des Eintrags', [reste(k.id)], [[]]); console.log('      Antwort', kurz(r)) }
{ await setze({ stoer: { stand: 'neu' }, abos: { sub_f: 'active' } }); const k = await konto(); await doc(k); abo(k, 'sub_f'); const r = await Promise.all([weg(k), weg(k), weg(k)]); soll('dreimal gleichzeitig: einmal 200, nichts übrig', [r.some((x) => x.s === 200), reste(k.id)], [true, []]); console.log('      ', r.map(kurz).join(' | ')) }
{ // Trainer mit Team, Mitglied, Athlet mit Konto, Klient ohne Konto, Planzuweisung
  await setze({ stoer: { stand: 'neu' }, abos: { sub_t: 'active' } }); const t = await konto('coach'), m = await konto('coach'), a = await konto()
  abo(t, 'sub_t', 'active', 'coach_team'); await doc(t); await doc(m); await doc(a)
  sql(`insert into public.teams (owner_id,name) values ('${t.id}','T') on conflict do nothing; insert into public.team_members (team_id,user_id,role) select id,'${m.id}','coach' from public.teams where owner_id='${t.id}'`)
  sql(`insert into public.athletes (first_name,user_id) select 'A','${a.id}' where not exists (select 1 from public.athletes where user_id='${a.id}')`)
  sql(`insert into public.profiles (id) select id from public.accounts where id in ('${t.id}','${m.id}','${a.id}') on conflict do nothing`)
  const aid = sql(`select id from public.athletes where user_id='${a.id}'`)[0]
  sql(`insert into public.coach_athlete_links (coach_id,athlete_id,status) values ('${t.id}','${aid}','active'); with x as (insert into public.athletes (first_name,created_by) values ('Klient','${t.id}') returning id) insert into public.coach_athlete_links (coach_id,athlete_id,status) select '${t.id}',id,'active' from x on conflict do nothing`)
  const klient = sql(`select id from public.athletes where created_by='${t.id}'`)[0]; const vm = reste(m.id), va = reste(a.id); console.log('      Trainer vorher:', reste(t.id).join(' '))
  const r = await weg(t); soll('Trainer mit Team löscht', [r.s, reste(t.id), (await stand()).abos.sub_t], [200, [], 'canceled']); console.log('      ', kurz(r))
  soll('  Klient ohne Konto weg, Athlet mit Konto da', [sql(`select 1 from public.athletes where id='${klient}'`).length, sql(`select 1 from public.athletes where id='${aid}'`).length], [0, 1])
  console.log('      Mitglied verlor:', vm.filter((x) => !reste(m.id).includes(x)).join(' ') || 'nichts', '| Athlet verlor:', va.filter((x) => !reste(a.id).includes(x)).join(' ') || 'nichts')
  soll('  Mitglied kann weiterarbeiten', (await doc(m, 'a9')).s, 201); await weg(m); soll('  Mitglied löscht danach', reste(m.id), [])
}
{ // Webhook nach dem Löschen
  const k = await konto(); await setze({ stoer: { stand: 'neu' }, abos: { sub_w: 'active' } }); abo(k, 'sub_w'); await weg(k)
  const e = JSON.stringify({ id: 'evt', type: 'customer.subscription.deleted', created: Math.floor(Date.now() / 1000), data: { object: { id: 'sub_w', status: 'canceled', customer: 'cus_1', metadata: { user_id: k.id, product: 'athlete_plus' }, items: { data: [] } } } }); const t = Math.floor(Date.now() / 1000)
  const w = async (typ) => { const x = e.replace('customer.subscription.deleted', typ); const r = await fetch(B + '/functions/v1/stripe-webhook', { method: 'POST', body: x, headers: { 'stripe-signature': `t=${t},v1=${createHmac('sha256', 'whsec_nachgestellt').update(`${t}.${x}`).digest('hex')}` } }); return [r.status, await r.text()] }
  for (const typ of ['customer.subscription.deleted', 'customer.subscription.updated']) console.log(`      Webhook ${typ} nach dem Löschen:`, (await w(typ)).join(' ')); soll('  legt nichts neu an', reste(k.id), [])
  const l = await konto(); const x = e.replaceAll(k.id, l.id).replaceAll('sub_w', 'sub_l').replace('customer.subscription.deleted', 'customer.subscription.updated').replace('"canceled"', '"active"')
  await setze({ stoer: { stand: 'neu' }, abos: { sub_l: 'active' } }); const r = await fetch(B + '/functions/v1/stripe-webhook', { method: 'POST', body: x, headers: { 'stripe-signature': `t=${t},v1=${createHmac('sha256', 'whsec_nachgestellt').update(`${t}.${x}`).digest('hex')}` } })
  soll('Webhook schreibt Freischaltung', [r.status, sql(`select product||' '||status from public.entitlements where user_id='${l.id}'`)], [200, ['athlete_plus active']])
  const f = (n, b, k = l) => ruf('POST', `/functions/v1/${n}`, k.tok, b); const los = async (n, b, k) => { const r = await f(n, b, k); return [r.s, r.b.error ?? r.b.direction ?? (r.b.url ? 'url' : r.b.ok)] }; const da = (k) => sql(`select product||' '||status||' '||coalesce(scheduled_product::text,'-') from public.entitlements where user_id='${k.id}' order by 1`)
  const z = await konto(); soll('Kasse neu / ohne Preis / Unsinn', [await los('create-checkout', { plan: 'plus', interval: 'yearly' }, z), await los('create-checkout', { plan: 'plus', interval: 'monthly' }, z), await los('create-checkout', { plan: 'x' }, z), da(z)], [[200, 'url'], [404, 'unavailable'], [400, 'bad_request'], []])
  soll('Kasse gleiche Stufe / andere Stufe', [await los('create-checkout', { plan: 'plus', interval: 'yearly' }), await los('create-checkout', { plan: 'pro', interval: 'yearly' })], [[409, 'already_owned'], [409, 'use_change_plan']])
  soll('Portal ohne / mit Kauf', [await los('billing-portal', {}, z), await los('billing-portal', {})], [[404, 'no_customer'], [200, 'url']])
  soll('Wechsel Plus auf Pro: Vorschau, anwenden', [await los('change-plan', { action: 'preview', plan: 'pro' }), da(l), await los('change-plan', { action: 'apply', plan: 'pro' }), da(l)], [[200, 'up'], ['athlete_plus active -'], [200, 'up'], ['athlete_pro active -']])
  soll('Wechsel zurück vorgemerkt', [await los('change-plan', { action: 'apply', plan: 'plus' }), da(l)], [[200, 'down'], ['athlete_pro active athlete_plus']])
  soll('Client schreibt sich selbst keine Freischaltung', [(await ruf('POST', '/rest/v1/entitlements', z.tok, { user_id: z.id, product: 'athlete_pro', status: 'active' })).s >= 400, da(z)], [true, []])
  await setze({ stoer: { stand: 'neu', stripe: 500 }, abos: { sub_l: 'active' } }); soll('Stripe gestört', [await los('create-checkout', { plan: 'plus', interval: 'yearly' }, z), await los('billing-portal', {}), await los('change-plan', { action: 'preview', plan: 'plus' })], [[502, 'checkout_failed'], [502, 'portal_failed'], [502, 'stripe_unavailable']])
  await setze({ stoer: { stand: 'neu' }, abos: { sub_l: 'active' } }); soll('Löschen nach dem Wechsel', [(await weg(l)).s, reste(l.id), (await stand()).abos.sub_l], [200, [], 'canceled'])
  console.log('      Webhook falsche Unterschrift', (await fetch(B + '/functions/v1/stripe-webhook', { method: 'POST', body: '{}' })).status)
}
await setze({ stoer: { stand: 'neu' }, abos: {} }); console.log(rot ? `${rot} ROT` : 'alles wie erwartet')
