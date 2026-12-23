import { createHash, randomBytes } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { abgleichen, anmelden, bestand, entscheiden, konflikte, messen, tagebuch, type Geraet } from './geraet'
import { bestandSetzen, nachgleichen } from './handgriffe'
import { befund, einGeraet, gesundheit, neu, neuesGeraet, offen, schichtAbgleichen, schluesselAnlegen, serverLabor, verknuepfen } from './schicht'
import { bEin, bWeg, ENTWURF_B, hatB, neuLesen, sechsNochmal, TRF, trfEin } from './entwurf-b'
import { anfrage, APP, ausfuehren, dokumente, festhalten, konto, reihen, rpc, sql, type Konto } from './stack'

/**
 * Die ausgelieferte App gegen den Server mit den sechs Migrationen und dem Entwurf B der Architekturprüfung.
 * Schaltet die Datenbank um: allein laufen lassen, ein Arbeiter. Braucht REAL_FASSUNGEN=1, REAL_ALT_BAUM, die Weiche,
 * EINSPIEL_DIR und ENTWURF_B; B5 dazu REAL_EDGE=1 mit einer `delete-account`, die `begin_account_deletion` ruft.
 */
test.skip(!ENTWURF_B || process.env.REAL_FASSUNGEN !== '1' || !process.env.REAL_ALT_BAUM, 'ENTWURF_B, REAL_FASSUNGEN=1 und REAL_ALT_BAUM fehlen')
test.describe.configure({ mode: 'default' })
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})
test.afterAll(() => {
  if (ENTWURF_B) bWeg()
})
const stelle = (mitB: boolean) => {
  if (mitB) bEin()
  else bWeg()
  expect(hatB()).toBe(mitB)
}
const aktualisieren = (g: Geraet) => g.context.route(`${APP}/**`, (r) => r.continue({ headers: { ...r.request().headers(), 'x-fassung': 'neu' } }))
const gibtEs = (id: string) => sql(`select 1 from auth.users where id = '${id}'`).length > 0
const zeile = (g: Geraet, name: string) => g.page.getByRole('listitem').filter({ has: g.page.getByRole('textbox', { name: `Name von ${name}`, exact: true }) })
async function wechseln(g: Geraet, name: string) {
  const b = await bestand(g)
  const id = b.athletes.find((x) => x.name === name)!.id
  if (b.activeAthleteId === id) return
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await zeile(g, name).getByRole('button', { name: 'Wechseln' }).click()
  await expect.poll(async () => (await bestand(g)).activeAthleteId).toBe(id)
}
const laborJa = async (g: Geraet) => {
  await gesundheit(g)
  await g.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await expect(g.page.getByTestId('lab-panel')).toBeVisible({ timeout: 10_000 })
}
/** Was im Konto steht, je Person: lebend oder nur noch vermerkt. */
function oben(k: Konto, ids: Record<string, string>) {
  const r = reihen(k.id)
  const h = sql<{ athlete_id: string; weg: boolean; bytes: number }>(`select athlete_id, deleted_at is not null as weg, octet_length(payload) as bytes from public.health_entries where owner_id = '${k.id}'`)
  return Object.fromEntries(Object.entries(ids).map(([name, id]) => [name, {
    person: dokumente(k.id).filter((d) => d.athlete_id === id).map((d) => (d.deleted_at ? 'gelöscht' : 'da')),
    reihen: r.filter((x) => x.athlete_id === id && !x.deleted_at).map((x) => `${x.kind} ${x.payload.weightKg ?? x.payload.title ?? ''}`).sort(),
    reihenVermerkt: r.filter((x) => x.athlete_id === id && x.deleted_at).map((x) => `${x.kind} ${JSON.stringify(x.payload)}`).sort(),
    gesund: h.filter((x) => x.athlete_id === id && !x.weg).length,
    gesundVermerkt: h.filter((x) => x.athlete_id === id && x.weg).map((x) => x.bytes),
  }]))
}
const hier = async (g: Geraet) => Object.fromEntries((await bestand(g)).athletes.map((a) => [a.name || 'ohne Namen', { messungen: a.results.map((r) => Number(r.score)).sort((x, y) => x - y), tagebuch: a.diary.map((d) => d.weightKg).filter((x) => x != null), trainings: a.workouts.map((w) => w.title), labor: a.health.labs.map((l) => l.value).sort((x, y) => x - y) }]))
/** Die Antworten auf Schreibzugriffe, seit `ab`. */
const antwortenSeit = (g: Geraet, ab: number) => [...new Set(g.anfragen.slice(ab).map((x) => `${x.was} ${x.status}`).filter((x) => !/^(GET|OPTIONS)/.test(x)))]

