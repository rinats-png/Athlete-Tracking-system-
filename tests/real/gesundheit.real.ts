import { expect, test } from '@playwright/test'
import { abgleichen, abmelden, anmelden, uhrStellen } from './geraet'
import { fundstellen, haltestelle, speicher } from './handgriffe'
import { befund, befundLoeschen, befunde, einGeraet, laborErlaubt, laborWiderrufen, lebende, neu, neuesGeraet, schichtAbgleichen, schichtAnstossen, schichtFertig, schreibt, zeilen, zweiGeraete, offen } from './schicht'
import { festhalten, sql } from './stack'

/**
 * Die verschlüsselte Gesundheitsschicht auf zwei Geräten: Was einzeln gelöscht oder
 * mit der Einwilligung widerrufen wird, muss auf dem Server weg sein und wegbleiben.
 * Bedient wird die Oberfläche, geprüft wird an `health_entries` und an den Geräten.
 *
 * Der Server kennt nur stumme Kennungen. Gezählt werden deshalb Zeilen ohne
 * Löschvermerk; eine davon sind immer die Einwilligungen selbst (`meta`).
 */

test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

test('G1 einzelner Befund gelöscht: auf dem Server weg, und Gerät 2 bringt ihn nach Offline-Zeit nicht zurück', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g1')
  await befundLoeschen(eins, 48)
  await schichtAbgleichen(eins, phrase)
  const nachLoeschen = { server: lebende(k), zeilen: zeilen(k), eins: await befunde(eins) }
  // Gerät 2 war ohne Netz, trägt den Befund noch und legt selbst etwas an.
  await befund(zwei, 55, '2026-09-02')
  await schichtAbgleichen(zwei, phrase)
  await schichtAbgleichen(zwei, phrase)
  await schichtAbgleichen(eins, phrase)
  const nachZwei = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei) }
  // Ein neues Gerät sieht genau das, was der Server noch hat.
  const drei = await neu(browser, 'Gerät 3')
  await anmelden(drei, k)
  await abgleichen(drei)
  await schichtAbgleichen(drei, phrase)
  const neues = await befunde(drei)
  festhalten('g1', { nachLoeschen, nachZwei, neues, zeilen: zeilen(k) })
  expect.soft(nachLoeschen.server, 'nach dem Löschen stehen auf dem Server noch Einwilligungen und ein Befund').toBe(2)
  expect.soft(nachLoeschen.eins, 'Gerät 1 holt ihn sich nicht selbst zurück').toEqual([52])
  expect.soft(nachZwei, 'der gelöschte Befund bleibt überall weg, der neue ist überall da').toEqual({ server: 3, eins: [52, 55], zwei: [52, 55] })
  expect.soft(neues, 'ein neues Gerät bekommt den gelöschten Befund nicht').toEqual([52, 55])
})

test('G2 einzelner Befund gelöscht, dann beide Geräte ab- und wieder angemeldet: er kommt nicht zurück', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g2')
  await befundLoeschen(eins, 48)
  await schichtAbgleichen(eins, phrase)
  for (const g of [zwei, eins]) {
    await abmelden(g)
    await anmelden(g, k)
    await abgleichen(g)
    await schichtAbgleichen(g, phrase)
  }
  await schichtAbgleichen(zwei, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei) }
  festhalten('g2', { ende, zeilen: zeilen(k) })
  expect(ende).toEqual({ server: 2, eins: [52], zwei: [52] })
})

test('G3 Gerät 1 löscht einen Befund, Gerät 2 widerruft gleichzeitig die Einwilligung: alle Befunde weg, der Widerruf gilt', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g3')
  await befundLoeschen(eins, 48)
  await laborWiderrufen(zwei)
  expect(await befunde(zwei), 'der Widerruf löscht auf dem Gerät').toEqual([])
  await Promise.all([schichtAbgleichen(eins, phrase), schichtAbgleichen(zwei, phrase)])
  const gleich = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei) }
  for (const g of [eins, zwei, eins, zwei]) await schichtAbgleichen(g, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei), erlaubt: [await laborErlaubt(eins), await laborErlaubt(zwei)] }
  festhalten('g3', { gleich, ende, zeilen: zeilen(k), resteEins: fundstellen(await speicher(eins.page), '"value":52') })
  expect(ende, 'nur die Einwilligungen stehen noch, und sie sind widerrufen').toEqual({ server: 1, eins: [], zwei: [], erlaubt: [false, false] })
})

test('G4 ein einziges Gerät: der gelöschte Befund und sein Inhalt sind auf dem Server weg', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'g4')
  const inhalte = () => sql<{ entry_id: string; payload: string; weg: boolean }>(`select entry_id, payload, deleted_at is not null as weg from public.health_entries where owner_id = '${k.id}'`)
  const vorher = new Map(inhalte().map((z) => [z.entry_id, z.payload]))
  await befundLoeschen(eins, 48)
  await schichtAbgleichen(eins, phrase)
  await schichtAbgleichen(eins, phrase)
  const nachher = inhalte()
  const ende = { server: lebende(k), eins: await befunde(eins) }
  festhalten('g4', { ende, zeilen: zeilen(k) })
  expect.soft(ende, 'Einwilligungen und ein Befund').toEqual({ server: 2, eins: [52] })
  // Der Löschvermerk darf das alte Chiffrat nicht weitertragen; ein leerer Umschlag ist deutlich kürzer.
  const vermerke = nachher.filter((z) => z.weg)
  expect.soft(vermerke.length, 'genau ein Löschvermerk').toBe(1)
  expect.soft(vermerke.filter((z) => z.payload === vorher.get(z.entry_id) || z.payload.length > 200), 'das alte Chiffrat des gelöschten Befunds liegt noch auf dem Server').toEqual([])
})

