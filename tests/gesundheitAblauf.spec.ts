import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { labMarkerByKey } from '../src/data/labMarkers'

/**
 * Gesundheitsschicht über die Oberfläche (R11.0): je Kategorie ein Eintrag,
 * der im Verlauf wiederkommt (G02), Peak Week über mehrere Tage (G06) und die
 * Energieverfügbarkeit aus Eingaben, die man tatsächlich machen kann (G07).
 */

async function asElite(page: Page) {
  await openGuest(page)
  await page.evaluate(() => {
    localStorage.setItem('kydon.billing.mode', 'on')
    localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: [{ product: 'athlete_elite', status: 'active', currentPeriodEnd: null }], coachGrant: false, checkedAt: null }))
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.athletes[0].profile.birthDate = '1996-01-15'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
}

const DAY = 86_400_000
const iso = (offset: number) => new Date(Date.now() + offset * DAY).toISOString().slice(0, 10)
const dateDe = (day: string) => new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`))

test.describe('Gesundheitskategorien im Verlauf (G02)', () => {
  test('Laborwerte: zwei Befunde ergeben einen Verlauf mit dem neuesten Wert vorn und dem Referenzbereich des Labors', async ({ page }) => {
    await asElite(page)
    await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
    const unit = labMarkerByKey('ferritin')!.unit

    for (const [day, value] of [[iso(-40), '48'], [iso(-5), '62']]) {
      await page.getByRole('button', { name: 'Befund eintragen' }).click()
      const form = page.getByTestId('lab-form')
      await form.getByLabel('Abnahmetag').fill(day)
      await form.getByLabel('Welcher Wert').selectOption('ferritin')
      await form.getByLabel('Wert', { exact: true }).fill(value)
      await form.getByLabel('Referenz von').fill('30')
      await form.getByLabel('Referenz bis').fill('400')
      await form.getByLabel('Labor', { exact: true }).fill('Praxislabor')
      await form.getByRole('button', { name: 'Speichern' }).click()
    }
    const row = page.getByTestId('lab-ferritin')
    await expect(row).toContainText('Ferritin')
    // Angezeigt mit zwei Nachkommastellen, wie überall im Laborteil.
    await expect(row).toContainText(`62,00 ${unit}`)
    await expect(row).toContainText(dateDe(iso(-5)))
    await expect(row).toContainText('Referenz 30,00–400,00 (Praxislabor)')
    await expect(row).toContainText('2 Messungen')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('lab-ferritin')).toContainText('2 Messungen')
  })

  test('Laborbefund: nach der Zyklusphase fragt die App erst mit der Einwilligung für den Zyklus', async ({ page }) => {
    await asElite(page)
    await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
    const form = page.getByTestId('lab-form')
    const enter = async (value: string, phase?: string) => {
      await page.getByRole('button', { name: 'Befund eintragen' }).click()
      await form.getByLabel('Wert', { exact: true }).fill(value)
      const ask = form.getByRole('group', { name: 'Zyklusphase' })
      if (phase) await ask.getByRole('button').first().click()
      else await expect(ask).toHaveCount(0)
      await form.getByRole('button', { name: 'Speichern' }).click()
    }
    const phases = () => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].health.labs.map((l: { value: number; cyclePhase: string | null }) => [l.value, l.cyclePhase != null]))
    await enter('48')
    await page.getByTestId('consent-cycle').getByRole('button', { name: 'Einwilligen' }).click()
    await enter('50', 'erste')
    await expect.poll(phases).toEqual([[48, false], [50, true]])
    // Widerrufen: neu gefragt wird nicht, und die gespeicherte Angabe am Befund bleibt.
    await page.getByTestId('consent-cycle').getByRole('button', { name: 'Widerrufen' }).click()
    await page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
    await enter('52')
    await expect.poll(phases).toEqual([[48, false], [50, true], [52, false]])
  })

  test('Symptome, Zyklus und Medikation: je ein Eintrag, nach dem Neuladen unverändert', async ({ page }) => {
    await asElite(page)
    await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
    for (const c of ['symptoms', 'cycle', 'meds']) await page.getByTestId(`consent-${c}`).getByRole('button', { name: 'Einwilligen' }).click()

    // Symptome: Kopfschmerz 2 heute — ein Punkt, die übrigen Tage bleiben Striche.
    await page.getByRole('button', { name: 'Tag eintragen' }).click()
    await page.getByRole('group', { name: 'Kopfschmerz' }).getByRole('button', { name: '2', exact: true }).click()
    await page.getByTestId('symptom-form').getByRole('button', { name: 'Speichern' }).click()
    const headache = page.getByTestId('symptom-headache')
    await expect(headache).toContainText('Kopfschmerz')
    await expect(headache.locator('circle')).toHaveCount(1)
    await expect(page.getByTestId('symptom-nausea')).toHaveCount(0)

    // Zyklus: Phase und Blutung als Selbstangabe.
    const cycle = page.getByTestId('cycle-panel')
    await cycle.getByRole('button', { name: 'Lutealphase' }).click()
    await cycle.getByRole('radio', { name: 'Blutung: 1' }).click()
    await expect(cycle).toContainText(`${dateDe(iso(0))} · Lutealphase · Blutung 1`)

    // Medikation: ein laufendes Supplement und ein beendetes Medikament.
    const meds = page.getByTestId('meds-panel')
    await meds.getByRole('button', { name: 'Eintrag' }).click()
    await page.getByTestId('med-form').getByLabel('Name').fill('Eisen')
    await page.getByTestId('med-form').getByLabel('Dosis').fill('1 × 50 mg')
    await page.getByTestId('med-form').getByRole('button', { name: 'Speichern' }).click()
    await meds.getByRole('button', { name: 'Eintrag' }).click()
    const form = page.getByTestId('med-form')
    await form.getByRole('button', { name: 'Medikament' }).click()
    await form.getByLabel('Name').fill('Ibuprofen')
    await form.getByLabel('Von').fill(iso(-20))
    await form.getByLabel('Bis').fill(iso(-17))
    await form.getByRole('button', { name: 'Speichern' }).click()
    await expect(meds).toContainText('Ibuprofen')
    const text = await meds.innerText()
    const aktuell = text.indexOf('Aktuell')
    const beendet = text.indexOf('Beendet')
    expect(aktuell).toBeGreaterThanOrEqual(0)
    expect(beendet).toBeGreaterThan(aktuell)
    expect(text.slice(aktuell, beendet)).toContain('Eisen')
    expect(text.slice(aktuell, beendet)).toContain('1 × 50 mg')
    expect(text.slice(aktuell, beendet)).toContain(`Supplement · ${dateDe(iso(0))} – laufend`)
    expect(text.slice(beendet)).toContain('Ibuprofen')
    expect(text.slice(beendet)).toContain(`Medikament · ${dateDe(iso(-20))} – ${dateDe(iso(-17))}`)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('symptom-headache').locator('circle')).toHaveCount(1)
    await expect(page.getByTestId('cycle-panel')).toContainText('Lutealphase · Blutung 1')
    await expect(page.getByTestId('meds-panel')).toContainText('Ibuprofen')
    await expect(page.getByTestId('meds-panel')).toContainText('Eisen')
  })
})

test.describe('Peak Week über mehrere Tage (G06)', () => {
  test('drei Tage: erstes und letztes Gewicht, Differenz, gewogene Tage; ein Tag ohne Gewicht zählt nicht als gewogen', async ({ page }) => {
    await asElite(page)
    await page.goto('/peakweek', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Neuer Wettkampf' }).click()
    await page.getByTestId('peak-form').getByLabel('Name').fill('Landespokal')
    await page.getByTestId('peak-form').getByLabel('Wettkampftag').fill(iso(5))
    await page.getByTestId('peak-form').getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByTestId('peak-summary')).toContainText('Landespokal')

    const days: [string, string, string][] = [[iso(-2), '83.1', 'Peak Week'], [iso(-1), '', 'Peak Week'], [iso(0), '81.6', 'Show Day']]
    for (const [day, weight, stage] of days) {
      await page.getByRole('button', { name: 'Tag eintragen' }).click()
      const form = page.getByTestId('peak-day-form')
      await form.getByLabel('Tag', { exact: true }).fill(day)
      if (weight) await form.getByLabel('Gewicht morgens (kg)').fill(weight)
      await form.getByRole('button', { name: stage, exact: true }).click()
      if (day === iso(0)) await form.getByRole('radio', { name: 'Verdauungskomfort: 2' }).click()
      await form.getByRole('button', { name: 'Speichern' }).click()
    }

    const summary = page.getByTestId('peak-summary')
    await expect(summary).toContainText('83,1 kg')
    await expect(summary).toContainText('81,6 kg')
    // 81,6 − 83,1 = −1,5 kg, beschrieben, nicht bewertet.
    await expect(summary).toContainText('-1,5 kg')
    await expect(summary).toContainText('von 3 Tagen')
    await expect(page.getByTestId(`peak-day-${iso(0)}`)).toContainText('Show Day')
    await expect(page.getByTestId(`peak-day-${iso(0)}`)).toContainText('Verdauung 2')
    await expect(page.getByTestId(`peak-day-${iso(-1)}`)).not.toContainText('kg')

    // Liste: Wettkampf in fünf Tagen, drei Tage erfasst.
    const list = page.locator('[data-testid^="peak-"]').filter({ hasText: 'Landespokal' }).first()
    await expect(list).toContainText('in 5 Tagen')
    await expect(list).toContainText('3 Tage erfasst')

    const text = await page.locator('main').innerText()
    for (const wort of ['Wasser:', 'Natrium:', 'Kohlenhydrate:', 'trinke', 'empfohlen', 'solltest', 'zu viel', 'zu wenig']) {
      expect(text, `«${wort}» wäre eine Vorgabe`).not.toContain(wort)
    }
  })
})

test.describe('Energieverfügbarkeit aus echten Eingaben (G07)', () => {
  test('Körperfett im Profil, Mahlzeit in der Ernährung, Trainingsumsatz als Selbstauskunft: die Zahl stimmt', async ({ page }) => {
    await asElite(page)

    // Ohne Körperfett: keine fettfreie Masse, keine Zahl.
    await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
    const panel = page.getByTestId('energy-panel')
    await expect(panel).toContainText('Ohne Körperfettmessung nicht bekannt')
    await expect(panel).toContainText('Es fehlt Zufuhr, fettfreie Masse oder der Trainingsumsatz.')

    // 80 kg bei 15 % Körperfett → 12 kg Fett, 68,0 kg fettfreie Masse.
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Körpergewicht', { exact: true }).fill('80')
    await page.getByLabel('Körperfett', { exact: true }).fill('15')
    await page.getByRole('button', { name: 'Gewicht speichern' }).click()
    await expect(page.getByText('80 kg · 15,0 %')).toBeVisible()

    // 500 g Haferflocken (zart, 372 kcal/100 g) = 1860 kcal an einem Tag.
    await page.goto('/ernaehrung', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Mahlzeit eintragen' }).click()
    await page.getByRole('button', { name: '+ Frühstück' }).click()
    await page.getByLabel('Lebensmittel suchen').fill('hafer')
    await page.getByRole('option', { name: /Haferflocken \(zart\)/ }).click()
    await page.getByLabel('Gramm', { exact: true }).fill('500')
    await page.getByRole('button', { name: 'Übernehmen' }).click()
    await expect(page.getByTestId('meal-breakfast')).toContainText('500 g · 1.860 kcal')

    await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
    await expect(panel).toContainText('68,0')
    await expect(panel).toContainText('Aus Gewicht und Körperfettmessung')
    // Noch ohne Trainingsumsatz: keine Zahl, kein Schätzwert.
    await expect(panel).toContainText('Es fehlt Zufuhr, fettfreie Masse oder der Trainingsumsatz.')

    // Nur der laufende Tag: keine Zahl (S-10, der Tag ist noch nicht fertig erfasst).
    await panel.getByLabel('Geschätzter Trainingsumsatz je Tag').fill('300')
    await expect(panel).toContainText('Zu wenig Einträge: 0 von 7 Tagen')
    await expect(panel.locator('.readout').first()).toHaveText(/^—/)

    // Dieselbe Mahlzeit an vier abgeschlossenen Tagen: (1860 − 300) ÷ 68 = 22,9 → «23».
    await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const a = store.athletes[0]
      const p = (n: number) => String(n).padStart(2, '0')
      a.meals = [1, 2, 3, 4].map((o) => {
        const d = new Date(Date.now() - o * 86_400_000)
        return { ...a.meals[0], id: `m-${o}`, day: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
      })
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(panel).toContainText('Ø Zufuhr aus 4 Tagen mit Mahlzeiten')
    await expect(panel.locator('.readout').first()).toHaveText(/^23\s*kcal\/kg FFM$/)
    await expect(panel).toContainText('(Zufuhr − Trainingsumsatz) ÷ fettfreie Masse')
    // Ohne Schwelle und ohne Einteilung.
    for (const wort of ['unter 30', 'zu niedrig', 'Risiko für dich', 'Mangel']) expect(await panel.innerText()).not.toContain(wort)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('energy-panel').locator('.readout').first()).toHaveText(/^23\s*kcal\/kg FFM$/)
  })

  test('ein Körperfettwert ausserhalb 0–70 % lässt sich nicht speichern', async ({ page }) => {
    await asElite(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Körpergewicht', { exact: true }).fill('80')
    await page.getByLabel('Körperfett', { exact: true }).fill('85')
    await expect(page.getByRole('button', { name: 'Gewicht speichern' })).toBeDisabled()
    await page.getByLabel('Körperfett', { exact: true }).fill('14.5')
    await expect(page.getByRole('button', { name: 'Gewicht speichern' })).toBeEnabled()
  })
})