for (const mitB of [false, true])
  test(`B2 die neue App löscht Bea, die alte hat für sie Ungesendetes, ${mitB ? 'mit' : 'ohne'} B: ${mitB ? 'nichts lebt wieder auf' : 'Vergleich'}, Adas Einträge kommen an`, async ({ browser }) => {
    test.setTimeout(600_000)
    stelle(mitB)
    const k = await konto('b2', 'coach')
    const g = await neu(browser, 'neu')
    await anmelden(g, k)
    await bestandSetzen(g, { name: 'Ada', profile: { birthDate: '1990-05-01' } })
    await laborJa(g)
    await befund(g, 70, '2026-04-02')
    await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await g.page.getByRole('radio', { name: 'Trainer', exact: true }).click()
    await g.page.getByRole('button', { name: 'Athlet hinzufügen' }).first().click()
    await g.page.getByRole('textbox', { name: /^Name von/ }).last().fill('Bea')
    await expect.poll(async () => (await bestand(g)).athletes.length).toBe(2)
    await wechseln(g, 'Bea')
    await bestandSetzen(g, { profile: { birthDate: '1992-05-01' } })
    await laborJa(g)
    await befund(g, 48, '2026-03-02')
    const phrase = await schluesselAnlegen(g)
    await abgleichen(g)
    await schichtAbgleichen(g, phrase)
    const ids = Object.fromEntries((await bestand(g)).athletes.map((a) => [a.name, a.id]))
    const alt = await neu(browser, 'alt')
    await anmelden(alt, k)
    await abgleichen(alt)
    await schichtAbgleichen(alt, phrase)
    const start = { oben: oben(k, ids), alt: await hier(alt) }
    // Ohne Netz auf dem alten Gerät: für beide Personen eine Zeitreihe und einen Befund.
    alt.netz = false
    await wechseln(alt, 'Ada')
    await tagebuch(alt, { gewicht: 61 })
    await befund(alt, 71, '2026-09-02')
    await wechseln(alt, 'Bea')
    await tagebuch(alt, { gewicht: 55 })
    await befund(alt, 49, '2026-09-02')
    // Das andere Gerät ist inzwischen aktualisiert und löscht Bea.
    await aktualisieren(g)
    await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await zeile(g, 'Bea').getByRole('button', { name: 'Athlet löschen' }).click()
    await zeile(g, 'Bea').getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
    await expect.poll(async () => (await bestand(g)).athletes.length).toBe(1)
    await abgleichen(g)
    // Vor dem Aktualisieren gab es keinen gemeinsamen Stand: dann fragt die App, statt überall zu löschen.
    const gefragt = (await konflikte(g)).length
    if (gefragt) await entscheiden(g, 'local')
    const geloescht = oben(k, ids)
    const ab = alt.anfragen.length
    await schichtAbgleichen(alt, phrase)
    await abgleichen(alt, { warten: false })
    await alt.page.waitForTimeout(5_000)
    const nachAlt = { oben: oben(k, ids), alt: await hier(alt), antworten: antwortenSeit(alt, ab) }
    await nachgleichen(g)
    await schichtAbgleichen(g, phrase)
    await schichtAbgleichen(alt, phrase)
    const ende = { oben: oben(k, ids), alt: await hier(alt), neu: await hier(g), labor: (await serverLabor(k, phrase)).lebend }
    festhalten(`b2-${mitB ? 'mit' : 'ohne'}`, { start, gefragt, geloescht, nachAlt, ende })
    expect(geloescht.Bea, 'Ausgangslage: Bea ist gelöscht').toMatchObject({ person: ['gelöscht'], reihen: [], gesund: 0 })
    if (mitB) {
      expect.soft(nachAlt.oben.Bea, 'gleich nach dem Abgleich der alten App').toMatchObject({ reihen: [], gesund: 0 })
      expect.soft(nachAlt.oben.Bea.reihenVermerkt.every((x) => x.endsWith('{}')), 'ein Vermerk trägt keinen Inhalt').toBe(true)
      expect.soft(ende.oben.Bea).toMatchObject({ person: ['gelöscht'], reihen: [], gesund: 0 })
    }
    expect.soft(nachAlt.oben.Ada.reihen, 'Adas Tagebuch').toEqual(['diary 61'])
    expect(nachAlt.oben.Ada.gesund, 'Adas neuer Befund').toBe(start.oben.Ada.gesund + 1)
  })

