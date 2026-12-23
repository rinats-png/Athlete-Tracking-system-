// Abnahme A21 (Zahlung und Konto) am lokalen Stapel, mit Sollwerten.
//   node tests/abnahme-hilfen/zahlung/abnahme.mjs <arbeitsordner von aufbau.sh> [Teil]
// Eigene Fälle, nicht die des Erbauers. Nur 127.0.0.1, keine echte Zahlung, keine echten Konten.
import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
const werk = process.argv[2], nur = process.argv[3]
const env = Object.fromEntries(readFileSync(`${werk}/zugang.env`, 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2)))
const API = env.API_URL, KEY = env.ANON_KEY, APP = 'https://baseline-diagnostics.netlify.app', GELD = 'http://127.0.0.1:12111'
if (new URL(API).hostname !== '127.0.0.1') throw new Error('nur 127.0.0.1')
const docker = (...a) => execFileSync('docker', a, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })
const sql = (q) => docker('exec', '-i', 'supabase_db_projekt', 'psql', '-U', 'postgres', '-qAtX', '-v', 'ON_ERROR_STOP=1', '-c', q).trim()
const sqlAdmin = (q) => docker('exec', '-i', 'supabase_db_projekt', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-qAtX', '-v', 'ON_ERROR_STOP=1', '-c', q).trim()
const runtime = `http://${docker('inspect', '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}', 'supabase_edge_runtime_projekt').trim()}:8081`
let gut = 0; const mangel = []
const soll = (nr, was, ok, ist = '') => { if (ok) gut++; else mangel.push(`${nr} ${was}`); console.log(`${ok ? 'ok    ' : 'MANGEL'} ${nr} ${was}${ist !== '' ? ` → ${typeof ist === 'string' ? ist : JSON.stringify(ist)}` : ''}`) }
const geld = async (pfad, body) => (await fetch(`${GELD}/${pfad}`, body ? { method: 'POST', body: JSON.stringify(body) } : undefined)).json()
const kopf = (k, mehr = {}) => ({ apikey: KEY, origin: APP, 'content-type': 'application/json', ...(k ? { authorization: `Bearer ${k.token}` } : {}), ...mehr })
async function konto(role = 'athlete') {
  const email = `z.${randomUUID().slice(0, 12)}@pruef.test`
  const b = await (await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: kopf(), body: JSON.stringify({ email, password: 'Pruef-12345678', data: { role, display_name: `Name ${email}` } }) })).json()
  return { id: b.user.id, token: b.access_token, refresh: b.refresh_token, email }
}
const anmelden = async (k) => { const b = await (await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers: kopf(), body: JSON.stringify({ email: k.email, password: 'Pruef-12345678' }) })).json(); return { ...k, token: b.access_token, refresh: b.refresh_token } }
async function fn(name, k, body, mehr) {
  const r = await fetch(`${API}/functions/v1/${name}`, { method: 'POST', headers: kopf(k, mehr), body: body === undefined ? undefined : JSON.stringify(body) })
  const text = await r.text(); let j = {}; try { j = JSON.parse(text) } catch { /* Text */ }
  return { s: r.status, j, text, kurz: `${r.status} ${j.error ?? (j.ok ? 'ok' : j.url ? 'url' : text.slice(0, 80))}` }
}
async function hook(type, object, { secret = 'whsec_nachgestellt', alter = 0 } = {}) {
  const raw = JSON.stringify({ id: `evt_${randomUUID()}`, type, data: { object } }), t = Math.floor(Date.now() / 1000) - alter
  const r = await fetch(`${API}/functions/v1/stripe-webhook`, { method: 'POST', headers: { 'Stripe-Signature': `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}` }, body: raw })
  return `${r.status} ${await r.text()}`
}
const zeilen = (k) => sql(`select coalesce(string_agg(product||':'||status, ',' order by product),'') from public.entitlements where user_id='${k.id}'`)
const da = (k) => sql(`select count(*) from auth.users where id='${k.id}'`) === '1'
const laufend = (st) => Object.values(st.abos).filter((a) => a.status !== 'canceled').map((a) => `${a.id}/${a.metadata.product}`)
const rest = (pfad, k, method = 'GET', body) => fetch(`${API}/rest/v1/${pfad}`, { method, headers: { ...kopf(k), prefer: 'return=representation' }, body: body && JSON.stringify(body) })
async function kaufen(k, plan = 'plus') {
  const r = await fn('create-checkout', k, { plan, interval: 'yearly' }), p = await geld('_bezahlen', { id: r.j.url.split('/').pop() })
  await hook('checkout.session.completed', p.kasse); await hook('customer.subscription.updated', p.abo); return p
}
const teil = async (name, f) => { if (nur && !name.startsWith(nur)) return; console.log(`\n## ${name}`); await geld('_steuern', { neu: true }); try { await f() } catch (e) { soll(name.split(' ')[0], 'Prüflauf abgebrochen', false, e.message.slice(0, 300)) } }
// Stufe 1 der Einspielung kennt keinen Zahlungsschlüssel: OHNE_STRIPE=1 wie bei aufbau.sh.
const OHNE = !!process.env.OHNE_STRIPE
const VIER = ['create-checkout', 'billing-portal', 'change-plan', 'delete-account']