test('G5 Gerät 2 steht zwischen Lesen und Schreiben, während Gerät 1 widerruft: der Widerruf gilt überall', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g5')
  await befund(zwei, 55, '2026-09-02')
  const halt = await haltestelle(zwei, schreibt)
  await schichtAnstossen(zwei, phrase)
  await halt.erreicht
  await laborWiderrufen(eins)
  await schichtAbgleichen(eins, phrase)
  halt.frei()
  await schichtFertig(zwei)
  for (const g of [zwei, eins, zwei]) await schichtAbgleichen(g, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei), erlaubt: [await laborErlaubt(eins), await laborErlaubt(zwei)] }
  const neues = await neuesGeraet(browser, k, phrase)
  festhalten('g5', { ende, neues, zeilen: zeilen(k) })
  expect.soft(ende, 'der Widerruf gilt auf beiden Geräten, kein Befund bleibt').toEqual({ server: 1, eins: [], zwei: [], erlaubt: [false, false] })
  expect.soft(neues, 'auf dem Server steht «widerrufen»').toEqual({ befunde: [], erlaubt: false })
})

test('G5b Gerät 2 steht zwischen Lesen und Schreiben, während Gerät 1 einen Befund sendet: Gerät 2 liest ihn später nach', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g5b')
  await befund(zwei, 55, '2026-09-02')
  await befund(eins, 60, '2026-10-02')
  const halt = await haltestelle(zwei, schreibt)
  await schichtAnstossen(zwei, phrase)
  await halt.erreicht
  await schichtAbgleichen(eins, phrase)
  halt.frei()
  await schichtFertig(zwei)
  for (const g of [zwei, eins, zwei]) await schichtAbgleichen(g, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei) }
  festhalten('g5b', { ende, zeilen: zeilen(k) })
  expect(ende).toEqual({ server: 5, eins: [48, 52, 55, 60], zwei: [48, 52, 55, 60] })
})

test('G6 Widerruf und neue Einwilligung vor dem nächsten Abgleich: die alten Befunde sind weg und bleiben weg', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'g6')
  await laborWiderrufen(eins)
  await eins.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await expect.poll(() => laborErlaubt(eins)).toBe(true)
  await schichtAbgleichen(eins, phrase)
  await schichtAbgleichen(eins, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins) }
  const neues = await neuesGeraet(browser, k, phrase)
  festhalten('g6', { ende, neues, zeilen: zeilen(k) })
  expect.soft(ende, 'nur die Einwilligungen').toEqual({ server: 1, eins: [] })
  expect.soft(neues, 'ein neues Gerät bekommt keinen alten Befund').toEqual({ befunde: [], erlaubt: true })
})

test('G6b wie G6 mit einem zweiten Gerät, das die alten Befunde noch trägt: es bringt sie nicht zurück', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g6b')
  await laborWiderrufen(eins)
  await eins.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await expect.poll(() => laborErlaubt(eins)).toBe(true)
  await befund(eins, 61, '2026-11-02')
  await schichtAbgleichen(eins, phrase)
  for (const g of [zwei, eins, zwei]) await schichtAbgleichen(g, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei) }
  const neues = await neuesGeraet(browser, k, phrase)
  festhalten('g6b', { ende, neues, zeilen: zeilen(k) })
  expect.soft(ende, 'Einwilligungen und nur der nach der neuen Einwilligung eingetragene Befund').toEqual({ server: 2, eins: [61], zwei: [61] })
  expect.soft(neues, 'ein neues Gerät bekommt keinen alten Befund').toEqual({ befunde: [61], erlaubt: true })
})

test('G7 die Geräteuhr geht eine Stunde nach: der Widerruf kommt trotzdem auf dem Server an', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'g7')
  await uhrStellen(eins, -3_600_000)
  await laborWiderrufen(eins)
  await schichtAbgleichen(eins, phrase)
  await schichtAbgleichen(eins, phrase)
  const ende = { server: lebende(k), erlaubt: await laborErlaubt(eins) }
  const neues = await neuesGeraet(browser, k, phrase)
  festhalten('g7', { ende, neues, zeilen: zeilen(k) })
  expect.soft(ende, 'nur die Einwilligungen, widerrufen').toEqual({ server: 1, erlaubt: false })
  expect.soft(neues, 'auf dem Server steht «widerrufen»').toEqual({ befunde: [], erlaubt: false })
})

test('G8 Widerruf auf demselben Gerät, während dessen Abgleich schreibt: er kommt mit dem nächsten Abgleich an', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'g8')
  await befund(eins, 55, '2026-09-02')
  const halt = await haltestelle(eins, schreibt)
  await schichtAnstossen(eins, phrase)
  await halt.erreicht
  // Derselbe Bildschirm, ohne ihn zu verlassen: der Lauf ist unterwegs.
  await eins.page.getByTestId('consent-lab').getByRole('button', { name: 'Widerrufen' }).click()
  await eins.page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
  await expect.poll(() => laborErlaubt(eins)).toBe(false)
  halt.frei()
  await schichtFertig(eins)
  await schichtAbgleichen(eins, phrase)
  await schichtAbgleichen(eins, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), erlaubt: await laborErlaubt(eins) }
  const neues = await neuesGeraet(browser, k, phrase)
  festhalten('g8', { ende, neues, zeilen: zeilen(k) })
  expect.soft(ende, 'nur die Einwilligungen, widerrufen').toEqual({ server: 1, eins: [], erlaubt: false })
  expect.soft(neues, 'auf dem Server steht «widerrufen»').toEqual({ befunde: [], erlaubt: false })
})
