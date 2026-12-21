import { test, expect } from '@playwright/test'

test('Systemdunkelmodus: Website bleibt hell, kein Umschalter, keine dunklen Bilder', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  const anfragen: string[] = []
  page.on('request', (r) => anfragen.push(r.url()))
  await page.goto('/', { waitUntil: 'networkidle' })
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  expect(bg).toBe('rgb(246, 244, 240)')
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('light')
  expect(await page.locator('[data-theme-toggle]').count()).toBe(0)
  expect(anfragen.filter((u) => /dunkel/i.test(u))).toEqual([])
})

test('gespeicherte Dunkelwahl (kydon.theme=dark) wird ignoriert', async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('kydon.theme', 'dark') } catch { /* */ }
  })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/', { waitUntil: 'load' })
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(246, 244, 240)')
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBeNull()
})

test('reduzierte Bewegung: ruhige Filmfassung ist gewählt', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/', { waitUntil: 'load' })
  await expect(page.locator('[data-film-src]')).toHaveAttribute('src', 'film/messschwankung-ruhig.mp4')
})

test('normale Bewegung: vollständige Filmfassung ist gewählt', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/', { waitUntil: 'load' })
  await expect(page.locator('[data-film-src]')).toHaveAttribute('src', 'film/messschwankung.mp4')
})

test('Erzwungene Farben (forced-colors): Seite bleibt lesbar', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'nur Chromium-Emulation')
  await page.emulateMedia({ forcedColors: 'active' })
  await page.goto('/', { waitUntil: 'load' })
  await expect(page.locator('h1')).toBeVisible()
})
