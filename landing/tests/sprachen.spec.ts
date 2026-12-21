import { test, expect } from '@playwright/test'
import { beobachte, SPRACHEN } from './helfer'

for (const lang of SPRACHEN) {
  test(`Sprache ${lang}: Seite wechselt ohne Fehler, keine fehlenden Schlüssel`, async ({ page }) => {
    const b = beobachte(page)
    await page.goto('/', { waitUntil: 'load' })
    await page.selectOption('[data-lang-select]', lang)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    const text = await page.locator('body').innerText()
    expect(text).not.toContain('undefined')
    expect(text).not.toMatch(/\b(hero|nav|cta|footer)\.[a-z]+/)
    expect((await page.locator('h1').innerText()).trim().length).toBeGreaterThan(0)
    expect(b.fehler).toEqual([])
  })
}

test('gespeicherte Sprachwahl bleibt bei einem neuen Aufruf erhalten', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' })
  await page.selectOption('[data-lang-select]', 'fr')
  await page.reload({ waitUntil: 'load' })
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
})
