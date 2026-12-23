import { expect, test } from '@playwright/test'
import { abgleichen, aktiver, anmelden, ruhe, uhrStellen, type Geraet } from './geraet'
import { antworten, befund, befunde, befundLoeschen, einGeraet, gesundheit, laborErlaubt, laborWiderrufen, neu, offen, schichtAbgleichen, serverLabor, trainerMitSchluessel, verknuepfen, zeigt, zweiGeraete } from './schicht'
import { APP, festhalten, sql, type Konto } from './stack'

/**
 * Was ein Mensch in der alten App gelöscht oder widerrufen hat, muss gelten,
 * wenn DASSELBE Gerät die neue App bekommt.
 *
 * Die Fassungen bis Schema 42 schicken drei Dinge nie auf den Server, obwohl ihr
 * Abgleich «fertig» meldet: das Löschen eines einzelnen Befunds, einen Widerruf
 * bei nachgehender Geräteuhr, und einen Widerruf, nachdem ein anderes Gerät die
 * Einwilligungszeile neu geschrieben hat. Der Server trägt den Befund dann noch.
 * Die neue App hält solche Zeilen zurück und fragt einmal (`health-missing`,
 * `consent-open-lab`); bis zur Antwort bleibt der Server, wie er ist.
 *
 * Braucht REAL_FASSUNGEN=1, die Weiche und REAL_ALT_BAUM (siehe geraet.ts).
 */
test.skip(process.env.REAL_FASSUNGEN !== '1' || !process.env.REAL_ALT_BAUM, 'REAL_FASSUNGEN=1 und REAL_ALT_BAUM fehlen')
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

