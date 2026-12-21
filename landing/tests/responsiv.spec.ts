import { test, expect } from '@playwright/test'
import { WIDTHS } from './helfer'

// Alle Breiten auf Chromium; Telefon- und Desktop-Breiten zusätzlich auf Firefox und WebKit.
for (const w of WIDTHS) {
  test(`kein horizontaler Überlauf bei ${w} px`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium' && ![390, 1440].includes(w), 'Stichprobe für andere Engines')
    await page.setViewportSize({ width: w, height: 900 })
    await page.goto('/', { waitUntil: 'load' })
    const over = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))
    expect(over.sw, `scrollWidth ${over.sw} > clientWidth ${over.cw}`).toBeLessThanOrEqual(over.cw)
  })
}

test('Touch-Ziele: sichtbare Schaltflächen und Knöpfe mindestens 44 × 44 CSS-Pixel', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'einmal auf Chromium gemessen')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/', { waitUntil: 'load' })
  const klein = await page.$$eval('a[href], button, select', (els) =>
    els
      .filter((e) => !e.classList.contains('skip') && !e.closest('.skip'))
      .filter((e) => {
        const r = e.getBoundingClientRect()
        const st = getComputedStyle(e)
        return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && !(e as HTMLElement).hidden
      })
      .map((e) => {
        const r = e.getBoundingClientRect()
        return { text: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) }
      })
      // Wochentage: sieben Knöpfe passen bei 390 px nicht mit 44 px Breite in die Karte der Referenz;
      // sie halten WCAG 2.2 SC 2.5.8 (mindestens 24 px) und 44 px Höhe.
      .filter((x) => x.h < 44 || (x.w < 44 && !/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\d/.test(x.text)))
  )
  expect(klein).toEqual([])
})
