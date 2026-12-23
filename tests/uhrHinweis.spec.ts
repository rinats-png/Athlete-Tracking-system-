import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

const go = async (page: Page, path: string) => { await page.goto(path); await page.waitForLoadState('networkidle') }

/** Nr. 18, 10 × 1 min so viel wie möglich: Warnhinweis vor dem Start, keine Sperre (Betreiberauftrag 07: das Werkzeug bleibt zugänglich). */
test.describe('Uhr: Warnhinweis zu 60/60 so viel wie möglich', () => {
  test('Hinweis steht vor dem Start, das Starten bleibt frei', async ({ page }) => {
    await openDemo(page)
    await go(page, '/plan/uhr')
    await page.getByTestId('clock-more').click()
    await page.getByTestId('clock-preset-max_60_60').click()
    const note = page.getByTestId('clock-format-caution')
    await expect(note).toBeVisible()
    for (const part of ['harte Intervalle schon gewohnt', 'aufgewärmt', 'Fieber', 'Herzleiden', 'sofort auf']) await expect(note).toContainText(part)
    await expect(page.getByTestId('clock-start')).toBeEnabled()
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
  })

  test('auch über Suche und direkte Adresse; andere Formate tragen ihn nicht', async ({ page }) => {
    await openDemo(page)
    await go(page, '/plan/uhr?format=max_60_60')
    await expect(page.getByTestId('clock-format-caution')).toBeVisible()
    await page.getByTestId('clock-more').click()
    await page.getByTestId('clock-preset-four_by_four').click()
    await expect(page.getByTestId('clock-format-about')).toBeVisible()
    await expect(page.getByTestId('clock-format-caution')).toHaveCount(0)
  })
})