for (const schonGeraeumt of [false, true])
  test(`B3 das Konto ist zum Löschen vermerkt${schonGeraeumt ? ' und geräumt' : ''}, die alte App gleicht ab: im Konto entsteht nichts, auf dem Gerät bleibt alles; nach resume_account kommt alles an`, async ({ browser }) => {
    test.setTimeout(600_000)
    stelle(true)
    const { k, eins: g, phrase } = await einGeraet(browser, 'b3')
    g.netz = false
    await messen(g, 3100)
    await tagebuch(g, { gewicht: 71 })
    await befund(g, 61, '2026-11-02')
    const fremd = await rpc(k.token, 'begin_account_deletion', { p_user_id: k.id })
    ausfuehren(`select public.begin_account_deletion('${k.id}')`)
    if (schonGeraeumt) ausfuehren(`select public.delete_account_data('${k.id}')`)
    const inhalt = () => ({ dokumente: dokumente(k.id).length, werte: dokumente(k.id).flatMap((d) => (d.document.results ?? []).map((r) => Number(r.score))).sort(), reihen: reihen(k.id).length, gesund: sql(`select 1 from public.health_entries where owner_id = '${k.id}'`).length })
    const vorher = inhalt()
    const vermerkt = (await rpc(k.token, 'my_account_deletion')).body
    let ab = g.anfragen.length
    await abgleichen(g, { warten: false })
    await g.page.waitForTimeout(4_000)
    await schichtAbgleichen(g, phrase).catch(() => undefined)
    const gesperrt = { oben: inhalt(), hier: await hier(g), antworten: antwortenSeit(g, ab), sagt: (await g.page.locator('main').innerText()).slice(0, 600) }
    g.netz = false
    const weiter = await rpc(k.token, 'resume_account')
    ab = g.anfragen.length
    for (let i = 0; i < 2; i++) {
      await abgleichen(g, { warten: false })
      await g.page.waitForTimeout(3_000)
      await schichtAbgleichen(g, phrase).catch(() => undefined)
    }
    // Ohne diese Zeile gibt es weder Rolle noch Schlüssel: `accounts` wird von der App nur geändert, nie angelegt.
    const kontozeilen = { accounts: sql(`select 1 from public.accounts where id = '${k.id}'`).length, profiles: sql(`select 1 from public.profiles where id = '${k.id}'`).length }
    // Mit den Daten fällt die Einwilligung am Konto: die Gesundheitsangaben warten, bis die Person neu zusagt.
    const ohneZusage = inhalt().gesund
    if (schonGeraeumt) {
      const zusage = await anfrage(k.token, 'POST', '/rest/v1/sensitive_consents', { user_id: k.id, version: '2026-09-22' })
      expect.soft(zusage.status, 'neu zusagen geht').toBe(201)
      // Salz und Probe standen am Konto: die alte Phrase gibt es nicht mehr, das Gerät legt eine neue an.
      const neuePhrase = await schluesselAnlegen(g).catch(async (e: Error) => { festhalten('b3-phrase', { fehler: e.message.slice(0, 300), sagt: (await g.page.locator('main').innerText()).slice(0, 2500) }); return null })
      if (neuePhrase) {
        await schichtAbgleichen(g, neuePhrase)
        const drittes = await neuesGeraet(browser, k, neuePhrase)
        festhalten('b3-phrase', { drittes })
        expect.soft(drittes.befunde, 'ein neues Gerät liest alles mit der neuen Phrase').toEqual([48, 52, 61])
      }
    }
    const danach = { kontozeilen, ohneZusage, oben: inhalt(), hier: await hier(g), antworten: antwortenSeit(g, ab) }
    festhalten(`b3-${schonGeraeumt ? 'geraeumt' : 'vermerkt'}`, { fremd, vorher, vermerkt, gesperrt, weiter, danach })
    expect.soft(fremd.status, 'ein Konto kann sich den Vermerk nicht selbst setzen').toBeGreaterThanOrEqual(400)
    expect.soft(vermerkt).toBe(true)
    expect.soft(gesperrt.oben, 'im Konto entsteht nichts').toEqual(vorher)
    expect.soft(Object.values(gesperrt.hier)[0], 'auf dem Gerät bleibt alles').toEqual({ messungen: [3000, 3100], tagebuch: [71], trainings: [], labor: [48, 52, 61] })
    expect.soft(Object.values(danach.hier)[0], 'auf dem Gerät auch danach').toEqual({ messungen: [3000, 3100], tagebuch: [71], trainings: [], labor: [48, 52, 61] })
    expect.soft(danach.kontozeilen, 'das weiter genutzte Konto ist vollständig').toEqual({ accounts: 1, profiles: 1 })
    if (schonGeraeumt) expect.soft(ohneZusage, 'ohne neue Zusage liegt keine Gesundheitsangabe im Konto').toBe(0)
    expect(danach.oben, 'nach resume_account').toMatchObject({ dokumente: 1, werte: [3000, 3100], reihen: 1, gesund: 4 })
  })

