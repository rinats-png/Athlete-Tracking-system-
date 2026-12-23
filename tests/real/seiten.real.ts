import { expect, test } from '@playwright/test'
import { abgleichen, aktiver, anmelden, bestand, konflikte, messen, tagebuch, type Geraet } from './geraet'
import { ausgelaufen, haltestelle, nachgleichen } from './handgriffe'
import { einGeraet, laborWiderrufen, neu, offen, schichtAbgleichen, schichtAnstossen, schichtFertig, trainerMitSchluessel, verknuepfen } from './schicht'
import { anfrage, ausfuehren, dokumente, festhalten, konto, reihen, sql, type Konto } from './stack'

/**
 * Bestände, die nicht in eine Antwort passen: Die App liest sie in Seiten, und zwischen zwei Seiten ändert sich etwas.
 * Dazu die Lesungen OHNE Seiten: Der Dienst gibt höchstens 1000 Zeilen heraus und sagt es nicht.
 * Die vielen Zeilen legt die Datenbank an, als Abschriften einer Zeile, die die App geschrieben hat.
 */
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})
const heute = async (g: Geraet) => (await aktiver(g)).diary.map((d) => [d.day, d.weightKg] as const).sort().at(-1)![1]
/** Wie `purge_expired`, die nachts läuft: sie entfernt Löschvermerke, die älter als 90 Tage sind. */
const nachts = () => ausfuehren('select public.purge_expired()')

test('L1 mehr als 500 Tage: zwischen zwei Seiten ändert ein anderes Gerät einen schon gelesenen Tag; das lesende erfährt es', async ({ browser }) => {
  test.setTimeout(400_000)
  const k = await konto('l1')
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  await tagebuch(a, { gewicht: 70 })
  await abgleichen(a)
  ausfuehren(`insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload, device_id)
    select owner_id, athlete_id, kind, 't-' || i, day - i, payload || jsonb_build_object('id', 't-' || i, 'day', to_char(day - i, 'YYYY-MM-DD'), 'weightKg', 60), 'pruefung'
      from public.athlete_series, generate_series(1, 700) i where owner_id = '${k.id}' and kind = 'diary'`)
  await nachgleichen(a)
  expect((await aktiver(a)).diary.length, 'Ausgangslage').toBe(701)
  const b = await neu(browser, 'B')
  const halt = await haltestelle(b, (r, u) => r.method() === 'GET' && u.pathname.endsWith('/athlete_series') && /^gt\.[1-9]/.test(u.searchParams.get('revision') ?? ''))
  const seit = b.anfragen.length
  await anmelden(b, k)
  await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await halt.erreicht
  a.netz = false
  await tagebuch(a, { gewicht: 99 })
  await abgleichen(a)
  halt.frei()
  await ausgelaufen(b, seit)
  const gleich = { b: await heute(b), tage: (await aktiver(b)).diary.length }
  await nachgleichen(b)
  const danach = { b: await heute(b), tage: (await aktiver(b)).diary.length }
  // Schreibt es danach selbst, überschreibt es nichts, was es nie gesehen hat.
  b.netz = false
  await tagebuch(b, { gewicht: 55 }, 2)
  for (const g of [b, a, b]) await nachgleichen(g)
  const ende = { a: await heute(a), b: await heute(b), konto: reihen(k.id).filter((r) => !r.deleted_at).sort((x, y) => (x.day < y.day ? -1 : 1)).at(-1)!.payload.weightKg, tage: [(await aktiver(a)).diary.length, (await aktiver(b)).diary.length], fragen: [(await konflikte(a)).length, (await konflikte(b)).length] }
  festhalten('l1', { gleich, danach, ende })
  expect.soft(danach).toEqual({ b: 99, tage: 701 })
  expect(ende).toEqual({ a: 99, b: 99, konto: 99, tage: [701, 701], fragen: [0, 0] })
})

/** Kennungen, an denen sich Sortierfolgen unterscheiden: Gross- und Kleinschreibung, Bindestrich, Unterstrich, Umlaut, Ziffern. */
const KENNUNGEN = Array.from({ length: 620 }, (_, i) => `${['A', 'a', 'Z', 'z', 'ä', 'Ä', '0', '9', '_', '-'][i % 10]}${['', '-', '_', '.', ' '][Math.floor(i / 10) % 5]}${['b', 'B'][Math.floor(i / 50) % 2]}${Math.floor(i / 100)}${i % 7 ? '' : '-x'}`)
  .map((id, i, alle) => (alle.indexOf(id) === i ? id : `${id}#${i}`))
