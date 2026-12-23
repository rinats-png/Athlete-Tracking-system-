import { expect, test } from '@playwright/test'
import { abgleichen, abmelden, aktiver, anmelden, type Geraet } from './geraet'
import { befund, befunde, einGeraet, gesundheit, laborErlaubt, laborWiderrufen, lebende, neu, offen, schichtAbgleichen, trainerMitSchluessel, verknuepfen, zweiGeraete } from './schicht'
import { anfrage, APP, ausfuehren, festhalten, konto, sql, type Konto } from './stack'

/**
 * Der Entzug der Freigabe an den Trainer, wenn die Einwilligung dahinter
 * widerrufen wird: was der Trainer danach über die App und mit seinem Schlüssel
 * direkt an der Schnittstelle noch bekommt.
 */

const STUNDE = 3_600_000
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})
const einwilligen = async (g: Geraet) => {
  await gesundheit(g)
  await g.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  // Was die App des Geräts dazu meint, auch wenn es die alte ist.
  await expect(g.page.getByTestId('lab-panel')).toBeVisible({ timeout: 10_000 })
}
const zeile = (g: Geraet) => g.page.getByTestId('share-row-lab')
const zahl = (k: Konto) => sql(`select 1 from public.health_shares where owner_id = '${k.id}'`).length
async function freigeben(g: Geraet, k: Konto) {
  g.netz = true
  await gesundheit(g)
  await zeile(g).getByRole('button', { name: 'Freigeben' }).click({ timeout: 20_000 })
  await expect(zeile(g).getByRole('button', { name: 'Zurückziehen' })).toBeVisible({ timeout: 20_000 })
  expect(zahl(k), 'freigegeben').toBe(1)
}
/** Was die Schnittstelle dem Trainer mit seinem eigenen Anmeldeschlüssel herausgibt, an der App vorbei. */
async function direkt(trainer: Konto, k: Konto) {
  const lesen = async (pfad: string) => (await anfrage(trainer.token, 'GET', pfad)).body as unknown[]
  return {
    freigaben: (await lesen('/rest/v1/health_shares?select=*')).length,
    gezielt: (await lesen(`/rest/v1/health_shares?select=envelope,payload&owner_id=eq.${k.id}`)).length,
    zeilen: (await lesen(`/rest/v1/health_entries?select=*&owner_id=eq.${k.id}`)).length,
  }
}
/** Einmal starten und dem Gerät Zeit für den Entzug geben. */
async function starten(g: Geraet) {
  g.netz = true
  await g.page.goto('/', { waitUntil: 'domcontentloaded' })
  await g.page.waitForTimeout(6_000)
}

test('E1 Widerruf mit Netz: weder die App noch die Schnittstelle gibt dem Trainer noch etwas', async ({ browser }) => {
  const { trainer, liest } = await trainerMitSchluessel(browser, 'e1-tr')
  const { k, eins } = await einGeraet(browser, 'e1')
  await verknuepfen(trainer, k)
  await freigeben(eins, k)
  const vorher = { app: await liest(), direkt: await direkt(trainer, k) }
  expect(vorher, 'Ausgangslage: der Trainer liest auf beiden Wegen').toEqual({ app: true, direkt: { freigaben: 1, gezielt: 1, zeilen: 0 } })
  await laborWiderrufen(eins)
  await expect.poll(() => zahl(k), { timeout: 15_000, message: 'ohne Abgleich und ohne Neuladen weg' }).toBe(0)
  const nachher = { app: await liest(), direkt: await direkt(trainer, k) }
  festhalten('e1', { vorher, nachher })
  expect(nachher).toEqual({ app: false, direkt: { freigaben: 0, gezielt: 0, zeilen: 0 } })
})

