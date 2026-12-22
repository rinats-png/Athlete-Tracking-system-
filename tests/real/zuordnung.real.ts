import { expect, test } from '@playwright/test'
import { abgleichen, aktiver, anmelden, bestand, geraet, messen, type Geraet } from './geraet'
import { fundstellen, laufZuEnde, nachgleichen, speicher } from './handgriffe'
import { dokumente, festhalten, konto } from './stack'

/**
 * Eine offene Eingabe gehört der Person, für die sie begonnen wurde. Löscht ein
 * anderes Gerät diese Person und kommt die Löschung an, während die Eingabe offen
 * ist, darf der Wert bei niemand anderem landen.
 */

const offen: Geraet[] = []
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})
const person = (g: Geraet, name: string) => g.page.getByRole('listitem').filter({ has: g.page.getByRole('textbox', { name: `Name von ${name}`, exact: true }) })
async function waehlen(g: Geraet, name: string, id: string) {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  if ((await bestand(g)).activeAthleteId !== id) await person(g, name).getByRole('button', { name: 'Wechseln' }).click()
  await expect.poll(async () => (await bestand(g)).activeAthleteId).toBe(id)
}

test('Z1 offene Messung für Bea, ein anderes Gerät löscht Bea: der Wert landet nicht bei Ada', async ({ browser }) => {
  const k = await konto('z1', 'coach')
  const [eins, zwei] = [await geraet(browser, 'Gerät 1'), await geraet(browser, 'Gerät 2')]
  offen.push(eins, zwei)
  await anmelden(eins, k)
  await eins.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await eins.page.getByRole('textbox', { name: /^Name von/ }).first().fill('Ada')
  await eins.page.getByRole('button', { name: 'Athlet hinzufügen' }).first().click()
  await eins.page.getByRole('textbox', { name: /^Name von/ }).last().fill('Bea')
  await expect.poll(async () => (await bestand(eins)).athletes.map((x) => x.name)).toEqual(['Ada', 'Bea'])
  const [ada, bea] = (await bestand(eins)).athletes.map((x) => x.id)
  await waehlen(eins, 'Ada', ada)
  await messen(eins, 3000)
  await waehlen(eins, 'Bea', bea)
  await messen(eins, 3500)
  await waehlen(eins, 'Ada', ada)
  await abgleichen(eins)

  await anmelden(zwei, k)
  await abgleichen(zwei)
  await waehlen(zwei, 'Bea', bea)
  // Gerät 2: die Eingabe für Bea ist offen und noch nicht gespeichert.
  await zwei.page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await zwei.page.getByLabel(/^Distanz/).fill('3333')
  expect((await aktiver(zwei)).name, 'Ausgangslage: Bea ist gewählt').toBe('Bea')

  await eins.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await person(eins, 'Bea').getByRole('button', { name: 'Athlet löschen' }).click()
  await person(eins, 'Bea').getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
  await expect.poll(async () => (await bestand(eins)).athletes.map((x) => x.name)).toEqual(['Ada'])
  await abgleichen(eins)
  expect(dokumente(k.id).find((d) => d.athlete_id === bea)?.deleted_at, 'Ausgangslage: im Konto gelöscht').not.toBeNull()

  // Das Netz kommt zurück, die Seite bleibt offen: der Abgleich läuft von selbst.
  zwei.netz = true
  await zwei.page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(async () => (await bestand(zwei)).athletes.map((x) => x.name), { timeout: 60_000, message: 'die Löschung ist angekommen' }).toEqual(['Ada'])
  await laufZuEnde(zwei.page)
  const vorher = await zwei.page.locator('main').innerText()
  const knopf = zwei.page.getByRole('button', { name: 'Ergebnis speichern' })
  const gespeichert = (await knopf.count()) > 0 && (await knopf.isEnabled())
  if (gespeichert) await knopf.click()
  await zwei.page.waitForTimeout(1_500)
  const nachher = await zwei.page.locator('main').innerText()
  const feld = zwei.page.getByLabel(/^Distanz/)
  const nochImFeld = (await feld.count()) > 0 && (await feld.inputValue()) === '3333'
  const wo = fundstellen(await speicher(zwei.page), '3333')
  await nachgleichen(zwei)
  const werteVon = (id: string) => (dokumente(k.id).find((d) => d.athlete_id === id)?.document.results ?? []).map((r) => Number(r.score))
  const ende = {
    geraet: (await bestand(zwei)).athletes.map((x) => [x.name, x.results.map((r) => r.score)]),
    konto: werteVon(ada),
  }
  festhalten('z1', { gespeichert, nochImFeld, wo, vorher, nachher, ende })
  expect.soft(ende, 'bei Ada steht nur ihre eigene Messung').toEqual({ geraet: [['Ada', [3000]]], konto: [3000] })
  expect.soft(nochImFeld || wo.length > 0, 'die Eingabe ist nicht still verschwunden').toBe(true)
})
