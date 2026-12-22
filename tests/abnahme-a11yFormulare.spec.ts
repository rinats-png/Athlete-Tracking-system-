import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { openGuest } from './helpers'

/** Geöffnete Tagesformulare: axe, Zielgrösse 24 px, kein waagrechtes Rollen bei 320 px, Tastatur. Die Routenläufe öffnen sie nicht. */
for (const thema of ['light', 'dark'] as const) {
  test(`Symptome, Labor, Mittel und Peak Week geöffnet (${thema})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await page.emulateMedia({ colorScheme: thema, reducedMotion: 'reduce' })
    await openGuest(page)
    await page.evaluate((th) => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      store.athletes[0].profile.birthDate = '1996-01-15'
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
      localStorage.setItem('kydon.theme', th)
    }, thema)
    const pruefe = async (id: string, ohne: string[] = []) => {
      const form = page.getByTestId(id)
      await expect(form).toBeVisible()
      const r = await new AxeBuilder({ page }).include(`[data-testid="${id}"]`).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).disableRules(ohne).analyze()
      expect(r.violations.map((v) => `${id}: ${v.id} ${v.nodes.length}× ${v.nodes[0].html.slice(0, 120)}`)).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), id).toBeLessThanOrEqual(0)
      const erstes = form.locator('input, select, button').first()
      await erstes.focus()
      await expect(erstes).toBeFocused()
    }
    await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
    for (const a of ['symptoms', 'lab', 'meds']) await page.getByTestId(`consent-${a}`).getByRole('button', { name: 'Einwilligen' }).click()
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe('')
    for (const [panel, form] of [['symptom', 'symptom'], ['lab', 'lab'], ['meds', 'med']]) {
      await page.getByTestId(`${panel}-panel`).getByRole('button', { name: /eintrag|wert/i }).first().click()
      await pruefe(`${form}-form`)
    }
    await page.goto('/peakweek', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Neuer Wettkampf' }).click()
    await page.getByLabel('Name').fill('Pokal')
    await page.getByRole('button', { name: 'Speichern' }).click()
    await page.getByRole('button', { name: 'Tag eintragen' }).click()
    await pruefe('peak-day-form', ['target-size']) // eigener Fall darunter
  })
}

test('Zehnerskalen: Tasten mindestens 24 px breit oder mit 24 px Mittenabstand bei 320 px (WCAG 2.5.8)', async ({ page }) => {
  test.fail(true, 'Mangel A14-16: zehn Tasten nebeneinander sind bei 320 px zu schmal')
  await page.setViewportSize({ width: 320, height: 700 })
  await openGuest(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.athletes[0].profile.birthDate = '1996-01-15'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await page.goto('/peakweek', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Neuer Wettkampf' }).click()
  await page.getByLabel('Name').fill('Pokal')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await page.getByRole('button', { name: 'Tag eintragen' }).click()
  const tasten = page.getByTestId('peak-day-form').getByRole('radiogroup').first().getByRole('radio')
  await expect(tasten).toHaveCount(10)
  const m = await tasten.evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left, b: r.width } }))
  console.log('BREITE', m[0].b.toFixed(1), 'ABSTAND', (m[1].x - m[0].x).toFixed(1))
  expect(Math.max(m[0].b, m[1].x - m[0].x)).toBeGreaterThanOrEqual(24)
})
