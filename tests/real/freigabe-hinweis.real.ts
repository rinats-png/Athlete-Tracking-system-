import { expect, test } from '@playwright/test'
import { bestandSetzen } from './handgriffe'
import { aktiver, type Geraet } from './geraet'
import { einGeraet, offen, trainerMitSchluessel, verknuepfen } from './schicht'
import { API, ausfuehren, festhalten, type Konto } from './stack'

/**
 * Hat die App eine Freigabe von sich aus beendet, muss der Hinweis darauf
 * dastehen, bis der Mensch ihn gesehen hat: auch ohne Netz, auch wenn der
 * Bereich inzwischen zu ist, und mit dem Trainer, um den es geht. Dass sie
 * endet, prüft `alte-app.real.ts` (A3); hier steht der Vermerk schon da.
 */
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

async function beendet(browser: Parameters<typeof einGeraet>[0], nr: string): Promise<{ g: Geraet; trainer: Konto }> {
  const { trainer } = await trainerMitSchluessel(browser, `${nr}-tr`)
  const { k, eins: g } = await einGeraet(browser, nr)
  await verknuepfen(trainer, k)
  const athleteId = (await aktiver(g)).id
  await g.page.evaluate(([key, list]) => localStorage.setItem(key, list), [`kydon.health.ended.v1:${k.id}`, JSON.stringify([{ athleteId, category: 'lab', coachId: trainer.id }])])
  g.netz = true
  await g.page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await expect(g.page.getByTestId('share-ended-lab'), 'Ausgangslage: mit Netz steht der Hinweis mit Namen da').toContainText(`Laborwerte an ${nr}-tr:`, { timeout: 20_000 })
  return { g, trainer }
}

test('H1 ohne Netz neu geladen: der Hinweis auf die beendete Freigabe steht noch da', async ({ browser }) => {
  const { g } = await beendet(browser, 'h1')
  g.netz = false
  await g.page.reload({ waitUntil: 'domcontentloaded' })
  await expect(g.page.getByTestId('consent-lab')).toBeVisible({ timeout: 20_000 })
  await g.page.waitForTimeout(4_000)
  const hinweis = await g.page.getByTestId('share-ended-lab').allInnerTexts()
  festhalten('h1', { hinweis })
  expect(hinweis.length, 'der Hinweis ist sichtbar').toBe(1)
  expect(hinweis[0]).toContain('Die App hat diese Freigabe zurückgezogen')
  // Der Name wird bewusst nicht auf dem Gerät vermerkt: ohne Netz steht «ein Trainerkonto» da.
  expect(hinweis[0], 'er behauptet nicht, das Konto habe keinen Namen').not.toContain('Trainerkonto ohne Namen')
  expect(hinweis[0]).toMatch(/\bein(em)? Trainerkonto\b/)
})

test('H2 der Name des Trainers ist noch nicht geladen: der Hinweis nennt kein «Trainerkonto ohne Namen»', async ({ browser }) => {
  const { g } = await beendet(browser, 'h2')
  let frei = () => {}
  const warten = new Promise<void>((r) => (frei = r))
  let gehalten = 0
  await g.context.route(`${API}/rest/v1/rpc/my_coaches`, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    gehalten += 1
    await warten
    await route.fallback()
  })
  await g.page.reload({ waitUntil: 'domcontentloaded' })
  await expect(g.page.getByTestId('consent-lab')).toBeVisible({ timeout: 20_000 })
  await expect.poll(() => gehalten, { timeout: 20_000, message: 'die Anfrage nach den Trainern hängt' }).toBeGreaterThan(0)
  await g.page.waitForTimeout(1_000)
  const vorher = await g.page.getByTestId('share-ended-lab').allInnerTexts()
  frei()
  await expect(g.page.getByTestId('share-ended-lab')).toContainText('Laborwerte an h2-tr:', { timeout: 20_000 })
  festhalten('h2', { gehalten, vorher })
  expect(vorher.join()).not.toContain('Trainerkonto ohne Namen')
  expect(vorher.join(), 'der Hinweis wartet nicht auf den Namen').toMatch(/\bein(em)? Trainerkonto\b/)
})

test('H3 der Gesundheitsbereich ist zu (Alter passt nicht): der Hinweis steht bei den eigenen Angaben', async ({ browser }) => {
  const { g } = await beendet(browser, 'h3')
  await bestandSetzen(g, { profile: { birthDate: '2014-05-01' } })
  g.netz = true
  await g.page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await expect(g.page.getByTestId('health-own')).toBeVisible({ timeout: 20_000 })
  await g.page.waitForTimeout(4_000)
  const hinweis = await g.page.getByTestId('share-ended-lab').allInnerTexts()
  festhalten('h3', { hinweis })
  expect(hinweis.join()).toContain('Laborwerte an h3-tr: Die App hat diese Freigabe zurückgezogen')
})

test('H4 der Server kennt wirklich keinen Namen: dann, und nur dann, steht «Trainerkonto ohne Namen» da', async ({ browser }) => {
  const { g, trainer } = await beendet(browser, 'h4')
  ausfuehren(`update public.accounts set display_name = '' where id = '${trainer.id}'`)
  await g.page.reload({ waitUntil: 'domcontentloaded' })
  await expect(g.page.getByTestId('share-ended-lab')).toContainText('Laborwerte an Trainerkonto ohne Namen:', { timeout: 20_000 })
})
