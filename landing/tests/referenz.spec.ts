import { test, expect, type Page } from '@playwright/test'

const sprache = (page: Page, l: string) =>
  page.addInitScript((v) => {
    try { localStorage.setItem('kydon.locale', v) } catch { /* */ }
  }, l)

test('Merch: nur Status, keine Links, keine Produktbilder, kein Shop', async ({ page }) => {
  await sprache(page, 'de')
  await page.goto('/', { waitUntil: 'load' })
  const merch = page.locator('#merch')
  await expect(merch).toContainText('KYDON Merch')
  await expect(merch).toContainText('Coming soon')
  expect(await merch.locator('a, button, img, form, input').count()).toBe(0)
  expect(await page.locator('[data-merch-link]').count()).toBe(0)
  expect(await page.locator('a[href*="shop"], a[href*="merch"][href^="http"]').count()).toBe(0)
})

test('elf Bereiche in der Reihenfolge der Referenz', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' })
  const ids = await page.$$eval('main > section', (s) => s.map((x) => x.id || 'abschluss'))
  expect(ids).toEqual(['start', 'diagnostik', 'kamera', 'training', 'fortschritt', 'leitstand', 'daten', 'pakete', 'merch', 'fragen', 'abschluss'])
})

test('Hero: vier Szenen mit Startbild, Steuerung bedienbar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/', { waitUntil: 'load' })
  expect(await page.locator('[data-frame] video').count()).toBe(4)
  const posters = await page.$$eval('[data-frame] video', (v) => v.map((x) => x.getAttribute('poster')))
  expect(posters).toEqual(['motion-17b/berglauf.jpeg', 'motion-17b/kraft.jpeg', 'motion-17b/sprung.jpeg', 'motion-17b/judo.jpeg'])
  // Clip 0 läuft, Clip 1 wird vorgeladen; 2 und 3 haben erst bei Bedarf eine Quelle.
  await expect(page.locator('[data-frame="0"] video')).toHaveAttribute('src', /berglauf\.mp4/)
  for (const i of [2, 3]) await expect(page.locator(`[data-frame="${i}"] video`)).not.toHaveAttribute('src', /.+/)
  await page.locator('[data-scene="3"]').click()
  await expect(page.locator('[data-scene="3"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-frame="3"]')).toHaveClass(/active/)
  await expect(page.locator('[data-frame="3"] video')).toHaveAttribute('src', /judo\.mp4/)
  await expect(page.locator('[data-frame="0"]')).toHaveAttribute('aria-hidden', 'true')
})

test('Hero: reduzierte Bewegung startet nur auf Nutzeraktion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await sprache(page, 'de')
  await page.goto('/', { waitUntil: 'load' })
  await expect(page.locator('#pause')).toHaveAttribute('aria-label', 'Abspielen')
  await page.waitForTimeout(800)
  expect(await page.$eval('[data-frame="0"] video', (v: HTMLVideoElement) => v.paused)).toBe(true)
})

test('Hero: Medienfehler zeigen Startbild, Steuerung bleibt bedienbar', async ({ page }) => {
  await page.route('**/*.mp4', (r) => r.abort())
  await page.goto('/', { waitUntil: 'load' })
  await expect(page.locator('[data-frame="0"]')).toHaveClass(/is-broken/)
  await expect(page.locator('#pause')).toBeEnabled()
  await page.locator('[data-scene="1"]').click()
  await expect(page.locator('[data-scene="1"]')).toHaveAttribute('aria-pressed', 'true')
  const bg = await page.$eval('[data-frame="0"]', (f) => (f as HTMLElement).style.backgroundImage)
  expect(bg).toContain('berglauf.jpeg')
})

test('Hero: Schleife Judo → Berglauf (nur wo der Browser H.264 abspielt)', async ({ page }) => {
  const kann = await page.evaluate(() => !!document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"'))
  test.skip(!kann, 'Browser ohne H.264: Wiedergabe nicht prüfbar, Fehlerpfad separat getestet')
  await page.goto('/', { waitUntil: 'load' })
  await page.locator('[data-scene="3"]').click()
  await page.$eval('[data-frame="3"] video', (v) => v.dispatchEvent(new Event('ended')))
  await expect(page.locator('[data-scene="0"]')).toHaveAttribute('aria-pressed', 'true')
})

test('Sportwahl, Wochenplan, Messregler und Leitstand-Filter', async ({ page }) => {
  await sprache(page, 'de')
  await page.goto('/', { waitUntil: 'load' })
  await page.locator('[data-test="2"]').click()
  await expect(page.locator('#sport-name')).toHaveText('Rudern')
  await expect(page.locator('#test-desc')).toContainText('2.000 m')
  await page.locator('[data-day="3"]').click()
  await expect(page.locator('#routine')).toContainText('Ruhetag')
  await page.locator('#slider').fill('48')
  await expect(page.locator('#verdict')).toHaveText('Oberhalb der Messschwankung')
  await page.locator('#slider').fill('40')
  await expect(page.locator('#verdict')).toHaveText('Innerhalb der Messschwankung')
  await page.locator('#slider').fill('36')
  await expect(page.locator('#verdict')).toHaveText('Unterhalb der Messschwankung')
  expect(await page.locator('#team .row').count()).toBe(5)
  await page.locator('[data-filter="1"]').click()
  expect(await page.locator('#team .row').count()).toBe(2)
  await page.locator('[data-filter="2"]').click()
  expect(await page.locator('#team .row').count()).toBe(1)
})

test('Sprachwechsel erneuert auch die dynamischen Bereiche', async ({ page }) => {
  await sprache(page, 'de')
  await page.goto('/', { waitUntil: 'load' })
  await page.selectOption('[data-lang-select]', 'fr')
  await expect(page.locator('#sport-name')).not.toHaveText('Laufen')
  await expect(page.locator('#verdict')).not.toContainText('Messschwankung')
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
})

test('Menü ist mobil per Touch und Tastatur bedienbar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/', { waitUntil: 'load' })
  const menu = page.locator('#menu')
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await menu.focus()
  await page.keyboard.press('Enter')
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#nav a[href="#fragen"]')).toBeVisible()
  await page.locator('#nav a[href="#fragen"]').click()
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
})

test('Videoquellen-Dialog öffnet und schließt', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' })
  await page.locator('#sources-open').click()
  await expect(page.locator('#sources')).toBeVisible()
  expect(await page.locator('#sources a[href^="https://www.pexels.com/"]').count()).toBe(4)
  await page.keyboard.press('Escape')
  await expect(page.locator('#sources')).not.toBeVisible()
})