const neueApp = (g: Geraet) => g.context.route(`${APP}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-fassung': 'neu' } }))
const aktualisieren = async (g: Geraet) => {
  await neueApp(g)
  await g.page.goto('/', { waitUntil: 'domcontentloaded' })
  await g.page.waitForTimeout(1_000)
}
const freigaben = (k: Konto) => sql(`select 1 from public.health_shares where owner_id = '${k.id}'`).length
const abschrift = (k: Konto) => JSON.stringify(sql(`select payload from public.health_shares where owner_id = '${k.id}' order by 1`))
async function freigeben(g: Geraet, k: Konto) {
  g.netz = true
  await gesundheit(g)
  await g.page.getByTestId('health-share').getByRole('button', { name: 'Freigeben' }).first().click()
  await expect.poll(() => freigaben(k), { timeout: 20_000 }).toBe(1)
  g.netz = false
}
/** Welche der beiden Befunde der Trainer gerade lesen kann, über seinen Bildschirm. */
async function trainerSieht(t: Geraet): Promise<number[]> {
  t.netz = true
  await t.page.goto('/freigaben', { waitUntil: 'domcontentloaded' })
  await expect(t.page.getByTestId('shared-empty').or(t.page.getByTestId('shared-lab'))).toBeVisible({ timeout: 20_000 })
  const text = (await t.page.getByTestId('shared-lab').count()) ? await t.page.getByTestId('shared-lab').innerText() : ''
  return [48, 52].filter((n) => new RegExp(`(^|[^\\d.,])${n}(,00)?\\s`, 'm').test(text))
}
/** Was das Gerät zeigt und fragt, und was der Server trägt. Danach ohne Netz. */
async function lage(g: Geraet, k: Konto, phrase: string) {
  // Die Rückfrage steht erst da, wenn der Schlüssel entsperrt ist, und das braucht Netz.
  g.netz = true
  const { frage, laborwerte } = await zeigt(g)
  await expect(g.page.getByTestId('health-key').getByRole('button', { name: 'Jetzt abgleichen' })).toBeVisible({ timeout: 20_000 })
  const fehlt = await g.page.getByTestId('health-missing').count()
  g.netz = false
  return { geraet: await befunde(g), erlaubt: await laborErlaubt(g), einwilligungGefragt: frage, fehltGefragt: fehlt, laborwerte, server: (await serverLabor(k, phrase)).lebend }
}
/** Aktualisiert, dann beide Abgleiche. */
async function danach(g: Geraet, k: Konto, phrase: string) {
  await aktualisieren(g)
  await abgleichen(g)
  await schichtAbgleichen(g, phrase)
  return lage(g, k, phrase)
}
/** Die Rückfrage zu den fehlenden Einträgen beantworten; der Abgleich danach läuft von selbst. */
async function fehlendes(g: Geraet, zurueck: boolean) {
  g.netz = true
  await gesundheit(g)
  await g.page.getByTestId(zurueck ? 'health-missing-restore' : 'health-missing-drop').click()
  await expect(g.page.getByTestId('health-key').getByRole('status')).toContainText('hochgeladen', { timeout: 30_000 })
  await expect(g.page.getByTestId('health-missing')).toHaveCount(0)
  await ruhe(g)
  g.netz = false
}

/** Der Hinweis auf die beendete Freigabe, ohne seinen Knopf. */
async function beendet(g: Geraet): Promise<string> {
  const feld = g.page.getByTestId('share-ended-lab').locator('p').first()
  await feld.waitFor({ timeout: 10_000 }).catch(() => {})
  return (await feld.count()) ? (await feld.innerText()).trim() : ''
}

for (const zurueck of [true, false])
  test(`A1 in der alten App einen Befund gelöscht und abgeglichen, dann aktualisiert: er wird zurückgehalten, dann «${zurueck ? 'Wiederherstellen' : 'Endgültig löschen'}»`, async ({ browser }) => {
    const { trainer, t } = await trainerMitSchluessel(browser, 'a1-tr')
    const { k, eins, phrase } = await einGeraet(browser, 'a1')
    await verknuepfen(trainer, k)
    await freigeben(eins, k)
    const trainerVorher = await trainerSieht(t)
    await befundLoeschen(eins, 48)
    await schichtAbgleichen(eins, phrase)
    const vorher = { geraet: await befunde(eins), server: (await serverLabor(k, phrase)).lebend, trainer: await trainerSieht(t) }
    const gehalten = { ...(await danach(eins, k, phrase)), trainer: await trainerSieht(t) }
    // Ein zweiter Lauf ohne Antwort ändert nichts.
    await schichtAbgleichen(eins, phrase)
    const nochmals = await lage(eins, k, phrase)
    await fehlendes(eins, zurueck)
    await schichtAbgleichen(eins, phrase)
    const ende = { ...(await lage(eins, k, phrase)), trainer: await trainerSieht(t) }
    const hinweis = await beendet(eins)
    // Ein frisches Gerät mit der neuen App bekommt, was das Konto wirklich trägt, ohne Frage.
    const drei = await neu(browser, 'neues Gerät')
    await neueApp(drei)
    await anmelden(drei, k)
    const { server: _, ...frisch } = await danach(drei, k, phrase)
    festhalten(`a1-${zurueck ? 'zurueck' : 'weg'}`, { trainerVorher, vorher, gehalten, nochmals, ende, hinweis, frisch })
    expect(trainerVorher, 'Ausgangslage: der Trainer liest beide').toEqual([48, 52])
    expect(vorher.geraet, 'Ausgangslage: auf dem Gerät gelöscht').toEqual([52])
    const offen = { geraet: [52], erlaubt: true, einwilligungGefragt: 0, fehltGefragt: 1, laborwerte: 1, server: [48, 52] }
    expect.soft(gehalten, 'zurückgehalten').toMatchObject(offen)
    expect.soft(gehalten.trainer.filter((n) => !vorher.trainer.includes(n)), 'der Trainer liest nichts Neues').toEqual([])
    expect.soft(nochmals).toEqual(offen)
    const soll = zurueck ? [48, 52] : [52]
    expect.soft(ende).toMatchObject({ geraet: soll, erlaubt: true, einwilligungGefragt: 0, fehltGefragt: 0, server: soll })
    // Zu einer Freigabe aus der alten App ist nicht vermerkt, was darin steht: sie lässt sich nicht kürzen und endet ganz.
    if (!zurueck) expect.soft([ende.trainer, hinweis], 'auch beim Trainer weg, und die App sagt es').toEqual([[], expect.stringContaining('Laborwerte an a1-tr')])
    expect.soft(frisch).toEqual({ geraet: soll, erlaubt: true, einwilligungGefragt: 0, fehltGefragt: 0, laborwerte: 1 })
  })

test('A2 in der alten App mit nachgehender Uhr widerrufen, dann aktualisiert: der Widerruf gilt, auch auf dem Server', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'a2', { uhrMs: -3_600_000 })
  await laborWiderrufen(eins)
  await schichtAbgleichen(eins, phrase)
  const vorher = { geraet: await befunde(eins), server: (await serverLabor(k, phrase)).lebend }
  const ende = await danach(eins, k, phrase)
  festhalten('a2', { vorher, ende })
  expect(vorher.geraet, 'Ausgangslage: auf dem Gerät widerrufen').toEqual([])
  expect(ende).toEqual({ geraet: [], erlaubt: false, einwilligungGefragt: 0, fehltGefragt: 0, laborwerte: 0, server: [] })
})

const HINWEIS = 'Laborwerte an a3-tr: Die App hat diese Freigabe zurückgezogen, weil unklar ist, ob die Einwilligung dahinter noch gilt. Du kannst neu freigeben.'
for (const gilt of [true, false])
  test(`A3 in der alten App widerrufen, während ein neues Gerät freigegeben hat, dann aktualisiert: zurückgehalten, dann «${gilt ? 'Ja, sie gilt' : 'Nein, löschen'}»`, async ({ browser }) => {
    const { trainer, t } = await trainerMitSchluessel(browser, 'a3-tr')
    const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'a3')
    await aktualisieren(eins)
    await verknuepfen(trainer, k)
    await freigeben(eins, k)
    zwei.netz = true
    await laborWiderrufen(zwei)
    await schichtAbgleichen(zwei, phrase)
    const vorher = { geraet: await befunde(zwei), erlaubt: await laborErlaubt(zwei), server: (await serverLabor(k, phrase)).lebend, trainer: await trainerSieht(t) }
    const kopie = abschrift(k)
    const gehalten = { ...(await danach(zwei, k, phrase)), trainer: await trainerSieht(t), abschriftGleich: abschrift(k) === kopie }
    // Mit Netz stehen lassen: endet die Freigabe schon, solange die Frage offen ist, und sagt die App es?
    zwei.netz = true
    await gesundheit(zwei)
    await zwei.page.waitForTimeout(8_000)
    const wartend = { freigaben: freigaben(k), trainer: await trainerSieht(t), hinweis: await beendet(zwei), nachLaden: '', ohneNetz: '' }
    await zwei.page.reload({ waitUntil: 'domcontentloaded' })
    // Den Namen holt die App erst vom Server; ohne ihn steht «Trainerkonto ohne Namen» da.
    await expect(zwei.page.getByTestId('share-ended-lab')).toContainText('a3-tr', { timeout: 10_000 }).catch(() => {})
    wartend.nachLaden = await beendet(zwei)
    zwei.netz = false
    await zwei.page.reload({ waitUntil: 'domcontentloaded' })
    await zwei.page.waitForTimeout(8_000)
    wartend.ohneNetz = await beendet(zwei)
    zwei.netz = true
    await gesundheit(zwei)
    await antworten(zwei, gilt)
    await ruhe(zwei)
    const nachAntwort = freigaben(k)
    await schichtAbgleichen(zwei, phrase)
    const antwort = await lage(zwei, k, phrase)
    // «Ja» sagt nur etwas über die Einwilligung; nach den Einträgen fragt die App danach.
    if (gilt) await fehlendes(zwei, true)
    const ende = { ...(await lage(zwei, k, phrase)), trainer: await trainerSieht(t), freigaben: freigaben(k), hinweis: await beendet(zwei) }
    await schichtAbgleichen(eins, phrase)
    const anderes = await lage(eins, k, phrase)
    festhalten(`a3-${gilt ? 'ja' : 'nein'}`, { vorher, gehalten, wartend, nachAntwort, antwort, ende, anderes })
    expect(vorher.geraet, 'Ausgangslage: auf dem Gerät weg').toEqual([])
    expect.soft(gehalten, 'zurückgehalten').toMatchObject({ geraet: [], erlaubt: false, einwilligungGefragt: 1, fehltGefragt: 0, laborwerte: 0, server: [48, 52] })
    expect.soft(gehalten.trainer.filter((n) => !vorher.trainer.includes(n)), 'der Trainer liest nichts Neues').toEqual([])
    expect.soft([wartend.freigaben, wartend.trainer], 'solange die Frage offen ist, endet die Freigabe').toEqual([0, []])
    expect.soft([wartend.hinweis, wartend.nachLaden], 'die App sagt vor der Antwort, auch nach dem Neuladen, was endet, bei wem und was zu tun ist').toEqual([HINWEIS, HINWEIS])
    expect.soft(ende.hinweis, 'auch nach der Antwort steht es noch da').toBe(HINWEIS)
    if (gilt) {
      expect.soft(antwort).toMatchObject({ geraet: [], erlaubt: true, einwilligungGefragt: 0, fehltGefragt: 1, server: [48, 52] })
      expect.soft(ende).toMatchObject({ geraet: [48, 52], erlaubt: true, einwilligungGefragt: 0, fehltGefragt: 0, server: [48, 52] })
      expect.soft(anderes).toMatchObject({ geraet: [48, 52], erlaubt: true })
    } else {
      expect.soft(ende).toMatchObject({ geraet: [], erlaubt: false, einwilligungGefragt: 0, fehltGefragt: 0, server: [], trainer: [], freigaben: 0 })
      expect.soft(anderes).toMatchObject({ geraet: [], erlaubt: false })
    }
  })

async function laborEinwilligen(g: Geraet) {
  await gesundheit(g)
  await g.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await expect.poll(() => laborErlaubt(g)).toBe(true)
}

for (const gilt of [true, false])
  test(`A4 neues Gerät widerruft, die alte App erfährt es und willigt danach neu ein: es wird einmal gefragt, dann «${gilt ? 'Ja, sie gilt' : 'Nein'}»`, async ({ browser }) => {
    const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'a4')
    await aktualisieren(eins)
    await laborWiderrufen(eins)
    await schichtAbgleichen(eins, phrase)
    await schichtAbgleichen(zwei, phrase)
    const alt = { erlaubt: await laborErlaubt(zwei), befunde: await befunde(zwei) }
    await laborEinwilligen(zwei)
    await befund(zwei, 61, '2026-11-02')
    await schichtAbgleichen(zwei, phrase)
    await schichtAbgleichen(eins, phrase)
    const gefragt = await lage(eins, k, phrase)
    eins.netz = true
    await antworten(eins, gilt)
    await ruhe(eins)
    for (const g of [eins, zwei, eins]) await schichtAbgleichen(g, phrase)
    const danachEins = await lage(eins, k, phrase)
    const zweiNeu = await danach(zwei, k, phrase)
    await schichtAbgleichen(eins, phrase)
    const ende = await lage(eins, k, phrase)
    festhalten(`a4-${gilt ? 'ja' : 'nein'}`, { alt, gefragt, danachEins, zweiNeu, ende })
    expect(alt, 'Ausgangslage: die alte App hat den Widerruf übernommen').toEqual({ erlaubt: false, befunde: [] })
    expect.soft(gefragt, 'gefragt, bis dahin gilt und erscheint nichts').toMatchObject({ erlaubt: false, einwilligungGefragt: 1, laborwerte: 0 })
    const soll = gilt ? { geraet: [61], erlaubt: true, einwilligungGefragt: 0, fehltGefragt: 0, server: [61] } : { geraet: [], erlaubt: false, einwilligungGefragt: 0, fehltGefragt: 0, server: [] }
    expect.soft(danachEins, 'nach der Antwort, mit der alten App daneben').toMatchObject(soll)
    expect.soft(zweiNeu, 'das andere Gerät nach dem Aktualisieren, ohne zweite Frage').toMatchObject(soll)
    expect.soft(ende).toMatchObject(soll)
  })

/**
 * Geht die Uhr der alten App nach, schickt sie weder die neue Einwilligung noch
 * den Befund hinaus: die neue erfährt davon erst, wenn das Gerät aktualisiert ist.
 */
for (const zuerst of ['neu', 'alt'] as const)
  for (const minuten of [0, 30, -30])
    test(`A5 Uhr der alten App ${minuten} Minuten vor, ${zuerst === 'neu' ? 'das neue Gerät widerruft, danach willigt die alte App neu ein' : 'die alte App willigt neu ein, danach widerruft ein neues Gerät, das davon nichts weiss'}: es wird gefragt, und der Befund geht nicht still verloren`, async ({ browser }) => {
      const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'a5')
      await aktualisieren(eins)
      if (zuerst === 'neu') {
        await laborWiderrufen(eins)
        await schichtAbgleichen(eins, phrase)
        await schichtAbgleichen(zwei, phrase)
      }
      await uhrStellen(zwei, minuten * 60_000)
      if (zuerst === 'alt') await laborWiderrufen(zwei)
      await laborEinwilligen(zwei)
      await befund(zwei, 61, '2026-11-02')
      await schichtAbgleichen(zwei, phrase)
      const gesendet = (await serverLabor(k, phrase)).lebend.includes(61)
      if (zuerst === 'alt') await laborWiderrufen(eins)
      await schichtAbgleichen(eins, phrase)
      const amNeuen = await lage(eins, k, phrase)
      const zweiNeu = await danach(zwei, k, phrase)
      const einwilligung = (await aktiver(zwei)).health.consents
      await schichtAbgleichen(eins, phrase)
      const amNeuenDanach = await lage(eins, k, phrase)
      let ja = null
      if (zweiNeu.einwilligungGefragt) {
        zwei.netz = true
        await antworten(zwei, true)
        await ruhe(zwei)
        for (const g of [zwei, eins]) await schichtAbgleichen(g, phrase)
        ja = { zwei: await lage(zwei, k, phrase), eins: await lage(eins, k, phrase) }
      }
      festhalten(`a5-${zuerst}-${minuten}`, { gesendet, amNeuen, zweiNeu, einwilligung, amNeuenDanach, ja })
      const offen = { geraet: [61], erlaubt: false, einwilligungGefragt: 1, laborwerte: 0 }
      if (gesendet) expect.soft(amNeuen, 'auf dem neuen Gerät: gefragt, bis dahin gilt und erscheint nichts').toMatchObject(offen)
      else expect.soft(amNeuen, 'auf dem neuen Gerät gilt der Widerruf').toMatchObject({ geraet: [], erlaubt: false, laborwerte: 0 })
      expect.soft(zweiNeu, 'auf der aktualisierten alten App: gefragt, der Befund ist noch da').toMatchObject(offen)
      expect.soft(ja?.zwei, 'nach «Ja»').toMatchObject({ geraet: [61], erlaubt: true, einwilligungGefragt: 0, server: [61] })
      expect.soft(ja?.eins, 'nach «Ja», auf dem anderen Gerät').toMatchObject({ geraet: [61], erlaubt: true, einwilligungGefragt: 0 })
    })
