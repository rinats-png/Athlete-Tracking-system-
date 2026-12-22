import { expect, test } from '@playwright/test'
import { anfrage, ausfuehren, dokumente, festhalten, konto, reihen, rpc, sql, zaehler, type Antwort, type Konto } from './stack'

/**
 * Eigenes Profil getrennt vom Teambestand (20261222140000_personal_profile.sql),
 * am echten lokalen Stack über die öffentliche Schnittstelle. Entwurf:
 * docs/sprint/ROLLE-BEIDES-ENTWURF.md.
 */

const protokoll: { fall: string; ist: string; ok: boolean }[] = []
function pruefen(fall: string, ist: unknown, ok: boolean) {
  protokoll.push({ fall, ist: typeof ist === 'string' ? ist : JSON.stringify(ist).slice(0, 200), ok })
  expect.soft(ok, `${fall}: ${JSON.stringify(ist)}`).toBe(true)
}
test.afterAll(() => {
  if (protokoll.length > 0) festhalten(`persoenlich-${protokoll[0].fall.split(' ')[0]}-${Date.now()}`, protokoll)
})

const leer = (a: Antwort) => a.status === 200 && Array.isArray(a.body) && a.body.length === 0
const verweigert = (a: Antwort) => a.status === 401 || a.status === 403
const ohneWirkung = (a: Antwort) => verweigert(a) || leer(a)
const kurz = (a: Antwort) => `${a.status} ${JSON.stringify(a.body)?.slice(0, 160)}`
const code = (a: Antwort) => (a.body as { code?: string } | null)?.code

const GEBOREN = '2026-01-02T03:04:05.000Z'
const TABELLEN = ['personal_documents', 'personal_series', 'personal_sync_revisions', 'moved_profiles', 'sensitive_consent_scopes'] as const
const neueKennung = () => `own-${crypto.randomUUID()}`
const doc = (id: string, name = '', createdAt = GEBOREN) => ({ id, name, isSelf: name === '', createdAt, results: [{ id: 'r1', score: 3000 }] })
const tag = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10)
const reihe = (id: string, entry: string, kg: number | null, expected: number | null = null) => ({ athlete_id: id, kind: 'diary', entry_id: entry, day: tag(0), ...(kg == null ? { deleted: true } : { payload: { weightKg: kg, sleepHours: 7 } }), expected, device_id: 'pruef', schema_version: 1 })
const einwilligen = (k: Konto, scope: string, granted = true) => rpc(k.token, 'set_sensitive_consent', { p_scope: scope, p_granted: granted, p_version: '2026-10-13', p_age_confirmed: granted })
const persoenlich = (k: Konto) => sql<{ athlete_id: string; document: Record<string, unknown>; deleted_at: string | null; revision: number }>(`select * from public.personal_documents where owner_id = '${k.id}' order by athlete_id`)
const eigeneReihen = (k: Konto) => sql<{ athlete_id: string; entry_id: string; payload: Record<string, unknown>; deleted_at: string | null }>(`select * from public.personal_series where owner_id = '${k.id}' order by entry_id`)
const uebernehmen = (k: Konto, zusatz: Record<string, unknown> = {}) =>
  rpc(k.token, 'claim_own_profile', { p_from: 'athlete-1', p_created_at: GEBOREN, p_to: neueKennung(), p_revision: dokumente(k.id).find((d) => d.athlete_id === 'athlete-1')?.revision, ...zusatz })

/** Ein Trainer mit eigenem Profil (`athlete-1`, ein Tag gelöscht) und einer betreuten Person. */
async function trainer(name: string): Promise<Konto> {
  const k = await konto(name, 'coach')
  for (const [id, wer] of [['athlete-1', ''], ['betreut', 'Pruefperson']]) {
    expect((await anfrage(k.token, 'POST', '/rest/v1/athlete_documents', { owner_id: k.id, athlete_id: id, schema_version: 1, document: doc(id, wer), device_id: 'pruef' })).status).toBe(201)
  }
  const da = await rpc(k.token, 'push_series', { p_owner: k.id, p_rows: [reihe('athlete-1', 'd1', 80), reihe('athlete-1', 'd2', 81), reihe('betreut', 'd1', 60)] })
  const rev = (da.body as { revision: number }[])[1].revision
  expect((await rpc(k.token, 'push_series', { p_owner: k.id, p_rows: [reihe('athlete-1', 'd2', null, rev)] })).body).toMatchObject([{ status: 'ok' }])
  return k
}

