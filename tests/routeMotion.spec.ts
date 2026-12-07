import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

test.use({ serviceWorkers: 'block' })

function mainHeading(page: Page) {
  return page.locator('main#main').getByRole('heading', { level: 1 }).first()
}

async function recordRouteFades(page: Page, pause = false) {
  await page.addInitScript((pause) => {
    const animate = Element.prototype.animate
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args)
      if (this.id === 'main') {
        const label = this.querySelector('h1')?.textContent?.trim() ?? ''
        this.setAttribute('data-test-route-fade', label)
        if (pause) animation.pause()
      }
      return animation
    }
  }, pause)
}

test('Tastaturnavigation wartet bei kalter Route auf den Inhalt und fokussiert die Überschrift', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await recordRouteFades(page, true)
  let releaseRoute = () => {}
  const pendingRoute = new Promise<void>((resolve) => { releaseRoute = resolve })
  await page.route(/\/PerformanceScreen-[^/]+\.js$|\/PerformanceScreen\.tsx(?:\?.*)?$/, async (route) => {
    await pendingRoute
    await route.continue()
  })

  await openDemo(page)
  const performance = page.getByRole('button', { name: 'Leistung', exact: true }).first()
  try {
    await performance.focus()
    await performance.press('Enter')
    await expect(page.locator('[data-route-loading]')).toBeVisible()
    await expect(performance).toBeFocused()
    await expect(page.locator('main#main')).not.toHaveAttribute('data-test-route-fade')
  } finally {
    releaseRoute()
  }
  await expect(page.getByTestId('performance-screen')).toBeVisible()
  await expect(mainHeading(page)).toBeFocused()
  const performanceTitle = (await mainHeading(page).textContent())!.trim()
  await expect(page.locator('main#main')).toHaveAttribute('data-test-route-fade', performanceTitle)
  expect(await page.locator('main#main').evaluate((main) => main.getAnimations()[0].effect?.getTiming().duration)).toBe(220)

  // Die Navigation ist sofort wieder benutzbar. Eine neue Route beendet den vorherigen Fade.
  await page.getByRole('button', { name: 'Testen', exact: true }).first().click()
  await expect(page).toHaveURL(/\/diagnostik$/)
  await expect(mainHeading(page)).toBeFocused()
  expect(await page.locator('main#main').evaluate((main) => main.getAnimations().length)).toBe(1)
})

for (const source of ['System', 'App'] as const) {
  test(`Reduced Motion im ${source === 'App' ? 'Profil' : 'System'} überspringt den Fade und behält den Zielfokus`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: source === 'System' ? 'reduce' : 'no-preference' })
    await recordRouteFades(page)
    await openDemo(page)
    if (source === 'App') {
      await page.evaluate(() => localStorage.setItem('kydon.reduceMotion', 'on'))
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true')
    }
    await page.getByRole('button', { name: 'Leistung', exact: true }).first().click()
    await expect(page).toHaveURL(/\/performance$/)
    await expect(mainHeading(page)).toBeFocused()
    await expect(page.locator('main#main')).not.toHaveAttribute('data-test-route-fade')
  })
}

test('Browser-Zurück stellt die vorherige Scrollposition wieder her', async ({ page }) => {
  await openDemo(page)
  await page.getByRole('button', { name: 'Testen', exact: true }).first().click()
  await expect(mainHeading(page)).toBeFocused()
  const position = await page.evaluate(() => {
    window.scrollTo(0, 400)
    return window.scrollY
  })
  expect(position).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Leistung', exact: true }).first().click()
  await expect(page).toHaveURL(/\/performance$/)
  await expect(mainHeading(page)).toBeFocused()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)

  await page.goBack()
  await expect(page).toHaveURL(/\/diagnostik$/)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(position)
})
