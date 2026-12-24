/**
 * Vorbereitung vor und nach der ersten Messung: ohne Messung steht die
 * Anleitung offen, danach darf sie zugeklappt beginnen. Zweck, Material,
 * Dauer und Abbruchhinweise stehen immer da, die Eignung genau dann, wenn die
 * Anleitung eine hergibt (`suitabilityOf`) — auch ohne Netz.
 */
import { expect, test, type Page } from '@playwright/test'
import { getTest } from '../src/data/testCatalog'
import { suitabilityOf } from '../src/domain/testPreparation'
import { openGuest } from './helpers'
import { netz } from './ohneNetz'

const ALWAYS = ['purpose', 'material', 'duration', 'suitability', 'abort']
const GUIDE = ['instructions', 'context']

async function check(page: Page, path: string, open: boolean) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const fit = suitabilityOf(getTest(path.split('/')[2])!)
  await expect(page.getByText('KYDON prüft nicht, ob dieser Test'), path).toHaveCount(1)
  for (const field of ALWAYS) {
    if (field === 'suitability' && !fit) {
      await expect(page.locator('[data-field="suitability"]'), `${path} ${field}`).toHaveCount(0)
      continue
    }
    const value = page.getByTestId('preparation').locator(`[data-field="${field}"] dd`)
    await expect(value, `${path} ${field}`).toBeVisible()
    expect(await value.evaluate((n) => !!n.closest('details')), `${path} ${field}`).toBe(false)
    // Jede Angabe genau einmal.
    await expect(page.locator(`[data-field="${field}"]`), `${path} ${field}`).toHaveCount(1)
  }
  for (const field of GUIDE) {
    await expect(page.getByTestId('preparation').locator(`[data-field="${field}"] dd`), `${path} ${field}`).toBeVisible({ visible: open })
  }
}

async function measure(page: Page) {
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('effort-gate').getByRole('checkbox').check()
  await page.getByLabel(/^Distanz/).fill('2600')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect(page).toHaveURL(/\/ergebnis\//)
}

for (const measured of [false, true]) {
  test(`${measured ? 'mit' : 'ohne'} Messung: Durchführung und Details, auch ohne Netz nach Neuladen`, async ({ page, context }) => {
    test.setTimeout(120_000)
    await openGuest(page)
    if (measured) await measure(page)
    for (const path of ['/tests/cooper_12min', '/tests/cooper_12min/details']) {
      await netz(context, true)
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
      await page.reload()
      await check(page, path, !measured)
      await netz(context, false)
      await page.reload()
      await check(page, path, !measured)
    }
  })
}

test('die Messung einer anderen Sportart schliesst die Anleitung nicht', async ({ page }) => {
  await openGuest(page)
  await measure(page)
  await page.goto('/tests/run_5k', { waitUntil: 'domcontentloaded' })
  await check(page, '/tests/run_5k', true)
})

for (const [width, scale] of [[320, 100], [320, 200]]) {
  test(`kein Querrollen bei ${width} px und ${scale} % Schrift, Anleitung offen`, async ({ page }) => {
    await openGuest(page)
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['/tests/cooper_12min', '/tests/cooper_12min/details', '/tests/vt1_talk_test', '/tests/judogi_chin_up_reps']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('preparation')).toBeVisible()
      await page.addStyleTag({ content: `html { font-size: ${scale}% }` })
      // Nur der Inhalt: die Kopfzeile der App läuft bei 200 % auf jeder Seite über.
      const over = await page.evaluate(() =>
        // Nicht mitgezählt: Inhalt zugeklappter Aufklapper und das Innere eines Rollbereichs (er rollt selbst).
        [...document.querySelectorAll('main *')].filter((n) => !n.matches('details:not([open]) > :not(summary), details:not([open]) > :not(summary) *, .scroll-hint *'))
          .filter((n) => n.getBoundingClientRect().right > innerWidth + 1).map((n) => n.outerHTML.slice(0, 100)))
      expect(over, path).toEqual([])
    }
  })
}
