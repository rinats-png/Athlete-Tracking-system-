import { expect, test } from '@playwright/test'
import { openDemo, openGuest } from './helpers'

/** Abweichungen aus docs/sprint/MATHEMATIK-PRUEFUNG.md, so wie sie auf dem Bildschirm erscheinen. */
test('M-A04: 25 Klimmzüge sind ein Ergebnis und keine 1RM-Schätzung', async ({ page }) => {
  test.fail(true, 'Mangel M-A04: jede Wiederholungszahl über 10 gilt als geschätztes 1RM (dataQuality.ts)')
  await openGuest(page)
  await page.goto('/tests/pull_up_max_reps', { waitUntil: 'domcontentloaded' })
  const form = page.locator('#ergebnis-erfassen')
  await form.locator('input:not([type="date"]):not([type="checkbox"])').first().fill('25')
  await page.getByRole('button', { name: /speichern/i }).last().click()
  await expect(page).toHaveURL(/\/ergebnis\//)
  await expect(page.getByRole('main')).toContainText('25')
  expect((await page.getByRole('main').innerText()).match(/.*(Datenqualität|1RM|1-RM|geschätzt).*/gi) ?? []).not.toContainEqual(expect.stringMatching(/1RM|geschätzt/i))
})

for (const [name, km] of [
  ['zwei von drei Werten mit drei Nachkommastellen', ['10,02', '5,125', '0,850']],
  ['ein Wert von fünf mit drei Nachkommastellen', ['10,02', '8,41', '5,125', '6,30', '7,77']],
] as const) {
  test(`M-D02: deutscher Export mit Dezimalkomma, ${name}`, async ({ page }) => {
    test.fail(true, 'Mangel M-D02: Komma mit genau drei Ziffern dahinter gilt immer als Tausendertrennung (activityImport.ts readNumber)')
    await openDemo(page)
    await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
    const zeilen = km.map((d, i) => `2026-12-0${i + 1} 08:00:00;Laufen;L${i};${d};00:40:00;150`)
    const csv = ['Datum;Aktivitätstyp;Titel;Distanz;Zeit;Durchschnittliche Herzfrequenz', ...zeilen].join('\n')
    await page.getByTestId('runs-file').setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf-8') })
    await page.getByTestId('runs-apply').click()
    await expect(page.getByTestId('runs-added')).toBeVisible()
    const meter = () =>
      page.evaluate(() =>
        (JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}').athletes as { activities: { distanceM: number }[] }[]).flatMap((a) => a.activities.map((x) => x.distanceM)),
      )
    await expect.poll(async () => (await meter()).length).toBe(km.length)
    expect(await meter()).toEqual(km.map((d) => Math.round(Number(d.replace(',', '.')) * 1000)))
  })
}