test('E2 Widerruf ohne Netz, dann meldet sich B an: Bs eigene Freigabe bleibt, die von A geht, sobald A wieder da ist', async ({ browser }) => {
  const { trainer } = await trainerMitSchluessel(browser, 'e2-tr')
  const { k: a, eins: g } = await einGeraet(browser, 'e2a')
  const b = await konto('e2b')
  await verknuepfen(trainer, a)
  await verknuepfen(trainer, b)
  await freigeben(g, a)
  // Bs Freigabe trägt absichtlich dieselbe Personenkennung und Kategorie.
  ausfuehren(`insert into public.health_shares (owner_id, coach_id, athlete_id, category, envelope, payload) select '${b.id}', coach_id, athlete_id, category, envelope, payload from public.health_shares where owner_id = '${a.id}'`)
  g.netz = false
  await laborWiderrufen(g)
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(g.page.locator('input[type=password]')).toBeVisible({ timeout: 40_000 })
  expect([zahl(a), zahl(b)], 'Ausgangslage: der Entzug wartet').toEqual([1, 1])
  await anmelden(g, b)
  await starten(g)
  const beiB = [zahl(a), zahl(b)]
  await abmelden(g)
  await anmelden(g, a)
  await starten(g)
  const ende = [zahl(a), zahl(b)]
  festhalten('e2', { beiB, ende, direkt: await direkt(trainer, a) })
  expect.soft(beiB[1], 'Bs Freigabe, solange B angemeldet ist').toBe(1)
  expect(ende, 'A entzogen, B unberührt').toEqual([0, 1])
})

for (const uhrMs of [0, STUNDE, -STUNDE]) {
  test(`E3 widerrufen, neu eingewilligt, neu freigegeben (Geräteuhr ${uhrMs / STUNDE} h): die neue Freigabe bleibt`, async ({ browser }) => {
    const { trainer } = await trainerMitSchluessel(browser, `e3-tr${uhrMs / STUNDE}`)
    const { k, eins, phrase } = await einGeraet(browser, `e3-${uhrMs / STUNDE}`, { uhrMs })
    await verknuepfen(trainer, k)
    await freigeben(eins, k)
    await laborWiderrufen(eins)
    await expect.poll(() => zahl(k), { timeout: 15_000, message: 'entzogen' }).toBe(0)
    await einwilligen(eins)
    await freigeben(eins, k)
    await starten(eins)
    const nachStart = zahl(k)
    await schichtAbgleichen(eins, phrase)
    await starten(eins)
    festhalten(`e3-${uhrMs / STUNDE}`, { nachStart, ende: zahl(k), einwilligung: (await aktiver(eins)).health.consents, freigabe: sql(`select updated_at from public.health_shares where owner_id = '${k.id}'`) })
    expect([nachStart, zahl(k)], 'nach einem Neustart, nach Abgleich und Neustart').toEqual([1, 1])
  })
}

test('E4 Gerät 2 widerruft; Gerät 1 weiss es noch nicht und frischt die Freigabe auf: sie geht, sobald es davon erfährt', async ({ browser }) => {
  const { trainer } = await trainerMitSchluessel(browser, 'e4-tr')
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'e4')
  await verknuepfen(trainer, k)
  await freigeben(eins, k)
  zwei.netz = true
  await laborWiderrufen(zwei)
  await expect.poll(() => zahl(k), { timeout: 15_000, message: 'das widerrufende Gerät zieht zurück, was ein anderes freigab' }).toBe(0)
  await schichtAbgleichen(zwei, phrase)
  eins.netz = true
  await zeile(eins).getByRole('button', { name: 'Auffrischen' }).or(zeile(eins).getByRole('button', { name: 'Freigeben' })).first().click()
  await eins.page.waitForTimeout(4_000)
  const dazwischen = zahl(k)
  await schichtAbgleichen(eins, phrase)
  await starten(eins)
  festhalten('e4', { dazwischen, ende: zahl(k), befunde: await befunde(eins), direkt: await direkt(trainer, k) })
  expect(zahl(k), 'keine Freigabe mehr').toBe(0)
})

