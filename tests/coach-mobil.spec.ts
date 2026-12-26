import { expect, test, type Locator, type Page } from '@playwright/test'
import { emptyData } from '../src/lib/store/schema'
import { axisCoverage } from '../src/domain/performanceScore'
import { directedPercent, directionOf } from '../src/domain/change'
import { openDemo } from './helpers'
import { messung, openStore, trainerDemo } from './trainerDemo'

/** Befunde aus docs/sprint/AUDIT-PRODUKT.md: Trainer am Telefon, 320 px, Richtung je Kennzahl. */

const trainerOhneAthleten = () => {
  const s = emptyData()
  s.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  s.role = 'coach'
  return s
}

async function mindestens44(ziel: Locator) {
  await ziel.scrollIntoViewIfNeeded()
  const box = (await ziel.boundingBox())!
  expect(Math.round(box.width)).toBeGreaterThanOrEqual(44)
  expect(Math.round(box.height)).toBeGreaterThanOrEqual(44)
}

const ungekuerzt = (l: Locator) => l.evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))

test.describe('Fachlogik', () => {
  test('Richtung: bei «weniger ist besser» zählt ein gesunkener Wert als Plus', () => {
    expect(directionOf('special_judo_fitness_test')).toBe('lower_is_better')
    expect(directedPercent('sprint_10m', 2, 1.6)).toBeCloseTo(20)
    // Ein zusammengesetzter Index hat keinen Nullpunkt, der «nichts» heisst: nur die Differenz.
    expect(directedPercent('special_judo_fitness_test', 15, 12)).toBeNull()
    expect(directedPercent('grip_strength', 50, 55)).toBeCloseTo(10)
    expect(directedPercent('grip_strength', 0, 55)).toBeNull()
  })

  test('gemessen ohne Wert auf der Skala zählt nicht als belegt', () => {
    const axis = (score: number | null, hasData: boolean) => ({ score, hasData }) as never
    expect(axisCoverage([axis(60, true), axis(null, true), axis(null, false)])).toEqual({ rated: 1, measuredUnrated: 1 })
  })
})

