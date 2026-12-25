import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'

/** Betreiberentscheidung 5 vom 24.12.: Unentschiedenes wird in Erinnerung gerufen und nie von selbst gelöscht. */
const setzen = (page: Page, people: string[]) =>
  page.evaluate((conflicts) => localStorage.setItem('kydon.sync.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{}'), conflicts })), people)

test('«Später entscheiden» verbirgt nur den Hinweis: Es bleibt alles stehen, und er kommt wieder', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => localStorage.removeItem('kydon.sync.enabled'))
  await setzen(page, ['athlete-1'])
  await page.reload({ waitUntil: 'domcontentloaded' })
  const hinweis = page.locator('[data-testid="sync-attention"][data-kind="conflict"]')
  await expect(hinweis).toBeVisible()
  await expect(hinweis.getByRole('link')).toHaveAttribute('href', /profil#sync/)
  const vorher = await page.evaluate(() => localStorage.getItem('kydon.sync.v1'))
  await page.getByTestId('sync-later').click()
  await expect(hinweis).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('kydon.sync.v1')), 'entschieden ist nichts').toBe(vorher)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('navigation').first()).toBeVisible()
  await expect(hinweis).toHaveCount(0)
  // Eine weitere Person ist betroffen: Das ist eine neue Frage.
  await setzen(page, ['athlete-1', 'b2'])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(hinweis).toBeVisible()
  await page.getByTestId('sync-later').click()
  // Ein Tag ist um.
  await page.evaluate(() => {
    const later = JSON.parse(localStorage.getItem('kydon.sync.later.v1')!) as { until: number }
    localStorage.setItem('kydon.sync.later.v1', JSON.stringify({ ...later, until: Date.now() - 1 }))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(hinweis).toBeVisible()
})
