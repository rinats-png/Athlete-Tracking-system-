import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { abgleichen, abmelden, aktiver, anmelden, bestand, type Geraet } from './geraet'
import { bestandSetzen } from './handgriffe'
import { befund, befunde, befundLoeschen, einGeraet, gesundheit, laborErlaubt, laborWiderrufen, lebende, neu, neuesGeraet, offen, schichtAbgleichen, schluesselAnlegen, zeilen, zweiGeraete } from './schicht'
import { APP, dokumente, festhalten, konto, sql } from './stack'

/**
 * Angriffe auf die verschlüsselte Gesundheitsschicht über G1 bis G8 hinaus:
 * gelöschte Person, vorgehende Uhr, drei Geräte, langer Widerruf ohne Netz,
 * mehr Zeilen, als der Server auf einmal herausgibt, und eine alte App daneben.
 */

const STUNDE = 3_600_000
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})
const einwilligen = async (g: Geraet) => {
  await gesundheit(g)
  await g.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await expect.poll(() => laborErlaubt(g)).toBe(true)
}

test('G9 eine ganze Person mit Gesundheitsangaben wird gelöscht: auf dem Server bleibt von ihr kein Inhalt', async ({ browser }) => {
  const k = await konto('g9', 'coach')
  const g = await neu(browser, 'Gerät')
  await anmelden(g, k)
  await bestandSetzen(g, { name: 'Ada', profile: { birthDate: '1990-05-01' } })
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByRole('button', { name: 'Athlet hinzufügen' }).first().click()
  await g.page.getByRole('textbox', { name: /^Name von/ }).last().fill('Bea')
  await expect.poll(async () => (await bestand(g)).athletes.map((x) => x.name)).toEqual(['Ada', 'Bea'])
  const bea = (await bestand(g)).athletes[1].id
  const person = (name: string) => g.page.getByRole('listitem').filter({ has: g.page.getByRole('textbox', { name: `Name von ${name}`, exact: true }) })
  if ((await bestand(g)).activeAthleteId !== bea) await person('Bea').getByRole('button', { name: 'Wechseln' }).click()
  await expect.poll(async () => (await bestand(g)).activeAthleteId).toBe(bea)
  await bestandSetzen(g, { profile: { birthDate: '1992-05-01' } })
  await einwilligen(g)
  await befund(g, 48, '2026-03-02')
  await befund(g, 52, '2026-06-02')
  const phrase = await schluesselAnlegen(g)
  await abgleichen(g)
  await schichtAbgleichen(g, phrase)
  const vonBea = () => sql<{ weg: boolean; bytes: number }>(`select deleted_at is not null as weg, octet_length(payload) as bytes from public.health_entries where owner_id = '${k.id}' and athlete_id = '${bea}'`)
  const vorher = vonBea()
  expect(vorher.filter((z) => !z.weg).length, 'Ausgangslage: Einwilligungen und zwei Befunde von Bea').toBe(3)

  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await person('Bea').getByRole('button', { name: 'Athlet löschen' }).click()
  await person('Bea').getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
  await expect.poll(async () => (await bestand(g)).athletes.map((x) => x.name)).toEqual(['Ada'])
  await abgleichen(g)
  for (let i = 0; i < 2; i++) await schichtAbgleichen(g, phrase)
  const nachher = vonBea()
  festhalten('g9', { vorher, nachher, dokument: dokumente(k.id).map((d) => ({ bea: d.athlete_id === bea, weg: d.deleted_at != null })) })
  expect(dokumente(k.id).find((d) => d.athlete_id === bea)?.deleted_at, 'Beas Dokument ist im Konto gelöscht').not.toBeNull()
  expect(nachher.filter((z) => !z.weg || z.bytes > 200), 'Gesundheitszeilen von Bea mit Inhalt').toEqual([])
})