async function imTeam(inhaber: Konto, name: string): Promise<Konto> {
  const m = await konto(name, 'coach')
  ausfuehren(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${inhaber.id}', 'coach_team', 'active', 'pruefung', now()) on conflict do nothing`)
  await rpc(inhaber.token, 'create_team', { p_name: 'Pruefteam' })
  ausfuehren(`insert into public.team_members (team_id, user_id, role) select t.id, '${m.id}', 'coach' from public.teams t where t.owner_id = '${inhaber.id}'`)
  return m
}

test('Zugriff: Mitglied, ehemaliges Mitglied, Fremder und Unangemeldete sehen nichts Eigenes', async () => {
  const k = await trainer('pers-zugriff')
  await einwilligen(k, 'own')
  const kennung = (await uebernehmen(k)).body as string
  pruefen('Z0 Übernahme gelungen', kennung, /^own-/.test(kennung))
  const mitglied = await imTeam(k, 'pers-mitglied')
  const frueher = await imTeam(k, 'pers-frueher')
  ausfuehren(`delete from public.team_members where user_id = '${frueher.id}'`)
  const fremd = await konto('pers-fremd', 'coach')
  const team = await anfrage(mitglied.token, 'GET', `/rest/v1/athlete_documents?owner_id=eq.${k.id}&select=athlete_id,deleted_at,document`)
  pruefen('Z1 Mitglied arbeitet im Teambestand (Gegenprobe)', kurz(team), Array.isArray(team.body) && team.body.some((d) => d.athlete_id === 'betreut' && d.deleted_at == null))
  pruefen('Z2 vom eigenen Profil sieht es nur einen leeren Grabstein', kurz(team), JSON.stringify((team.body as Record<string, unknown>[]).find((d) => d.athlete_id === 'athlete-1')?.document) === '{}')
  const spur = await anfrage(mitglied.token, 'GET', `/rest/v1/athlete_series?owner_id=eq.${k.id}&athlete_id=eq.athlete-1&select=payload`)
  pruefen('Z3 auch die Zeitreihen sind dort leer', kurz(spur), Array.isArray(spur.body) && spur.body.length === 2 && spur.body.every((r) => JSON.stringify(r.payload) === '{}'))
  const stand = () => JSON.stringify([persoenlich(k), eigeneReihen(k), sql(`select * from public.moved_profiles where owner_id = '${k.id}'`), sql(`select * from public.sensitive_consent_scopes where user_id = '${k.id}'`)])
  const vorher = stand()
  for (const [wer, token] of [['Mitglied', mitglied.token], ['ehemaliges Mitglied', frueher.token], ['Fremder', fremd.token], ['ohne Anmeldung', null]] as const) {
    for (const t of TABELLEN) {
      const spalte = t === 'sensitive_consent_scopes' ? 'user_id' : 'owner_id'
      const lesen = await anfrage(token, 'GET', `/rest/v1/${t}?${spalte}=eq.${k.id}`)
      pruefen(`Z4 ${wer} liest ${t}`, kurz(lesen), ohneWirkung(lesen))
      const alles = await anfrage(token, 'GET', `/rest/v1/${t}`)
      pruefen(`Z5 ${wer} liest ${t} ohne Filter`, kurz(alles), !JSON.stringify(alles.body).includes(k.id))
      const aendern = await anfrage(token, 'PATCH', `/rest/v1/${t}?${spalte}=eq.${k.id}`, t === 'sensitive_consent_scopes' ? { version: 'x' } : { [spalte]: k.id })
      pruefen(`Z6 ${wer} ändert ${t}`, kurz(aendern), ohneWirkung(aendern))
      const weg = await anfrage(token, 'DELETE', `/rest/v1/${t}?${spalte}=eq.${k.id}`)
      pruefen(`Z7 ${wer} löscht ${t}`, kurz(weg), ohneWirkung(weg))
    }
    const unter = await anfrage(token, 'POST', '/rest/v1/personal_documents', { owner_id: k.id, athlete_id: neueKennung(), schema_version: 1, document: {} })
    pruefen(`Z8 ${wer} legt unter fremder owner_id an`, kurz(unter), verweigert(unter))
    const push = await rpc(token, 'push_personal_series', { p_rows: [reihe(kennung, 'fremd', 1)] })
    pruefen(`Z9 ${wer} schreibt Zeitreihen: nie beim Inhaber`, kurz(push), token == null ? verweigert(push) : !eigeneReihen(k).some((r) => r.entry_id === 'fremd'))
    const umzug = await rpc(token, 'moved_in_pool', { p_owner: k.id })
    const erlaubt = wer === 'Mitglied'
    pruefen(`Z10 ${wer}: Umzugsvermerk`, kurz(umzug), erlaubt ? JSON.stringify(umzug.body) === JSON.stringify([{ athlete_id: 'athlete-1', created_at: GEBOREN }]) : ohneWirkung(umzug))
  }
  pruefen('Z11 Datenbank: eigenes Profil unverändert', 'verglichen', stand() === vorher)
  const vor = zaehler(k.id)
  expect((await rpc(k.token, 'push_personal_series', { p_rows: [reihe(kennung, 'd9', 79)] })).body).toMatchObject([{ status: 'ok' }])
  pruefen('Z12 eigener Eintrag bewegt den Zähler des Teams nicht', [vor, zaehler(k.id)], vor === zaehler(k.id))
  const spurlos = await anfrage(fremd.token, 'POST', '/rest/v1/athlete_documents', { owner_id: k.id, athlete_id: 'athlete-1', schema_version: 1, document: doc('athlete-1') })
  pruefen('Z14 Fremde erfahren nichts von der Übernahme', kurz(spurlos), code(spurlos) === '42501')
  for (const [wer, token] of [['Fremder', fremd.token], ['ohne Anmeldung', null]] as const) {
    for (const [t, zeile] of [['athlete_documents', { schema_version: 1, document: {} }], ['athlete_series', { kind: 'diary', entry_id: 'x', day: tag(0), payload: {} }]] as const) {
      const [moved, nie] = await Promise.all(['athlete-1', 'athlete-7'].map((athlete_id) => anfrage(token, 'POST', `/rest/v1/${t}`, { owner_id: k.id, athlete_id, ...zeile })))
      pruefen(`Z15 ${wer}: ${t} antwortet bei übernommener Kennung wie bei jeder anderen`, `${kurz(moved)} / ${kurz(nie)}`, verweigert(moved) && moved.status === nie.status && code(moved) === code(nie))
    }
  }
  for (const f of ['lock_personal_revision', 'move_health_rows', 'keep_moved_profile_out', 'keep_moved_series_out', 'mirror_sensitive_consent']) {
    const r = await rpc(k.token, f, f === 'move_health_rows' ? { p_owner: k.id, p_from: 'a', p_to: 'b' } : {})
    pruefen(`Z13 interne Funktion ${f} von aussen`, kurz(r), r.status === 404 || verweigert(r))
  }
})

test('Übernahme: vollständig, ohne Wiederkehr von Gelöschtem, genau einmal', async () => {
  const k = await trainer('pers-umzug')
  const arzt = await konto('pers-arzt', 'coach')
  ausfuehren(`insert into public.health_entries (owner_id, athlete_id, entry_id, payload) values ('${k.id}', 'athlete-1', 'h1', 'v1.alt'), ('${k.id}', 'betreut', 'h1', 'v1.andere')`)
  ausfuehren(`insert into public.health_shares (owner_id, coach_id, athlete_id, category, envelope, payload) values ('${k.id}', '${arzt.id}', 'athlete-1', 'lab', repeat('x', 200), 'v1.y')`)
  const ohne = await uebernehmen(k)
  pruefen('U1 ohne Einwilligung für eigene Angaben: abgewiesen', kurz(ohne), code(ohne) === '42501' && persoenlich(k).length === 0)
  ausfuehren(`insert into public.sensitive_consent_scopes (user_id, scope, version, age_confirmed) values ('${k.id}', 'own', '1', false)`)
  const jung = await uebernehmen(k)
  pruefen('U18 Einwilligung ohne Altersbestätigung genügt nicht', kurz(jung), code(jung) === '42501')
  ausfuehren(`delete from public.sensitive_consent_scopes where user_id = '${k.id}'`)
  await einwilligen(k, 'managed')
  const falsch = await uebernehmen(k)
  pruefen('U2 die Einwilligung für Betreute genügt nicht', kurz(falsch), code(falsch) === '42501' && persoenlich(k).length === 0)
  await einwilligen(k, 'own')
  const alt = await uebernehmen(k, { p_revision: 0 })
  pruefen('U3 veralteter Stand: abgewiesen, nichts verändert', kurz(alt), code(alt) === '40001' && persoenlich(k).length === 0 && dokumente(k.id).every((d) => d.deleted_at == null))
  const andere = await uebernehmen(k, { p_created_at: '2020-01-01T00:00:00.000Z' })
  pruefen('U4 andere Person unter derselben Kennung: abgewiesen', kurz(andere), code(andere) === '40001')
  const form = await uebernehmen(k, { p_to: 'own-1' })
  pruefen('U5 falsche Form der neuen Kennung', kurz(form), code(form) === '22023')

  const gut = await uebernehmen(k)
  const id = gut.body as string
  const [p] = persoenlich(k)
  pruefen('U6 Dokument vollständig unter der neuen Kennung', kurz(gut), p?.athlete_id === id && JSON.stringify(p.document) === JSON.stringify(sql<{ d: unknown }>(`select '${JSON.stringify({ ...doc('athlete-1'), id })}'::jsonb d`)[0].d))
  const r = eigeneReihen(k)
  pruefen('U7 Reihen samt Grabstein, der ohne Inhalt', r, r.length === 2 && r[0].payload.weightKg === 80 && r[0].deleted_at == null && r[1].deleted_at != null && JSON.stringify(r[1].payload) === '{}')
  const nochmal = await rpc(k.token, 'push_personal_series', { p_rows: [reihe(id, 'd2', 81)] })
  pruefen('U17 die Frist des übernommenen Grabsteins beginnt neu', r[1].deleted_at, Date.now() - Date.parse(r[1].deleted_at ?? '') < 60_000 * 10)
  pruefen('U8 zweites Gerät lädt Gelöschtes nicht neu hoch', kurz(nochmal), (nochmal.body as { status: string }[])[0].status === 'conflict' && eigeneReihen(k)[1].deleted_at != null)
  pruefen('U9 die betreute Person bleibt unberührt', 'verglichen', dokumente(k.id).find((d) => d.athlete_id === 'betreut')?.document.name === 'Pruefperson' && reihen(k.id).find((x) => x.athlete_id === 'betreut')?.payload.weightKg === 60)
  const gesund = sql(`select athlete_id, payload from public.health_entries where owner_id = '${k.id}' order by payload`)
  pruefen('U10 Gesundheitsangaben ziehen mit, fremde nicht', gesund, JSON.stringify(gesund) === JSON.stringify([{ athlete_id: id, payload: 'v1.alt' }, { athlete_id: 'betreut', payload: 'v1.andere' }]))
  const frei = await anfrage(k.token, 'DELETE', `/rest/v1/health_shares?owner_id=eq.${k.id}&athlete_id=eq.${id}`)
  pruefen('U11 Freigabe unter der neuen Kennung widerrufbar', kurz(frei), Array.isArray(frei.body) && frei.body.length === 1 && sql(`select 1 from public.health_shares where owner_id = '${k.id}'`).length === 0)

  ausfuehren(`insert into public.health_entries (owner_id, athlete_id, entry_id, payload) values ('${k.id}', 'athlete-1', 'h2', 'v1.spaet')`)
  const zweiter = await uebernehmen(k, { p_revision: 1 })
  pruefen('U12 zweiter Aufruf: dieselbe Kennung, kein zweites Profil', kurz(zweiter), zweiter.body === id && persoenlich(k).length === 1)
  pruefen('U13 nachgereichte Gesundheitszeile zieht nach', 'Datenbank', sql(`select 1 from public.health_entries where owner_id = '${k.id}' and athlete_id = '${id}' and entry_id = 'h2'`).length === 1)
  ausfuehren(`insert into public.health_entries (owner_id, athlete_id, entry_id, payload, updated_at) values ('${k.id}', 'athlete-1', 'h1', 'v1.veraltet', now() + interval '1 hour')`)
  await uebernehmen(k, { p_revision: 1 })
  pruefen('U16 eine nachgereichte alte Fassung überschreibt keine Gesundheitsangabe', 'Datenbank', sql<{ payload: string }>(`select payload from public.health_entries where owner_id = '${k.id}' and athlete_id = '${id}' and entry_id = 'h1'`)[0]?.payload === 'v1.alt')
  for (const kennung of ['athlete-1', id]) ausfuehren(`insert into public.health_shares (owner_id, coach_id, athlete_id, category, envelope, payload) values ('${k.id}', '${arzt.id}', '${kennung}', 'lab', repeat('x', 200), 'v1.z')`)
  await uebernehmen(k, { p_revision: 1 })
  await anfrage(k.token, 'DELETE', `/rest/v1/health_shares?owner_id=eq.${k.id}&athlete_id=eq.${id}`)
  pruefen('U19 ein Widerruf der Freigabe lässt keine zweite Abschrift stehen', 'Datenbank', sql(`select 1 from public.health_shares where owner_id = '${k.id}'`).length === 0)
  const betreut = await uebernehmen(k, { p_from: 'betreut', p_revision: dokumente(k.id).find((d) => d.athlete_id === 'betreut')?.revision })
  pruefen('U14 kein zweites eigenes Profil', kurz(betreut), code(betreut) === '23505' && persoenlich(k).length === 1)
  const direkt = await anfrage(k.token, 'POST', '/rest/v1/personal_documents', { owner_id: k.id, athlete_id: neueKennung(), schema_version: 1, document: {} })
  pruefen('U15 auch nicht direkt', kurz(direkt), code(direkt) === '23505')
})

test('Zwei gleichzeitige Übernahmen ergeben ein Profil', async () => {
  const k = await trainer('pers-gleich')
  await einwilligen(k, 'own')
  const antworten = await Promise.all(Array.from({ length: 4 }, () => uebernehmen(k)))
  pruefen('G1 alle erhalten dieselbe Kennung', antworten.map(kurz), new Set(antworten.map((a) => a.body)).size === 1 && persoenlich(k).length === 1)
})

test('Wettlauf: eine alte Fassung schreibt neue Zeitreihen, während übernommen wird', async () => {
  for (let i = 0; i < 8; i++) {
    const k = await trainer(`pers-lauf${i}`)
    await einwilligen(k, 'own')
    const schreiben = (n: number) => anfrage(k.token, 'POST', '/rest/v1/athlete_series', { owner_id: k.id, athlete_id: 'athlete-1', kind: 'diary', entry_id: `neu${n}`, day: tag(0), payload: { weightKg: 83 }, device_id: 'alt', schema_version: 1 })
    await Promise.all([uebernehmen(k), ...Array.from({ length: 12 }, (_, n) => schreiben(n))])
    // Verlor die Übernahme gegen einen Schreibvorgang, wiederholt sie das Gerät.
    if (persoenlich(k).length === 0) await uebernehmen(k)
    const lebend = reihen(k.id).filter((r) => r.athlete_id === 'athlete-1' && (r.deleted_at == null || JSON.stringify(r.payload) !== '{}'))
    pruefen(`L${i} im Teambestand lebt danach keine Zeile`, lebend.length, persoenlich(k).length === 1 && lebend.length === 0)
  }
})

test('Keine Wiederkehr in den Teambestand', async () => {
  const k = await trainer('pers-wieder')
  const mitglied = await imTeam(k, 'pers-wieder-m')
  await einwilligen(k, 'own')
  expect((await uebernehmen(k)).status).toBe(200)
  const grab = () => dokumente(k.id).find((d) => d.athlete_id === 'athlete-1')
  const inhalt = () => JSON.stringify([grab()?.document, grab()?.deleted_at])
  const vorher = inhalt()
  for (const [wer, token] of [['Mitglied', mitglied.token], ['altes Gerät des Inhabers', k.token]] as const) {
    const heben = await anfrage(token, 'PATCH', `/rest/v1/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.athlete-1`, { deleted_at: null, document: doc('athlete-1') })
    pruefen(`W1 ${wer}: «Meine behalten» schreibt nichts`, kurz(heben), leer(heben) && inhalt() === vorher)
    const ohneDatum = await anfrage(token, 'PATCH', `/rest/v1/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.athlete-1`, { deleted_at: null, document: { results: [{ id: 'x' }] } })
    pruefen(`W2 ${wer}: auch nicht ohne createdAt`, kurz(ohneDatum), leer(ohneDatum) && inhalt() === vorher)
    const neu = await anfrage(token, 'POST', '/rest/v1/athlete_documents', { owner_id: k.id, athlete_id: 'athlete-1', schema_version: 1, document: doc('athlete-1') })
    pruefen(`W3 ${wer}: Neuanlage trifft auf den Grabstein`, kurz(neu), code(neu) === '23505')
    const zeile = await rpc(token, 'push_series', { p_owner: k.id, p_rows: [reihe('athlete-1', 'neu', 82)] })
    pruefen(`W4 ${wer}: keine neue Zeitreihe`, kurz(zeile), (zeile.body as { status: string }[])[0].status === 'gone')
    // So schreibt eine früher ausgelieferte Fassung: ohne `deleted_at` am Dokument, Zeitreihen direkt.
    await anfrage(token, 'PATCH', `/rest/v1/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.athlete-1`, { document: doc('athlete-1') })
    pruefen(`W9 ${wer}: alte Fassung füllt den Grabstein nicht`, grab(), JSON.stringify(grab()?.document) === '{}' && grab()?.deleted_at != null)
    for (const entry of ['d1', 'ganz-neu']) {
      const direkt = await anfrage(token, 'POST', '/rest/v1/athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', [{ owner_id: k.id, athlete_id: 'athlete-1', kind: 'diary', entry_id: entry, day: tag(0), payload: { weightKg: 83 }, device_id: 'alt', schema_version: 1, deleted_at: null }], { prefer: 'resolution=merge-duplicates,return=representation' })
      pruefen(`W10 ${wer}: alte Fassung belebt die Zeitreihe ${entry} nicht`, kurz(direkt), direkt.status < 300 && reihen(k.id).filter((x) => x.athlete_id === 'athlete-1').every((x) => x.deleted_at != null && JSON.stringify(x.payload) === '{}'))
    }
    await anfrage(token, 'PATCH', `/rest/v1/athlete_series?owner_id=eq.${k.id}&athlete_id=eq.athlete-1`, { payload: { weightKg: 84 } })
    pruefen(`W11 ${wer}: auch kein Inhalt in den Grabsteinen der Zeitreihen`, 'Datenbank', reihen(k.id).filter((x) => x.athlete_id === 'athlete-1').every((x) => JSON.stringify(x.payload) === '{}'))
    const schmuggel = await anfrage(token, 'POST', '/rest/v1/athlete_documents', { owner_id: k.id, athlete_id: neueKennung(), schema_version: 1, document: {} })
    pruefen(`W5 ${wer}: eigene Kennung gehört nicht ins Team`, kurz(schmuggel), code(schmuggel) === '23514')
  }
  // Aufbewahrung: der Grabstein eines Umzugs überlebt, andere laufen ab.
  ausfuehren(`alter table public.athlete_documents disable trigger user; update public.athlete_documents set deleted_at = now() - interval '100 days' where owner_id = '${k.id}'; alter table public.athlete_documents enable trigger user; select public.purge_expired()`)
  pruefen('W6 nach 90 Tagen steht nur noch dieser Grabstein', dokumente(k.id).map((d) => d.athlete_id), JSON.stringify(dokumente(k.id).map((d) => d.athlete_id)) === '["athlete-1"]')
  await anfrage(k.token, 'DELETE', `/rest/v1/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.athlete-1`)
  const danach = await anfrage(k.token, 'POST', '/rest/v1/athlete_documents', { owner_id: k.id, athlete_id: 'athlete-1', schema_version: 1, document: doc('athlete-1') })
  pruefen('W7 auch ohne Grabstein keine Neuanlage', kurz(danach), dokumente(k.id).length === 0)
  const andere = await anfrage(k.token, 'POST', '/rest/v1/athlete_documents', { owner_id: k.id, athlete_id: 'athlete-1', schema_version: 1, document: doc('athlete-1', 'Andere Person', '2026-05-05T00:00:00.000Z') })
  pruefen('W8 eine andere Person darf athlete-1 heissen', kurz(andere), andere.status === 201)
  const reihe8 = await rpc(k.token, 'push_series', { p_owner: k.id, p_rows: [reihe('athlete-1', 'andere', 70)] })
  pruefen('W12 und eigene Zeitreihen haben', kurz(reihe8), reihen(k.id).some((x) => x.entry_id === 'andere' && x.payload.weightKg === 70))
  await anfrage(k.token, 'PATCH', `/rest/v1/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.athlete-1`, { document: doc('athlete-1') })
  pruefen('W13 das alte Profil überschreibt sie nicht', dokumente(k.id)[0]?.document, dokumente(k.id)[0]?.document.name === 'Andere Person')
  await anfrage(k.token, 'PATCH', `/rest/v1/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.athlete-1`, { document: { ...doc('athlete-1', 'Neuer Name', '2026-05-05T00:00:00.000Z') } })
  pruefen('W14 ihre eigenen Änderungen kommen an', dokumente(k.id)[0]?.document, dokumente(k.id)[0]?.document.name === 'Neuer Name')
})

test('Einwilligungen: Bereiche getrennt, alte Fassungen eingeschlossen', async () => {
  const k = await konto('pers-einw', 'coach')
  const stand = () => Object.fromEntries(sql<{ scope: string; w: string | null }>(`select scope, withdrawn_at w from public.sensitive_consent_scopes where user_id = '${k.id}'`).map((r) => [r.scope, r.w == null]))
  const alteApp = { user_id: k.id, version: '2026-10-13', kind: 'coach', age_confirmed: true, withdrawn_at: null }
  await anfrage(k.token, 'POST', '/rest/v1/sensitive_consents', alteApp)
  pruefen('E1 alte Trainererklärung gilt nur für Betreute', stand(), JSON.stringify(stand()) === '{"managed":true}')
  await einwilligen(k, 'own')
  pruefen('E2 eigene Einwilligung kommt dazu', stand(), stand().own === true && stand().managed === true)
  await einwilligen(k, 'own', false)
  pruefen('E3 Widerruf wirkt nur im Bereich', stand(), stand().own === false && stand().managed === true)
  // Ausgelieferte Fassungen räumten sonst die Angaben der Betreuten.
  const alteZeile = () => sql<{ w: string | null; kind: string }>(`select withdrawn_at w, kind from public.sensitive_consents where user_id = '${k.id}'`)[0]
  pruefen('E4 alte Fassungen behalten die Einwilligung für Betreute', alteZeile(), alteZeile().w == null)
  await einwilligen(k, 'own')
  await anfrage(k.token, 'POST', '/rest/v1/sensitive_consents?on_conflict=user_id', { ...alteApp, version: 'alt' }, { prefer: 'resolution=merge-duplicates,return=representation' })
  pruefen('E11 das alte Ja überschreibt kein geltendes neueres', 'Datenbank', sql<{ version: string }>(`select version from public.sensitive_consent_scopes where user_id = '${k.id}' and scope = 'managed'`)[0].version === '2026-10-13')
  await einwilligen(k, 'managed', false)
  pruefen('E8 Widerruf für Betreute erreicht alte Fassungen', alteZeile(), alteZeile().w != null)
  await einwilligen(k, 'own')
  pruefen('E9 das eigene Ja gibt Betreute dort nicht frei', alteZeile(), alteZeile().w != null)
  await einwilligen(k, 'managed')
  pruefen('E10 ein neues Ja für Betreute hebt den alten Widerruf auf', alteZeile(), alteZeile().w == null && alteZeile().kind === 'coach')
  await einwilligen(k, 'own')
  await anfrage(k.token, 'POST', '/rest/v1/sensitive_consents?on_conflict=user_id', alteApp, { prefer: 'resolution=merge-duplicates,return=representation' })
  await anfrage(k.token, 'PATCH', `/rest/v1/sensitive_consents?user_id=eq.${k.id}&withdrawn_at=is.null`, { withdrawn_at: new Date().toISOString() })
  pruefen('E5 Widerruf aus einer alten Fassung wirkt überall', stand(), stand().own === false && stand().managed === false)
  const ohneAlter = await rpc(k.token, 'set_sensitive_consent', { p_scope: 'own', p_granted: true, p_version: '1', p_age_confirmed: false })
  pruefen('E6 ohne Altersbestätigung keine Einwilligung', kurz(ohneAlter), ohneAlter.status >= 400 && stand().own === false)
  const direkt = await anfrage(k.token, 'PATCH', `/rest/v1/sensitive_consent_scopes?user_id=eq.${k.id}`, { withdrawn_at: null })
  pruefen('E7 Nachweis nicht direkt schreibbar', kurz(direkt), ohneWirkung(direkt))
})

test('Meldungen, Zählung und Kontolöschung', async () => {
  const k = await trainer('pers-rest')
  const coach = await konto('pers-coach', 'coach')
  ausfuehren(`insert into public.coach_athlete_links (coach_id, athlete_id, status) select '${coach.id}', a.id, 'active' from public.athletes a where a.user_id = '${k.id}'`)
  const meldungen = () => sql<{ n: number }>(`select count(*)::int n from public.push_events where athlete_user = '${k.id}'`)[0].n
  await einwilligen(k, 'own')
  const vor = meldungen()
  const id = (await uebernehmen(k)).body as string
  pruefen('M1 die Übernahme meldet nichts', [vor, meldungen()], meldungen() === vor)
  await rpc(k.token, 'push_series', { p_owner: k.id, p_rows: [reihe('betreut', 'neu', 61)] })
  pruefen('M2 Einträge Betreuter sind keine Aktivität des Inhabers', [vor, meldungen()], meldungen() === vor)
  await rpc(k.token, 'push_personal_series', { p_rows: [reihe(id, 'neu', 79)] })
  pruefen('M3 ein eigener Eintrag meldet sich beim eigenen Trainer', [vor, meldungen()], meldungen() === vor + 1)
  await anfrage(k.token, 'PATCH', `/rest/v1/personal_documents?owner_id=eq.${k.id}&athlete_id=eq.${id}`, { deleted_at: new Date().toISOString() })
  pruefen('M4 gelöschtes eigenes Profil: Dokument und Reihen leer', 'Datenbank', JSON.stringify(persoenlich(k)[0].document) === '{}' && eigeneReihen(k).every((r) => r.deleted_at != null && JSON.stringify(r.payload) === '{}'))
  const jetzt = meldungen()
  await rpc(k.token, 'push_series', { p_owner: k.id, p_rows: [reihe('betreut', 'spaeter', 62)] })
  pruefen('M7 auch danach melden Einträge Betreuter nichts', [jetzt, meldungen()], meldungen() === jetzt)
  ausfuehren(`alter table public.personal_documents disable trigger user; update public.personal_documents set deleted_at = now() - interval '100 days' where owner_id = '${k.id}'; alter table public.personal_documents enable trigger user; select public.purge_expired()`)
  pruefen('M8 der Grabstein eines übernommenen Profils bleibt nach 90 Tagen', persoenlich(k).length, persoenlich(k).length === 1)
  const neu = await anfrage(k.token, 'POST', '/rest/v1/personal_documents', { owner_id: k.id, athlete_id: neueKennung(), schema_version: 1, document: {} })
  pruefen('M5 danach ist ein neues möglich', kurz(neu), neu.status === 201)
  ausfuehren(`select public.delete_account_data('${k.id}')`)
  const rest = TABELLEN.map((t) => sql(`select 1 from public.${t} where ${t === 'sensitive_consent_scopes' ? 'user_id' : 'owner_id'} = '${k.id}'`).length)
  pruefen('M6 Kontolöschung nimmt alles mit', rest, rest.every((n) => n === 0))
})
