import { execFileSync, spawn } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { verknuepfen } from './schicht'
import { anfrage, ausfuehren, festhalten, konto, rpc as rufen, sql, type Konto, type Zeile } from './stack'

/**
 * Fremdprüfung SRV-1 (Einwilligung am Server, Fassungsgrenze): eigene Gegenfälle, nicht die des Autors.
 * Braucht SRV1=1 und einen Stapel mit Migration B, der Ergänzung zur Löschsperre und beiden Migrationen
 * 20261224100000/110000; die Prüfung vor jeder Anfrage ist eingeschaltet (`tests/real/skripte/srv1.sh`).
 * Jeder Fall beschreibt, was gelten SOLL. Rot heisst: Lücke.
 */
test.skip(process.env.SRV1 !== '1', 'SRV1=1 fehlt')
// Mit einem Arbeiter laufen lassen: die Regeln gelten für den ganzen Stapel.

const NEU = { 'x-client-info': 'kydon-schema/60' }
const ALT = { 'x-client-info': 'supabase-js-web/2.45.0' }
const MERGE = { prefer: 'resolution=merge-duplicates,return=representation' }
const V = '2026-12-24'
const BELEG = 'Fremdprüfung: belegte Gefahr, Widerrufenes kommt wieder'
type Kopf = Record<string, string>
const rpc = (k: Konto, name: string, a: Zeile = {}, kopf: Kopf = NEU) => anfrage(k.token, 'POST', `/rest/v1/rpc/${name}`, a, kopf)
const dok = (k: Konto, a: string, document: Zeile, mehr: Zeile = {}, kopf: Kopf = NEU) =>
  anfrage(k.token, 'POST', '/rest/v1/athlete_documents?on_conflict=owner_id,athlete_id', { owner_id: k.id, athlete_id: a, schema_version: 53, document, deleted_at: null, ...mehr }, { ...MERGE, ...kopf })
const gesund = (k: Konto, a: string, id: string, mehr: Zeile = {}, kopf: Kopf = NEU) =>
  anfrage(k.token, 'POST', '/rest/v1/health_entries?on_conflict=owner_id,athlete_id,entry_id', { owner_id: k.id, athlete_id: a, entry_id: id, payload: 'v1.x', device_id: 'p', deleted_at: null, ...mehr }, { ...MERGE, ...kopf })
const tage = (k: Konto, zeilen: { id: string; payload: Zeile; expected?: number | null; deleted?: boolean }[], kopf: Kopf = NEU) =>
  rpc(k, 'push_series', { p_owner: k.id, p_rows: zeilen.map((z) => ({ athlete_id: 'a', kind: 'diary', entry_id: z.id, day: '2026-12-01', payload: z.payload, device_id: 'p', schema_version: 53, expected: z.expected ?? null, deleted: z.deleted ?? false })) }, kopf)
const nahZusage = (k: Konto, mehr: Zeile = {}, kopf: Kopf = NEU) =>
  anfrage(k.token, 'POST', '/rest/v1/sensitive_consents?on_conflict=user_id', { user_id: k.id, version: '2026-10-13', age_confirmed: true, withdrawn_at: null, ...mehr }, { ...MERGE, ...kopf })
const nahWiderruf = (k: Konto, kopf: Kopf = NEU) => anfrage(k.token, 'PATCH', `/rest/v1/sensitive_consents?user_id=eq.${k.id}`, { withdrawn_at: new Date().toISOString() }, kopf)
const zusagen = (k: Konto, a: string, gesehen: string | null = null) => rpc(k, 'grant_health_consent', { p_athlete_id: a, p_version: V, p_age_confirmed: true, p_seen_withdrawal: gesehen }).then((r) => r.body as { status: string; withdrawn_at?: string })
const widerrufen = (k: Konto, a: string) => rpc(k, 'withdraw_health_consent', { p_athlete_id: a }).then((r) => r.body as { status: string; withdrawn_at: string; entries: number })
const zahl = (q: string) => sql<{ n: number }>(`select count(*)::int as n from ${q}`)[0].n
const teilen = (k: Konto, trainer: Konto, a: string, kopf: Kopf = NEU) =>
  anfrage(k.token, 'POST', '/rest/v1/health_shares?on_conflict=owner_id,coach_id,athlete_id,category', { owner_id: k.id, coach_id: trainer.id, athlete_id: a, category: 'lab', envelope: 'e'.repeat(120), payload: 'v1.x' }, { ...MERGE, ...kopf })