test('G10 Gerät 1 geht eine Stunde vor: der Widerruf von Gerät 2 gilt trotzdem, und nach neuer Einwilligung bleibt nur Neues', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g10', { uhrMs: STUNDE })
  await laborWiderrufen(zwei)
  for (const g of [zwei, eins, zwei]) await schichtAbgleichen(g, phrase)
  const widerrufen = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei), erlaubt: [await laborErlaubt(eins), await laborErlaubt(zwei)] }
  await einwilligen(zwei)
  await befund(zwei, 61, '2026-11-02')
  for (const g of [zwei, eins, zwei]) await schichtAbgleichen(g, phrase)
  const erneut = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei), erlaubt: [await laborErlaubt(eins), await laborErlaubt(zwei)] }
  const neues = await neuesGeraet(browser, k, phrase)
  festhalten('g10', { widerrufen, erneut, neues, zeilen: zeilen(k) })
  expect.soft(widerrufen, 'der Widerruf gilt überall').toEqual({ server: 1, eins: [], zwei: [], erlaubt: [false, false] })
  expect.soft(erneut, 'nur der neue Befund').toEqual({ server: 2, eins: [61], zwei: [61], erlaubt: [true, true] })
  expect.soft(neues, 'ebenso auf einem neuen Gerät').toEqual({ befunde: [61], erlaubt: true })
})

test('G10b das vorgehende Gerät widerruft, das andere willigt danach neu ein: die neue Einwilligung und ihr Befund gelten', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g10b', { uhrMs: STUNDE })
  await laborWiderrufen(eins)
  for (const g of [eins, zwei]) await schichtAbgleichen(g, phrase)
  expect.soft(await befunde(zwei), 'der Widerruf ist auf Gerät 2 angekommen').toEqual([])
  await einwilligen(zwei)
  await befund(zwei, 61, '2026-11-02')
  for (const g of [zwei, eins, zwei]) await schichtAbgleichen(g, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei), erlaubt: [await laborErlaubt(eins), await laborErlaubt(zwei)] }
  festhalten('g10b', { ende, zeilen: zeilen(k) })
  expect(ende).toEqual({ server: 2, eins: [61], zwei: [61], erlaubt: [true, true] })
})

async function drittes(browser: Parameters<typeof neu>[0], k: Awaited<ReturnType<typeof konto>>, phrase: string) {
  const drei = await neu(browser, 'Gerät 3')
  await anmelden(drei, k)
  await abgleichen(drei)
  await schichtAbgleichen(drei, phrase)
  expect(await befunde(drei), 'Ausgangslage: Gerät 3 hat beide').toEqual([48, 52])
  return drei
}

test('G11 drei Geräte ohne Netz: eines löscht, zwei tragen ein; am Ende steht überall dasselbe', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g11')
  const drei = await drittes(browser, k, phrase)
  await befundLoeschen(eins, 48)
  await befund(zwei, 55, '2026-09-02')
  await befund(drei, 60, '2026-10-02')
  for (const g of [drei, eins, zwei, drei, eins]) await schichtAbgleichen(g, phrase)
  const ende = { server: lebende(k), geraete: [await befunde(eins), await befunde(zwei), await befunde(drei)] }
  festhalten('g11', { ende, zeilen: zeilen(k) })
  expect(ende).toEqual({ server: 4, geraete: [[52, 55, 60], [52, 55, 60], [52, 55, 60]] })
})

test('G11b drei Geräte: eines widerruft, zwei tragen ohne Netz noch ein: der Widerruf gilt überall', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g11b')
  const drei = await drittes(browser, k, phrase)
  await befund(zwei, 55, '2026-09-02')
  await befundLoeschen(drei, 52)
  await befund(drei, 60, '2026-10-02')
  await laborWiderrufen(eins)
  for (const g of [zwei, eins, drei, zwei, eins]) await schichtAbgleichen(g, phrase)
  const ende = { server: lebende(k), geraete: [await befunde(eins), await befunde(zwei), await befunde(drei)], erlaubt: [await laborErlaubt(eins), await laborErlaubt(zwei), await laborErlaubt(drei)] }
  festhalten('g11b', { ende, zeilen: zeilen(k) })
  expect(ende).toEqual({ server: 1, geraete: [[], [], []], erlaubt: [false, false, false] })
})

