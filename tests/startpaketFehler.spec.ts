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
