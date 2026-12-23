import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'

/** Diagramm: die Ausgleichsgerade kommt aus `testTrend` und überspringt frühere Messungen desselben Tages. */
test('Verlauf: Linie nur durch die gezählten Messungen', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const k = 'kydon.data.v1'
    const s = JSON.parse(localStorage.getItem(k)!)
    const r = (daysAgo: number, hour: number, score: number) => {
      const d = new Date()
      d.setDate(d.getDate() - daysAgo)
      d.setHours(hour, 0, 0, 0)
      return { id: `${daysAgo}-${hour}`, testSlug: 'standing_broad_jump', performedAt: d.toISOString(), createdAt: d.toISOString(), values: { distanceCm: score }, metrics: {}, score }
    }
    s.athletes[0].results = [r(60, 9, 200), r(50, 9, 260), r(50, 10, 202), r(40, 9, 204), r(10, 9, 210)]
    localStorage.setItem(k, JSON.stringify(s))
  })
  await page.goto('/verlauf/test/standing_broad_jump', { waitUntil: 'domcontentloaded' })
  const line = page.getByTestId('trend-line').first()
  await expect(line).toBeAttached()
  const pts = (await line.getAttribute('points'))!.split(' ').map((p) => p.split(',').map(Number))
  expect(pts).toHaveLength(4)
  // Vom ersten zum letzten Punkt steigend (y nach unten), ohne den Ausreisser am Vormittag des zweiten Tages.
  expect(pts.at(-1)![1]).toBeLessThan(pts[0][1])
  // Was der Verlauf erkennt: zugeklappt, erst auf Wunsch zu lesen.
  const detection = page.getByTestId('development-detection')
  await expect(detection.locator('p')).toBeHidden()
  await detection.locator('summary').click()
  await expect(detection.locator('p')).toContainText('rund drei von vier')
})
