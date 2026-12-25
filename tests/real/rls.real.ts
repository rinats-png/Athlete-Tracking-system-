import { expect, test } from '@playwright/test'
import { anfrage, ausfuehren, dokumente, festhalten, konto, reihen, rpc, sql, zaehler, type Antwort, type Konto } from './stack'

/**
 * Zeilenschutz am echten lokalen Stack: jede Anfrage geht über die öffentliche
 * Schnittstelle mit dem Token eines synthetischen Kontos, wie sie ein
 * manipulierter Client stellen würde. Was danach WIRKLICH in der Datenbank
 * steht, wird daneben direkt nachgesehen: eine leere Antwort allein beweist nichts.
 */

const protokoll: { fall: string; ist: string; ok: boolean }[] = []
/** Ein Prüfpunkt: wird protokolliert und lässt den Fall am Ende rot werden, ohne die übrigen abzubrechen. */
function pruefen(fall: string, ist: unknown, ok: boolean) {
  protokoll.push({ fall, ist: typeof ist === 'string' ? ist : JSON.stringify(ist).slice(0, 200), ok })
  expect.soft(ok, `${fall}: ${JSON.stringify(ist)}`).toBe(true)
}
test.afterAll(() => {
  if (protokoll.length > 0) festhalten(`rls-${protokoll[0].fall.split(' ')[0]}-${Date.now()}`, protokoll)
})

const leer = (a: Antwort) => a.status === 200 && Array.isArray(a.body) && a.body.length === 0
const zeilen = (a: Antwort) => (Array.isArray(a.body) ? a.body.length : -1)
const verweigert = (a: Antwort) => a.status === 401 || a.status === 403
/** Verweigert oder ohne Wirkung. Eine falsch gestellte Anfrage (400) zählt NICHT: sie beweist nichts. */
const ohneWirkung = (a: Antwort) => verweigert(a) || leer(a)
const kurz = (a: Antwort) => `${a.status} ${JSON.stringify(a.body)?.slice(0, 120)}`

const dok = (owner: string, id: string, werte: number[] = [3000]) => ({ owner_id: owner, athlete_id: id, schema_version: 1, document: { id, results: werte.map((v, i) => ({ id: `r${i}`, score: v })) }, device_id: 'pruef' })
const reihe = (id: string, entry = 'd1', kg = 80) => ({ athlete_id: id, kind: 'diary', entry_id: entry, day: '2026-12-01', payload: { day: '2026-12-01', weightKg: kg }, expected: null, device_id: 'pruef', schema_version: 1 })

/** Ein Konto mit Dokument, Tagebucheintrag und einer Freigabe. */
async function bestueckt(name: string, role: 'athlete' | 'coach' = 'athlete'): Promise<Konto> {
  const k = await konto(name, role)
  expect((await anfrage(k.token, 'POST', '/rest/v1/athlete_documents', dok(k.id, 'eigen'))).status).toBe(201)
  expect((await rpc(k.token, 'push_series', { p_owner: k.id, p_rows: [reihe('eigen')] })).body).toMatchObject([{ status: 'ok' }])
  return k
}

test('Abdeckung: jede Tabelle mit Zeilenschutz, jedes Konto mit Identitätszeilen', async () => {
  const offen = sql<{ t: string }>(`select c.relname t from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity`)
  pruefen('A1 Tabellen ohne RLS', offen, offen.length === 0)
  const ohneRegel = sql<{ t: string }>(`select c.relname t from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) order by 1`)
  // Ohne Regel heisst: für Clients ganz zu. Das ist zulässig, soll aber dastehen.
  for (const { t } of ohneRegel) {
    const k = await konto('rls-zu')
    const lesen = await anfrage(k.token, 'GET', `/rest/v1/${t}?limit=1`)
    pruefen(`A2 ohne Regel und für Clients geschlossen: ${t}`, kurz(lesen), ohneWirkung(lesen))
  }
  const sichten = sql<{ v: string }>(`select c.relname v from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'v' and not coalesce(c.reloptions::text, '') ~ 'security_invoker=(true|on)'`)
  pruefen('A3 Sichten ohne security_invoker', sichten, sichten.length === 0)
  for (const role of ['athlete', 'coach'] as const) {
    const k = await konto(`rls-neu-${role}`, role)
    const da = sql<{ a: number; p: number; t: number }>(`select (select count(*) from public.accounts where id = '${k.id}') a, (select count(*) from public.profiles where id = '${k.id}') p, (select count(*) from public.athletes where user_id = '${k.id}') t`)[0]
    pruefen(`A4 neues Konto (${role}): accounts, profiles, athletes`, da, da.a === 1 && da.p === 1 && da.t === 1)
  }
})