async function vielePersonen(browser: Parameters<typeof neu>[0], nr: string) {
  const k = await konto(nr, 'coach')
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  await messen(a, 3000)
  await abgleichen(a)
  ausfuehren(`insert into public.athlete_documents (owner_id, athlete_id, schema_version, document, device_id)
    select owner_id, x.id, schema_version, document || jsonb_build_object('id', x.id, 'name', 'P ' || x.id), 'pruefung'
      from public.athlete_documents, unnest(array[${KENNUNGEN.map((id) => `'${id}'`).join(',')}]) x(id) where owner_id = '${k.id}'`)
  return { k, a }
}
const personen = async (g: Geraet) => (await bestand(g)).athletes.map((x) => x.id).sort()
const imKonto = (k: Konto) => dokumente(k.id).filter((d) => !d.deleted_at).map((d) => d.athlete_id).sort()
const kopfseite = (offset: RegExp) => (r: { method: () => string }, u: URL) => r.method() === 'GET' && u.pathname.endsWith('/athlete_documents') && ((u.searchParams.get('athlete_id') ?? '').startsWith('gt.') || offset.test(u.searchParams.get('offset') ?? ''))

test('L2 mehr als 500 Personen mit gemischten Kennungen: jede kommt genau einmal an', async ({ browser }) => {
  test.setTimeout(400_000)
  expect(new Set(KENNUNGEN).size, 'Ausgangslage: lauter verschiedene').toBe(620)
  const { k } = await vielePersonen(browser, 'l2')
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await nachgleichen(b)
  const da = await personen(b)
  festhalten('l2', { da: da.length, konto: imKonto(k).length, fehlen: imKonto(k).filter((id) => !da.includes(id)), doppelt: da.filter((id, i) => da.indexOf(id) !== i) })
  expect(da).toEqual(imKonto(k))
  expect(da.length).toBe(621)
  // Am Dienst selbst, mit kleinen Seiten: jede Grenze einmal getroffen.
  const gelesen: string[] = []
  for (;;) {
    const ab = gelesen.length ? `&athlete_id=gt.${encodeURIComponent(gelesen.at(-1)!)}` : ''
    const rows = (await anfrage(k.token, 'GET', `/rest/v1/athlete_documents?select=athlete_id&owner_id=eq.${k.id}&order=athlete_id&limit=7${ab}`)).body as { athlete_id: string }[]
    gelesen.push(...rows.map((r) => r.athlete_id))
    if (rows.length < 7) break
  }
  expect(gelesen.length, 'Seiten zu sieben: keine doppelt').toBe(621)
  expect([...gelesen].sort()).toEqual(da)
})

test('L3 mehr als 500 Personen: zwischen zwei Seiten entfernt der Dienst einen alten Löschvermerk; niemand sonst verschwindet', async ({ browser }) => {
  test.setTimeout(400_000)
  const { k } = await vielePersonen(browser, 'l3')
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await nachgleichen(b)
  expect((await personen(b)).length, 'Ausgangslage').toBe(621)
  // Eine erste Löschung ist längst geräumt: seither gilt jede Person, die auf der Liste fehlt, als dort endgültig entfernt.
  const alt = (id: string) => ausfuehren(`update public.athlete_documents set deleted_at = now() - interval '100 days' where owner_id = '${k.id}' and athlete_id = '${id}'`)
  alt('Z-b0')
  nachts()
  await nachgleichen(b)
  expect((await personen(b)).length, 'Ausgangslage: die erste ist weg').toBe(620)
  b.netz = false
  const weg = sql<{ athlete_id: string }>(`select athlete_id from public.athlete_documents where owner_id = '${k.id}' and athlete_id <> 'athlete-1' order by athlete_id limit 1`)[0].athlete_id
  alt(weg)
  const halt = await haltestelle(b, kopfseite(/^[1-9]/))
  const seit = b.anfragen.length
  b.netz = true
  await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await halt.erreicht
  nachts()
  expect(dokumente(k.id).some((d) => d.athlete_id === weg), 'der Vermerk ist entfernt').toBe(false)
  halt.frei()
  await ausgelaufen(b, seit)
  const gleich = await personen(b)
  await nachgleichen(b)
  const da = await personen(b)
  const erwartet = imKonto(k)
  festhalten('l3', { weg, gleich: gleich.length, da: da.length, konto: erwartet.length, fehlen: erwartet.filter((id) => !da.includes(id)), zuviel: da.filter((id) => !erwartet.includes(id)), fragen: (await konflikte(b)).length })
  expect(erwartet.length, 'im Konto fehlen nur die beiden').toBe(619)
  expect.soft(gleich, 'auch zwischendurch fehlt niemand').toEqual(erwartet)
  expect(da).toEqual(erwartet)
})

