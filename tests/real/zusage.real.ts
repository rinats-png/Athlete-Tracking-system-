import { expect, test } from '@playwright/test'
import type { Geraet } from './geraet'
import { antworten, befund, befunde, frist, gesundheit, laborErlaubt, laborWiderrufen, neuesGeraet, offen, schichtAbgleichen, serverLabor, zeigt, zweiGeraete } from './schicht'
import { festhalten, type Konto } from './stack'

/**
 * Widerruf und neue Zusage auf zwei Geräten, die voneinander nichts wissen.
 * Was nicht zu klären ist, bleibt auf dem Gerät, wird nicht gezeigt, geht nicht
 * auf den Server, und die App fragt einmal.
 */

test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})
const einwilligen = async (g: Geraet) => {
  await gesundheit(g)
  await g.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await expect.poll(() => laborErlaubt(g)).toBe(true)
}
const aufServer = async (k: Konto, phrase: string) => (await serverLabor(k, phrase)).lebend
/** Der Reihe nach abgleichen; nach jedem Schritt, was auf dem Server lesbar ist. */
async function reihum(k: Konto, phrase: string, geraete: Geraet[]) {
  const server: number[][] = []
  for (const g of geraete) {
    await schichtAbgleichen(g, phrase)
    server.push(await aufServer(k, phrase))
  }
  return server
}

test('K1 Widerruf auf Gerät 1, Gerät 2 hat noch den alten Stand und trägt ein: beides ist weg, ohne Nachfrage', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'k1')
  await laborWiderrufen(eins)
  await befund(zwei, 55, '2026-09-02')
  const server = await reihum(k, phrase, [eins, zwei, eins, zwei])
  const ende = { eins: await befunde(eins), zwei: await befunde(zwei), anzeige: await zeigt(zwei), erlaubt: [await laborErlaubt(eins), await laborErlaubt(zwei)] }
  festhalten('k1', { server, ende })
  expect.soft(server).toEqual([[], [], [], []])
  expect(ende).toEqual({ eins: [], zwei: [], anzeige: { frage: 0, laborwerte: 0 }, erlaubt: [false, false] })
})

for (const gilt of [true, false]) {
  test(`K2 wie K1, aber Gerät 1 willigt neu ein: der Befund von Gerät 2 wartet auf die Antwort «${gilt ? 'Ja' : 'Nein'}»`, async ({ browser }) => {
    const nr = gilt ? 'k2-ja' : 'k2-nein'
    const { k, eins, zwei, phrase } = await zweiGeraete(browser, nr)
    await laborWiderrufen(eins)
    // Erfasst nach dem Widerruf, unter der alten Zusage.
    await befund(zwei, 55, '2026-09-02')
    await einwilligen(eins)
    await befund(eins, 61, '2026-11-02')
    const server = await reihum(k, phrase, [eins, zwei, eins, zwei])
    const gehalten = { zwei: await befunde(zwei), anzeige: await zeigt(zwei), eins: await befunde(eins), text: (await zwei.page.getByTestId('lab-panel').innerText()).includes('55') }
    await antworten(zwei, gilt)
    await reihum(k, phrase, [zwei, eins])
    const danach = { server: await aufServer(k, phrase), eins: await befunde(eins), zwei: await befunde(zwei), neues: await neuesGeraet(browser, k, phrase) }
    festhalten(nr, { server, gehalten, danach })
    expect.soft(server, 'der strittige Befund steht nie auf dem Server').toEqual([[61], [61], [61], [61]])
    expect.soft(gehalten, 'er liegt noch auf Gerät 2, gezeigt wird er nicht').toEqual({ zwei: [55, 61], anzeige: { frage: 1, laborwerte: 1 }, eins: [61], text: false })
    const soll = gilt ? [55, 61] : [61]
    expect(danach).toEqual({ server: soll, eins: soll, zwei: soll, neues: { befunde: soll, erlaubt: true } })
  })

  test(`K3 beide widerrufen ohne Netz, Gerät 2 willigt neu ein: unklar, und die Antwort «${gilt ? 'Ja' : 'Nein'}» auf Gerät 1 gilt auch auf Gerät 2`, async ({ browser }) => {
    const nr = gilt ? 'k3-ja' : 'k3-nein'
    const { k, eins, zwei, phrase } = await zweiGeraete(browser, nr)
    await laborWiderrufen(zwei)
    await einwilligen(zwei)
    await befund(zwei, 61, '2026-11-02')
    await laborWiderrufen(eins)
    const server = await reihum(k, phrase, [eins, zwei, eins])
    const gehalten = { zwei: await befunde(zwei), anzeige: [await zeigt(eins), await zeigt(zwei)] }
    await antworten(eins, gilt)
    await reihum(k, phrase, [eins, zwei, eins])
    const danach = { server: await aufServer(k, phrase), eins: await befunde(eins), zwei: await befunde(zwei), anzeige: [await zeigt(eins), await zeigt(zwei)], neues: await neuesGeraet(browser, k, phrase) }
    festhalten(nr, { server, gehalten, danach })
    expect.soft(server, 'vor der Antwort').toEqual([[], [], []])
    expect.soft(gehalten).toEqual({ zwei: [61], anzeige: [{ frage: 1, laborwerte: 0 }, { frage: 1, laborwerte: 0 }] })
    const soll = gilt ? [61] : []
    const sicht = { frage: 0, laborwerte: gilt ? 1 : 0 }
    expect(danach).toEqual({ server: soll, eins: soll, zwei: soll, anzeige: [sicht, sicht], neues: { befunde: soll, erlaubt: gilt } })
  })
}

for (const erneut of [false, true]) {
  test(`K4 Gerät 1 widerruft${erneut ? ' und willigt neu ein' : ''}, Gerät 2 mit altem Stand kommt erst nach über 90 Tagen wieder: Widerrufenes kommt nicht zurück`, async ({ browser }) => {
    const nr = erneut ? 'k4-neu' : 'k4'
    const { k, eins, zwei, phrase } = await zweiGeraete(browser, nr)
    await laborWiderrufen(eins)
    if (erneut) {
      await einwilligen(eins)
      await befund(eins, 61, '2026-11-02')
    }
    await schichtAbgleichen(eins, phrase)
    frist(k)
    const server = await reihum(k, phrase, [zwei, zwei, eins, zwei])
    const soll = erneut ? [61] : []
    const ende = { eins: await befunde(eins), zwei: await befunde(zwei), erlaubt: [await laborErlaubt(eins), await laborErlaubt(zwei)], anzeige: await zeigt(zwei) }
    festhalten(nr, { server, ende })
    expect.soft(server).toEqual([soll, soll, soll, soll])
    expect(ende).toEqual({ eins: soll, zwei: soll, erlaubt: [erneut, erneut], anzeige: { frage: 0, laborwerte: erneut ? 1 : 0 } })
  })
}