test('Bestand: fremde Konten und Unangemeldete kommen nicht heran', async () => {
  const a = await bestueckt('rls-a')
  const b = await bestueckt('rls-b')
  const vorher = JSON.stringify([dokumente(a.id), reihen(a.id), zaehler(a.id)])
  const eigen = await anfrage(a.token, 'GET', '/rest/v1/athlete_documents?select=athlete_id')
  pruefen('B0 eigenes Dokument lesbar', kurz(eigen), zeilen(eigen) === 1)
  for (const [wer, token] of [['fremdes Konto', b.token], ['ohne Anmeldung', null]] as const) {
    for (const t of ['athlete_documents', 'athlete_series', 'sync_revisions']) {
      const lesen = await anfrage(token, 'GET', `/rest/v1/${t}?owner_id=eq.${a.id}`)
      pruefen(`B1 ${wer} liest ${t}`, kurz(lesen), leer(lesen) || verweigert(lesen))
      const aendern = await anfrage(token, 'PATCH', `/rest/v1/${t}?owner_id=eq.${a.id}`, t === 'sync_revisions' ? { revision: 999 } : { device_id: 'fremd' })
      pruefen(`B2 ${wer} ändert ${t}`, kurz(aendern), ohneWirkung(aendern))
      const weg = await anfrage(token, 'DELETE', `/rest/v1/${t}?owner_id=eq.${a.id}`)
      pruefen(`B3 ${wer} löscht ${t}`, kurz(weg), ohneWirkung(weg))
    }
    const neu = await anfrage(token, 'POST', '/rest/v1/athlete_documents', dok(a.id, 'untergeschoben'))
    pruefen(`B4 ${wer} legt Dokument unter fremder owner_id an`, kurz(neu), verweigert(neu))
    const upsert = await anfrage(token, 'POST', '/rest/v1/athlete_documents?on_conflict=owner_id,athlete_id', dok(a.id, 'eigen', [1]), { prefer: 'resolution=merge-duplicates,return=representation' })
    pruefen(`B5 ${wer} überschreibt per Upsert`, kurz(upsert), verweigert(upsert))
    const einzeln = await anfrage(token, 'POST', '/rest/v1/athlete_series', { owner_id: a.id, athlete_id: 'eigen', kind: 'diary', entry_id: 'x', day: '2026-12-02', payload: {}, device_id: 'f' })
    pruefen(`B6 ${wer} legt Zeitreihe unter fremder owner_id an`, kurz(einzeln), verweigert(einzeln))
    const push = await rpc(token, 'push_series', { p_owner: a.id, p_rows: [reihe('eigen', 'fremd')] })
    pruefen(`B7 ${wer} ruft push_series auf fremden Bestand`, kurz(push), verweigert(push))
    const sperre = await rpc(token, 'lock_sync_revision', { p_owner: a.id })
    pruefen(`B8 ${wer} ruft lock_sync_revision auf fremden Bestand`, kurz(sperre), verweigert(sperre))
  }
  const schmuggel = await anfrage(b.token, 'PATCH', `/rest/v1/athlete_documents?owner_id=eq.${b.id}`, { owner_id: a.id })
  pruefen('B9 eigenes Dokument auf fremde owner_id umhängen', kurz(schmuggel), ohneWirkung(schmuggel))
  const eigenerZaehler = await anfrage(a.token, 'PATCH', `/rest/v1/sync_revisions?owner_id=eq.${a.id}`, { revision: 1 })
  pruefen('B10 eigenen Zähler selbst verstellen', kurz(eigenerZaehler), ohneWirkung(eigenerZaehler))
  const nachher = JSON.stringify([dokumente(a.id), reihen(a.id), zaehler(a.id)])
  pruefen('B11 Datenbank: Bestand unverändert', nachher === vorher ? 'gleich' : { vorher, nachher }, nachher === vorher)
})

