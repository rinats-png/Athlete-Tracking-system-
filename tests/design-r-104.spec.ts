import { expect, test, type Page } from '@playwright/test'
import { openDemo, PLAN_ON, PLAN_OFF_REASON } from './helpers'

/**
 * 104 «Satz erfassen»: Keine feste Fläche der Ansicht darf Felder, ±-Knöpfe oder
 * die Stangenwahl verdecken (bestätigt bei 130 % Grundschrift und 320 px).
 */
async function kniebeugeFrei(page: Page) {
  await openDemo(page)
  await page.evaluate(() => {
    localStorage.setItem('kydon.workout.startCard', 'on')
    localStorage.removeItem('kydon.barKg')
  })
  await page.goto('/plan/frei/neu')
  await page.getByTestId('free-search').fill('Kniebeuge (Back Squat)')
  await page.locator('[data-testid^="free-add-"]:not([data-testid="free-add-own"])').first().click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-focus-weightKg').fill('100')
  await page.locator('body').click({ position: { x: 2, y: 2 } })
  await expect(page.getByTestId('setlog-bar')).toBeVisible()
}

const ZIELE = ['setlog-focus-weightKg', 'setlog-focus-minus-weightKg', 'setlog-focus-plus-weightKg', 'setlog-focus-reps', 'setlog-focus-minus-reps', 'setlog-focus-plus-reps', 'setlog-bar']

/** Alle Rollstellungen: wo liegt «Satz bestätigen» über einem Bedienelement (Mitte und vier Innenecken)? */
const verdecktVonTaste = (page: Page) => page.evaluate(async (ziele) => {
  const funde = new Set<string>()
  const max = document.documentElement.scrollHeight - innerHeight
  for (let y = 0; y <= max + 40; y += 40) {
    window.scrollTo(0, Math.min(y, max))
    // Zwei Bilder: die Ansicht darf auf das Rollen reagieren.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const taste = document.querySelector('[data-testid="setlog-done-set"]')!
    for (const id of ziele) {
      const r = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect()
      for (const [px, py] of [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) {
        const hit = document.elementFromPoint(r.left + r.width * px, r.top + r.height * py)
        if (hit && taste.contains(hit)) funde.add(id)
      }
    }
  }
  return [...funde]
}, ZIELE)

test.describe('104 Satz erfassen: nichts verdeckt', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  for (const [w, h] of [[320, 568], [320, 640], [360, 800], [390, 844], [412, 915]]) {
    for (const schrift of [100, 130, 150, 200]) {
      test(`${w}×${h}, ${schrift} %: Felder, Plus/Minus und Stangenwahl bleiben frei`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h })
        await kniebeugeFrei(page)
        await page.evaluate((s) => {
          document.documentElement.style.fontSize = `${s}%`
          window.dispatchEvent(new Event('resize'))
        }, schrift)
        expect(await verdecktVonTaste(page)).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
      })
    }
  }

  // Emulation, kein Gerät: offene Bildschirmtastatur als verkleinerter Ausschnitt, dazu Querformat.
  for (const [w, h, was] of [[390, 420, 'Tastatur offen'], [844, 390, 'quer']] as const) {
    test(`${was}: Dezimalkomma wird übernommen, Felder und Bestätigung sind erreichbar`, async ({ page }) => {
      await page.setViewportSize({ width: 412, height: 915 })
      await kniebeugeFrei(page)
      await page.setViewportSize({ width: w, height: h })
      const gewicht = page.getByTestId('setlog-focus-weightKg')
      await gewicht.fill('102,5')
      await expect(page.getByTestId('setlog-done-dose')).toContainText('102,5 kg')
      expect(await verdecktVonTaste(page)).toEqual([])
      for (const id of [...ZIELE, 'setlog-done-set']) {
        const ziel = page.getByTestId(id)
        await ziel.evaluate((e) => e.scrollIntoView({ block: 'center' }))
        const frei = await ziel.evaluate((e) => {
          const r = e.getBoundingClientRect()
          return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
        })
        expect(frei, id).toBe(true)
      }
    })
  }
})
