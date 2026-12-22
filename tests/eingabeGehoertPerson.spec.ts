import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { screenKeyFor } from '../src/routes/screenKey'

/** Befunde der Abnahme vom 22.12.2026: TE-1 (Einstieg erneut durchlaufen), TE-2 (Labor- und Medikamentenformular) und TE-3 (Peak Week beim Personenwechsel). Fiktive Daten. */

const bestand = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))

async function zweiPersonen(page: Page) {
  await openGuest(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.role = 'coach'
    store.athletes[0].name = 'Erste Person'
    store.athletes[0].profile.birthDate = '1996-01-15'
    store.athletes.push({ ...structuredClone(store.athletes[0]), id: 'zweite', name: 'Zweite Person', results: [], biometrics: [] })
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
}

test('TE-3: ein begonnener Wettkampf landet nach dem Personenwechsel nicht bei der anderen Person', async ({ page }) => {
  await zweiPersonen(page)
  await page.goto('/peakweek', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Neuer Wettkampf' }).click()
  await page.getByLabel('Name').fill('Herbstpokal')
  await page.getByRole('button', { name: /Erste Person/ }).first().click()
  await page.getByRole('option', { name: /Zweite Person/ }).click()
  await expect(page.getByRole('button', { name: /Zweite Person/ }).first()).toBeVisible()
  await expect(page.getByLabel('Name')).toHaveCount(0)
  for (const a of (await bestand(page)).athletes) expect(a.peakWeeks ?? []).toEqual([])
})

const HEUTE = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10)

async function nochmalBisNachPerson(page: Page, gewicht?: string) {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Einstieg erneut durchlaufen' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  if (gewicht) await page.getByLabel(/Körpergewicht/).fill(gewicht)
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByText('Schritt 3 von 6')).toBeVisible()
}

async function mitMessungen(page: Page, messungen: { measuredOn: string; bodyWeightKg: number; bodyFatPercent: number | null; restingHr: number | null }[]) {
  await openGuest(page)
  await page.evaluate((m) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = store.athletes[0]
    a.profile = { ...a.profile, sex: 'male', birthDate: '1996-01-15' }
    a.biometrics = m.map((x, i) => ({ ...x, id: `b${i}`, createdAt: `${x.measuredOn}T06:00:00.000Z` }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, messungen)
}
const messungen = async (page: Page) =>
  (await bestand(page)).athletes[0].biometrics.map((b: Record<string, unknown>) => [b.measuredOn, b.bodyWeightKg, b.bodyFatPercent, b.restingHr])

test('TE-1: Einstieg ohne Änderung erneut durchlaufen lässt alle Messwerte stehen und erfindet keine neue', async ({ page }) => {
  await mitMessungen(page, [{ measuredOn: HEUTE(), bodyWeightKg: 80, bodyFatPercent: 15, restingHr: 52 }])
  await nochmalBisNachPerson(page)
  expect(await messungen(page)).toEqual([[HEUTE(), 80, 15, 52]])

  await mitMessungen(page, [{ measuredOn: '2026-01-05', bodyWeightKg: 78, bodyFatPercent: 14, restingHr: 50 }])
  await nochmalBisNachPerson(page)
  expect(await messungen(page)).toEqual([['2026-01-05', 78, 14, 50]])
})

test('TE-1: ein neu eingetragenes Gewicht zählt für heute und behält Körperfett und Ruhepuls von heute', async ({ page }) => {
  await mitMessungen(page, [{ measuredOn: HEUTE(), bodyWeightKg: 80, bodyFatPercent: 15, restingHr: 52 }])
  await nochmalBisNachPerson(page, '81')
  expect(await messungen(page)).toEqual([[HEUTE(), 81, 15, 52]])
})

test('TE-2: Labor- und Medikamentenformular behalten Getipptes bei Änderungen im Bestand, nicht aber beim Personenwechsel', async ({ page }) => {
  await zweiPersonen(page)
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  for (const c of ['lab', 'meds', 'cycle']) await page.getByTestId(`consent-${c}`).getByRole('button', { name: 'Einwilligen' }).click()
  await page.getByTestId('lab-panel').getByRole('button', { name: 'Befund eintragen' }).click()
  await page.getByTestId('meds-panel').getByRole('button').first().click()
  const wert = page.getByTestId('lab-form').getByLabel('Wert', { exact: true })
  const name = page.getByTestId('med-form').getByLabel('Name')
  await wert.fill('48')
  await name.fill('Eisen')
  await page.getByTestId('cycle-panel').getByRole('group').first().getByRole('button').first().click()
  await expect.poll(async () => (await bestand(page)).athletes[0].health.cycle.length).toBe(1)
  await expect(wert).toHaveValue('48')
  await expect(name).toHaveValue('Eisen')

  await page.getByRole('button', { name: /Erste Person/ }).first().click()
  await page.getByRole('option', { name: /Zweite Person/ }).click()
  await expect(page.getByRole('button', { name: /Zweite Person/ }).first()).toBeVisible()
  for (const c of ['lab', 'meds']) await page.getByTestId(`consent-${c}`).getByRole('button', { name: 'Einwilligen' }).click()
  // Offene Formulare dürfen leer dastehen, nur nicht mit Angaben der ersten Person.
  for (const feld of [wert, name]) if (await feld.count()) await expect(feld).toHaveValue('')
})

test('Welcher Bildschirm beim Personenwechsel neu beginnt', () => {
  for (const pfad of ['/tests/strength_5rm', '/tagebuch', '/hrv-messung', '/plan/hantelweg', '/profil/pruefmodus', '/trainerin']) expect(screenKeyFor(pfad, 'coach', 'a'), pfad).toBe('a')
  // Mehrere Personen zugleich oder Auswahl der Person: Getipptes bleibt stehen.
  for (const pfad of ['/', '/trainer', '/trainer/gruppentest?test=grip_strength', '/trainer/testtag/7', '/profil', '/profil/import']) expect(screenKeyFor(pfad, 'coach', 'a'), pfad).toBe('mehrere')
  expect(screenKeyFor('/', 'solo', 'a')).toBe('a')
})

test('Gruppentest: getippte Werte bleiben beim Personenwechsel in der Kopfzeile stehen', async ({ page }) => {
  await zweiPersonen(page)
  await page.goto('/trainer/gruppentest?test=grip_strength', { waitUntil: 'domcontentloaded' })
  const feld = page.locator('main').getByRole('spinbutton').first()
  await feld.fill('42')
  await page.locator('header button[aria-haspopup=listbox]').click()
  await page.getByRole('option', { name: /Zweite Person/ }).click()
  await expect(page.locator('header button[aria-haspopup=listbox]')).toContainText('Zweite')
  await expect(feld).toHaveValue('42')
})