function regeln(an: boolean) {
  ausfuehren(an
    ? `insert into public.app_releases (schema_version, released_at) values (53, now() - interval '20 days'), (60, now() - interval '20 days') on conflict do nothing;
       select public.set_app_gate('documents', 53, '${BELEG}'), public.set_app_gate('health', 60, '${BELEG}');
       select public.set_consent_rule('sensitive', true); select public.set_consent_rule('health', true, '{${V}}', 60);`
    : `select public.set_consent_rule('sensitive', false); select public.set_consent_rule('health', false);
       select public.set_app_gate('documents', 0), public.set_app_gate('health', 0);`)
}
test.beforeAll(() => regeln(true))
test.afterAll(() => regeln(false))

test('Ausgangslage: Prüfung eingeschaltet, alte App 426, ohne Zusage 403, mit Zusage 200', async () => {
  const k = await konto('g0')
  expect((await anfrage(k.token, 'GET', '/rest/v1/athlete_documents', undefined, ALT)).status).toBe(426)
  expect((await dok(k, 'a', { profile: { restingHr: 50 } })).status).toBe(403)
  expect((await gesund(k, 'a', 'x')).status).toBe(403)
  await nahZusage(k)
  expect((await zusagen(k, 'a')).status).toBe('ok')
  expect((await dok(k, 'a', { profile: { restingHr: 50 } })).status).toBe(201)
  expect((await gesund(k, 'a', 'x')).status).toBe(201)
})

test('G1 ohne Zusage trägt auch ein Löschvermerk keine lesbaren Körperwerte, und Wiederbeleben macht sie nicht gültig', async () => {
  const k = await konto('g1')
  const inhalt = { profile: { restingHr: 50 }, biometrics: [{ measuredOn: '2026-12-01', bodyFatPercent: 14 }] }
  const vermerk = await dok(k, 'a', inhalt, { deleted_at: new Date().toISOString() })
  const belebt = await anfrage(k.token, 'PATCH', `/rest/v1/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.a`, { deleted_at: null }, NEU)
  const lebend = zahl(`public.athlete_documents where owner_id = '${k.id}' and deleted_at is null and document -> 'profile' ->> 'restingHr' = '50'`)
  festhalten('g1', { vermerk: vermerk.status, belebt: belebt.status, lebend })
  expect.soft(vermerk.status).toBe(403)
  expect(lebend, 'lebender Körperwert ohne jede Zusage').toBe(0)
})

test('G2 zweiter Widerruf ohne Nachweis: eine ältere Zusage ohne Netz hebt auch ihn nicht auf', async () => {
  const k = await konto('g2')
  await zusagen(k, 'a')
  const eins = await widerrufen(k, 'a')
  // A und B kennen den ersten Widerruf. Beide stimmen ohne Netz neu zu; A widerruft das ohne Netz wieder und meldet nur den Widerruf.
  const zwei = await widerrufen(k, 'a')
  const b = await zusagen(k, 'a', eins.withdrawn_at)
  festhalten('g2', { eins, zwei, b })
  expect(b.status, 'die letzte Handlung war ein Widerruf').toBe('withdrawn')
})