test('B6 mit B: Registrierung, Sperre und Weiternutzen über den echten Dienst, auch nach einem erneuten Lauf der sechs', async () => {
  test.setTimeout(300_000)
  stelle(true)
  const zeilen = (id: string) => sql(`select a.role, a.self_testing, p.is_coach, (select count(*)::int from public.athletes t where t.user_id = a.id) as athleten from public.accounts a join public.profiles p on p.id = a.id where a.id = '${id}'`)
  const runde = async (name: string) => {
    const athlet = await konto(`b6a${name}`)
    const trainer = await konto(`b6t${name}`, 'coach')
    const schreiben = async (k: Konto, id: string) => ({
      dokument: (await anfrage(k.token, 'POST', '/rest/v1/athlete_documents', { owner_id: k.id, athlete_id: id, schema_version: 52, document: { results: [] } })).status,
      tagebuch: (await rpc(k.token, 'push_series', { p_owner: k.id, p_rows: [{ athlete_id: id, kind: 'diary', entry_id: id, day: '2026-12-01', payload: {}, device_id: 'p', schema_version: 52, expected: 0, deleted: false }] })).status,
      gesund: (await anfrage(k.token, 'POST', '/rest/v1/health_entries', { owner_id: k.id, athlete_id: id, entry_id: id, payload: 'v1.x', device_id: 'p' })).status,
    })
    const zusage = (k: Konto, mehr = {}) => anfrage(k.token, 'POST', '/rest/v1/sensitive_consents', { user_id: k.id, version: '2026-09-22', ...mehr })
    const angemeldet = { athlet: zeilen(athlet.id), trainer: zeilen(trainer.id) }
    await zusage(athlet)
    await zusage(trainer, { withdrawn_at: new Date().toISOString() })
    const offen = await schreiben(athlet, 'vor')
    ausfuehren(`select public.begin_account_deletion('${athlet.id}'); select public.begin_account_deletion('${trainer.id}')`)
    const gesperrt = await schreiben(athlet, 'gesperrt')
    // Ohne angemeldeten Nutzer gilt die Sperre am Zähler nicht, sonst bräche ein erneuter Lauf der Migrationen ab.
    sechsNochmal()
    neuLesen()
    const nachSechs = await schreiben(athlet, 'nach-sechs')
    ausfuehren(`select public.delete_account_data('${athlet.id}'); select public.delete_account_data('${trainer.id}')`)
    const geraeumt = { zeilen: zeilen(athlet.id), seit: (await rpc(athlet.token, 'my_data_deleted_at')).body, gesperrt: (await rpc(athlet.token, 'my_account_deletion')).body }
    const weiter = [(await rpc(athlet.token, 'resume_account')).status, (await rpc(trainer.token, 'resume_account')).status, (await rpc(athlet.token, 'resume_account')).status]
    const speichern = await anfrage(athlet.token, 'PATCH', `/rest/v1/accounts?id=eq.${athlet.id}`, { health_salt: 's'.repeat(24), health_verifier: 'v1.probe' })
    const rolle = await anfrage(athlet.token, 'PATCH', `/rest/v1/accounts?id=eq.${athlet.id}`, { role: 'coach' })
    const ohneZusage = await schreiben(athlet, 'weiter')
    await zusage(athlet)
    const mitZusage = await anfrage(athlet.token, 'POST', '/rest/v1/health_entries', { owner_id: athlet.id, athlete_id: 'weiter', entry_id: 'mit-zusage', payload: 'v1.x', device_id: 'p' })
    const danach = { athlet: zeilen(athlet.id), trainer: zeilen(trainer.id), widerruf: sql(`select 1 from public.sensitive_consents where user_id = '${trainer.id}' and withdrawn_at is not null`).length, seit: (await rpc(athlet.token, 'my_data_deleted_at')).body }
    const nochmalLoeschen = await anfrage(athlet.token, 'POST', '/functions/v1/delete-account')
    return { angemeldet, offen, gesperrt, nachSechs, geraeumt, weiter, speichern: [speichern.status, (speichern.body as unknown[]).length], rolle: [rolle.status, rolle.body], ohneZusage, mitZusage: mitZusage.status, danach, ganzWeg: [nochmalLoeschen.status, gibtEs(athlet.id), sql(`select 1 from public.account_deletions where user_id = '${athlet.id}'`).length] }
  }
  const eins = await runde('1')
  // Zweiter Lauf der Datei, dann noch einmal alles.
  bEin()
  const zwei = await runde('2')
  festhalten('b6', { eins, zwei })
  for (const r of [eins, zwei]) {
    const neu = { athlet: [{ role: 'athlete', self_testing: false, is_coach: false, athleten: 1 }], trainer: [{ role: 'coach', self_testing: false, is_coach: true, athleten: 1 }] }
    expect.soft(r.angemeldet).toEqual(neu)
    expect.soft(r.offen).toEqual({ dokument: 201, tagebuch: 200, gesund: 201 })
    expect.soft(r.gesperrt).toEqual({ dokument: 403, tagebuch: 403, gesund: 403 })
    expect.soft(r.nachSechs).toEqual({ dokument: 403, tagebuch: 403, gesund: 403 })
    expect.soft(r.geraeumt).toEqual({ zeilen: [], seit: expect.any(String), gesperrt: true })
    expect.soft(r.weiter).toEqual([204, 204, 204])
    expect.soft(r.speichern).toEqual([200, 1])
    // Eine Einwilligung verlangt der Server für Gesundheitszeilen nirgends, mit und ohne B: das hält nur die App ein.
    expect.soft(r.ohneZusage).toEqual({ dokument: 201, tagebuch: 200, gesund: 201 })
    expect.soft(r.mitZusage).toBe(201)
    expect.soft(r.danach.trainer, 'die Rolle der Registrierung').toEqual(neu.trainer)
    expect.soft(r.danach.widerruf, 'der Widerruf bleibt').toBe(1)
    expect.soft(r.danach.seit).toBe(r.geraeumt.seit)
    expect.soft(r.ganzWeg).toEqual([200, false, 0])
  }
})

