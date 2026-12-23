import { expect, test } from '@playwright/test'
import { FakeServer, device, filledStore } from './syncServer'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md): Weist der Server eine alte App-Fassung ab (426), bleibt
 * die Anmeldung bestehen. Ergänzt tests/abweisung-alte-fassung.spec.ts. Nur synthetische Daten.
 */
test.beforeEach(() => { test.setTimeout(120_000) })

for (const status of [426, 503]) {
  test(`R1 die Anmeldung läuft ab, und der Server antwortet auf ihre Erneuerung mit ${status}: der Mensch bleibt angemeldet`, async ({ browser }) => {
    const server = new FakeServer()
    const { page, context } = await device(browser, server, filledStore())
    let gefragt = 0
    let zu = true
    await context.route(/\/auth\/v1\/token/, (route) => {
      gefragt++
      return zu ? route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ code: status, message: 'zu alt' }) }) : route.fallback()
    })
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kydon.auth')!); localStorage.setItem('kydon.auth', JSON.stringify({ ...s, expires_at: Math.floor(Date.now() / 1000) - 60 })) })
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => gefragt, { timeout: 30_000 }).toBeGreaterThan(0)
    await page.waitForTimeout(8_000)
    const da = await page.evaluate(() => localStorage.getItem('kydon.auth') != null)
    const hinweis = await page.locator('[data-testid="sync-attention"]').getAttribute('data-kind', { timeout: 1_000 }).catch(() => null)
    zu = false
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(5_000)
    const text = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ')
    console.log(`R1 ${status}: gefragt ${gefragt}, Anmeldung noch da ${da}, Hinweis ${hinweis}; danach Hinweis ${await page.locator('[data-testid="sync-attention"]').getAttribute('data-kind', { timeout: 1_000 }).catch(() => null)}, Bestand da ${await page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: unknown[] }).athletes.length)}; «${text.slice(0, 120)}»`)
    expect(da).toBe(true)
  })
}