test('G3 Person gelöscht: ihr Nachweis gilt nicht weiter', async () => {
  const k = await konto('g3')
  await dok(k, 'a', { results: [] })
  await zusagen(k, 'a')
  await gesund(k, 'a', 'x')
  const rev = sql<{ revision: number }>(`select revision from public.athlete_documents where owner_id = '${k.id}'`)[0].revision
  const eintraege = sql(`select entry_id as id, updated_at as at from public.health_entries where owner_id = '${k.id}'`)
  const weg = await rpc(k, 'delete_person', { p_owner: k.id, p_athlete_id: 'a', p_expected: rev, p_seen: 1000, p_health: eintraege, p_device: 'p' })
  const offen = zahl(`public.health_layer_consents where owner_id = '${k.id}' and ended_at is null`)
  const danach = await gesund(k, 'a', 'spaet')
  festhalten('g3', { weg, offen, danach: danach.status, zeilen: zahl(`public.health_entries where owner_id = '${k.id}' and deleted_at is null`) })
  expect(weg.body).toMatchObject({ status: 'ok' })
  expect.soft(zahl(`public.health_entries where owner_id = '${k.id}' and deleted_at is null`), 'nichts Lebendes für die gelöschte Person').toBe(0)
  expect(offen, 'gilt nach dem Löschen noch').toBe(0)
})

test('G4 Wiederbeleben ohne Nutzlast gegen Widerruf: keine Verklemmung, nichts bleibt', async () => {
  test.setTimeout(240_000)
  const k = await konto('g4')
  await zusagen(k, 'a')
  await gesund(k, 'a', 'x', { deleted_at: new Date().toISOString() })
  // Ablauf festgehalten: Der Widerruf hat die Zusage, bevor er zu den Zeilen kommt.
  const db = process.env.REAL_DB_URL!
  const als = `set local role authenticated; set local request.jwt.claims = '{"sub":"${k.id}","role":"authenticated"}';`
  const lauf = (q: string) => new Promise<string>((ok) => {
    const p = spawn('psql', [db, '-qAtX', '-v', 'ON_ERROR_STOP=1', '-c', q], { stdio: ['ignore', 'pipe', 'pipe'] })
    let t = ''
    for (const s of [p.stdout, p.stderr]) s.on('data', (d: Buffer) => { t += d.toString() })
    p.on('close', () => ok(t.trim()))
  })
  const fehler: string[] = []
  let runden = 0
  for (; runden < 150 && fehler.length < 3; runden++) {
    const t = await Promise.all([
      lauf(`begin; ${als} update public.health_entries set deleted_at = null where owner_id = '${k.id}'; commit;`),
      lauf(`begin; ${als} select public.withdraw_health_consent('a'); commit;`),
    ])
    fehler.push(...t.filter((x) => /deadlock/i.test(x)))
    const w = sql<{ e: string }>(`select max(ended_at) as e from public.health_layer_consents where owner_id = '${k.id}' and ended_by = 'withdrawn'`)[0].e
    await zusagen(k, 'a', w)
    await gesund(k, 'a', 'x', { deleted_at: new Date().toISOString() })
  }
  festhalten('g4', { runden, fehler })
  expect(fehler).toEqual([])
})

test('G5 Gesundheitsschicht gesperrt: auch Abschriften für den Trainer legt die alte App nicht mehr an; auflisten und beenden kann sie sie', async () => {
  const [trainer, k] = [await konto('g5t', 'coach'), await konto('g5')]
  await verknuepfen(trainer, k)
  await zusagen(k, 'a')
  ausfuehren(`select public.set_consent_rule('health', false)`)
  try {
    const nurGrenze = await teilen(k, trainer, 'a', ALT)
    const geaendert = await anfrage(k.token, 'PATCH', `/rest/v1/health_shares?owner_id=eq.${k.id}`, { payload: 'v1.y' }, ALT)
    const neu = await teilen(k, trainer, 'a')
    const lesen = await anfrage(k.token, 'GET', '/rest/v1/health_shares?select=category', undefined, ALT)
    const beendet = await anfrage(k.token, 'DELETE', `/rest/v1/health_shares?owner_id=eq.${k.id}`, undefined, ALT)
    festhalten('g5', { nurGrenze: nurGrenze.status, geaendert: geaendert.status, neu: neu.status, lesen, beendet })
    expect.soft(nurGrenze.status, 'schreiben').toBe(426)
    expect.soft(geaendert.status, 'ändern').toBe(426)
    expect.soft(neu.status, 'die neue App').toBe(201)
    expect.soft([lesen.status, lesen.body], 'auflisten').toEqual([200, [{ category: 'lab' }]])
    expect(beendet.body, 'beenden').toHaveLength(1)
  } finally { ausfuehren(`select public.set_consent_rule('health', true)`) }
})