const abschriften = (k: Konto) => sql(`select 1 from public.health_shares where owner_id = '${k.id}'`).length
/** 1200 weitere Freigaben desselben Kontos an denselben Trainer: 200 Personen mit je sechs Kategorien. Ihre Kennungen stehen vor «athlete-1». */
const viele = (k: Konto, trainer: Konto) =>
  ausfuehren(`insert into public.health_shares (owner_id, coach_id, athlete_id, category, envelope, payload, updated_at)
    select '${k.id}', '${trainer.id}', 'a-' || i, c, repeat('A', 344), 'v1.AAAA.AAAA', now() - interval '1 day'
      from generate_series(1, 200) i, unnest(array['lab','symptoms','cycle','selfImage','meds','photos']) c`)

for (const mit of [false, true])
  test(`L4 der Trainer liest seine Freigaben${mit ? ', es sind mehr als 1000' : ' (Gegenprobe, eine)'}: keine fehlt still`, async ({ browser }) => {
    test.setTimeout(400_000)
    const { k, eins } = await einGeraet(browser, 'l4')
    const { trainer, t, liest } = await trainerMitSchluessel(browser, 'l4t')
    await verknuepfen(trainer, k)
    if (mit) viele(k, trainer)
    await eins.page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
    eins.netz = true
    await eins.page.reload({ waitUntil: 'domcontentloaded' })
    await eins.page.getByTestId('share-row-lab').getByRole('button', { name: 'Freigeben' }).click({ timeout: 20_000 })
    await expect.poll(() => abschriften(k), { timeout: 20_000 }).toBe(mit ? 1201 : 1)
    const zeilen: number[] = []
    t.context.on('response', async (r) => {
      if (r.request().method() === 'GET' && r.url().includes('/rest/v1/health_shares')) zeilen.push(((await r.json().catch(() => [])) as unknown[]).length)
    })
    const sieht = await liest().catch(() => false)
    await t.page.waitForTimeout(5_000)
    const text = (await t.page.locator('main').innerText()).slice(0, 300)
    festhalten(`l4-${mit ? 'viele' : 'eine'}`, { zeilen, sieht, karten: await t.page.getByTestId('shared-lab').count(), text, oben: abschriften(k) })
    expect(zeilen.reduce((a, b) => a + b, 0), 'gelesen ist alles').toBe(mit ? 1201 : 1)
  })

for (const mit of [false, true])
  test(`L5 widerrufen${mit ? ', bei mehr als 1000 eigenen Freigaben' : ' (Gegenprobe, eine Freigabe)'}: die Abschrift beim Trainer ist weg`, async ({ browser }) => {
    test.setTimeout(400_000)
    const { k, eins } = await einGeraet(browser, 'l5')
    const { trainer } = await trainerMitSchluessel(browser, 'l5t')
    await verknuepfen(trainer, k)
    if (mit) viele(k, trainer)
    eins.netz = true
    await eins.page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
    await eins.page.getByTestId('share-row-lab').getByRole('button', { name: 'Freigeben' }).click({ timeout: 20_000 })
    const echte = () => sql(`select 1 from public.health_shares where owner_id = '${k.id}' and athlete_id not like 'a-%'`).length
    await expect.poll(echte, { timeout: 20_000 }).toBe(1)
    // Ohne Ordnung in der Anfrage entscheidet die Lage auf der Platte, welche 1000 kommen: hier steht die echte hinten.
    ausfuehren('cluster public.health_shares using health_shares_pkey; analyze public.health_shares')
    const eigene = (await anfrage(k.token, 'GET', `/rest/v1/health_shares?select=athlete_id&owner_id=eq.${k.id}`)).body as { athlete_id: string }[]
    await eins.page.reload({ waitUntil: 'domcontentloaded' })
    await eins.page.waitForTimeout(4_000)
    const zeigtFreigabe = await eins.page.locator('[data-testid^="share-coach-"]').getByTestId('share-row-lab').getByRole('button', { name: 'Zurückziehen' }).count()
    await laborWiderrufen(eins)
    await eins.page.waitForTimeout(8_000)
    const gleich = echte()
    for (let i = 0; i < 2; i++) {
      await eins.page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
      await eins.page.waitForTimeout(6_000)
    }
    festhalten(`l5-${mit ? 'viele' : 'eine'}`, { gelesen: eigene.length, dabei: eigene.some((r) => r.athlete_id === 'athlete-1'), zeigtFreigabe, gleich, ende: echte(), oben: abschriften(k), sagt: (await eins.page.locator('main').innerText()).slice(0, 1500) })
    expect.soft(zeigtFreigabe, 'die laufende Freigabe wird angezeigt').toBe(1)
    expect(echte(), 'nach dem Widerruf liest der Trainer nichts mehr').toBe(0)
  })