test('G12 Widerruf ohne Netz, neu geladen, ab- und angemeldet, während Gerät 2 weiter einträgt: er kommt an und gilt', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g12')
  eins.netz = false
  await laborWiderrufen(eins)
  await eins.page.reload({ waitUntil: 'domcontentloaded' })
  await befund(zwei, 55, '2026-09-02')
  await schichtAbgleichen(zwei, phrase)
  expect(lebende(k), 'Ausgangslage: der Server weiss vom Widerruf noch nichts').toBe(4)
  // Abmelden gilt heute für das ganze Konto: danach muss sich auch Gerät 2 neu anmelden.
  await abmelden(eins)
  await anmelden(eins, k)
  await abgleichen(eins)
  zwei.netz = true
  await zwei.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const neuAnmelden = zwei.page.getByRole('button', { name: 'Neu anmelden' })
  if (await neuAnmelden.first().waitFor({ timeout: 15_000 }).then(() => true, () => false)) {
    await neuAnmelden.first().click()
    await expect(zwei.page.locator('input[type=password]')).toBeVisible({ timeout: 20_000 })
    await anmelden(zwei, k)
  }
  for (const g of [eins, zwei, eins]) await schichtAbgleichen(g, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei), erlaubt: [await laborErlaubt(eins), await laborErlaubt(zwei)] }
  const neues = await neuesGeraet(browser, k, phrase)
  festhalten('g12', { ende, neues, zeilen: zeilen(k) })
  expect.soft(ende).toEqual({ server: 1, eins: [], zwei: [], erlaubt: [false, false] })
  expect.soft(neues).toEqual({ befunde: [], erlaubt: false })
})

test('G13 über tausend Befunde: alle kommen auf Gerät 2 an, eine Löschung und der Widerruf treffen auch die hinteren', async ({ browser }) => {
  const GEDULD = 400_000
  test.setTimeout(1_500_000)
  const { k, eins, phrase } = await einGeraet(browser, 'g13')
  await eins.page.goto('/icon-192.png')
  await eins.page.evaluate((ids) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const h = d.athletes.find((x: { id: string }) => x.id === d.activeAthleteId).health
    const jetzt = new Date().toISOString()
    h.labs.push(...ids.map((id, i) => ({ ...h.labs[0], id, day: '2026-01-05', value: 5007 + 100 * i, createdAt: jetzt, updatedAt: jetzt })))
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, Array.from({ length: 1100 }, () => randomUUID()))
  const dauer: Record<string, number> = {}
  const messe = async (was: string, tun: () => Promise<void>) => {
    const t = Date.now()
    await tun()
    dauer[was] = Math.round((Date.now() - t) / 1000)
  }
  await messe('senden', () => schichtAbgleichen(eins, phrase, GEDULD))
  const gesendet = lebende(k)
  const zwei = await neu(browser, 'Gerät 2')
  await anmelden(zwei, k)
  await abgleichen(zwei)
  await messe('holen', () => schichtAbgleichen(zwei, phrase, GEDULD))
  const geholt = (await befunde(zwei)).length
  await befundLoeschen(eins, 48)
  await messe('loeschen', () => schichtAbgleichen(eins, phrase, GEDULD))
  await schichtAbgleichen(zwei, phrase, GEDULD)
  const geloescht = { server: lebende(k), eins: (await befunde(eins)).length, zwei: (await befunde(zwei)).length, nochDa: (await befunde(zwei)).includes(48) }
  await laborWiderrufen(eins)
  await messe('widerrufen', () => schichtAbgleichen(eins, phrase, GEDULD))
  await schichtAbgleichen(zwei, phrase, GEDULD)
  const ende = { server: lebende(k), mitInhalt: zeilen(k).filter((z) => z.weg && z.bytes > 200).length, eins: (await befunde(eins)).length, zwei: (await befunde(zwei)).length }
  festhalten('g13', { dauer, gesendet, geholt, geloescht, ende })
  expect.soft({ gesendet, geholt }).toEqual({ gesendet: 1103, geholt: 1102 })
  expect.soft(geloescht).toEqual({ server: 1102, eins: 1101, zwei: 1101, nochDa: false })
  expect.soft(ende).toEqual({ server: 1, mitInhalt: 0, eins: 0, zwei: 0 })
})