test('B7 mit B: nach dem Löschen gilt keine alte Zusage, Einladung und Kalender-Adresse mehr; das Nachbarkonto behält alles', async () => {
  test.skip(!process.env.REAL_KALENDER, 'REAL_KALENDER fehlt: Adresse der laufenden Function calendar-feed')
  test.setTimeout(300_000)
  stelle(true)
  const spaeter = new Date(Date.now() + 86_400_000).toISOString()
  const ics = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n'
  const schluessel = () => randomBytes(32).toString('base64url')
  const abo = (k: Konto, t: string) => anfrage(k.token, 'POST', '/rest/v1/calendar_feeds?on_conflict=user_id', { user_id: k.id, token_hash: createHash('sha256').update(t).digest('hex'), ics }, { prefer: 'resolution=merge-duplicates,return=representation' })
  const abruf = async (t: string) => (await fetch(`${process.env.REAL_KALENDER}/calendar-feed?t=${t}`)).status
  const termine = async (k: Konto) => [
    (await anfrage(k.token, 'POST', '/rest/v1/push_due', { user_id: k.id, due_at: spaeter })).status,
    (await anfrage(k.token, 'POST', '/rest/v1/push_agenda', { user_id: k.id, kind: 'competition', due_at: spaeter })).status,
    (await anfrage(k.token, 'POST', '/rest/v1/push_training', { user_id: k.id, due_at: spaeter })).status,
  ]
  const zusage = (k: Konto, mehr = {}) => anfrage(k.token, 'POST', '/rest/v1/ai_consents', { user_id: k.id, version: '1', ...mehr })
  const stand = (k: Konto) => sql(`select
    (select count(*)::int from public.ai_consents where user_id = '${k.id}' and withdrawn_at is null) as ki,
    (select count(*)::int from public.ai_consents where user_id = '${k.id}' and withdrawn_at is not null) as ki_widerruf,
    (select count(*)::int from public.team_invites i join public.teams t on t.id = i.team_id where t.owner_id = '${k.id}' and i.accepted_at is null) as offen,
    (select count(*)::int from public.calendar_feeds where user_id = '${k.id}') as kalender,
    (select count(*)::int from public.health_connections where user_id = '${k.id}') as quellen,
    (select count(*)::int from public.push_due where user_id = '${k.id}') + (select count(*)::int from public.push_agenda where user_id = '${k.id}') + (select count(*)::int from public.push_training where user_id = '${k.id}') as termine,
    (select count(*)::int from public.push_subscriptions where user_id = '${k.id}') as geraete`)[0]
  const einrichten = async (k: Konto, t: string, mehr = {}) => {
    ausfuehren(`with t as (insert into public.teams (owner_id, name) values ('${k.id}', 'x') on conflict (owner_id) do update set name = 'x' returning id)
      insert into public.team_invites (team_id, token_hash) select id, 'offen-${k.id}' from t;
      insert into public.health_connections (user_id, provider) values ('${k.id}', 'health_connect');
      insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ('${k.id}', 'https://127.0.0.1/${k.id}', 'x', 'x')`)
    return [(await zusage(k, mehr)).status, (await abo(k, t)).status, ...(await termine(k))]
  }
  const wer = { gilt: await konto('b7g'), widerrufen: await konto('b7w'), nachbar: await konto('b7n') }
  const t = { gilt: schluessel(), widerrufen: schluessel(), nachbar: schluessel(), neu: schluessel(), ungelesen: schluessel() }
  const angelegt = [await einrichten(wer.gilt, t.gilt), await einrichten(wer.widerrufen, t.widerrufen, { withdrawn_at: new Date().toISOString() }), await einrichten(wer.nachbar, t.nachbar)]
  const vorher = { gilt: stand(wer.gilt), widerrufen: stand(wer.widerrufen), nachbar: stand(wer.nachbar), abruf: [await abruf(t.gilt), await abruf(t.nachbar)] }
  for (const k of [wer.gilt, wer.widerrufen]) ausfuehren(`select public.begin_account_deletion('${k.id}')`)
  // Der Function zum ersten Mal vorgelegt: sie führt die Abrufzeit nach, was die Sperre ablehnt. Ausliefern muss sie trotzdem.
  const gesperrt = { aboNeu: (await abo(wer.gilt, t.neu)).status, abruf: await abruf(t.widerrufen) }
  for (const k of [wer.gilt, wer.widerrufen]) ausfuehren(`select public.delete_account_data('${k.id}')`)
  const geraeumt = { gilt: stand(wer.gilt), widerrufen: stand(wer.widerrufen), nachbar: stand(wer.nachbar), abrufSofort: await abruf(t.gilt), aboNeu: (await abo(wer.gilt, t.neu)).status }
  // Was ein noch angemeldetes Gerät während der Sperre schreiben kann.
  const waehrend = { termine: await termine(wer.gilt), ki: (await zusage(wer.gilt)).status, stand: stand(wer.gilt) }
  // Die Function merkt sich eine Antwort bis zu einer Minute.
  await new Promise((fertig) => setTimeout(fertig, 61_000))
  const nachMinute = { gilt: await abruf(t.gilt), widerrufen: await abruf(t.widerrufen), nachbar: await abruf(t.nachbar) }
  const weiter = [(await rpc(wer.gilt.token, 'resume_account')).status, (await rpc(wer.widerrufen.token, 'resume_account')).status]
  const danach = { gilt: stand(wer.gilt), widerrufen: stand(wer.widerrufen), aboNeu: (await abo(wer.gilt, t.ungelesen)).status, abrufNeu: await abruf(t.ungelesen), abrufAlt: await abruf(t.gilt) }
  const ganzWeg = [(await anfrage(wer.gilt.token, 'POST', '/functions/v1/delete-account')).status, gibtEs(wer.gilt.id), stand(wer.gilt)]
  festhalten('b7', { angelegt, vorher, gesperrt, geraeumt, waehrend, nachMinute, weiter, danach, ganzWeg })
  const voll = { ki: 1, ki_widerruf: 0, offen: 1, kalender: 1, quellen: 1, termine: 3, geraete: 1 }
  const leer = { ki: 0, ki_widerruf: 0, offen: 0, kalender: 0, quellen: 0, termine: 0, geraete: 1 }
  expect(vorher, 'Ausgangslage').toEqual({ gilt: voll, widerrufen: { ...voll, ki: 0, ki_widerruf: 1 }, nachbar: voll, abruf: [200, 200] })
  expect.soft(gesperrt).toEqual({ aboNeu: 403, abruf: 200 })
  expect.soft(geraeumt.gilt).toEqual(leer)
  expect.soft(geraeumt.widerrufen, 'der Widerruf bleibt').toEqual({ ...leer, ki_widerruf: 1 })
  expect.soft(geraeumt.nachbar, 'das Nachbarkonto').toEqual(voll)
  expect.soft(geraeumt.aboNeu).toBe(403)
  expect.soft(nachMinute).toEqual({ gilt: 404, widerrufen: 404, nachbar: 200 })
  expect.soft(weiter).toEqual([204, 204])
  expect.soft(waehrend, 'während der Sperre angenommen').toMatchObject({ termine: [201, 201, 201], ki: 201 })
  expect.soft(danach.gilt, 'nach dem Weiternutzen gilt auch das nicht').toEqual(leer)
  expect.soft(danach.widerrufen).toEqual({ ...leer, ki_widerruf: 1 })
  expect.soft([danach.aboNeu, danach.abrufNeu, danach.abrufAlt]).toEqual([201, 200, 404])
  expect.soft(ganzWeg).toEqual([200, false, { ...leer, geraete: 0 }])
})

