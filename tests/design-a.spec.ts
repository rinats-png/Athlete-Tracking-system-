import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * Designumsetzung Teil A: umgebaute Ansichten ohne ernste axe-Befunde und ohne
 * seitlichen Überlauf, hell und dunkel, 320/390/820/1440 px.
 */
const SEITEN = [
  '/verlauf/werte', '/verlauf/erinnerungen',
  // Aus design-diagnostik-2 übernommen (003–006, 008, 011).
  '/diagnostik/bereich/strength', '/diagnostik/termine', '/sport/judo', '/batterie/judo_performance_check', '/diagnostik/neu', '/tests', '/analyse/jahr', '/verlauf/kalender', '/tagebuch', '/community', '/profil/import', '/uebersicht', '/brief', '/cockpit', '/peakweek', '/sportmodul', '/sportanalyse', '/einseiter', '/profil', '/fragen', '/hinweise', '/bericht',
  '/checkin', '/woche', '/mehr', '/hrv-messung', '/beobachtung', '/ernaehrung', '/gesundheit', '/freigaben', '/analyse',
]
for (const pfad of SEITEN) {
  test(`${pfad}: Breiten, hell und dunkel, axe`, async ({ page }) => {
    test.setTimeout(180_000)
    await openDemo(page)
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
      for (const width of [320, 390, 820, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        await page.goto(pfad, { waitUntil: 'load' })
        await expect(page.locator('main h1').first()).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${theme} ${width}`).toBeLessThanOrEqual(0)
        if (width === 390) {
          const { violations } = await new AxeBuilder({ page }).analyze()
          expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id), theme).toEqual([])
        }
      }
    }
  })
}
