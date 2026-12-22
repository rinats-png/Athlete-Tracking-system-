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

for (const [name, tage, sichtbar] of [
  ['am 18. Geburtstag', 0, true],
  ['einen Tag vor dem 18. Geburtstag', 1, false],
] as const) {
  test(`C-48/C-76: Umsatz und Gewichtsband ${name} ${sichtbar ? 'sichtbar' : 'gesperrt'}`, async ({ page }) => {
    await openGuest(page)
    await page.evaluate((plus) => {
      const pad = (n: number) => String(n).padStart(2, '0')
      const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      const now = new Date()
      const back = (n: number) => key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n, 12))
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const a = store.athletes[0]
      Object.assign(a.profile, { heightCm: 170, sex: 'male', birthDate: key(new Date(now.getFullYear() - 18, now.getMonth(), now.getDate() + plus, 12)) })
      a.diary = Array.from({ length: 14 }, (_, i) => ({ id: `e${i}`, day: back(i), weightKg: i < 7 ? 60 : 61, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: `${back(i)}T08:00:00.000Z`, updatedAt: `${back(i)}T08:00:00.000Z` }))
      a.nutrition = { pal: 1.55, weightRateBand: { minPctWeek: -0.7, maxPctWeek: -0.3 } }
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    }, tage)
    await page.goto('/ernaehrung', { waitUntil: 'domcontentloaded' })
    const ref = page.getByTestId('nutrition-reference')
    const band = page.getByTestId('weight-band')
    await expect(ref).toBeVisible()
    if (sichtbar) {
      // 10·60 + 6,25·170 − 5·18 + 5 = 1577,5; mal 1,55 = 2445. Gewicht 60 gegen 61 kg = −1,6 %.
      await expect(ref).toContainText(/2[.\s’']?445/)
      await expect(ref.getByRole('radio')).toHaveCount(5)
      await expect(band).toContainText('1,6 %')
      await expect(page.getByTestId('weight-band-position')).toBeVisible()
    } else {
      await expect(page.getByTestId('nutrition-reference-minor')).toBeVisible()
      await expect(ref).not.toContainText(/2[.\s’']?445/)
      await expect(ref.getByRole('radio')).toHaveCount(0)
      await expect(band).not.toContainText('1,6 %')
    }
  })
}

test('C-35: eine über das Formular erfasste HYROX-Simulation zeigt ihre Gesamtzeit', async ({ page }) => {
  await openGuest(page)
  await page.goto('/tests/hyrox_simulation', { waitUntil: 'domcontentloaded' })
  const form = page.locator('#ergebnis-erfassen')
  const min = form.getByPlaceholder('min', { exact: true })
  const sek = form.getByPlaceholder('sek', { exact: true })
  await expect(min).toHaveCount(17) // acht Läufe, acht Stationen, Wechselzeit (freiwillig)
  for (let i = 0; i < 16; i++) {
    await min.nth(i).fill('4')
    await sek.nth(i).fill(i < 8 ? '50' : '10')
  }
  await page.getByRole('button', { name: /speichern/i }).last().click()
  await expect(page).toHaveURL(/\/ergebnis\//)
  await page.goto('/sportanalyse', { waitUntil: 'domcontentloaded' })
  // 8 × 290 s + 8 × 250 s = 4320 s
  await expect(page.getByTestId('hyrox-summary')).toContainText(/1:12:00|72:00/)
})