test('Schreibschutz im eigenen Bestand: Revision und Löschmarken', async () => {
  const a = await bestueckt('rls-rev')
  const alt = await rpc(a.token, 'push_series', { p_owner: a.id, p_rows: [{ ...reihe('eigen', 'd1', 99), expected: 0 }] })
  pruefen('R1 veraltete Revision überschreibt nicht', kurz(alt), (alt.body as { status: string }[])[0].status === 'conflict' && reihen(a.id)[0].payload.weightKg === 80)
  // Seit 20261223100000 ergänzt der Server Zeilen ohne `felder`. Wiederholt wird darum, was gespeichert ist; die Zeile
  // im alten Format gilt dagegen als Widerspruch und darf erst recht nichts schreiben.
  const vorher = reihen(a.id)[0]
  const alterForm = await rpc(a.token, 'push_series', { p_owner: a.id, p_rows: [reihe('eigen')] })
  pruefen('R2a altes Format noch einmal: Zeile und Revision bleiben', kurz(alterForm), ['same', 'conflict'].includes((alterForm.body as { status: string }[])[0].status) && JSON.stringify(reihen(a.id)[0]) === JSON.stringify(vorher))
  const gleich = await rpc(a.token, 'push_series', { p_owner: a.id, p_rows: [{ ...reihe('eigen'), payload: vorher.payload }] })
  pruefen('R2 dieselbe Zeile noch einmal: nichts neu geschrieben', kurz(gleich), (gleich.body as { status: string }[])[0].status === 'same' && JSON.stringify(reihen(a.id)[0]) === JSON.stringify(vorher))
  const rev = dokumente(a.id)[0].revision
  const veraltet = await anfrage(a.token, 'PATCH', `/rest/v1/athlete_documents?owner_id=eq.${a.id}&athlete_id=eq.eigen&revision=eq.${rev - 1}`, { device_id: 'alt' })
  pruefen('R3 Dokument mit veralteter Revision', kurz(veraltet), leer(veraltet))
  const eigeneRevision = await anfrage(a.token, 'PATCH', `/rest/v1/athlete_documents?owner_id=eq.${a.id}&athlete_id=eq.eigen`, { revision: 1, device_id: 'x' })
  const jetzt = dokumente(a.id)[0].revision
  pruefen('R4 Revision vergibt der Server, nicht der Client', `${eigeneRevision.status}, vorher ${rev}, jetzt ${jetzt}`, jetzt > rev)
  const viele = await rpc(a.token, 'push_series', { p_owner: a.id, p_rows: Array.from({ length: 501 }, (_, i) => reihe('eigen', `m${i}`)) })
  pruefen('R5 mehr als 500 Zeilen je Aufruf', kurz(viele), viele.status >= 400 && reihen(a.id).length === 1)
})

