import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

async function openWeekSheet(page: Page) {
  const trigger = page.locator('.kydon-week__date').first()
  await trigger.focus()
  await page.keyboard.press('Enter')
  const sheet = page.getByTestId('today-week-day')
  await expect(sheet).toBeFocused()
  return { trigger, sheet }
}

test('Wochenblatt hält Tab, sperrt Scrollen und lässt sich während des Austritts erneut öffnen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openDemo(page)
  const { trigger, sheet } = await openWeekSheet(page)
  const close = sheet.getByTestId('today-week-day-close')
  const last = sheet.getByRole('link').last()
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden')
  await page.keyboard.press('Tab')
  await expect(close).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(last).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(close).toBeFocused()
  const title = await sheet.getByRole('heading').innerText()
  const closing = await page.evaluate(() => new Promise<{
    inert: boolean; hidden: string | null; duration: string; overflow: string; focusRestored: boolean; title: string | null
  }>((resolve) => {
    const layer = document.querySelector<HTMLElement>('[data-kydon-sheet="open"]')!
    const trigger = document.querySelector<HTMLButtonElement>('.kydon-week__date')!
    const observer = new MutationObserver(() => {
      if (layer.getAttribute('data-kydon-sheet') !== 'closing') return
      observer.disconnect()
      resolve({
        inert: layer.inert,
        hidden: layer.getAttribute('aria-hidden'),
        duration: getComputedStyle(layer).animationDuration,
        overflow: getComputedStyle(document.body).overflow,
        focusRestored: document.activeElement === trigger,
        title: layer.querySelector('h2')?.textContent ?? null,
      })
      trigger.click()
    })
    observer.observe(layer, { attributes: true, attributeFilter: ['data-kydon-sheet'] })
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  }))
  expect(closing).toEqual({ inert: true, hidden: 'true', duration: '0.16s', overflow: 'visible', focusRestored: true, title })

  await expect(sheet).toBeFocused()
  await expect(page.locator('[data-kydon-sheet="closing"]')).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(close).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(sheet).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('ein angehaltener Austritt blockiert weder Fokus noch Abbau des Blatts', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openDemo(page)
  const { trigger, sheet } = await openWeekSheet(page)
  await page.evaluate(() => {
    const layer = document.querySelector('[data-kydon-sheet="open"]')!
    const observer = new MutationObserver(() => {
      if (layer.getAttribute('data-kydon-sheet') !== 'closing') return
      layer.getAnimations().forEach((animation) => animation.pause())
      observer.disconnect()
    })
    observer.observe(layer, { attributes: true, attributeFilter: ['data-kydon-sheet'] })
  })

  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(sheet).toHaveCount(0)
})

test('Ziehen aus dem Blatt schließt es nicht, ein Tippen auf den Hintergrund schon', async ({ page }) => {
  await openDemo(page)
  const { trigger, sheet } = await openWeekSheet(page)
  const heading = await sheet.getByRole('heading').boundingBox()
  if (!heading) throw new Error('Das Wochenblatt ist nicht sichtbar')
  const inside = { x: heading.x + heading.width / 2, y: heading.y + heading.height / 2 }
  await page.mouse.move(inside.x, inside.y)
  await page.mouse.down()
  await page.mouse.move(8, 8, { steps: 4 })
  await page.mouse.up()
  await expect(sheet).toBeVisible()

  await page.mouse.move(8, 8)
  await page.mouse.down()
  await page.mouse.move(inside.x, inside.y, { steps: 4 })
  await page.mouse.up()
  await expect(sheet).toBeVisible()

  await page.mouse.click(8, 8)
  await expect(sheet).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

for (const source of ['System', 'App'] as const) {
  test(`Bewegung reduzieren (${source}) öffnet und schließt das Blatt ohne Animation`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: source === 'System' ? 'reduce' : 'no-preference' })
    await openDemo(page)
    if (source === 'App') {
      await page.evaluate(() => localStorage.setItem('kydon.reduceMotion', 'on'))
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true')
    }

    const { trigger, sheet } = await openWeekSheet(page)
    await expect(sheet).toHaveCSS('animation-name', 'none')
    await expect(page.locator('[data-kydon-sheet="open"]')).toHaveCSS('animation-name', 'none')
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(trigger).toBeFocused()
  })
}