test('B7 mit B: nur gesperrt, Daten noch da, dann weiter: die Zusage gilt noch', async () => {
  stelle(true)
  const k = await konto('b7s')
  await anfrage(k.token, 'POST', '/rest/v1/ai_consents', { user_id: k.id, version: '1' })
  await anfrage(k.token, 'POST', '/rest/v1/sensitive_consents', { user_id: k.id, version: '2026-09-22' })
  ausfuehren(`select public.begin_account_deletion('${k.id}')`)
  expect((await rpc(k.token, 'resume_account')).status).toBe(204)
  expect(sql(`select 1 from public.ai_consents where user_id = '${k.id}' and withdrawn_at is null`).length).toBe(1)
  expect(sql(`select 1 from public.sensitive_consents where user_id = '${k.id}' and withdrawn_at is null`).length).toBe(1)
  expect((await rpc(k.token, 'clear_old_grants', { p_user_id: k.id })).status, 'niemand ruft das Räumen selbst').toBe(403)
})

for (const mitTrf of TRF ? [false, true] : [false])
  test(`B8 mit B${mitTrf ? ' und TRF-1' : ''}: das Konto des Trainers ist gesperrt, der Athlet nimmt seine Planfreigaben zurück`, async () => {
    stelle(true)
    if (mitTrf) {
      trfEin()
      // Das Einspielen hält den Prozess an; erst danach bemerkt er, dass der Server ruhende Verbindungen geschlossen hat.
      await new Promise((r) => setTimeout(r, 1_000))
    }
    const trainer = await konto(`b8t${mitTrf ? 'f' : ''}`, 'coach')
    const k = await konto(`b8a${mitTrf ? 'f' : ''}`)
    const aid = await verknuepfen(trainer, k)
    const anbieten = () => rpc(trainer.token, 'offer_plan_assignment', { p_athlete_id: aid, p_name: 'x', p_payload: { format: 'kydon-plan' }, p_consent_attested: true })
    const annehmen = async () => {
      const id = (await anbieten()).body as string
      const ja = (await rpc(k.token, 'respond_plan_assignment', { p_id: id, p_accept: true, p_share_done: true, p_share_results: true, p_share_hr: true })).body
      const saetze = (await rpc(k.token, 'set_plan_assignment_details', { p_id: id, p_on: true })).body
      const gemeldet = (await rpc(k.token, 'report_plan_completion', { p_id: id, p_key: 's', p_day: '2026-12-20', p_duration: 50, p_rpe: 6, p_avg: 140, p_max: 170, p_planned: '2026-12-19', p_sets: [{ a: 1 }] })).body
      return { id, ok: [ja, saetze, gemeldet] }
    }
    const zeile = (id: string) => sql(`select share_done, share_results, share_hr, share_details, (select count(*)::int from public.plan_assignment_results where assignment_id = p.id) as gemeldet, (select count(*)::int from public.plan_assignment_results where assignment_id = p.id and sets is not null) as saetze from public.plan_assignments p where id = '${id}'`)[0]
    const eins = await annehmen()
    const zwei = await annehmen()
    const vorher = [zeile(eins.id), zeile(zwei.id)]
    ausfuehren(`select public.begin_account_deletion('${trainer.id}')`)
    const antworten = {
      saetze: await rpc(k.token, 'set_plan_assignment_details', { p_id: eins.id, p_on: false }),
      nachSaetze: zeile(eins.id),
      alles: await rpc(k.token, 'set_plan_assignment_share', { p_id: eins.id, p_done: false, p_results: false, p_hr: false }),
      neu: mitTrf ? await rpc(k.token, 'set_plan_shares', { p_id: zwei.id, p_done: false, p_results: false, p_hr: false, p_details: false, p_text: 'pruef' }) : null,
      anbieten: (await anbieten()).status,
      zurueckziehen: (await rpc(trainer.token, 'withdraw_plan_assignment', { p_id: zwei.id })).status,
    }
    const danach = [zeile(eins.id), zeile(zwei.id)]
    const nachweise = mitTrf ? sql(`select share_done, share_details, text_version from public.plan_share_events where assignment_id = '${zwei.id}' order by id desc limit 1`)[0] : null
    const weiter = [(await rpc(trainer.token, 'resume_account')).status, (await anbieten()).status]
    ausfuehren(`select public.begin_account_deletion('${trainer.id}'); select public.delete_account_data('${trainer.id}')`)
    const reste = [sql(`select 1 from public.plan_assignments where coach_id = '${trainer.id}'`).length, mitTrf ? sql(`select 1 from public.plan_share_events where assignment_id in ('${eins.id}', '${zwei.id}')`).length : 0]
    festhalten(`b8${mitTrf ? '-trf' : ''}`, { eins, zwei, vorher, antworten, danach, nachweise, weiter, reste })
    const frei = { share_done: true, share_results: true, share_hr: true, share_details: true, gemeldet: 1, saetze: 1 }
    const zu = { share_done: false, share_results: false, share_hr: false, share_details: false, gemeldet: 0, saetze: 0 }
    expect(vorher, 'Ausgangslage').toEqual([frei, frei])
    expect.soft([antworten.saetze, antworten.alles]).toEqual([{ status: 200, body: true }, { status: 200, body: true }])
    expect.soft(antworten.nachSaetze).toEqual({ ...frei, share_details: false, saetze: 0 })
    expect.soft(danach[0]).toEqual(zu)
    expect.soft([antworten.anbieten, antworten.zurueckziehen], 'der gesperrte Trainer schreibt nichts').toEqual([403, 403])
    if (mitTrf) {
      expect.soft(antworten.neu).toEqual({ status: 200, body: true })
      expect.soft(danach[1]).toEqual(zu)
      expect.soft(nachweise).toEqual({ share_done: false, share_details: false, text_version: 'pruef' })
    }
    expect.soft(weiter).toEqual([204, 200])
    expect.soft(reste).toEqual([0, 0])
  })