test.describe('Trainer bei 320 px', () => {
  test.use({ viewport: { width: 320, height: 700 } })

  for (const [wo, route] of [['Trainerbereich', '/trainer'], ['Heute', '/']] as const) {
    test(`ohne Athleten: ${wo} hat «Athlet hinzufügen», ein Tipp führt ins neue Profil`, async ({ page }) => {
      await openStore(page, trainerOhneAthleten())
      await page.goto(route, { waitUntil: 'domcontentloaded' })
      const knopf = page.getByTestId('coach-add-athlete')
      await mindestens44(knopf)
      await knopf.click()
      await expect(page).toHaveURL(/\/profil$/)
      await page.getByLabel('Vorname').fill('Nia')
      await page.goto('/trainer', { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('rowheader').getByRole('button', { name: 'Nia' })).toBeVisible()
    })
  }

  test('mit Athleten: Knopf sichtbar, Tipp auf den Namen öffnet das Profil', async ({ page }) => {
    await openStore(page, trainerDemo())
    await page.goto('/trainer', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('coach-add-athlete')).toBeInViewport()
    const name = page.getByRole('button', { name: 'Mira Kaya', exact: true })
    await mindestens44(name)
    await name.click()
    await expect(page).toHaveURL(/\/profil$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mira')
  })

  test('Leiste beschriftet; Archivieren, Löschen und Namensfeld gross genug', async ({ page }) => {
    await openStore(page, trainerDemo())
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    for (const key of ['coachToday', 'coachAthletes', 'coachTest', 'coachTeam', 'dockProfile']) {
      const text = page.getByTestId(`dock-${key}`).locator('span').last()
      await expect(text).not.toHaveClass(/sr-only/)
      await expect(text).not.toBeEmpty()
    }
    const loeschen = page.getByRole('button', { name: 'Athlet löschen' }).first()
    const archivieren = page.getByRole('button', { name: 'Archivieren' }).first()
    await mindestens44(archivieren)
    await mindestens44(loeschen)
    const [a, l] = [(await archivieren.boundingBox())!, (await loeschen.boundingBox())!]
    expect(l.x - (a.x + a.width)).toBeGreaterThanOrEqual(12)
    const feld = (await page.getByLabel('Name von Mira Kaya').boundingBox())!
    expect(feld.width).toBeGreaterThanOrEqual(150)
    await mindestens44(page.getByRole('button', { name: 'Wechseln', exact: true }).first())
  })
})

/** SJFT zweimal: der Index sinkt, also besser gerichtet. */
async function sjft(page: Page) {
  const s = emptyData()
  s.athletes[0].profile = { ...s.athletes[0].profile, onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1998-05-01', disciplineId: 'judo', sportCategoryId: 'combat' }
  const wert = (hrEnd: number) => ({ throwsA: 6, throwsB: 10, throwsC: 9, hrEnd, hrAfter1min: 150 })
  s.athletes[0].results = [messung('special_judo_fitness_test', wert(190), 40, 'sjft-1'), messung('special_judo_fitness_test', wert(160), 10, 'sjft-2')]
  await openStore(page, s)
}

test('SJFT: Übersicht und Verlauf zeigen dasselbe Vorzeichen und nennen die Richtung, auch bei 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await sjft(page)
  // Der Index hat keine Prozentskala: Es steht der gemessene Unterschied da, und nur, was besser ist.
  const richtung = 'Weniger ist besser'
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const zeile = page.getByTestId('change-special_judo_fitness_test')
  // Betrag und Richtung stehen aufgeklappt (Designprüfung 001: zwei Zeilen je Ergebnis).
  await zeile.getByRole('button').click()
  await expect(zeile).toContainText(/−1,2\sIndex/)
  await expect(zeile).toContainText('Weniger ist besser')
  await expect(zeile).not.toContainText('Plus =')
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  const verlauf = page.getByTestId('history-trend')
  await expect(verlauf).toContainText(/−1,2\sIndex/)
  await expect(verlauf).not.toContainText('%')
  await expect(verlauf).toContainText('Erste gegen letzte Messung')
  await expect(verlauf.getByTestId('direction-special_judo_fitness_test')).toHaveText(richtung)
  // Der Testname bricht wortweise um, nicht Buchstabe für Buchstabe.
  expect((await verlauf.getByRole('heading').first().boundingBox())!.width).toBeGreaterThan(150)
})

test.describe('320 px', () => {
  test.use({ viewport: { width: 320, height: 700 } })

  test('Testkatalog: «Was ich habe» bricht nicht buchstabenweise um', async ({ page }) => {
    await openDemo(page)
    await page.goto('/tests', { waitUntil: 'domcontentloaded' })
    // Die Ausrüstung liegt seit der Filterzeile im Blatt.
    await page.getByTestId('catalog-filter-open').click()
    const titel = page.getByRole('heading', { name: 'Was ich habe' })
    await titel.scrollIntoViewIfNeeded()
    const box = (await titel.boundingBox())!
    expect(box.width).toBeGreaterThan(90)
    expect(box.height).toBeLessThan(60)
  })
})

for (const breite of [320, 390, 1280]) {
  test(`Leistungsprofil ${breite} px: Achsennamen ungekürzt, kein leeres Netz neben «belegt»`, async ({ page }) => {
    await page.setViewportSize({ width: breite, height: 800 })
    const s = emptyData()
    s.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
    s.athletes[0].profile.disciplineId = 'judo'
    // Ohne Geschlecht und Geburtsdatum greift keine Referenz: gemessen, aber nicht belegt.
    s.athletes[0].results = [messung('countermovement_jump', { jumpHeightCm: 40 }, 10, 'cmj-1')].map((r) => ({ ...r, sex: null, ageYears: null }))
    await openStore(page, s)
    await page.goto('/analyse', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('radar-none').first()).toBeVisible()
    await expect(page.getByRole('img', { name: /Leistungsprofil —/ })).toHaveCount(0)
    await expect(page.getByText(/^0 von \d Achsen belegt · Gemessen, aber ohne Einstufung: \d$/).first()).toBeVisible()
    await expect(page.getByText(/Perzentil gegenüber der genannten/)).toHaveCount(0)
    const namen = page.locator('ul.grid > li > span:first-child')
    expect(await namen.count()).toBeGreaterThan(3)
    expect(await ungekuerzt(namen)).toEqual([])
  })
}