test('E5 die Zyklusphase am Befund geht mit der Laborfreigabe nicht an den Trainer', async ({ browser }) => {
  const { trainer, t, liest } = await trainerMitSchluessel(browser, 'e5-tr')
  const { k, eins } = await einGeraet(browser, 'e5')
  await verknuepfen(trainer, k)
  await gesundheit(eins)
  // Nach der Phase fragt die App nur mit der Einwilligung für den Zyklus.
  await eins.page.getByTestId('consent-cycle').getByRole('button', { name: 'Einwilligen' }).click()
  const feld = eins.page.getByTestId('lab-panel')
  await feld.getByRole('button', { name: 'Befund eintragen' }).click()
  await feld.getByLabel('Abnahmetag').fill('2026-07-02')
  await feld.getByLabel('Wert', { exact: true }).fill('55')
  const phase = feld.getByRole('button', { name: 'Lutealphase' })
  if (!(await phase.isVisible())) await feld.locator('summary').first().click()
  await phase.click()
  await feld.getByRole('button', { name: 'Speichern' }).click()
  await expect.poll(async () => (await aktiver(eins)).health.labs.map((l) => l.cyclePhase)).toContain('luteal')
  await freigeben(eins, k)
  expect(await liest(), 'die Laborwerte selbst kommen an').toBe(true)
  const text = await t.page.getByTestId('shared-lab').innerText()
  festhalten('e5', { text })
  expect(text).toContain('55')
  expect(text).not.toMatch(/cyclePhase|luteal/i)
  expect((await aktiver(eins)).health.labs.map((l) => l.cyclePhase), 'beim Athleten bleibt sie').toContain('luteal')
})