await teil('Z2 Herkünfte', async () => {
  const boese = ['https://evil.example', 'null', 'https://kydon.app.evil.example', 'http://kydon.app', 'https://xkydon.app', 'https://kydon.app:444', 'https://KYDON.app.', '']
  for (const f of VIER) {
    const vor = (origin, m = 'OPTIONS') => fetch(`${runtime}/${f}`, { method: m, headers: { ...(origin ? { origin } : {}), 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization' } })
    const erlaubt = []; for (const o of [APP, 'https://kydon.app', 'https://www.kydon.app']) erlaubt.push((await vor(o)).headers.get('access-control-allow-origin') === o)
    soll('Z2', `${f}: die drei eigenen Herkünfte sind erlaubt`, erlaubt.every(Boolean), erlaubt)
    const durch = []; for (const o of boese) for (const m of ['OPTIONS', 'POST']) { const a = (await vor(o, m)).headers.get('access-control-allow-origin'); if (a) durch.push(`${m} ${o}: ${a}`) }
    soll('Z2', `${f}: fremde, leere und ähnliche Herkünfte nicht`, durch.length === 0, durch)
  }
})

await teil('Z3 Zugang', async () => {
  const opfer = await konto(), p = await kaufen(opfer), weg = await konto()
  await fn('delete-account', weg)
  const teile = opfer.token.split('.'), last = JSON.parse(Buffer.from(teile[1], 'base64url'))
  const alt = [teile[0], Buffer.from(JSON.stringify({ ...last, exp: 1000 })).toString('base64url'), teile[2]].join('.')
  const selbst = (() => { const h = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url'), b = teile[1]; return `${h}.${b}.${createHmac('sha256', 'falsch').update(`${h}.${b}`).digest('base64url')}` })()
  const ohne = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${teile[1]}.`
  const vorher = (await geld('_stand')).log.length
  for (const f of VIER) for (const [was, k] of [['ohne Anmeldung', null], ['nur der öffentliche Schlüssel', { token: KEY }], ['abgelaufen/verändert', { token: alt }], ['selbst unterschrieben', { token: selbst }], ['ohne Unterschrift', { token: ohne }], ['gelöschtes Konto', weg]]) {
    const r = await fn(f, k, { plan: 'plus', interval: 'yearly', action: 'apply' })
    soll('Z3', `${f}, ${was}: 401`, r.s === 401, r.kurz)
  }
  soll('Z3', 'kein einziger Aufruf beim Anbieter, Konto und Abo unberührt', (await geld('_stand')).log.length === vorher && da(opfer) && (await geld('_stand')).abos[p.abo.id].status === 'active')
})

await teil('Z4 Angaben des Aufrufers', async () => {
  const a = await konto(), b = await konto()
  await fn('create-checkout', a, { plan: 'plus', interval: 'yearly', price: 'price_1cent', user_id: b.id, product: 'coach_pro', customer: 'cus_fremd', amount: 1, success_url: 'https://evil.example', metadata: { user_id: b.id, product: 'coach_pro' }, 'metadata[user_id]': b.id }, { origin: 'https://evil.example' })
  const f = (await geld('_stand')).log.at(-1).felder
  soll('Z4', 'Kasse: Preis, Konto, Stufe und Rücksprung bestimmt der Server', f['line_items[0][price]'] === 'price_athlete_plus_y' && f['metadata[user_id]'] === a.id && f['subscription_data[metadata][user_id]'] === a.id && f['metadata[product]'] === 'athlete_plus' && !f.customer && f.success_url.startsWith('https://kydon.app/') && !JSON.stringify(f).includes('evil'), f['line_items[0][price]'])
  for (const body of [{ plan: 'athlete_pro', interval: 'yearly' }, { plan: 'termin', interval: 'yearly' }, { plan: 'plus', interval: 'once' }, { plan: '__proto__', interval: 'yearly' }, { plan: 'constructor', interval: 'yearly' }, { plan: ['plus'], interval: 'yearly' }, null, []]) { const r = await fn('create-checkout', a, body); soll('Z4', `Kasse mit ${JSON.stringify(body)}: abgewiesen ohne Absturz`, r.s === 400, r.kurz) }
  const gekauft = await kaufen(a)
  const r = await fn('billing-portal', b, { customer: gekauft.abo.customer, user_id: a.id }); soll('Z4', 'Portal: fremder Kunde im Körper wird nicht gelesen', r.s === 404, r.kurz)
  const c = await fn('change-plan', b, { action: 'apply', plan: 'pro', user_id: a.id, subscription: gekauft.abo.id }); soll('Z4', 'Wechsel: fremdes Abo im Körper wird nicht gelesen', c.s === 409 && c.j.error === 'no_subscription', c.kurz)
  const d = await fn('delete-account', b, { user_id: a.id, p_user_id: a.id }); soll('Z4', 'Löschen: nur das eigene Konto', d.s === 200 && da(a) && !da(b) && zeilen(a) === 'athlete_plus:active', `${d.kurz}, fremd ${zeilen(a)}`)
  const e = await konto(), st = []
  for (const [p, m, k] of [['entitlements', 'POST', { user_id: e.id, product: 'coach_pro', status: 'active' }], [`entitlements?user_id=eq.${a.id}`, 'PATCH', { product: 'athlete_pro' }], ['rpc/delete_account_data', 'POST', { p_user_id: a.id }], ['rpc/log_security_event', 'POST', { p_event: 'account_deleted', p_detail: {} }], ['security_events', 'POST', { event: 'account_deleted', detail: {} }]]) for (const wer of [e, a, null]) { const x = await rest(p, wer, m, k); if (x.ok && (await x.text()) !== '[]') st.push(`${m} ${p}`) }
  soll('Z6', 'Freischaltung, Löschfunktion und Löschvermerk sind für Angemeldete und Fremde nicht schreibbar', st.length === 0 && zeilen(e) === '' && zeilen(a) === 'athlete_plus:active', st)
})

await teil('Z5 Ein Kauf', async () => {
  for (const [was, plaene] of [['zweimal dieselbe Stufe', ['plus', 'plus']], ['Plus und Pro', ['plus', 'pro']]]) {
    await geld('_steuern', { neu: true })
    const k = await konto(), k2 = await anmelden(k)
    const [x, y] = await Promise.all([fn('create-checkout', k, { plan: plaene[0], interval: 'yearly' }), fn('create-checkout', k2, { plan: plaene[1], interval: 'yearly' })])
    const kassen = [x, y].filter((r) => r.s === 200).map((r) => r.j.url.split('/').pop()), eins = new Set(kassen).size
    for (const id of new Set(kassen)) { const p = await geld('_bezahlen', { id }); console.log('        Webhook:', await hook('checkout.session.completed', p.kasse), await hook('customer.subscription.updated', p.abo)) }
    const st = await geld('_stand')
    soll('Z5', `${was}, zwei Geräte, beide Kassen bezahlt: ein laufendes Abo`, laufend(st).length === 1, `${eins} Kassen, laufend: ${laufend(st).join(', ')}; Freischaltung: ${zeilen(k)}; Vermerk für den Betreiber: ${sql(`select count(*) from public.security_events where event like 'billing%' and occurred_at > now() - interval '20 seconds'`)}`)
    const portal = await fn('billing-portal', k); const kunde = (await geld('_stand')).log.at(-1).felder.customer
    const imPortal = Object.values(st.abos).filter((a) => a.customer === kunde).length
    if (laufend(st).length > 1) console.log(`        im Kundenportal sichtbar: ${imPortal} von ${laufend(st).length} (${portal.kurz})`)
    const d = await fn('delete-account', k), nach = await geld('_stand')
    for (const id of laufend(nach).map((x) => x.split('/')[0])) console.log('        nächste Meldung zu diesem Abo (Verlängerung, bereits abgebucht):', await hook('customer.subscription.updated', nach.abos[id]), '→', (await geld('_stand')).abos[id].status)
    soll('Z7', `${was}: nach dem Löschen läuft kein Abo weiter`, d.s === 200 && laufend(nach).length === 0, `${d.kurz}, laufend: ${laufend(nach).join(', ') || 'keins'}`)
  }
  await geld('_steuern', { neu: true })
  const k = await konto(); await kaufen(k)
  const viele = await Promise.all(Array.from({ length: 5 }, () => fn('create-checkout', k, { plan: 'plus', interval: 'yearly' })))
  soll('Z5', 'nach dem Kauf fünf gleichzeitige Kassen: keine', viele.every((r) => r.s === 409), viele.map((r) => r.kurz))
  await geld('_steuern', { verzug: 300 })
  const zwei = await Promise.all([1, 2].map(() => fn('change-plan', k, { action: 'apply', plan: 'pro' })))
  const st = await geld('_stand')
  soll('Z5', 'Wechsel doppelt getippt: ein Abo, eine Zeile', laufend(st).length === 1 && zeilen(k) === 'athlete_pro:active', `${zwei.map((r) => r.kurz)}; ${zeilen(k)}; Preiswechsel beim Anbieter: ${st.log.filter((l) => l.felder['items[0][price]']).length}`)
})

await teil('Z6 Meldungen', async () => {
  const k = await konto(), r = await fn('create-checkout', k, { plan: 'plus', interval: 'yearly' }), p = await geld('_bezahlen', { id: r.j.url.split('/').pop() })
  const falsch = [await hook('checkout.session.completed', p.kasse, { secret: 'x' }), await hook('checkout.session.completed', p.kasse, { alter: 301 }), await hook('checkout.session.completed', p.kasse, { alter: -400 })]
  const roh = JSON.stringify({ type: 'checkout.session.completed', data: { object: p.kasse } })
  for (const h of [{}, { 'Stripe-Signature': '' }, { 'Stripe-Signature': `t=${Math.floor(Date.now() / 1000)},v1=` }]) falsch.push(String((await fetch(`${API}/functions/v1/stripe-webhook`, { method: 'POST', headers: h, body: roh })).status))
  soll('Z6', 'falsche, alte, künftige, leere und fehlende Unterschrift: 400, nichts frei', falsch.every((x) => x.startsWith('400')) && zeilen(k) === '', falsch.map((x) => x.slice(0, 3)))
  await Promise.all(Array.from({ length: 6 }, (_, i) => hook(i % 2 ? 'customer.subscription.updated' : 'checkout.session.completed', i % 2 ? p.abo : p.kasse)))
  soll('Z6', 'sechs gleichzeitige und vertauschte Meldungen: eine Zeile', zeilen(k) === 'athlete_plus:active', zeilen(k))
  const alt = structuredClone(p.abo); await geld('_steuern', { abos: { [p.abo.id]: { ...p.abo, status: 'canceled' } } })
  await hook('customer.subscription.deleted', { ...p.abo, status: 'canceled' }); await hook('customer.subscription.updated', alt); await hook('checkout.session.completed', p.kasse)
  soll('Z6', 'Kündigung, danach die älteren Meldungen: bleibt gekündigt', zeilen(k) === 'athlete_plus:canceled', zeilen(k))
  const q = await kaufen(k); await hook('customer.subscription.deleted', { ...p.abo, status: 'canceled' })
  soll('Z6', 'neu gekauft, dann spätes Ende des alten Abos: neues bleibt frei', zeilen(k) === 'athlete_plus:active', `${zeilen(k)} (${q.abo.id})`)
  await geld('_steuern', { stoerung: { 'GET /v1/subscriptions/': 500 } })
  const g = await hook('customer.subscription.updated', q.abo); soll('Z6', 'Anbieter beim Nachlesen gestört: 500, damit wiederholt wird', g.startsWith('500'), g)
})

const spur = (k) => { // Jede Zeile der ganzen Datenbank, in der Kennung oder Adresse des Kontos steht.
  const dump = docker('exec', 'supabase_db_projekt', 'pg_dump', '-U', 'supabase_admin', '-d', 'postgres', '--data-only', '--column-inserts', '--rows-per-insert=1'); const t = {}
  for (const l of dump.split('\n')) if (l.includes(k.id) || l.includes(k.email) || (k.marke && l.includes(k.marke))) { const n = l.match(/^INSERT INTO (\S+)/)?.[1] ?? 'Folgezeile'; t[n] = (t[n] ?? 0) + 1 }
  return t
}
// Der Stand der Datenbank kann älter sein als die Funktionen (Stufe 1 der Einspielung): Einträge in
// Tabellen oder Spalten, die es dort nicht gibt, entfallen und werden genannt.
const ohneFehlendes = (text) => {
  const gibt = new Set(sql(`select table_schema||'.'||table_name||'.'||column_name from information_schema.columns where table_schema in ('public','storage')`).split('\n')), weg = new Set()
  const aus = text.replace(/insert into ([\w.]+)\(([\w,]+)\)[^;]*;/g, (ganz, t, sp) => { const n = t.includes('.') ? t : `public.${t}`; if (sp.split(',').every((c) => gibt.has(`${n}.${c}`))) return ganz; weg.add(n); return '' })
  if (weg.size) console.log('        in dieser Datenbank nicht vorhanden:', [...weg].join(', ')); return aus
}
function fuellen(a, b, c) { // a: Trainer und Athlet zugleich, b: sein Athlet mit Konto, c: Teammitglied
  a.marke = `MARKE-${a.id.slice(0, 8)}`; b.marke = `MARKE-${b.id.slice(0, 8)}`; c.marke = `MARKE-${c.id.slice(0, 8)}`
  sql(ohneFehlendes(`do $$ declare a uuid:='${a.id}'; b uuid:='${b.id}'; c uuid:='${c.id}'; ma text:='${a.marke}'; mb text:='${b.marke}'; mc text:='${c.marke}'; ea uuid; eb uuid; kl uuid; t uuid; td uuid; asm uuid; res uuid; pa uuid; pb uuid; u uuid; m text; begin
  insert into profiles(id,display_name,is_coach) values (a,ma,true),(b,mb,false),(c,mc,true) on conflict (id) do update set display_name=excluded.display_name, is_coach=excluded.is_coach;
  insert into accounts(id,display_name,role) values (a,ma,'coach'),(b,mb,'athlete'),(c,mc,'coach') on conflict (id) do update set display_name=excluded.display_name;
  insert into athletes(user_id,created_by,first_name,contact_email) values (a,a,ma,ma) on conflict (user_id) do update set first_name=excluded.first_name returning id into ea;
  insert into athletes(user_id,created_by,first_name) values (b,b,mb) on conflict (user_id) do update set first_name=excluded.first_name returning id into eb;
  insert into athletes(user_id,created_by,first_name) values (null,a,ma||' Klient') returning id into kl;
  insert into coach_athlete_links(coach_id,athlete_id,status,can_edit) values (a,eb,'active',true),(a,kl,'active',true) on conflict (coach_id,athlete_id) do update set status='active',can_edit=true;
  insert into teams(owner_id,name) values (a,ma) returning id into t;
  insert into team_members(team_id,user_id,role) values (t,c,'coach');
  insert into team_invites(team_id,token_hash,email) values (t,ma,ma);
  insert into athlete_invitations(athlete_id,coach_id,email,token_hash) values (kl,a,ma,ma);
  insert into coach_branding(coach_id,company_name) values (a,ma);
  select id into td from test_definitions limit 1;
  if td is null then insert into test_definitions(slug,category,dimension,primary_metric,primary_unit) values ('z'||a,(enum_range(null::test_category))[1],(enum_range(null::performance_dimension))[1],'x','x') returning id into td; end if;
  insert into plan_assignments(coach_id,athlete_id,name,payload) values (a,eb,ma,'{}') returning id into pa;
  insert into plan_assignment_moves(assignment_id,session_key,from_day,to_day) values (pa,ma,'2026-01-01','2026-01-02');
  insert into plan_assignment_results(assignment_id,session_key,day) values (pa,ma,'2026-01-01');
  insert into health_shares(owner_id,coach_id,athlete_id,category,envelope,payload) values (b,a,mb,'lab',repeat('x',120),'v1.'||mb),(a,c,ma,'lab',repeat('x',120),'v1.'||ma);
  insert into push_events(id,kind,athlete_user,coach_id) overriding system value values ((random()*1e9)::bigint,'result',b,a);
  foreach u in array array[a,b,c] loop m:=case u when a then ma when b then mb else mc end;
    insert into ai_consents(user_id,version) values (u,'1'); insert into ai_usage(user_id,month) values (u,'2026-12');
    insert into analytics_events(event_name,user_id,session_id,properties) values ('app_open',u,gen_random_uuid(),jsonb_build_object('m',m));
    insert into athlete_documents(owner_id,athlete_id,schema_version,document) values (u,m,1,jsonb_build_object('m',m));
    insert into athlete_series(owner_id,athlete_id,kind,entry_id,day,payload) values (u,m,'diary',m,'2026-01-01','{}');
    insert into calendar_feeds(user_id,token_hash,ics) values (u,md5(m)||md5(m),'BEGIN:VCALENDAR'||m);
    insert into coach_usage(owner_id) values (u); insert into entitlements(user_id,product,status,source) values (u,'athlete_termin','active','stripe');
    insert into health_connections(user_id,provider,external_account_id) values (u,'apple_health',m);
    insert into health_entries(owner_id,athlete_id,entry_id,payload) values (u,m,m,'v1.'||m);
    insert into push_agenda(user_id,kind,due_at) values (u,'competition',now()); insert into push_due(user_id,due_at) values (u,now());
    insert into push_log(id,kind,sender,recipient) overriding system value values ((random()*1e9)::bigint,'coach',u,u);
    insert into push_prefs(user_id) values (u); insert into push_subscriptions(user_id,endpoint,p256dh,auth) values (u,'https://x.test/'||m,m,m); insert into push_training(user_id,due_at) values (u,now());
    insert into sensitive_consents(user_id,version) values (u,'1'); insert into shared_checkins(owner_id,day,energy) values (u,'2026-01-01',3);
    insert into sync_revisions(owner_id) values (u) on conflict do nothing;
    insert into storage.objects(bucket_id,name,owner,owner_id) values ('avatars',u||'.png',u,u::text),('branding',u||'/logo.png',u,u::text);
  end loop;
  foreach u in array array[ea,eb,kl] loop m:=case u when eb then mb else ma end;
    insert into assessments(athlete_id,coach_id,title,created_by) values (u,a,m,a) returning id into asm;
    insert into biometric_entries(athlete_id,body_weight_kg,notes,created_by) values (u,80,m,a);
    insert into test_results(athlete_id,assessment_id,test_definition_id,notes,created_by) values (u,asm,td,m,a) returning id into res;
    insert into result_metrics(result_id,metric_key,value) values (res,m,1); insert into test_result_stages(result_id,stage_index) values (res,0);
    insert into reports(athlete_id,coach_id,assessment_id,storage_path,created_by) values (u,a,asm,m,a);
    insert into storage.objects(bucket_id,name,owner,owner_id) values ('reports',u||'/'||m||'.pdf',a,a::text);
  end loop; end $$`))
}
const ohneKennungA = (t) => Object.fromEntries(Object.entries(t).sort())

await teil('Z7 Löschen räumt alles', async () => {
  const a = await konto('coach'), b = await konto(), c = await konto('coach')
  fuellen(a, b, c)
  const leer = sql(`select string_agg(relname, ',') from pg_class where relnamespace='public'::regnamespace and relkind='r' and relname not in ('performance_norms','test_definition_translations','push_releases') and (xpath('/row/n/text()', query_to_xml('select count(*) as n from public.'||quote_ident(relname),false,true,'')))[1]::text='0'`)
  soll('Z7', 'Vorbedingung: jede Tabelle mit Personenbezug hat Zeilen', leer === '', leer)
  const vA = spur(a), vB = spur(b), vC = spur(c); console.log('        vorher A:', JSON.stringify(vA))
  const r = await fn('delete-account', a); soll('Z7', 'Trainer und Athlet in einem löscht', r.s === 200 && !da(a), r.kurz)
  const nA = spur(a), nB = spur(b), nC = spur(c)
  const fach = Object.fromEntries(Object.entries(nA).filter(([t]) => t.startsWith('public.') && t !== 'public.security_events'))
  soll('Z7', 'keine Fachtabelle enthält noch Kennung, Adresse oder Inhalt', Object.keys(fach).length === 0, fach)
  const uebrig = Object.fromEntries(Object.entries(nA).filter(([t]) => t.startsWith('storage.')))
  soll('Z7', 'keine Dateien (Bild, Firmenlogo, Bericht) des Kontos bleiben', Object.keys(uebrig).length === 0, uebrig)
  soll('Z7', 'keine Kennung oder Adresse in Protokollen und Anmeldedienst', Object.keys(nA).every((t) => t.startsWith('storage.') || t in fach), Object.fromEntries(Object.entries(nA).filter(([t]) => !t.startsWith('storage.') && !(t in fach))))
  for (const [n, v, x] of [['Athlet mit Konto', vB, nB], ['Teammitglied', vC, nC]]) {
    const diff = Object.fromEntries(Object.keys({ ...v, ...x }).filter((t) => v[t] !== x[t]).map((t) => [t, `${v[t] ?? 0}→${x[t] ?? 0}`]))
    const erlaubt = ['public.coach_athlete_links', 'public.team_members', 'public.plan_assignments', 'public.health_shares', 'public.push_events', 'public.security_events']
    soll('Z7', `${n}: nur die Beziehung fällt weg, eigene Daten bleiben`, Object.keys(diff).every((t) => erlaubt.includes(t)), diff)
  }
  const nochDa = sql(`select count(*) from public.test_results r join public.athletes x on x.id=r.athlete_id where x.user_id='${b.id}'`); soll('Z7', 'Messungen des Athleten, die der Trainer angelegt hat, bleiben beim Athleten', nochDa === '1', nochDa)
})

await teil('Z8 Abbruch an jeder Stufe', async () => {
  const sperre = (tab, wann, id, spalte) => sqlAdmin(`create or replace function public.pruef_sperre() returns trigger language plpgsql as $$ begin if ${wann === 'insert' ? `new.event='account_deleted'` : `old.${spalte}='${id}'`} then raise exception 'GEHEIM-sperre'; end if; return ${wann === 'insert' ? 'new' : 'old'}; end $$; create trigger pruef_sperre before ${wann} on ${tab} for each row execute function public.pruef_sperre()`)
  const frei = (tab) => sqlAdmin(`drop trigger if exists pruef_sperre on ${tab}`)
  const stufen = [
    ['Abos lesen', () => geld('_steuern', { stoerung: { 'GET /v1/subscriptions': 500 } }), () => geld('_steuern', { stoerung: {} }), 'ganz'],
    ['Abo beenden', () => geld('_steuern', { stoerung: { 'DELETE /v1/subscriptions': 500 } }), () => geld('_steuern', { stoerung: {} }), 'ganz'],
    ['Löschvermerk', () => sperre('public.security_events', 'insert'), () => frei('public.security_events'), 'ganz'],
    ['Fachdaten (letzte Tabelle)', (k) => sperre('public.accounts', 'delete', k.id, 'id'), () => frei('public.accounts'), 'ganz'],
    ['Anmeldeeintrag', (k) => sperre('auth.users', 'delete', k.id, 'id'), () => frei('auth.users'), 'halb'],
  ]
  for (const [was, an, aus, erwartet] of OHNE ? stufen.slice(3) : stufen) {
    await geld('_steuern', { neu: true })
    const k = await konto(), p = OHNE ? null : await kaufen(k)
    sql(`insert into public.athlete_documents(owner_id,athlete_id,schema_version,document) values ('${k.id}','x',1,'{}')`)
    await an(k); let r; try { r = await fn('delete-account', k) } finally { await aus() }
    const docs = sql(`select count(*) from public.athlete_documents where owner_id='${k.id}'`)
    soll('Z8', `${was} scheitert: kein «erledigt», Daten ${erwartet === 'ganz' ? 'vollständig' : 'weg'}, Konto da`, r.s >= 500 && !r.j.ok && da(k) && docs === (erwartet === 'ganz' ? '1' : '0'), `${r.kurz}, Dokumente ${docs}`)
    soll('Z10', `${was}: Antwort verrät nichts Inneres`, !/GEHEIM|whsec|sk_test|service_role/.test(r.text))
    const w = await fn('delete-account', k); soll('Z8', `${was}: zweiter Anlauf räumt alles`, w.s === 200 && !da(k) && (OHNE || (await geld('_stand')).abos[p.abo.id].status === 'canceled'), w.kurz)
  }
  const k = await konto(); if (!OHNE) await kaufen(k); const beide = await Promise.all([fn('delete-account', k), fn('delete-account', await anmelden(k))])
  soll('Z8', 'zwei gleichzeitige Löschungen: keine meldet Misserfolg nach getaner Arbeit', !da(k) && beide.every((r) => r.s === 200 || r.s === 401), beide.map((r) => r.kurz))
})

await teil('Z9 Andere Geräte', async () => {
  const k = await konto(), k2 = await anmelden(k)
  sql(`insert into public.athlete_documents(owner_id,athlete_id,schema_version,document) values ('${k.id}','x',1,'{}')`)
  await fn('delete-account', k)
  const s = (r) => r.status
  soll('Z9', 'zweites Gerät: Anmeldung ungültig, Erneuern und neue Anmeldung scheitern', s(await fetch(`${API}/auth/v1/user`, { headers: kopf(k2) })) >= 400 && s(await fetch(`${API}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: kopf(), body: JSON.stringify({ refresh_token: k2.refresh }) })) >= 400 && !(await anmelden(k)).token)
  const st = []
  for (const [t, body] of [['athlete_documents', { owner_id: k.id, athlete_id: 'n', schema_version: 1, document: {} }], ['athlete_series', { owner_id: k.id, athlete_id: 'n', kind: 'diary', entry_id: 'n', day: '2026-01-01', payload: {} }], ['health_entries', { owner_id: k.id, athlete_id: 'n', entry_id: 'n', payload: 'v1.x' }], ['athletes', { user_id: k.id, created_by: k.id, first_name: 'Geist' }], ['athletes', { created_by: k.id, first_name: 'Geist2' }], ['shared_checkins', { owner_id: k.id, day: '2026-01-01', energy: 1 }], ['team_invites', { team_id: k.id, token_hash: 'x' }]]) { const r = await rest(t, k2, 'POST', body); if (r.ok) st.push(t) }
  const ps = await rest('rpc/push_series', k2, 'POST', { p_owner: k.id, p_rows: [] }); void ps
  soll('Z9', 'mit dem noch gültigen Schlüssel des zweiten Geräts lässt sich nichts mehr anlegen', st.length === 0, st)
  const r = await rest('athlete_documents', k2); soll('Z9', 'und nichts mehr lesen', (await r.text()).replace(/\s/g, '') === '[]' || !r.ok)
  soll('Z9', 'nach den Versuchen keine Spur in Fachtabellen', Object.keys(spur(k)).filter((t) => t.startsWith('public.') && t !== 'public.security_events').length === 0)
})

await teil('Z10 Fehlerantworten', async () => {
  const k = await konto(); await kaufen(k); const frisch = await konto()
  for (const code of [400, 402, 429, 500]) {
    await geld('_steuern', { stoerung: { 'POST /v1/': code, 'GET /v1/': code, 'DELETE /v1/': code } })
    for (const [f, wer, body] of [['create-checkout', frisch, { plan: 'plus', interval: 'yearly' }], ['billing-portal', k], ['change-plan', k, { action: 'preview', plan: 'pro' }], ['delete-account', k]]) { const r = await fn(f, wer, body); soll('Z10', `${f}, Anbieter ${code}: Fehlerkennung ohne Innenleben`, r.s >= 500 && !!r.j.error && !/GEHEIM/.test(r.text), r.kurz) }
  }
  soll('Z10', 'Konto steht nach allen Störungen noch', da(k) && zeilen(k) === 'athlete_plus:active')
  const log = execFileSync('sh', ['-c', 'docker logs --since 40s supabase_edge_runtime_projekt 2>&1'], { encoding: 'utf8' }); soll('Z10', 'Protokoll der Funktionen ohne Schlüssel, Zugang und Adresse', !/sk_test|whsec_|eyJ[A-Za-z0-9]{10}/.test(log) && !log.includes(k.email))
})

console.log(`\n${gut} erfüllt, ${mangel.length} Mängel`); for (const m of mangel) console.log(` - ${m}`)
