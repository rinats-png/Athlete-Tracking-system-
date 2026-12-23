import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'

// Offener Befund (Rückfallfassung am echten Stapel, Punkt 2), Umbau im Abgleichkern als P0-C.
// Zwei Reiter, verschiedene Fassungen, ohne Service Worker: Der ältere schreibt seinen
// Arbeitsstand über den neuen. Der neuere übernimmt ihn (`adoptExternal`) und verliert
// dabei, was nur er kannte. `test.fail`: wird der Fall grün, meldet der Lauf es.
test('ein Reiter mit älterem Schema überschreibt nicht still eine Messung des neueren', async ({ page, context }) => {
  test.fail()
  await openGuest(page)
  const alt = await page.evaluate(() => localStorage.getItem('kydon.data.v1')!)
  await page.goto('/tests/cooper_12min')
  await page.getByLabel(/^Distanz/).fill('3000')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.data.v1')!.includes('3000'))).toBe(true)
  const andere = await context.newPage()
  await andere.goto('/manifest.webmanifest')
  // Der ältere Reiter kennt die Messung nicht und speichert seinen Stand.
  await andere.evaluate((raw) => {
    const data = JSON.parse(raw)
    data.version -= 1
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, alt)
  await page.waitForTimeout(1500)
  await page.reload()
  await expect(page.locator('#root > *').first()).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1')!.includes('3000'))).toBe(true)
})
