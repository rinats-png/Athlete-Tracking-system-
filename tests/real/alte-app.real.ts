import { expect, test } from '@playwright/test'
import { abgleichen, type Geraet } from './geraet'
import { befunde, befundLoeschen, einGeraet, gesundheit, laborErlaubt, laborWiderrufen, offen, schichtAbgleichen, serverLabor, trainerMitSchluessel, verknuepfen, zeigt, zweiGeraete } from './schicht'
import { APP, festhalten, sql, type Konto } from './stack'

/**
 * Was ein Mensch in der alten App gelöscht oder widerrufen hat, muss gelten,
 * wenn DASSELBE Gerät die neue App bekommt.
 *
 * Die Fassungen bis Schema 42 schicken drei Dinge nie auf den Server, obwohl ihr
 * Abgleich «fertig» meldet: das Löschen eines einzelnen Befunds, einen Widerruf
 * bei nachgehender Geräteuhr, und einen Widerruf, nachdem ein anderes Gerät die
 * Einwilligungszeile neu geschrieben hat. Der Server trägt den Befund dann noch.
 *
 * Braucht REAL_FASSUNGEN=1, die Weiche und REAL_ALT_BAUM (siehe geraet.ts).
 */
test.skip(process.env.REAL_FASSUNGEN !== '1' || !process.env.REAL_ALT_BAUM, 'REAL_FASSUNGEN=1 und REAL_ALT_BAUM fehlen')
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

const aktualisieren = async (g: Geraet) => {
  await g.context.route(`${APP}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-fassung': 'neu' } }))
  await g.page.goto('/', { waitUntil: 'domcontentloaded' })
  await g.page.waitForTimeout(1_000)
}
const freigaben = (k: Konto) => sql(`select 1 from public.health_shares where owner_id = '${k.id}'`).length
/** Aktualisiert, dann beide Abgleiche: was Gerät und Server danach tragen. */
async function danach(g: Geraet, k: Konto, phrase: string) {
  await aktualisieren(g)
  await abgleichen(g)
  await schichtAbgleichen(g, phrase)
  return { geraet: await befunde(g), anzeige: await zeigt(g), server: (await serverLabor(k, phrase)).lebend, erlaubt: await laborErlaubt(g) }
}

test('A1 in der alten App einen Befund gelöscht und abgeglichen, dann aktualisiert: er kommt nicht zurück', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'a1')
  await befundLoeschen(eins, 48)
  await schichtAbgleichen(eins, phrase)
  const vorher = { geraet: await befunde(eins), server: (await serverLabor(k, phrase)).lebend }
  const ende = await danach(eins, k, phrase)
  festhalten('a1', { vorher, ende })
  expect(vorher.geraet, 'Ausgangslage: auf dem Gerät gelöscht').toEqual([52])
  expect(ende.geraet).toEqual([52])
  expect(ende.server).toEqual([52])
})

test('A2 in der alten App mit nachgehender Uhr widerrufen, dann aktualisiert: der Widerruf gilt, auch auf dem Server', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'a2', { uhrMs: -3_600_000 })
  await laborWiderrufen(eins)
  await schichtAbgleichen(eins, phrase)
  const vorher = { geraet: await befunde(eins), server: (await serverLabor(k, phrase)).lebend }
  const ende = await danach(eins, k, phrase)
  festhalten('a2', { vorher, ende })
  expect(vorher.geraet, 'Ausgangslage: auf dem Gerät widerrufen').toEqual([])
  expect(ende).toEqual({ geraet: [], anzeige: { frage: 0, laborwerte: 0 }, server: [], erlaubt: false })
})

test('A3 in der alten App widerrufen, während ein neues Gerät freigegeben hat, dann aktualisiert: Widerrufenes kommt nicht zurück', async ({ browser }) => {
  const { trainer } = await trainerMitSchluessel(browser, 'a3-tr')
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'a3')
  await aktualisieren(eins)
  await verknuepfen(trainer, k)
  eins.netz = true
  await gesundheit(eins)
  await eins.page.getByTestId('health-share').getByRole('button', { name: 'Freigeben' }).first().click()
  await expect.poll(() => freigaben(k), { timeout: 20_000 }).toBe(1)
  eins.netz = false
  zwei.netz = true
  await laborWiderrufen(zwei)
  await schichtAbgleichen(zwei, phrase)
  const vorher = { geraet: await befunde(zwei), erlaubt: await laborErlaubt(zwei), server: (await serverLabor(k, phrase)).lebend, freigaben: freigaben(k) }
  const ende = await danach(zwei, k, phrase)
  festhalten('a3', { vorher, ende, freigaben: freigaben(k) })
  expect(vorher.geraet, 'Ausgangslage: auf dem Gerät weg').toEqual([])
  expect(ende.geraet).toEqual([])
  expect(ende.server).toEqual([])
})
