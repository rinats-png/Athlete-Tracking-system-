import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * Seitenwechsel beginnt oben. Vorher blieb die Rollposition stehen, und ein
 * Test öffnete mitten in der Seite: Titel und Hinweise lagen über dem Rand.
 */
const rolle = (page: import('@playwright/test').Page) => page.evaluate(() => Math.round(window.scrollY))

test('Von der Testseite in den Testlauf: die neue Seite beginnt oben', async ({ page }) => {
  await openDemo(page)
  await page.goto('/tests/cooper_12min/details', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const link = page.locator('main a[href="/tests/cooper_12min"]').last()
  await page.evaluate(() => window.scrollTo(0, 600))
  await expect.poll(() => rolle(page)).toBeGreaterThan(200)
  await link.evaluate((el: HTMLElement) => el.click())
  await expect(page).toHaveURL(/\/tests\/cooper_12min$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
  expect(await rolle(page)).toBe(0)
})

test('Ein Wechsel nur der Adressangaben rollt nicht: Suche tippen lässt die Seite stehen', async ({ page }) => {
  await openDemo(page)
  await page.goto('/suche?q=kraft', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main li').first()).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 120))
  await page.getByTestId('search-input').evaluate((el: HTMLElement) => el.focus({ preventScroll: true }))
  await page.keyboard.type('a')
  await page.waitForTimeout(900)
  expect(await rolle(page)).toBeGreaterThan(0)
})

test('Zurück kehrt an die alte Stelle zurück', async ({ page }) => {
  await openDemo(page)
  await page.goto('/tests/cooper_12min/details', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 500))
  await expect.poll(() => rolle(page)).toBeGreaterThan(400)
  await page.waitForTimeout(300)
  await page.locator('main a[href="/tests/cooper_12min"]').last().evaluate((el: HTMLElement) => el.click())
  await expect(page).toHaveURL(/\/tests\/cooper_12min$/)
  await page.goBack()
  await expect(page).toHaveURL(/details$/)
  await expect.poll(() => rolle(page)).toBeGreaterThan(400)
})