test.describe('alte App-Fassung daneben', () => {
  test.skip(process.env.REAL_FASSUNGEN !== '1', 'REAL_FASSUNGEN=1 fehlt: es braucht die Weiche (`weiche.mjs`) zwischen altem und neuem Bau')
  const aktualisieren = async (g: Geraet) => {
    await g.context.route(`${APP}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-fassung': 'neu' } }))
  }

  test('E6 die alte App widerruft und lässt die Freigabe stehen: das neue Gerät zieht sie zurück, sobald es abgleicht', async ({ browser }) => {
    const { trainer, liest } = await trainerMitSchluessel(browser, 'e6-tr')
    const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'e6')
    // Beide waren alt und abgeglichen; jetzt wird eines aktualisiert, wie nach einer Auslieferung.
    await aktualisieren(eins)
    await eins.page.goto('/', { waitUntil: 'domcontentloaded' })
    await eins.page.waitForTimeout(1_000)
    await verknuepfen(trainer, k)
    await freigeben(eins, k)
    zwei.netz = true
    await laborWiderrufen(zwei)
    await schichtAbgleichen(zwei, phrase)
    const alte = zahl(k)
    await schichtAbgleichen(eins, phrase)
    await starten(eins)
    festhalten('e6', {
      alte,
      ende: zahl(k),
      trainerLiest: await liest(),
      neu: { befunde: await befunde(eins), erlaubt: await laborErlaubt(eins) },
      alt: { befunde: await befunde(zwei), erlaubt: await laborErlaubt(zwei) },
    })
    expect(zahl(k)).toBe(0)
  })

  test('E6b wie E6, aber die alte App hat nach der Freigabe schon einmal abgeglichen: ihr Widerruf kommt an, die Freigabe endet', async ({ browser }) => {
    const { trainer, liest } = await trainerMitSchluessel(browser, 'e6b-tr')
    const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'e6b')
    await aktualisieren(eins)
    await eins.page.goto('/', { waitUntil: 'domcontentloaded' })
    await eins.page.waitForTimeout(1_000)
    await verknuepfen(trainer, k)
    await freigeben(eins, k)
    await schichtAbgleichen(zwei, phrase)
    zwei.netz = true
    await laborWiderrufen(zwei)
    await schichtAbgleichen(zwei, phrase)
    const alte = zahl(k)
    await schichtAbgleichen(eins, phrase)
    await starten(eins)
    const neu = { befunde: await befunde(eins), erlaubt: await laborErlaubt(eins) }
    festhalten('e6b', { alte, ende: zahl(k), trainerLiest: await liest(), neu })
    expect(neu).toEqual({ befunde: [], erlaubt: false })
    expect(zahl(k)).toBe(0)
  })

  test('E7 die alte App ändert nur den Trainingsumsatz, nachdem ein neues Gerät neu eingewilligt hat: nichts geht verloren, nichts geht ungefragt hinaus', async ({ browser }) => {
    // W1 mit einem Gerät, das die neuen Angaben zur Zusage nicht kennt und beim Schreiben weglässt.
    // Danach ist die Zusage unklar: einmal nachfragen, bis dahin weder löschen noch senden.
    const { k, eins, phrase } = await einGeraet(browser, 'e7')
    const alt = await neu(browser, 'Gerät mit alter App')
    await anmelden(alt, k)
    await abgleichen(alt)
    await schichtAbgleichen(alt, phrase)
    // Beide waren alt und abgeglichen; jetzt wird eines aktualisiert, wie nach einer Auslieferung.
    await aktualisieren(eins)
    await eins.page.goto('/', { waitUntil: 'domcontentloaded' })
    await eins.page.waitForTimeout(1_000)
    await laborWiderrufen(eins)
    await schichtAbgleichen(eins, phrase)
    await schichtAbgleichen(alt, phrase)
    const drei = await neu(browser, 'Gerät 3')
    await aktualisieren(drei)
    await anmelden(drei, k)
    await abgleichen(drei)
    drei.netz = false
    await einwilligen(drei)
    await befund(drei, 61, '2026-11-02')
    await gesundheit(alt)
    await alt.page.getByLabel('Geschätzter Trainingsumsatz je Tag').fill('500')
    await schichtAbgleichen(alt, phrase)
    await schichtAbgleichen(drei, phrase)
    const ende = { drei: await befunde(drei), server: lebende(k) }
    festhalten('e7', { ende, erlaubt: await laborErlaubt(drei) })
    expect.soft(ende.drei, 'der neue Befund ist noch auf dem Gerät').toEqual([61])
    expect(ende.server, 'auf dem Server steht nur die Angabe zur Einwilligung').toBe(1)
  })

  test('E8 die alte App, deren Uhr 1 h nachgeht, widerruft und willigt neu ein: die alte Freigabe bleibt nicht stehen', async ({ browser }) => {
    const { trainer, liest } = await trainerMitSchluessel(browser, 'e8-tr')
    const { k, eins: alt, phrase } = await einGeraet(browser, 'e8', { uhrMs: -STUNDE })
    const neues = await neu(browser, 'Gerät mit neuer App')
    await aktualisieren(neues)
    await anmelden(neues, k)
    await abgleichen(neues)
    await schichtAbgleichen(neues, phrase)
    await verknuepfen(trainer, k)
    await freigeben(neues, k)
    await laborWiderrufen(alt)
    await einwilligen(alt)
    await schichtAbgleichen(alt, phrase)
    const vorher = zahl(k)
    await schichtAbgleichen(neues, phrase)
    await starten(neues)
    festhalten('e8', { vorher, ende: zahl(k), trainerLiest: await liest(), alt: { befunde: await befunde(alt), erlaubt: await laborErlaubt(alt) }, neu: { befunde: await befunde(neues), erlaubt: await laborErlaubt(neues) }, einwilligung: (await aktiver(neues)).health.consents })
    expect(vorher, 'Ausgangslage: die alte App lässt sie stehen').toBe(1)
    expect(zahl(k)).toBe(0)
  })
})
