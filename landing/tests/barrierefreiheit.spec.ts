import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice']

for (const [pfad, breite] of [['/', 390], ['/', 1440], ['/go/', 390]] as const) {
  test(`axe-core (WCAG 2.2 AA): ${pfad} bei ${breite} px`, async ({ page }) => {
    await page.setViewportSize({ width: breite, height: 844 })
    // Endzustand prüfen: ohne Einblend-Animation, sonst misst axe halbtransparente Zwischenstände.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(pfad, { waitUntil: 'networkidle' })
    const r = await new AxeBuilder({ page }).withTags(TAGS).analyze()
    const befunde = r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} Stelle(n) — ${v.help}`)
    expect(befunde).toEqual([])
  })
}

test('Tastatur: Fokus auf dem ersten Sprung-Link sichtbar', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' })
  await page.keyboard.press('Tab')
  const fokus = await page.evaluate(() => document.activeElement?.className || document.activeElement?.tagName)
  expect(String(fokus)).toMatch(/skip/)
})

test('axe nach dem Einblenden bei normaler Bewegung (Kontrast im Endzustand)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/', { waitUntil: 'networkidle' })
  const hoehe = await page.evaluate(() => document.body.scrollHeight)
  for (let y = 0; y < hoehe; y += 400) {
    await page.evaluate((v) => window.scrollTo(0, v), y)
    await page.waitForTimeout(60)
  }
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(1500)
  const r = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze()
  expect(r.violations.map((v) => v.id)).toEqual([])
})