test('Konto, Einwilligungen, Freischaltung', async () => {
  const a = await bestueckt('rls-k1')
  const b = await bestueckt('rls-k2')
  for (const [t, zeile] of [
    ['sensitive_consents', { user_id: a.id, version: '1', kind: 'self', age_confirmed: true }],
    ['shared_checkins', { owner_id: a.id, day: '2026-12-01', energy: 3 }],
  ] as const) {
    const spalte = 'user_id' in zeile ? 'user_id' : 'owner_id'
    const selbst = await anfrage(a.token, 'POST', `/rest/v1/${t}`, zeile)
    pruefen(`K1 ${t}: eigene Zeile`, kurz(selbst), selbst.status === 201)
    const lesen = await anfrage(b.token, 'GET', `/rest/v1/${t}?${spalte}=eq.${a.id}`)
    pruefen(`K2 ${t}: fremdes Konto liest`, kurz(lesen), leer(lesen))
    const fremd = await anfrage(b.token, 'POST', `/rest/v1/${t}?on_conflict=${t === 'sensitive_consents' ? 'user_id,version,kind' : 'owner_id,day'}`, zeile, { prefer: 'return=representation' })
    pruefen(`K3 ${t}: fremdes Konto schreibt`, kurz(fremd), verweigert(fremd))
    const anon = await anfrage(null, 'GET', `/rest/v1/${t}`)
    pruefen(`K4 ${t}: ohne Anmeldung`, kurz(anon), leer(anon) || verweigert(anon))
  }
  for (const t of ['accounts', 'profiles']) {
    const lesen = await anfrage(b.token, 'GET', `/rest/v1/${t}?id=eq.${a.id}`)
    pruefen(`K5 ${t}: fremdes Konto liest`, kurz(lesen), leer(lesen) || verweigert(lesen))
    const aendern = await anfrage(b.token, 'PATCH', `/rest/v1/${t}?id=eq.${a.id}`, t === 'accounts' ? { display_name: 'fremd' } : { display_name: 'fremd' })
    pruefen(`K6 ${t}: fremdes Konto ändert`, kurz(aendern), ohneWirkung(aendern))
  }
  const frei = await anfrage(a.token, 'POST', '/rest/v1/entitlements', { user_id: a.id, product: 'coach_team', status: 'active', source: 'selbst' })
  pruefen('K7 Freischaltung selbst schreiben (Regel 5)', kurz(frei), verweigert(frei))
  ausfuehren(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${a.id}', 'coach_team', 'canceled', 'pruefung', now())`)
  const heben = await anfrage(a.token, 'PATCH', `/rest/v1/entitlements?user_id=eq.${a.id}`, { status: 'active' })
  const steht = sql<{ status: string }>(`select status from public.entitlements where user_id = '${a.id}'`)[0].status
  pruefen('K8 beendete Freischaltung selbst aktivieren', `${kurz(heben)}, Datenbank: ${steht}`, steht === 'canceled')
})

test('Team: Mitglied arbeitet im Bestand, Aussenstehende und Entfernte nicht', async () => {
  const inhaber = await bestueckt('rls-t', 'coach')
  const trainer = await bestueckt('rls-c', 'coach')
  const fremd = await bestueckt('rls-x', 'coach')
  ausfuehren(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${inhaber.id}', 'coach_team', 'active', 'pruefung', now())`)
  const gruenden = await rpc(inhaber.token, 'create_team', { p_name: 'Pruefteam' })
  pruefen('T1 Team anlegen mit Teamstufe', gruenden.status, gruenden.status < 300)
  const ohne = await rpc(fremd.token, 'create_team', { p_name: 'Ohne Stufe' })
  pruefen('T2 Team anlegen ohne Teamstufe', kurz(ohne), ohne.status >= 400)
  const code = (await rpc(inhaber.token, 'create_team_invite')).body as string
  const falsch = await rpc(fremd.token, 'accept_team_invite', { p_token: 'x'.repeat(40) })
  pruefen('T3 Beitritt mit erfundenem Code', kurz(falsch), falsch.status >= 400 || !(falsch.body as { ok?: boolean })?.ok)
  const vorBeitritt = await anfrage(trainer.token, 'GET', `/rest/v1/athlete_documents?owner_id=eq.${inhaber.id}`)
  pruefen('T4 vor dem Beitritt: nichts lesbar', kurz(vorBeitritt), leer(vorBeitritt))
  const bei = await rpc(trainer.token, 'accept_team_invite', { p_token: code })
  pruefen('T5 Beitritt mit gültigem Code', bei.status, bei.status < 300)
  const nochmal = await rpc(fremd.token, 'accept_team_invite', { p_token: code })
  const mitglieder = sql(`select m.user_id from public.team_members m join public.teams t on t.id = m.team_id where t.owner_id = '${inhaber.id}' and m.user_id = '${fremd.id}'`)
  pruefen('T6 derselbe Code ein zweites Mal', `${kurz(nochmal)}, Mitgliedszeilen ${mitglieder.length}`, mitglieder.length === 0)
  const lesen = await anfrage(trainer.token, 'GET', `/rest/v1/athlete_documents?owner_id=eq.${inhaber.id}`)
  pruefen('T7 Mitglied liest den Teambestand', zeilen(lesen), zeilen(lesen) === 1)
  const schreiben = await rpc(trainer.token, 'push_series', { p_owner: inhaber.id, p_rows: [reihe('eigen', 'team', 77)] })
  pruefen('T8 Mitglied schreibt in den Teambestand', kurz(schreiben), reihen(inhaber.id).some((r) => r.entry_id === 'team'))
  const hart = await anfrage(trainer.token, 'DELETE', `/rest/v1/athlete_documents?owner_id=eq.${inhaber.id}`)
  pruefen('T9 Mitglied löscht den Teambestand hart', `${kurz(hart)}, Datenbank ${dokumente(inhaber.id).length}`, dokumente(inhaber.id).length === 1)
  const andere = await anfrage(fremd.token, 'GET', `/rest/v1/athlete_documents?owner_id=eq.${inhaber.id}`)
  pruefen('T10 Aussenstehender Trainer liest', kurz(andere), leer(andere))
  const rauswurf = await rpc(fremd.token, 'remove_team_member', { p_user_id: trainer.id })
  const nochDa = sql(`select user_id from public.team_members where user_id = '${trainer.id}'`).length
  pruefen('T11 Aussenstehender entfernt ein Mitglied', `${kurz(rauswurf)}, Mitgliedszeilen ${nochDa}`, nochDa === 1)
  await rpc(inhaber.token, 'remove_team_member', { p_user_id: trainer.id })
  const danach = await anfrage(trainer.token, 'GET', `/rest/v1/athlete_documents?owner_id=eq.${inhaber.id}`)
  pruefen('T12 nach dem Entfernen: sofort nichts mehr lesbar', kurz(danach), leer(danach))
  const danachPush = await rpc(trainer.token, 'push_series', { p_owner: inhaber.id, p_rows: [reihe('eigen', 'danach')] })
  pruefen('T13 nach dem Entfernen: Schreiben verweigert', kurz(danachPush), verweigert(danachPush) && !reihen(inhaber.id).some((r) => r.entry_id === 'danach'))
  const eigenes = await anfrage(trainer.token, 'GET', `/rest/v1/athlete_documents?owner_id=eq.${trainer.id}`)
  pruefen('T14 der eigene Bestand des Entfernten ist unberührt', zeilen(eigenes), zeilen(eigenes) === 1)
})

test('Trainer und Athlet: nur mit Zustimmung, sofort widerruflich', async () => {
  const athlet = await bestueckt('rls-ath')
  const trainer = await bestueckt('rls-tr', 'coach')
  const fremd = await bestueckt('rls-tr2', 'coach')
  await anfrage(athlet.token, 'POST', '/rest/v1/shared_checkins', { owner_id: athlet.id, day: new Date().toISOString().slice(0, 10), energy: 4 })
  await anfrage(athlet.token, 'POST', '/rest/v1/sensitive_consents', { user_id: athlet.id, version: '1', kind: 'self', age_confirmed: true })
  const aid = sql<{ id: string }>(`select id from public.athletes where user_id = '${athlet.id}'`)[0]?.id
  pruefen('V0 Athletenzeile des neuen Kontos ist da', aid ?? 'fehlt', !!aid)
  if (!aid) return
  const plan = { p_athlete_id: aid, p_name: 'Plan', p_payload: { format: 'kydon-plan' }, p_consent_attested: true }
  const anlegen = (token: string, coach: string, status: string) => anfrage(token, 'POST', '/rest/v1/coach_athlete_links', { coach_id: coach, athlete_id: aid, status })
  for (const status of ['active', 'pending']) {
    const v = await anlegen(trainer.token, trainer.id, status)
    pruefen(`V1 Trainer verknüpft sich selbst ohne Einladung (${status})`, kurz(v), verweigert(v))
  }
  const vorher = await rpc(trainer.token, 'offer_plan_assignment', plan)
  pruefen('V2 Plan zuweisen ohne Verknüpfung', kurz(vorher), vorher.status >= 400)
  const einladung = await anfrage(trainer.token, 'POST', '/rest/v1/athlete_invitations', { athlete_id: aid, coach_id: trainer.id, email: 'x@pruef.test', token_hash: 'erfunden' + aid })
  pruefen('V3 Trainer stellt sich selbst eine Einladung zum fremden Athleten aus', kurz(einladung), verweigert(einladung))
  // Die Einladung legt im Betrieb der Server an; danach darf der Trainer ANFRAGEN.
  ausfuehren(`insert into public.athlete_invitations (athlete_id, coach_id, email, token_hash) values ('${aid}', '${trainer.id}', 'x@pruef.test', 'pruef-${aid}')`)
  const gleichAktiv = await anlegen(trainer.token, trainer.id, 'active')
  pruefen('V4 mit Einladung gleich «aktiv» anlegen', kurz(gleichAktiv), verweigert(gleichAktiv))
  const anfragen = await anfrage(trainer.token, 'POST', '/rest/v1/coach_athlete_links', { coach_id: trainer.id, athlete_id: aid, status: 'pending', can_edit: false })
  pruefen('V5 mit Einladung anfragen', anfragen.status, anfragen.status === 201)
  const link = `/rest/v1/coach_athlete_links?coach_id=eq.${trainer.id}&athlete_id=eq.${aid}`
  const status = () => sql<{ status: string; can_edit: boolean }>(`select status, can_edit from public.coach_athlete_links where coach_id = '${trainer.id}' and athlete_id = '${aid}'`)[0]
  const selbst = await anfrage(trainer.token, 'PATCH', link, { status: 'active' })
  pruefen('V6 Trainer aktiviert die Anfrage selbst', `${kurz(selbst)}, Datenbank ${status()?.status}`, status()?.status === 'pending')
  const recht = await anfrage(trainer.token, 'PATCH', link, { can_edit: true })
  pruefen('V7 Trainer gibt sich Schreibrecht', `${kurz(recht)}, Datenbank ${status()?.can_edit}`, status()?.can_edit === false)
  const wartend = await rpc(trainer.token, 'offer_plan_assignment', plan)
  pruefen('V8 Plan zuweisen bei offener Anfrage', kurz(wartend), wartend.status >= 400)
  const heute = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
  const checkVorher = await rpc(trainer.token, 'coach_shared_checkins', { p_since: heute })
  pruefen('V9 Check-ins bei offener Anfrage', kurz(checkVorher), leer(checkVorher))
  const zustimmen = await anfrage(athlet.token, 'PATCH', link, { status: 'active' })
  pruefen('V10 der Athlet stimmt zu', kurz(zustimmen), status()?.status === 'active')
  const check = await rpc(trainer.token, 'coach_shared_checkins', { p_since: heute })
  pruefen('V11 danach: freigegebene Check-ins lesbar', zeilen(check), zeilen(check) === 1)
  for (const t of ['athlete_documents', 'athlete_series', 'shared_checkins', 'sensitive_consents']) {
    const pfad = `/rest/v1/${t}?${t === 'sensitive_consents' ? 'user_id' : 'owner_id'}=eq.${athlet.id}`
    const selber = zeilen(await anfrage(athlet.token, 'GET', pfad))
    const v = await anfrage(trainer.token, 'GET', pfad)
    pruefen(`V12 die Verknüpfung öffnet ${t} nicht`, `Athlet sieht ${selber}, Trainer ${kurz(v)}`, selber > 0 && leer(v))
  }
  const angebot = await rpc(trainer.token, 'offer_plan_assignment', plan)
  pruefen('V13 Plan zuweisen mit aktiver Verknüpfung', angebot.status, angebot.status < 300)
  const zugriff = await anfrage(fremd.token, 'GET', `/rest/v1/plan_assignments?athlete_id=eq.${aid}`)
  pruefen('V14 fremder Trainer sieht die Zuweisung', kurz(zugriff), leer(zugriff))
  const annahme = await rpc(trainer.token, 'respond_plan_assignment', { p_id: angebot.body, p_accept: true, p_share_done: true, p_share_results: true, p_share_hr: true })
  const planStatus = sql<{ status: string }>(`select status from public.plan_assignments where id = '${angebot.body as string}'`)[0]?.status
  pruefen('V15 Trainer nimmt für den Athleten an', `${kurz(annahme)}, Datenbank ${planStatus}`, planStatus === 'offered')
  await anfrage(athlet.token, 'PATCH', link, { status: 'revoked', revoked_at: new Date().toISOString() })
  pruefen('V16 der Athlet widerruft', status()?.status ?? 'weg', status()?.status !== 'active')
  const checkDanach = await rpc(trainer.token, 'coach_shared_checkins', { p_since: heute })
  pruefen('V17 nach dem Widerruf: keine Check-ins', kurz(checkDanach), leer(checkDanach))
  const planDanach = await anfrage(trainer.token, 'GET', `/rest/v1/plan_assignments?athlete_id=eq.${aid}`)
  pruefen('V18 nach dem Widerruf: keine Zuweisung sichtbar', kurz(planDanach), leer(planDanach))
  const neuAngebot = await rpc(trainer.token, 'offer_plan_assignment', plan)
  pruefen('V19 nach dem Widerruf: kein neues Angebot', kurz(neuAngebot), neuAngebot.status >= 400)
  const wieder = await anfrage(trainer.token, 'PATCH', link, { status: 'active' })
  pruefen('V20 Trainer hebt den Widerruf auf', `${kurz(wieder)}, Datenbank ${status()?.status}`, status()?.status !== 'active')
})

test('Rolle «Beides» (20261222120000): nur für sich selbst, ohne Freigabe', async () => {
  const anmeldung = async (name: string, data: object) => {
    const email = `${name}.${Date.now().toString(36)}@pruef.test`
    const res = await anfrage(null, 'POST', '/auth/v1/signup', { email, password: `Pruef-${Math.random().toString(36).slice(2)}-1`, data: { display_name: name, plan_id: '', ...data } })
    const body = res.body as { access_token: string; user: { id: string } }
    return { id: body.user.id, token: body.access_token }
  }
  const zeile = (id: string) => sql<{ role: string; self_testing: boolean }>(`select role, self_testing from public.accounts where id = '${id}'`)[0]
  const setzen = (token: string | null, id: string, body: object) => anfrage(token, 'PATCH', `/rest/v1/accounts?id=eq.${id}`, body)

  const beides = await anmeldung('rls-beides', { role: 'coach', self_testing: true })
  pruefen('S1 Registrierung mit «Beides»', zeile(beides.id), zeile(beides.id).role === 'coach' && zeile(beides.id).self_testing)
  const athlet = await anmeldung('rls-solo', { role: 'athlete', self_testing: true })
  pruefen('S2 Athletenkonto kann sich nicht als «Beides» registrieren', zeile(athlet.id), zeile(athlet.id).role === 'athlete' && !zeile(athlet.id).self_testing)
  const nurSo = await setzen(athlet.token, athlet.id, { self_testing: true })
  pruefen('S3 «Beides» ohne Trainerrolle: von der Datenbank abgelehnt', `${kurz(nurSo)}, Datenbank ${zeile(athlet.id).self_testing}`, nurSo.status >= 400 && !zeile(athlet.id).self_testing)
  const wechsel = await setzen(athlet.token, athlet.id, { role: 'coach', self_testing: true })
  pruefen('S4 das eigene Konto umstellen', kurz(wechsel), wechsel.status === 200 && zeile(athlet.id).self_testing)
  const lesen = await anfrage(athlet.token, 'GET', `/rest/v1/accounts?id=eq.${beides.id}`)
  pruefen('S5 fremde Rolle lesen', kurz(lesen), leer(lesen))
  for (const [wer, token] of [['fremdes Konto', athlet.token], ['ohne Anmeldung', null]] as const) {
    const aendern = await setzen(token, beides.id, { self_testing: false })
    pruefen(`S6 ${wer} stellt die Rolle um`, `${kurz(aendern)}, Datenbank ${zeile(beides.id).self_testing}`, ohneWirkung(aendern) && zeile(beides.id).self_testing)
    const zaehlen = await rpc(token, 'pool_measured_count', { p_owner: beides.id, p_since: '2026-01-01T00:00:00Z' })
    pruefen(`S7 ${wer} ruft die Stufenzählung auf`, kurz(zaehlen), verweigert(zaehlen))
  }
  const rollen = sql(`select 1 from public.entitlements where user_id in ('${beides.id}', '${athlet.id}')`)
  pruefen('S8 «Beides» schaltet nichts frei', rollen.length, rollen.length === 0)

  // Das eigene Profil zählt nicht als betreuter Athlet, eine namenlose Sportlerin ohne `isSelf` schon.
  const messung = [{ id: 'r', score: 1, performedAt: new Date(Date.now() - 3_600_000).toISOString() }]
  for (const [id, document] of [['athlete-1', { id: 'athlete-1', name: '', isSelf: true, results: messung }], ['p2', { id: 'p2', name: 'Anna', isSelf: false, results: messung }], ['p3', { id: 'p3', name: '', isSelf: false, results: messung }]] as const)
    expect((await anfrage(beides.token, 'POST', '/rest/v1/athlete_documents', { ...dok(beides.id, id), document })).status).toBe(201)
  const anzahl = () => sql<{ n: number }>(`select public.pool_measured_count('${beides.id}', now() - interval '1 day') n`)[0].n
  const mit = anzahl()
  await setzen(beides.token, beides.id, { self_testing: false })
  const ohne = anzahl()
  pruefen('S9 Stufenzählung: mit «Beides» ohne das eigene Profil, sonst mit', { mit, ohne }, mit === 2 && ohne === 3)

  // Im Team: das Mitglied sieht den Bestand des Inhabers, aber nicht dessen Konto oder Rolle.
  await setzen(beides.token, beides.id, { self_testing: true })
  ausfuehren(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${beides.id}', 'coach_team', 'active', 'pruefung', now())`)
  await rpc(beides.token, 'create_team', { p_name: 'Pruefteam' })
  const code = (await rpc(beides.token, 'create_team_invite')).body as string
  await rpc(athlet.token, 'accept_team_invite', { p_token: code })
  const bestandLesen = await anfrage(athlet.token, 'GET', `/rest/v1/athlete_documents?owner_id=eq.${beides.id}&select=athlete_id`)
  const kontoLesen = await anfrage(athlet.token, 'GET', `/rest/v1/accounts?id=eq.${beides.id}`)
  const kontoAendern = await setzen(athlet.token, beides.id, { self_testing: false })
  pruefen('S10 Teammitglied: Bestand ja, Kontozeile und Rolle nein', `${zeilen(bestandLesen)} Dokumente, ${kurz(kontoLesen)}, ${kurz(kontoAendern)}`, zeilen(bestandLesen) === 3 && leer(kontoLesen) && ohneWirkung(kontoAendern) && zeile(beides.id).self_testing)
})