test('G15 zwei Befunde desselben Werts am selben Tag: gelöscht wird der, dessen Papierkorb getippt wurde', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'g15')
  await befund(eins, 60, '2026-10-02')
  await befund(eins, 70, '2026-10-02')
  await gesundheit(eins)
  const feld = eins.page.getByTestId('lab-panel')
  await feld.locator('li button').first().click()
  await feld.locator('li li').filter({ hasText: /(^|[^\d.,])70(,00)?\s/ }).getByRole('button', { name: 'Löschen' }).click()
  await expect.poll(async () => (await befunde(eins)).length).toBe(3)
  const ende = await befunde(eins)
  await schichtAbgleichen(eins, phrase)
  festhalten('g15', { ende, server: lebende(k) })
  expect(ende, 'der Befund 70 ist weg, 60 bleibt').toEqual([48, 52, 60])
})

// --- Eine alte App daneben -------------------------------------------------------------

test.describe('alte App-Fassung daneben', () => {
  test.skip(process.env.REAL_FASSUNGEN !== '1', 'REAL_FASSUNGEN=1 fehlt: es braucht die Weiche (`weiche.mjs`) zwischen altem und neuem Bau')
  /** Ab dem nächsten Laden bekommt dieses Gerät die neue Fassung. */
  const aktualisieren = async (g: Geraet) => {
    await g.context.route(`${APP}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-fassung': 'neu' } }))
  }

  test('G14 Gerät 2 hat die alte App: ein gelöschter Befund kommt durch sie nicht zurück, und ihr eigener geht nicht verloren', async ({ browser }) => {
    const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g14')
    // Beide waren alt und abgeglichen; jetzt wird eines aktualisiert, wie nach einer Auslieferung.
    await aktualisieren(eins)
    await eins.page.goto('/', { waitUntil: 'domcontentloaded' })
    await eins.page.waitForTimeout(1_000)
    await befundLoeschen(eins, 48)
    await schichtAbgleichen(eins, phrase)
    await befund(zwei, 55, '2026-09-02')
    for (const g of [zwei, eins, zwei, eins]) await schichtAbgleichen(g, phrase)
    const daneben = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei) }
    await aktualisieren(zwei)
    for (const g of [zwei, eins]) await schichtAbgleichen(g, phrase)
    const danach = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei) }
    festhalten('g14', { daneben, danach, zeilen: zeilen(k) })
    expect.soft(daneben, 'mit der alten App daneben').toEqual({ server: 3, eins: [52, 55], zwei: [52, 55] })
    expect.soft(danach, 'nach dem Aktualisieren').toEqual({ server: 3, eins: [52, 55], zwei: [52, 55] })
  })

  test('G14b Gerät 2 hat die alte App: Widerruf und neue Einwilligung auf Gerät 1 überstehen sie, auch nach dem Aktualisieren', async ({ browser }) => {
    const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g14b')
    // Beide waren alt und abgeglichen; jetzt wird eines aktualisiert, wie nach einer Auslieferung.
    await aktualisieren(eins)
    await eins.page.goto('/', { waitUntil: 'domcontentloaded' })
    await eins.page.waitForTimeout(1_000)
    await befund(zwei, 55, '2026-09-02')
    await laborWiderrufen(eins)
    await einwilligen(eins)
    await befund(eins, 61, '2026-11-02')
    for (const g of [eins, zwei, eins, zwei, eins]) await schichtAbgleichen(g, phrase)
    const daneben = { server: lebende(k), eins: await befunde(eins), erlaubt: await laborErlaubt(eins) }
    const alt = { befunde: await befunde(zwei), einwilligung: (await aktiver(zwei)).health.consents }
    await aktualisieren(zwei)
    for (const g of [zwei, eins]) await schichtAbgleichen(g, phrase)
    const danach = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei), erlaubt: [await laborErlaubt(eins), await laborErlaubt(zwei)] }
    festhalten('g14b', { daneben, alt, danach, zeilen: zeilen(k) })
    expect.soft(daneben, 'mit der alten App daneben').toEqual({ server: 2, eins: [61], erlaubt: true })
    expect.soft(danach, 'nach dem Aktualisieren').toEqual({ server: 2, eins: [61], zwei: [61], erlaubt: [true, true] })
  })
})
