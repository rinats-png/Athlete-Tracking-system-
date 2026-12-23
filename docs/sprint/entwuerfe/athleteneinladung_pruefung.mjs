/**
 * Prüffälle zum ENTWURF `athleteneinladung.sql` (A16: E1, E2, E3, E6, E7, E8, E9, E10, E11, E14)
 * gegen einen LOKALEN Supabase-Stapel. Nie gegen ein echtes Projekt.
 *
 *   API_URL ANON_KEY SERVICE_ROLE_KEY DB_URL   aus `npx supabase status -o env`
 *   DB_CONTAINER                               Name des Datenbank-Containers (Protokollsuche)
 *   node athleteneinladung_pruefung.mjs
 */
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const { API_URL, ANON_KEY, SERVICE_ROLE_KEY, DB_URL, DB_CONTAINER } = process.env
for (const [k, v] of Object.entries({ API_URL, DB_URL })) {
  if (!/(127\.0\.0\.1|localhost)/.test(v ?? '')) throw new Error(`${k} muss lokal sein`)
}

const sql = (q) => execFileSync('psql', [DB_URL, '-At', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8' }).trim()
const lit = (v) => (v == null ? 'null' : `'${String(v).replaceAll("'", "''")}'`)

async function http(path, { token, method = 'GET', body, key = ANON_KEY } = {}) {
  const res = await fetch(API_URL + path, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${token ?? key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: body && JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, data: text ? JSON.parse(text) : null, text }
}
const rpc = (u, fn, args = {}) => http(`/rest/v1/rpc/${fn}`, { token: u?.token, method: 'POST', body: args })

async function account(name, { coach = false } = {}) {
  const email = `${name}-${randomUUID().slice(0, 8)}@example.test`
  const password = randomUUID()
  const made = await http('/auth/v1/admin/users', { method: 'POST', key: SERVICE_ROLE_KEY, body: { email, password, email_confirm: true, user_metadata: { first_name: name } } })
  const signed = await http('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })
  const u = { id: made.data.id, token: signed.data.access_token }
  if (coach) sql(`update public.profiles set is_coach = true where id = ${lit(u.id)}`)
  return u
}
function person(coach, birthDate, local = `athlete-${randomUUID().slice(0, 8)}`) {
  const doc = JSON.stringify({ id: local, profile: birthDate === undefined ? {} : { birthDate }, results: [] })
  sql(`insert into public.athlete_documents (owner_id, athlete_id, schema_version, document) values (${lit(coach.id)}, ${lit(local)}, 1, ${lit(doc)}::jsonb)`)
  return local
}
/** Tag relativ zu heute (Serveruhr). */
const day = (years, days = 0) => sql(`select ((now() at time zone 'utc')::date - interval '${years} years' + interval '${days} days')::date`)
const ADULT = '1995-05-05'
const invite = async (coach, birth = ADULT) => {
  const local = person(coach, birth)
  const r = await rpc(coach, 'coach_invite_create', { p_athlete_local_id: local })
  return { local, ...r.data }
}
const accept = async (u, token, birth = ADULT) => (await rpc(u, 'coach_invite_accept', { p_token: token, p_birth_date: birth })).data
const links = (coach, athlete) => sql(`select count(*) from public.coach_athlete_links l join public.athletes a on a.id = l.athlete_id where l.coach_id = ${lit(coach.id)} and a.user_id = ${lit(athlete.id)}`)

/** Athlet mit allem, was ein Trainer lesen könnte; gibt die Athletenkennung zurück. */
function prepare(a) {
  const ath = sql(`select id from public.athletes where user_id = ${lit(a.id)}`)
  sql(`update public.athletes set first_name = 'Name-a', birth_date = '1995-05-05', contact_email = 'kontakt@example.test', notes = 'Notiz' where id = ${lit(ath)}`)
  sql(`insert into public.biometric_entries (athlete_id, body_weight_kg) values (${lit(ath)}, 70) on conflict do nothing`)
  sql(`insert into public.shared_checkins (owner_id, day, energy, soreness, stress) values (${lit(a.id)}, current_date, 3, 3, 3) on conflict do nothing`)
  return ath
}
const NOTHING = { birth_date: false, contact: false, notes: false, avatar: false, records: false, checkins: false }
/** Was der Trainer gerade lesen kann, über die echte Schnittstelle. */
async function sees(c, a, ath) {
  const row = (await rpc(c, 'coach_linked_athletes')).data.find((r) => r.athlete_id === ath)
  const direct = (await http(`/rest/v1/athletes?id=eq.${ath}&select=birth_date,contact_email,notes`, { token: c.token })).data[0]
  return {
    birth_date: Boolean(row?.birth_date ?? direct?.birth_date),
    contact: Boolean(row?.contact_email ?? direct?.contact_email),
    notes: Boolean(row?.notes ?? direct?.notes),
    avatar: (await rpc(c, 'can_view_user_avatar', { p_user_id: a.id })).data === true,
    records: (await http(`/rest/v1/biometric_entries?athlete_id=eq.${ath}&select=id`, { token: c.token })).data.length > 0,
    checkins: (await rpc(c, 'coach_shared_checkins', { p_since: day(0, -7) })).data.some((r) => r.athlete_id === ath),
  }
}

const results = []
let current = ''
const check = (name, ok, info = '') => {
  results.push({ id: current, name, ok: Boolean(ok) })
  console.log(`${ok ? 'ok  ' : 'ROT '} ${current} ${name}${ok ? '' : ` -> ${info}`}`)
}
const note = (text) => console.log(`     ${current} Befund: ${text}`)

const coach = await account('coach', { coach: true })

current = 'E1'
{
  let single = true
  for (let i = 0; i < 8; i++) {
    const c = await account('c1', { coach: true })
    const inv = await invite(c)
    const [a, b] = [await account('a'), await account('b')]
    const [ra, rb] = await Promise.all([accept(a, inv.token), accept(b, inv.token)])
    const total = Number(links(c, a)) + Number(links(c, b))
    single &&= [ra.ok, rb.ok].filter(Boolean).length === 1 && total === 1
  }
  check('zwei gleichzeitige Annahmen: genau eine Verknüpfung (8 Durchgänge)', single)
  const inv = await invite(coach)
  const [a, b] = [await account('a'), await account('b')]
  await accept(a, inv.token)
  check('verbrauchter Link wirkt nicht noch einmal', (await accept(b, inv.token)).reason === 'invalid')
}

current = 'E2'
{
  const inv = await invite(coach)
  check('Ablauf 14 Tage nach der Serveruhr', sql(`select round(extract(epoch from expires_at - created_at) / 86400, 3) from public.coach_invites where token_hash = public.coach_invite_hash(${lit(inv.token)})`) === '14.000')
  const a = await account('a')
  sql(`update public.coach_invites set expires_at = now() + interval '5 seconds' where token_hash = public.coach_invite_hash(${lit(inv.token)})`)
  check('kurz vor Ablauf gültig', (await rpc(a, 'coach_invite_preview', { p_token: inv.token })).data.ok)
  sql(`update public.coach_invites set expires_at = now() - interval '1 second' where token_hash = public.coach_invite_hash(${lit(inv.token)})`)
  check('eine Sekunde danach: Vorschau ungültig', (await rpc(a, 'coach_invite_preview', { p_token: inv.token })).data.reason === 'invalid')
  check('eine Sekunde danach: Zusage ungültig', (await accept(a, inv.token)).reason === 'invalid')
  check('keine Zeitangabe vom Gerät in den Funktionen', sql(`select count(*) from pg_proc where proname like 'coach_invite%' and pg_get_function_arguments(oid) ~ 'timestamp'`) === '0')
}

current = 'E3'
{
  const inv = await invite(coach)
  const a = await account('a')
  const wrong = await rpc(a, 'coach_invite_accept', { p_token: inv.token + 'x', p_birth_date: ADULT })
  await accept(a, inv.token)
  const tables = sql(`select (select count(*) from public.coach_invites t where t::text like ${lit(`%${inv.token}%`)}) + (select count(*) from public.security_events t where t::text like ${lit(`%${inv.token}%`)}) + (select count(*) from public.coach_invite_attempts t where t::text like ${lit(`%${inv.token}%`)})`)
  check('Geheimnis in keiner Zeile', tables === '0')
  check('Spalte enthält den SHA-256-Prüfwert', sql(`select count(*) from public.coach_invites where token_hash = encode(sha256(convert_to(${lit(inv.token)}, 'UTF8')), 'hex')`) === '1')
  check('nicht in Fehlermeldungen', !wrong.text.includes(inv.token))
  if (DB_CONTAINER) {
    // Die eigenen psql-Abfragen dieses Skripts protokolliert der Server nicht (log_statement = ddl/none).
    const logs = execFileSync('sh', ['-c', `docker logs ${DB_CONTAINER} 2>&1`], { encoding: 'utf8', maxBuffer: 1 << 28 })
    check('nicht im Datenbankprotokoll', !logs.includes(inv.token))
  }
}

current = 'E6'
{
  const a = await account('a')
  const doc = JSON.stringify({ id: 'athlete-1', profile: { birthDate: ADULT }, results: [] })
  await http('/rest/v1/athlete_documents', { token: a.token, method: 'POST', body: { owner_id: a.id, athlete_id: 'athlete-1', schema_version: 1, document: JSON.parse(doc) } })
  sql(`insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload) values (${lit(a.id)}, 'athlete-1', 'diary', 'd1', current_date, '{"note":"x"}'::jsonb)`)
  prepare(a)
  const inv = await invite(coach)
  check('Zusage angenommen', (await accept(a, inv.token)).ok)
  check('genau eine Verknüpfung ohne Schreibrecht', sql(`select count(*) || '/' || bool_or(can_edit) from public.coach_athlete_links l join public.athletes t on t.id = l.athlete_id where t.user_id = ${lit(a.id)}`) === '1/false')
  const ath = sql(`select id from public.athletes where user_id = ${lit(a.id)}`)
  for (const table of ['athlete_documents', 'athlete_series', 'health_entries', 'health_shares', 'shared_checkins']) {
    const r = await http(`/rest/v1/${table}?owner_id=eq.${a.id}&select=*`, { token: coach.token })
    check(`Trainer liest nichts aus ${table}`, r.status !== 200 || r.data.length === 0, r.text.slice(0, 120))
  }
  await http(`/rest/v1/athlete_documents?owner_id=eq.${a.id}`, { token: a.token, method: 'PATCH', body: { document: { ...JSON.parse(doc), results: [{ id: 'r1' }] } } })
  await http('/rest/v1/athlete_series', { token: a.token, method: 'POST', body: { owner_id: a.id, athlete_id: 'athlete-1', kind: 'diary', entry_id: 'd2', day: day(0), payload: {} } })
  check('keine Aktivitätshinweise an den Trainer', sql(`select count(*) from public.push_events where athlete_user = ${lit(a.id)}`) === '0')
  const changed = await http(`/rest/v1/athletes?id=eq.${ath}`, { token: coach.token, method: 'PATCH', body: { notes: 'x' } })
  check('Trainer schreibt nichts am Athleten', changed.status !== 200 || changed.data.length === 0)
  const listed = (await rpc(coach, 'coach_invites_list')).data.find((i) => i.local_athlete_id === inv.local)
  check('Trainerliste nennt die verknüpfte Kennung', listed?.athlete_id === ath)
  const seen = await sees(coach, a, ath)
  check('nur der Name, sonst nichts', JSON.stringify(seen) === JSON.stringify(NOTHING), JSON.stringify(seen))
  check('Stammsatz athletes nicht direkt lesbar', (await http(`/rest/v1/athletes?id=eq.${ath}&select=*`, { token: coach.token })).data.length === 0)
  const row = (await rpc(coach, 'coach_linked_athletes')).data.find((r) => r.athlete_id === ath)
  check('Name ist da', row?.display_name === 'Name-a', JSON.stringify(row))
  check('direktes Setzen einer Freigabe durch den Trainer abgewiesen',
    (await http(`/rest/v1/coach_athlete_links?athlete_id=eq.${ath}`, { token: coach.token, method: 'PATCH', body: { share_records: true } })).status >= 400)
  check('Trainer hebt die Enge nicht auf',
    (await http(`/rest/v1/coach_athlete_links?athlete_id=eq.${ath}`, { token: coach.token, method: 'PATCH', body: { limited: false } })).status >= 400)
}

current = 'E6'
{
  // Vorhandene Verknüpfungen (nicht eng) verändert der Entwurf nicht.
  const c = await account('alt', { coach: true })
  const a = await account('alta')
  const ath = prepare(a)
  sql(`insert into public.coach_athlete_links (coach_id, athlete_id, status) values (${lit(c.id)}, ${lit(ath)}, 'active')`)
  const seen = await sees(c, a, ath)
  check('vorhandene Verknüpfung liest weiter wie bisher',
    seen.birth_date && seen.contact && seen.notes && seen.avatar && seen.records && seen.checkins, JSON.stringify(seen))
  sql(`insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload) values (${lit(a.id)}, 'athlete-1', 'diary', 'alt', current_date, '{}'::jsonb)`)
  check('vorhandene Verknüpfung: Aktivitätshinweis wie bisher', sql(`select count(*) from public.push_events where athlete_user = ${lit(a.id)}`) === '1')
}

current = 'E7'
{
  const c = await account('c7', { coach: true })
  const a = await account('a7')
  const ath = prepare(a)
  const inv = await invite(c)
  const { link_id } = await accept(a, inv.token)
  for (const what of ['birth_date', 'contact', 'notes', 'avatar', 'records', 'checkins']) {
    const on = (await rpc(a, 'coach_link_set_share', { p_link_id: link_id, p_what: what, p_on: true })).data
    const seen = await sees(c, a, ath)
    check(`${what}: freigegeben, und nur das`, on && JSON.stringify(seen) === JSON.stringify({ ...NOTHING, [what]: true }), JSON.stringify(seen))
    await rpc(a, 'coach_link_set_share', { p_link_id: link_id, p_what: what, p_on: false })
    const after = await sees(c, a, ath)
    check(`${what}: widerrufen, beim nächsten Zugriff weg`, JSON.stringify(after) === JSON.stringify(NOTHING), JSON.stringify(after))
  }
  const hint = async (id) => {
    await http('/rest/v1/athlete_series', { token: a.token, method: 'POST', body: { owner_id: a.id, athlete_id: 'athlete-1', kind: 'diary', entry_id: id, day: day(0), payload: {} } })
    return sql(`select count(*) from public.push_events where athlete_user = ${lit(a.id)}`)
  }
  check('Hinweise voreingestellt aus', (await hint('h1')) === '0')
  await rpc(a, 'coach_link_set_share', { p_link_id: link_id, p_what: 'notify', p_on: true })
  check('Hinweise je Verknüpfung einschaltbar', (await hint('h2')) === '1')
  await rpc(a, 'coach_link_set_share', { p_link_id: link_id, p_what: 'notify', p_on: false })
  check('und wieder aus', (await hint('h3')) === '1')
  check('Trainer gibt sich nichts selbst', (await rpc(c, 'coach_link_set_share', { p_link_id: link_id, p_what: 'records', p_on: true })).data === false)
  const x = await account('x7', { coach: true })
  check('Fremde geben nichts frei', (await rpc(x, 'coach_link_set_share', { p_link_id: link_id, p_what: 'records', p_on: true })).data === false)
  check('unbekannte Freigabe wird abgewiesen', (await rpc(a, 'coach_link_set_share', { p_link_id: link_id, p_what: 'alles', p_on: true })).data === false)
}

current = 'E8'
for (const side of ['Athlet', 'Trainer']) {
  const c = await account('c8', { coach: true })
  const a = await account('a8')
  const ath = prepare(a)
  const inv = await invite(c)
  const { link_id } = await accept(a, inv.token)
  for (const what of ['birth_date', 'records', 'checkins']) await rpc(a, 'coach_link_set_share', { p_link_id: link_id, p_what: what, p_on: true })
  sql(`insert into public.health_shares (owner_id, coach_id, athlete_id, category, envelope, payload) values (${lit(a.id)}, ${lit(c.id)}, 'athlete-1', 'lab', repeat('x', 120), 'v1.x')`)
  const plan = sql(`insert into public.plan_assignments (coach_id, athlete_id, name, payload, status, consent_attested_at) values (${lit(c.id)}, ${lit(ath)}, 'Plan', '{"format":"kydon-plan"}', 'accepted', now()) returning id`).split('\n')[0]
  const health = async () => (await http(`/rest/v1/health_shares?owner_id=eq.${a.id}&select=category`, { token: c.token })).data.length
  check(`${side}: vorher liest der Trainer die Freigaben`, (await sees(c, a, ath)).records && (await health()) === 1)
  check(`${side} trennt`, (await rpc(side === 'Athlet' ? a : c, 'coach_link_revoke', { p_link_id: link_id })).data === true)
  const seen = await sees(c, a, ath)
  check(`${side}: danach liest der Trainer nichts, auch nicht den Namen`,
    JSON.stringify(seen) === JSON.stringify(NOTHING) && (await rpc(c, 'coach_linked_athletes')).data.length === 0 && (await health()) === 0, JSON.stringify(seen))
  check(`${side}: der Athlet liest den Trainer nicht mehr`, (await http(`/rest/v1/profiles?id=eq.${c.id}&select=id`, { token: a.token })).data.length === 0)
  check(`${side}: angenommener Plan bleibt beim Athleten`, (await http(`/rest/v1/plan_assignments?id=eq.${plan}&select=id`, { token: a.token })).data.length === 1)
  check(`${side}: und ist für den Trainer weg`, (await http(`/rest/v1/plan_assignments?id=eq.${plan}&select=id`, { token: c.token })).data.length === 0)
  check(`${side}: Messungen im Bestand des Trainers bleiben`, sql(`select count(*) from public.athlete_documents where owner_id = ${lit(c.id)} and athlete_id = ${lit(inv.local)}`) === '1')
  // Die Athletenseite darf direkt wieder aktivieren; alte Freigaben kommen dabei nicht zurück.
  await http(`/rest/v1/coach_athlete_links?id=eq.${link_id}`, { token: a.token, method: 'PATCH', body: { status: 'active' } })
  const back = await sees(c, a, ath)
  check(`${side}: direkt reaktiviert, Freigaben bleiben aus`, JSON.stringify(back) === JSON.stringify(NOTHING), JSON.stringify(back))
  await rpc(a, 'coach_link_revoke', { p_link_id: link_id })
  const again = await invite(c)
  await accept(a, again.token)
  const fresh = await sees(c, a, ath)
  check(`${side}: neu verbunden beginnt wieder bei nichts`, JSON.stringify(fresh) === JSON.stringify(NOTHING) && (await health()) === 0, JSON.stringify(fresh))
}

current = 'E9'
{
  const create = async (birth) => (await rpc(coach, 'coach_invite_create', { p_athlete_local_id: person(coach, birth) })).data
  check('16. Geburtstag heute: erlaubt', (await create(day(16))).ok)
  check('15 Jahre 364 Tage: nicht', (await create(day(16, 1))).reason === 'age')
  check('fehlendes Geburtsdatum: nicht', (await create(undefined)).reason === 'age')
  check('leeres Geburtsdatum: nicht', (await create(null)).reason === 'age')
  check('unmögliches Datum: nicht', (await create('2001-02-31')).reason === 'age')
  const a = await account('a')
  const inv = await invite(coach)
  check('Zusage mit 15 J. 364 T.: nicht', (await accept(a, inv.token, day(16, 1))).reason === 'age')
  check('Zusage ohne Geburtsdatum: nicht', (await accept(a, inv.token, null)).reason === 'age')
  sql(`update public.athlete_documents set document = jsonb_set(document, '{profile,birthDate}', to_jsonb(${lit(day(15))}::text)) where owner_id = ${lit(coach.id)} and athlete_id = ${lit(inv.local)}`)
  check('Zusage, wenn der Trainerbestand inzwischen unter 16 sagt: nicht', (await accept(a, inv.token)).reason === 'age')
  const late = await invite(coach)
  sql(`delete from public.athlete_documents where owner_id = ${lit(coach.id)} and athlete_id = ${lit(late.local)}`)
  check('Trainerbestand nicht abgeglichen: keine Annahme, eigene Meldung', (await accept(a, late.token)).reason === 'not_synced')
  person(coach, ADULT, late.local)
  const b = await account('b')
  check('nach dem Abgleich gilt derselbe Link', (await accept(b, late.token)).ok)
  check('abgelehntes Alter verbraucht den Link nicht und verknüpft nicht', links(coach, a) === '0')
  check('29. Februar: am 28.2. noch 15, am 29.2. 16', sql(`select extract(year from age(date '2028-02-28', date '2012-02-29')) || '/' || extract(year from age(date '2028-02-29', date '2012-02-29'))`) === '15/16')
  const direct = await rpc(coach, 'coach_invite_old_enough', { p_birth: ADULT })
  check('interne Funktion nicht direkt aufrufbar', direct.status >= 400)
}

current = 'E10'
{
  const other = await account('x', { coach: true })
  const inv = await invite(coach)
  const id = sql(`select id from public.coach_invites where token_hash = public.coach_invite_hash(${lit(inv.token)})`)
  check('Fremde lesen die Tabelle nicht', (await http('/rest/v1/coach_invites?select=*', { token: other.token })).status >= 400)
  check('auch der Einladende liest sie nicht direkt', (await http('/rest/v1/coach_invites?select=*', { token: coach.token })).status >= 400)
  check('Liste zeigt Fremden nichts', (await rpc(other, 'coach_invites_list')).data.length === 0)
  check('direktes Einfügen in coach_invites abgewiesen', (await http('/rest/v1/coach_invites', { token: other.token, method: 'POST', body: { coach_id: other.id, local_athlete_id: 'x', token_hash: 'x' } })).status >= 400)
  check('für die Person eines anderen Trainers: nicht', (await rpc(other, 'coach_invite_create', { p_athlete_local_id: inv.local })).data.reason === 'unknown_athlete')
  await rpc(other, 'coach_invite_revoke', { p_invite_id: id })
  check('Fremde widerrufen nicht', sql(`select count(*) from public.coach_invites where id = ${lit(id)} and revoked_at is null`) === '1')
  const victim = await account('v')
  const vid = sql(`select id from public.athletes where user_id = ${lit(victim.id)}`)
  const old = await http('/rest/v1/athlete_invitations', { token: coach.token, method: 'POST', body: { athlete_id: vid, coach_id: coach.id, email: 'x@example.test', token_hash: randomUUID() } })
  check('alter Weg athlete_invitations geschlossen', old.status >= 400, old.text.slice(0, 120))
  const link = await http('/rest/v1/coach_athlete_links', { token: coach.token, method: 'POST', body: { coach_id: coach.id, athlete_id: vid, status: 'pending' } })
  check('keine selbst angelegte Verknüpfung', link.status >= 400, link.text.slice(0, 120))
  check('ohne Anmeldung nichts', (await rpc(null, 'coach_invite_preview', { p_token: inv.token })).status >= 400)
  const guess = await account('g')
  for (let i = 0; i < 10; i++) await rpc(guess, 'coach_invite_preview', { p_token: `falsch-${i}` })
  check('nach 10 Fehlversuchen gebremst, auch mit richtigem Link', (await accept(guess, inv.token)).reason === 'rate_limited')
  const many = await account('m', { coach: true })
  const local = person(many, ADULT)
  let last
  for (let i = 0; i < 31; i++) last = (await rpc(many, 'coach_invite_create', { p_athlete_local_id: local })).data
  check('höchstens 30 Links je Tag', last.reason === 'rate_limited')
  check('nur ein offener Link je Person', sql(`select count(*) from public.coach_invites where coach_id = ${lit(many.id)} and accepted_at is null and revoked_at is null`) === '1')
}

current = 'E11'
{
  const inv = await invite(coach)
  check('eigene Einladung: nicht annehmbar', (await accept(coach, inv.token)).reason === 'own')
  const a = await account('a')
  const first = await accept(a, inv.token)
  const second = await invite(coach)
  check('bereits verknüpft: keine zweite', (await accept(a, second.token)).reason === 'already_linked' && links(coach, a) === '1')
  const stranger = await account('s')
  check('Fremde trennen nicht', (await rpc(stranger, 'coach_link_revoke', { p_link_id: first.link_id })).data === false)
  check('Athlet trennt', (await rpc(a, 'coach_link_revoke', { p_link_id: first.link_id })).data === true)
  const back = await http(`/rest/v1/coach_athlete_links?id=eq.${first.link_id}`, { token: coach.token, method: 'PATCH', body: { status: 'active' } })
  check('Trainer kann nicht selbst wieder verbinden', back.status >= 400, back.text.slice(0, 120))
  const third = await invite(coach)
  check('neue Einladung verbindet wieder, weiter nur eine Zeile', (await accept(a, third.token)).ok && links(coach, a) === '1')
}

current = 'E14'
{
  check('RLS auf beiden neuen Tabellen', sql(`select string_agg(relrowsecurity::text, ',') from pg_class where relname in ('coach_invites', 'coach_invite_attempts')`) === 'true,true')
  const c = await account('del', { coach: true })
  const a = await account('dela')
  const inv = await invite(c)
  await accept(a, inv.token)
  await invite(c)
  const remove = async (u) => {
    await rpc({ token: SERVICE_ROLE_KEY }, 'delete_account_data', { p_user_id: u.id })
    await http(`/auth/v1/admin/users/${u.id}`, { method: 'DELETE', key: SERVICE_ROLE_KEY })
  }
  await remove(a)
  check('Athlet gelöscht: angenommene Einladung und Verknüpfung weg', sql(`select (select count(*) from public.coach_invites where accepted_by = ${lit(a.id)}) + (select count(*) from public.coach_athlete_links where coach_id = ${lit(c.id)})`) === '0')
  await remove(c)
  check('Trainer gelöscht: alle Einladungen und Versuche weg', sql(`select (select count(*) from public.coach_invites where coach_id = ${lit(c.id)}) + (select count(*) from public.coach_invite_attempts where user_id = ${lit(c.id)})`) === '0')
}

const red = results.filter((r) => !r.ok)
console.log(`\n${results.length - red.length} grün, ${red.length} rot`)
process.exit(red.length ? 1 : 0)