test('G6 bekannt, steht in der Anleitung für die App: Widerruf über der Grenze gilt, die Werte räumt erst eine aktuelle Fassung', async () => {
  const k = await konto('g6')
  await nahZusage(k)
  await dok(k, 'a', { profile: { restingHr: 50 } })
  await tage(k, [{ id: 'e1', payload: { sleepHours: 7, weightKg: 80 } }])
  // Wie die alte App: erst der Widerruf, dann Dokument und Tage ohne die Angaben.
  const w = await nahWiderruf(k, ALT)
  const raeumen = [await dok(k, 'a', { profile: { restingHr: null } }, {}, ALT), await anfrage(k.token, 'POST', '/rest/v1/athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { owner_id: k.id, athlete_id: 'a', kind: 'diary', entry_id: 'e1', day: '2026-12-01', payload: { weightKg: 80 }, device_id: 'p', schema_version: 42 }, { ...MERGE, ...ALT })].map((r) => r.status)
  const rest = sql(`select (select document -> 'profile' ->> 'restingHr' from public.athlete_documents where owner_id = '${k.id}') as puls, (select payload ->> 'sleepHours' from public.athlete_series where owner_id = '${k.id}') as schlaf`)[0]
  festhalten('g6', { widerruf: w.status, raeumen, rest })
  expect(w.status).toBe(200)
  expect(raeumen.length).toBeGreaterThan(0)
  expect(rest).toEqual({ puls: '50', schlaf: '7' })
})

test('G7 über der Grenze: Löschen geht auf jedem Weg, auch mit Tagen und Gesundheitszeilen; alles andere bleibt zu', async () => {
  const k = await konto('g7')
  const an = async (a: string) => {
    await zusagen(k, a)
    await dok(k, a, { results: [1] })
    await rpc(k, 'push_series', { p_owner: k.id, p_rows: [{ athlete_id: a, kind: 'diary', entry_id: `t${a}`, day: '2026-12-01', payload: { weightKg: 80 }, device_id: 'p', schema_version: 53, expected: null, deleted: false }] })
    await gesund(k, a, 'x')
  }
  for (const a of ['a', 'b', 'c']) await an(a)
  const wo = (a: string) => `/rest/v1/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.${a}`
  const jetzt = new Date().toISOString()
  const bild = () => sql(`select document, deleted_at from public.athlete_documents where owner_id = '${k.id}' order by athlete_id`)
  const vorher = bild()
  const zu = [
    await anfrage(k.token, 'PATCH', wo('a'), { document: { results: [2] } }, ALT),
    await anfrage(k.token, 'PATCH', wo('a'), { deleted_at: jetzt, document: { results: [2] } }, ALT),
    await anfrage(k.token, 'PATCH', wo('a'), { deleted_at: jetzt, athlete_id: 'z' }, ALT),
    await anfrage(k.token, 'PATCH', `/rest/v1/health_entries?owner_id=eq.${k.id}&athlete_id=eq.a`, { payload: 'v1.neu' }, ALT),
    await anfrage(k.token, 'PATCH', `/rest/v1/athlete_series?owner_id=eq.${k.id}&athlete_id=eq.a`, { payload: { weightKg: 90 } }, ALT),
    await anfrage(k.token, 'GET', wo('a'), undefined, ALT),
    await tage(k, [{ id: 'ta', payload: {}, expected: 1, deleted: true }], ALT),
  ].map((r) => r.status)
  const unberuehrt = bild()
  const vermerk = await anfrage(k.token, 'PATCH', wo('a'), { deleted_at: jetzt, document: {} }, ALT)
  const rev = sql<{ revision: number }>(`select revision from public.athlete_documents where owner_id = '${k.id}' and athlete_id = 'b'`)[0].revision
  const person = await rpc(k, 'delete_person', { p_owner: k.id, p_athlete_id: 'b', p_expected: rev, p_seen: 1000, p_health: sql(`select entry_id as id, updated_at as at from public.health_entries where owner_id = '${k.id}' and athlete_id = 'b'`), p_device: 'p' }, ALT)
  const direkt = await anfrage(k.token, 'DELETE', wo('c'), undefined, ALT)
  const wieder = await anfrage(k.token, 'PATCH', wo('a'), { deleted_at: null }, ALT)
  const rest = sql<{ athlete_id: string; gesund: number; tage: number; zusage: number }>(`select a as athlete_id,
    (select count(*)::int from public.health_entries h where h.owner_id = '${k.id}' and h.athlete_id = a and h.deleted_at is null) as gesund,
    (select count(*)::int from public.athlete_series h where h.owner_id = '${k.id}' and h.athlete_id = a and h.deleted_at is null) as tage,
    (select count(*)::int from public.health_layer_consents h where h.owner_id = '${k.id}' and h.athlete_id = a and h.ended_at is null) as zusage from unnest(array['a','b','c']) a`)
  festhalten('g7', { zu, vermerk: vermerk.status, person, direkt: direkt.status, wieder: wieder.status, rest })
  expect.soft(zu).toEqual([426, 426, 426, 426, 426, 426, 426])
  expect.soft(unberuehrt).toEqual(vorher)
  expect.soft([vermerk.status, person.status, direkt.status, wieder.status]).toEqual([200, 200, 200, 426])
  expect.soft(person.body).toMatchObject({ status: 'ok' })
  expect.soft(rest.map((z) => z.zusage), 'keine Zusage offen').toEqual([0, 0, 0])
  // Das direkte DELETE («c») nimmt nur das Dokument weg, auch ohne SRV-1; keine App-Fassung löscht eine Person so.
  expect(rest.slice(0, 2).map((z) => [z.gesund, z.tage]), 'nichts lebt').toEqual([[0, 0], [0, 0]])
})

test('G14 gelöscht und wieder da: es wird neu gefragt, die alte Zusage hebt nichts auf', async () => {
  const k = await konto('g14')
  await dok(k, 'a', { results: [] })
  await zusagen(k, 'a')
  await gesund(k, 'a', 'x')
  const patch = (b: Zeile) => anfrage(k.token, 'PATCH', `/rest/v1/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.a`, b, NEU)
  await patch({ deleted_at: new Date().toISOString() })
  const waehrend = await zusagen(k, 'a')
  const zurueck = (await patch({ deleted_at: null })).status
  const schreiben = (await gesund(k, 'a', 'y')).status
  const beleben = (await anfrage(k.token, 'PATCH', `/rest/v1/health_entries?owner_id=eq.${k.id}`, { deleted_at: null }, NEU)).status
  const alt = await zusagen(k, 'a')
  const neu = await zusagen(k, 'a', new Date(alt.withdrawn_at!).toISOString())
  const dann = (await gesund(k, 'a', 'y')).status
  const verlauf = sql<{ e: string | null }>(`select ended_by as e from public.health_layer_consents where owner_id = '${k.id}' order by id`).map((z) => z.e)
  festhalten('g14', { waehrend, zurueck, schreiben, beleben, alt, neu, dann, verlauf })
  expect.soft([waehrend.status, zurueck, schreiben, alt.status, neu.status, dann]).toEqual(['deleted', 200, 403, 'withdrawn', 'ok', 201])
  expect(verlauf).toEqual(['person_deleted', null])
})

test('G15 Löschen, Widerruf, Zusage, Schreiben und Wiederbeleben gleichzeitig: keine Verklemmung, nach dem Löschen lebt und gilt nichts', async () => {
  test.setTimeout(400_000)
  const k = await konto('g15')
  const jetzt = () => new Date().toISOString()
  const status: Record<string, Record<string, number>> = {}
  const merke = (was: string, r: { status: number }) => { (status[was] ??= {})[r.status] = (status[was][r.status] ?? 0) + 1 }
  const uebrig: unknown[] = []
  for (let i = 0; i < 60; i++) {
    const a = `p${i}`
    await dok(k, a, { results: [] })
    await zusagen(k, a)
    await gesund(k, a, 'tot', { deleted_at: jetzt() })
    await gesund(k, a, 'x')
    const wo = `owner_id=eq.${k.id}&athlete_id=eq.${a}`
    const laeufe: [string, () => Promise<{ status: number }>][] = [
      ['loeschen', () => anfrage(k.token, 'PATCH', `/rest/v1/athlete_documents?${wo}`, { deleted_at: jetzt() }, NEU)],
      ['aendern', () => anfrage(k.token, 'PATCH', `/rest/v1/athlete_documents?${wo}`, { document: { results: [i] } }, NEU)],
      ['beleben', () => anfrage(k.token, 'PATCH', `/rest/v1/health_entries?${wo}&entry_id=eq.tot`, { deleted_at: null }, NEU)],
      ['schreiben', () => gesund(k, a, 'y')],
      ['zusagen', () => rpc(k, 'grant_health_consent', { p_athlete_id: a, p_version: V, p_age_confirmed: true, p_seen_withdrawal: null })],
      ...(i % 2 ? [['widerruf', () => rpc(k, 'withdraw_health_consent', { p_athlete_id: a })] as [string, () => Promise<{ status: number }>]] : []),
    ]
    // Jede Runde in anderer Folge losschicken.
    await Promise.all(laeufe.map((_, n) => laeufe[(n + i) % laeufe.length]).map(async ([was, f]) => merke(was, await f())))
    uebrig.push(...sql(`select '${a}' as a, (select count(*)::int from public.health_entries where owner_id = '${k.id}' and athlete_id = '${a}' and deleted_at is null) as lebt,
      (select count(*)::int from public.health_layer_consents where owner_id = '${k.id}' and athlete_id = '${a}' and ended_at is null) as gilt
      from public.athlete_documents where owner_id = '${k.id}' and athlete_id = '${a}' and deleted_at is not null`).filter((z) => (z as { lebt: number }).lebt + (z as { gilt: number }).gilt > 0))
  }
  festhalten('g15', { status, uebrig })
  for (const [was, z] of Object.entries(status)) expect.soft(Object.keys(z).filter((n) => Number(n) >= 500), was).toEqual([])
  expect.soft(Object.keys(status.widerruf)).toEqual(['200'])
  expect.soft(Object.keys(status.loeschen)).toEqual(['200'])
  expect(uebrig).toEqual([])
})

test('G8 gesundheitsnahe Zusage ohne Netz gegen einen fremden Widerruf', async () => {
  const k = await konto('g8')
  await nahZusage(k)
  await nahWiderruf(k)
  const spaet = await nahZusage(k, { granted_at: '2026-01-01T00:00:00Z' })
  const gilt = zahl(`public.sensitive_consents where user_id = '${k.id}' and withdrawn_at is null`)
  festhalten('g8', { spaet: spaet.status, gilt })
  expect(gilt, 'die alte Zusage hebt den Widerruf auf').toBe(0)
})

test('G8b neue Zusage gegen den gelesenen Stand, die Uhr geht zwei Stunden nach: sie gilt, und ein zweiter Widerruf danach bleibt', async () => {
  const k = await konto('g8b')
  const nach = () => new Date(Date.now() - 7_200_000).toISOString()
  const gegen = (gesehen: string, zeit: string) => anfrage(k.token, 'PATCH', `/rest/v1/sensitive_consents?user_id=eq.${k.id}&withdrawn_at=eq.${encodeURIComponent(gesehen)}`, { version: '2026-10-13', granted_at: zeit, age_confirmed: true, withdrawn_at: null }, NEU)
  const stand = () => sql<{ w: string | null; g: string }>(`select withdrawn_at as w, granted_at as g from public.sensitive_consents where user_id = '${k.id}'`)[0]
  await nahZusage(k)
  await nahWiderruf(k)
  const w = stand().w!
  const zeit = nach()
  const neu = await gegen(w, zeit)
  const gilt = stand()
  await nahWiderruf(k)
  // Dieselbe Zusage noch einmal, etwa nach verlorener Antwort: Sie nennt den ersten Widerruf, nicht den zweiten.
  const nochmal = await gegen(w, zeit)
  const ende = stand()
  festhalten('g8b', { w, neu, gilt, nochmal, ende })
  expect.soft(neu.body).toHaveLength(1)
  expect.soft(gilt.w).toBeNull()
  expect.soft(Date.parse(gilt.g), 'die Zusage liegt nach dem Widerruf').toBeGreaterThanOrEqual(Date.parse(w))
  expect.soft(nochmal.body).toEqual([])
  expect(ende.w, 'der zweite Widerruf').toBeTruthy()
})

test('G9 bekannt, steht in der Anleitung für die App: ein gesundheitsnaher Tag ohne Zusage weist die ganze Sendung ab', async () => {
  const k = await konto('g9')
  const r = await tage(k, [{ id: 'e1', payload: { weightKg: 80 } }, { id: 'e2', payload: { sleepHours: 7 } }])
  const da = zahl(`public.athlete_series where owner_id = '${k.id}'`)
  festhalten('g9', { status: r.status, body: r.body, da })
  expect([r.status, da]).toEqual([403, 0])
})

test('G10 nach dem Widerruf: Unverändertes darf mit, Geändertes und Umgezogenes nicht', async () => {
  const k = await konto('g10')
  await nahZusage(k)
  await dok(k, 'a', { profile: { restingHr: 50 }, results: [] })
  await tage(k, [{ id: 'e1', payload: { sleepHours: 7 } }])
  await nahWiderruf(k)
  const st = [
    (await dok(k, 'a', { profile: { restingHr: 50 }, results: [1] })).status,
    (await dok(k, 'a', { profile: { restingHr: 51 }, results: [1] })).status,
    (await tage(k, [{ id: 'e2', payload: { sleepHours: 7 } }])).status,
    (await dok(k, 'b', { profile: { restingHr: 50 } })).status,
    (await dok(k, 'a', { profile: { restingHr: null }, results: [1, 2] })).status,
  ]
  festhalten('g10', st)
  expect(st).toEqual([200, 403, 403, 403, 200])
})

test('G11 zwei Geräte sagen zugleich zu; ein Gerät hält den Widerruf nur auf Millisekunden genau', async () => {
  const k = await konto('g11')
  const st = (await Promise.all([1, 2, 3, 4].map(() => zusagen(k, 'a')))).map((r) => r.status).sort()
  expect(st).toEqual(['ok', 'same', 'same', 'same'])
  const w = await widerrufen(k, 'a')
  const gerundet = await zusagen(k, 'a', new Date(w.withdrawn_at).toISOString())
  const genau = await zusagen(k, 'a', w.withdrawn_at)
  // Eine Millisekunde früher ist ein anderer, älterer Stand.
  const w2 = await widerrufen(k, 'a')
  const frueher = await zusagen(k, 'a', new Date(Date.parse(w2.withdrawn_at) - 1).toISOString())
  festhalten('g11', { w, gerundet, genau, frueher })
  expect.soft(genau.status).toBe('same')
  expect.soft(frueher.status).toBe('withdrawn')
  expect(gerundet.status, 'über Date gelaufene Zeit gilt als unbekannter Widerruf').toBe('ok')
})

test('G12 während der Löschsperre: anmelden, widerrufen, löschen und Konto löschen gehen, Neues nicht', async () => {
  const [trainer, k] = [await konto('g12t', 'coach'), await konto('g12')]
  await verknuepfen(trainer, k)
  await nahZusage(k)
  await zusagen(k, 'a')
  await gesund(k, 'a', 'x')
  const anfangs = (await teilen(k, trainer, 'a')).status
  ausfuehren(`select public.begin_account_deletion('${k.id}')`)
  const neu = [(await gesund(k, 'a', 'y')).status, (await rpc(k, 'grant_health_consent', { p_athlete_id: 'b', p_version: V, p_age_confirmed: true })).status, (await teilen(k, trainer, 'b')).status, (await nahZusage(k)).status]
  const anmeldung = (await anfrage(null, 'POST', '/auth/v1/token?grant_type=password', { email: k.email, password: k.passwort })).status
  const frei = [(await nahWiderruf(k, ALT)).status, (await rpc(k, 'withdraw_health_consent', { p_athlete_id: 'a' }, ALT)).status]
  const reste = [zahl(`public.health_entries where owner_id = '${k.id}'`), zahl(`public.health_shares where owner_id = '${k.id}'`)]
  ausfuehren(`select public.delete_account_data('${k.id}')`)
  const widerrufe = zahl(`public.health_layer_consents where owner_id = '${k.id}' and ended_by = 'withdrawn'`)
  await rufen(k.token, 'resume_account')
  const nachher = [(await gesund(k, 'a', 'z')).status, (await zusagen(k, 'a')).status]
  ausfuehren(`delete from auth.users where id = '${k.id}'`)
  festhalten('g12', { anfangs, neu, anmeldung, frei, reste, widerrufe, nachher })
  expect.soft(anfangs).toBe(201)
  expect.soft(neu).toEqual([403, 403, 403, 403])
  expect.soft(anmeldung).toBe(200)
  expect.soft(frei).toEqual([200, 200])
  expect.soft(reste).toEqual([0, 0])
  expect.soft(widerrufe).toBe(1)
  expect(nachher).toEqual([403, 'withdrawn'])
})

test('G13 niemand hebt Grenze oder Regel selbst, fremde Nachweise bleiben unsichtbar', async () => {
  const [k, fremd] = [await konto('g13'), await konto('g13f')]
  await zusagen(k, 'a')
  for (const [name, a] of [['set_app_gate', { p_area: 'documents', p_min_schema: 0 }], ['set_consent_rule', { p_area: 'health', p_enforced: false }], ['app_version_share', { p_schema: 53 }], ['consent_enforced', { p_area: 'health' }]] as const) expect((await rpc(fremd, name, a)).status, name).toBe(403)
  for (const t of ['app_gates', 'app_gate_log', 'app_releases', 'app_sessions', 'consent_rules']) expect((await anfrage(fremd.token, 'GET', `/rest/v1/${t}`, undefined, NEU)).status, t).toBe(403)
  expect((await anfrage(fremd.token, 'GET', '/rest/v1/health_layer_consents', undefined, NEU)).body).toEqual([])
  for (const m of ['POST', 'PATCH', 'DELETE']) expect((await anfrage(k.token, m, `/rest/v1/health_layer_consents${m === 'POST' ? '' : `?owner_id=eq.${k.id}`}`, m === 'DELETE' ? undefined : { ended_at: null }, NEU)).status, m).toBe(403)
  expect(execFileSync('psql', [process.env.REAL_DB_URL!, '-qAtX', '-c', `select count(*) from public.health_layer_consents where owner_id = '${k.id}' and ended_at is null`], { encoding: 'utf8' }).trim()).toBe('1')
})