test('L8 widerrufen, und das Lesen bricht auf der zweiten Seite ab: nichts gilt als erledigt, der nächste Start holt es nach', async ({ browser }) => {
  test.setTimeout(400_000)
  const { k, eins } = await einGeraet(browser, 'l8')
  const { trainer } = await trainerMitSchluessel(browser, 'l8t')
  await verknuepfen(trainer, k)
  viele(k, trainer)
  eins.netz = true
  await eins.page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await eins.page.getByTestId('share-row-lab').getByRole('button', { name: 'Freigeben' }).click({ timeout: 20_000 })
  const echte = () => sql(`select 1 from public.health_shares where owner_id = '${k.id}' and athlete_id not like 'a-%'`).length
  await expect.poll(echte, { timeout: 20_000 }).toBe(1)
  let abgebrochen = 0
  const folgeseite = (u: URL) => u.pathname.endsWith('/rest/v1/health_shares') && u.searchParams.has('or')
  await eins.page.route(folgeseite, (r) => (abgebrochen++, r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Prüflauf"}' })))
  await laborWiderrufen(eins)
  await eins.page.waitForTimeout(8_000)
  const gleich = echte()
  const vorgemerkt = await eins.page.evaluate(() => Object.keys(localStorage).filter((x) => /retract/i.test(x) && (localStorage.getItem(x) ?? '').includes('lab')).length)
  await eins.page.unroute(folgeseite)
  await eins.page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await expect.poll(echte, { timeout: 30_000 }).toBe(0).catch(() => undefined)
  festhalten('l8', { abgebrochen, gleich, vorgemerkt, ende: echte(), fremde: abschriften(k) })
  expect(abgebrochen, 'die Folgeseite wurde gelesen').toBeGreaterThan(0)
  expect(gleich, 'ungelesen ist nicht zurückgezogen').toBe(1)
  expect(echte(), 'der nächste Start holt es nach').toBe(0)
  expect(abschriften(k), 'die anderen bleiben').toBe(1200)
})

test('L6 mehr als 1000 Gesundheitseinträge: zwischen zwei Seiten entfernt der Dienst einen alten Löschvermerk; kein anderer Eintrag fällt aus', async ({ browser }) => {
  test.setTimeout(900_000)
  const { k, eins, phrase } = await einGeraet(browser, 'l6')
  eins.netz = false
  await eins.page.goto('/icon-192.png')
  await eins.page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const labs = d.athletes[0].health.labs
    for (let i = 0; i < 1100; i++) labs.push({ ...labs[0], id: `l-${i}`, value: 1000 + i })
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
  await schichtAnstossen(eins, phrase)
  await schichtFertig(eins, 300_000)
  const lebend = () => sql(`select 1 from public.health_entries where owner_id = '${k.id}' and deleted_at is null`).length
  expect(lebend(), 'Ausgangslage: alle oben').toBe(1103)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b)
  await schichtAnstossen(b, phrase)
  await schichtFertig(b, 300_000)
  const labs = async () => (await aktiver(b)).health.labs.length
  expect(await labs(), 'Ausgangslage: alle auf B').toBe(1102)
  b.netz = false
  const meta = sql<{ entry_id: string }>(`select entry_id from public.health_entries where owner_id = '${k.id}' order by updated_at desc, octet_length(payload) limit 1`)[0].entry_id
  ausfuehren(`with erste as (select entry_id from public.health_entries where owner_id = '${k.id}' and entry_id <> '${meta}' and octet_length(payload) > 300 order by athlete_id, entry_id limit 1)
    update public.health_entries h set deleted_at = now() - interval '100 days' from erste where h.owner_id = '${k.id}' and h.entry_id = erste.entry_id`)
  const halt = await haltestelle(b, (r, u) => r.method() === 'GET' && u.pathname.endsWith('/health_entries') && (/^[1-9]/.test(u.searchParams.get('offset') ?? '') || /gt\./.test(u.search)))
  await schichtAnstossen(b, phrase)
  await halt.erreicht
  nachts()
  halt.frei()
  await schichtFertig(b, 120_000)
  await b.page.waitForTimeout(3_000)
  const gleich = { labs: await labs(), oben: lebend(), sagt: (await b.page.getByTestId('health-key').innerText()).slice(0, 700) }
  await schichtAbgleichen(b, phrase, 120_000)
  const ende = { labs: await labs(), oben: lebend(), sagt: (await b.page.getByTestId('health-key').innerText()).slice(0, 700) }
  festhalten('l6', { gleich, ende })
  expect(lebend(), 'im Konto fehlt nur der eine').toBe(1102)
  expect.soft(gleich.sagt, 'niemand wird nach Einträgen gefragt, die nicht fehlen').not.toContain('gelöscht')
  expect(ende.labs).toBe(1101)
})

test('L7 der Trainer liest die geteilten Check-ins von 40 Athleten über 35 Tage: keiner fehlt', async () => {
  const trainer = await konto('l7', 'coach')
  const n = trainer.id.slice(0, 8)
  ausfuehren(`insert into auth.users (id, email, aud, role, raw_user_meta_data)
      select gen_random_uuid(), 'l7-${n}-' || i || '@pruef.test', 'authenticated', 'authenticated', '{"role":"athlete"}' from generate_series(1, 40) i;
    insert into public.athletes (user_id, first_name) select u.id, 'A' from auth.users u where u.email like 'l7-${n}-%' on conflict (user_id) do nothing;
    insert into public.coach_athlete_links (coach_id, athlete_id, status) select '${trainer.id}', a.id, 'active' from public.athletes a join auth.users u on u.id = a.user_id where u.email like 'l7-${n}-%';
    insert into public.shared_checkins (owner_id, day, energy) select u.id, current_date - d, 3 from auth.users u, generate_series(0, 34) d where u.email like 'l7-${n}-%'`)
  const rows = (await anfrage(trainer.token, 'POST', '/rest/v1/rpc/coach_shared_checkins', { p_since: '2020-01-01' })).body as { athlete_id: string }[]
  const athleten = new Set(rows.map((r) => r.athlete_id)).size
  // Vorschlag ohne Migration: PostgREST ordnet und begrenzt auch das Ergebnis einer Funktion, also in Seiten ab der letzten Zeile.
  const inSeiten: { athlete_id: string; day: string }[] = []
  let anfragen = 0
  for (;;) {
    const z = inSeiten.at(-1)
    const ab = z ? `&or=(and(athlete_id.gt.${z.athlete_id}),and(athlete_id.eq.${z.athlete_id},day.gt.${z.day}))` : ''
    const r = await anfrage(trainer.token, 'POST', `/rest/v1/rpc/coach_shared_checkins?order=athlete_id,day&limit=500${ab}`, { p_since: '2020-01-01' })
    anfragen++
    if (r.status !== 200) throw new Error(JSON.stringify(r))
    const seite = r.body as typeof inSeiten
    if (seite.length === 0) break
    inSeiten.push(...seite)
  }
  const vorschlag = { zeilen: inSeiten.length, einmalig: new Set(inSeiten.map((r) => `${r.athlete_id} ${r.day}`)).size, athleten: new Set(inSeiten.map((r) => r.athlete_id)).size, anfragen }
  festhalten('l7', { zeilen: rows.length, athleten, vorschlag })
  expect(vorschlag, 'in Seiten').toMatchObject({ zeilen: 1400, einmalig: 1400, athleten: 40 })
  expect({ zeilen: rows.length, athleten }).toEqual({ zeilen: 1400, athleten: 40 })
})
