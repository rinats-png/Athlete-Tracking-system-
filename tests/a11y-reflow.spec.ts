import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/** 320 px (400 % Zoom): keine Seite läuft seitlich über; Fokus bleibt über der Leiste sichtbar. */
async function fits(page: Page, lang: string, route: string) {
  await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
  await page.setViewportSize({ width: 412, height: 900 })
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('h1').first()).toBeVisible()
  await page.waitForTimeout(400)
  await page.setViewportSize({ width: 320, height: 800 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { message: `${lang} ${route}` }).toBeLessThanOrEqual(1)
}

test('Athletenseiten bei 320 px ohne Seitenüberlauf', async ({ page }) => {
  await openDemo(page)
  await fits(page, 'de', '/training')
  await fits(page, 'nl', '/sport/judo')
  await fits(page, 'nl', '/diagnostik/bereich/strength')
  await fits(page, 'nl', '/performance')
})

test('Trainerseiten bei 320 px ohne Seitenüberlauf, Fokus in «Mehr» nicht verdeckt', async ({ page }) => {
  await openDemo(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes.push({ ...s.athletes[0], id: 'a-1', name: 'Maximiliane Oberndorfer-Schwarzenberg' })
    s.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await fits(page, 'de', '/trainer')
  await fits(page, 'de', '/trainer/wochenbericht')
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto('/mehr', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('h1').first()).toBeVisible()
  const hidden: string[] = []
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    const name = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement
      if (!el.closest('main')) return null
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return hit && !el.contains(hit) && hit.closest('nav') ? el.textContent : null
    })
    if (name) hidden.push(name)
  }
  expect(hidden).toEqual([])
})