test.describe('B5 delete-account mit dem zusätzlichen Aufruf', () => {
  test.skip(process.env.REAL_EDGE_B !== '1', 'REAL_EDGE_B=1 fehlt: die geänderte Edge Function muss laufen')
  const reste = (id: string) => ({ dokumente: dokumente(id).length, reihen: reihen(id).length, gesund: sql(`select 1 from public.health_entries where owner_id = '${id}'`).length })
  for (const mitB of [true, false])
    test(`B5 ${mitB ? 'mit' : 'ohne'} B: das Konto ist ganz weg`, async ({ browser }) => {
      stelle(mitB)
      const { k } = await einGeraet(browser, `b5${mitB ? 'm' : 'o'}`)
      const vorher = reste(k.id)
      const fehlt = await rpc(k.token, 'begin_account_deletion', { p_user_id: k.id })
      const antwort = await anfrage(k.token, 'POST', '/functions/v1/delete-account')
      const nachher = { ...reste(k.id), konto: gibtEs(k.id), vermerk: mitB ? sql(`select 1 from public.account_deletions where user_id = '${k.id}'`).length : null }
      festhalten(`b5-${mitB ? 'mit' : 'ohne'}`, { vorher, fehlt, antwort, nachher })
      expect(vorher.gesund, 'Ausgangslage').toBeGreaterThan(0)
      if (!mitB) expect.soft(fehlt.body, 'was PostgREST ohne die Funktion antwortet').toMatchObject({ code: 'PGRST202' })
      expect(antwort.status).toBe(200)
      expect(nachher).toEqual({ dokumente: 0, reihen: 0, gesund: 0, konto: false, vermerk: mitB ? 0 : null })
    })

  test('B5 Abbruch zwischen den beiden Aufrufen: Daten noch da, das Konto nimmt nichts an, erneut löschen genügt', async ({ browser }) => {
    stelle(true)
    const { k } = await einGeraet(browser, 'b5a')
    const vorher = reste(k.id)
    ausfuehren('alter function public.delete_account_data(uuid) rename to delete_account_data_weg')
    let abbruch, zwischen
    try {
      abbruch = await anfrage(k.token, 'POST', '/functions/v1/delete-account')
      const schreiben = await anfrage(k.token, 'POST', '/rest/v1/health_entries', { owner_id: k.id, athlete_id: 'x', entry_id: 'neu', payload: 'x', device_id: 'pruefung' })
      zwischen = { ...reste(k.id), konto: gibtEs(k.id), vermerkt: (await rpc(k.token, 'my_account_deletion')).body, schreiben }
    } finally {
      ausfuehren('alter function public.delete_account_data_weg(uuid) rename to delete_account_data')
      neuLesen()
    }
    const nochmal = await anfrage(k.token, 'POST', '/functions/v1/delete-account')
    const nachher = { ...reste(k.id), konto: gibtEs(k.id) }
    festhalten('b5-abbruch', { vorher, abbruch, zwischen, nochmal, nachher })
    expect(abbruch).toEqual({ status: 500, body: { error: 'delete_failed' } })
    expect.soft(zwischen).toMatchObject({ ...vorher, konto: true, vermerkt: true })
    expect.soft(zwischen!.schreiben.status, 'das Konto nimmt nichts an').toBe(403)
    expect(nochmal.status).toBe(200)
    expect(nachher).toEqual({ dokumente: 0, reihen: 0, gesund: 0, konto: false })
  })
})
