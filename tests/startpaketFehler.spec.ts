import { expect, test } from '@playwright/test'

/**
 * Die Schirme vor dem Router kommen als eigene Teilpakete. Kommt eines nicht
 * an (Update, Netzabriss), darf die Seite nicht weiss bleiben.
 */
test.use({ serviceWorkers: 'block' })

for (const [was, muster] of [['der Anmelde-Baustein', '**/assets/AuthScreen-*.js'], ['das Wörterbuch', '**/assets/de.extra-*.js']] as const) {
  test(`fehlt ${was}: Hinweis mit «Neu laden» statt weisser Seite oder Schlüsselnamen`, async ({ page }) => {
    await page.route('**fonts.g**', (route) => route.abort())
    await page.context().route('**/*.supabase.co/**', (route) => route.abort())
    await page.route(muster, (route) => route.abort())
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('route-error')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText(/auth\.(email|signIn|password)/)).toHaveCount(0)
  })
}

test('die getippte E-Mail übersteht ein Neuladen', async ({ page }) => {
  await page.route('**fonts.g**', (route) => route.abort())
  await page.context().route('**/*.supabase.co/**', (route) => route.abort())
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 10_000 })
  await page.locator('input[type="email"]').fill('probe@beispiel.test')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('input[type="email"]')).toHaveValue('probe@beispiel.test', { timeout: 15_000 })
})

for (const [was, mal, da] of [['einmal', 1, true], ['immer', Infinity, false]] as const)
  test(`kommt das Startpaket ${was} nicht an: ${da ? 'die Seite lädt sich selbst noch einmal' : 'keine Ladeschleife'}`, async ({ page }) => {
    await page.route('**fonts.g**', (route) => route.abort())
    await page.context().route('**/*.supabase.co/**', (route) => route.abort())
    let seiten = 0
    let kern = ''
    let gefragt = 0
    page.on('request', (r) => { if (r.isNavigationRequest()) seiten++ })
    await page.route('**/assets/index-*.js', async (route) => {
      kern ||= /src="(\/assets\/index-[^"]+\.js)"/.exec(await (await page.request.get('/')).text())![1]
      return new URL(route.request().url()).pathname === kern && ++gefragt <= mal ? route.abort() : route.continue()
    })
    await page.goto('/', { waitUntil: 'commit' })
    if (da) await expect(page.locator('#root > *').first()).toBeAttached({ timeout: 15_000 })
    else await page.waitForTimeout(6_000)
    expect(seiten).toBe(2)
  })
