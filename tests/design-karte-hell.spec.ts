import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

/**
 * Eine helle Fläche in einer dunklen Karte braucht die Schriftrollen der Seite.
 * Ohne `on-page` erbt sie die helle Schrift der Karte: hell auf hell.
 */
test('Stationskarte: Aufklapper mit heller Fläche trägt die Schriftrollen der Seite', () => {
  const karte = readFileSync('src/features/coach/StationEntryCard.tsx', 'utf8')
  for (const zeile of karte.split('\n').filter((z) => /bg-surface(?![\w-])/.test(z))) expect(zeile).toContain('on-page')
})

for (const thema of ['light', 'dark'] as const)
  test(`Schrift auf «on-page» in der dunklen Karte ist lesbar (${thema})`, async ({ page }) => {
    await page.goto('/')
    const paare = await page.evaluate((t) => {
      document.documentElement.dataset.theme = t
      const karte = document.createElement('div')
      karte.className = 'deep-card'
      karte.innerHTML = '<div class="on-page" style="background:var(--surface)"><i style="color:var(--ink)"></i><i style="color:var(--ink-secondary)"></i><i style="color:var(--ink-muted)"></i><i style="color:var(--accent-text)"></i><i style="color:var(--warning)"></i></div>'
      document.body.append(karte)
      const flaeche = karte.firstElementChild!
      return [...flaeche.children].map((e) => [getComputedStyle(e).color, getComputedStyle(flaeche).backgroundColor])
    }, thema)
    const hell = (c: string) => {
      const [r, g, b] = c.match(/[\d.]+/g)!.map(Number).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    for (const [schrift, grund] of paare) {
      const [a, b] = [hell(schrift), hell(grund)].sort((x, y) => y - x)
      expect((a + 0.05) / (b + 0.05), `${schrift} auf ${grund}`).toBeGreaterThanOrEqual(4.5)
    }
  })
