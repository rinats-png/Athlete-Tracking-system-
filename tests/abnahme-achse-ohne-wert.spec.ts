import { expect, test, type Page } from '@playwright/test'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'
test.use({ serviceWorkers: 'block' })

/**
 * Unabhängige Abnahme zu K3-1, eigene Gegenbeispiele: Der Test ist gespeichert und trägt einen Wert,
 * nur die Kennzahl der Achse fehlt (Griffkraft ohne Körpergewicht: kein Wert je Kilogramm).
 */
const vor = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()
const griff = (kg: number | null) => ({ id: 'g', testSlug: 'grip_strength', performedAt: vor(5), createdAt: vor(5), values: { gripKg: 45 }, metrics: kg ? { gripKg: 45, grip_relative: 45 / kg } : { gripKg: 45 }, score: 45, bodyWeightKg: kg, ageYears: 30, sex: 'male', assessmentId: null, photo: null, notes: '', attempts: [], attemptSelection: null, protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' } })

async function analyse(page: Page, results: object[]) {
  await resetState(page)
  const d = emptyData()
  Object.assign(d.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1996-01-10', disciplineId: 'judo' })
  d.athletes[0].results = results as never
  await page.evaluate((x) => { localStorage.setItem('kydon.data.v1', JSON.stringify(x)); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', 'de') }, d)
  await page.goto('/analyse')
  await expect(page.locator('main')).toContainText('Noch nicht gemessen')
  return (await page.locator('main').innerText()).split('\n').filter((z) => /(Noch nicht|weil nicht) gemessen[^:]*:/.test(z)).join('\n')
}

test('Griffkraft mit Körpergewicht: Relativkraft und Griffkraft gelten als gemessen, Schnellkraft nicht', async ({ page }) => {
  const zeilen = await analyse(page, [griff(80)])
  expect(zeilen).toContain('Schnellkraft')
  expect(zeilen).not.toMatch(/Relativkraft|Griffkraft/)
})

test('Griffkraft ohne Körpergewicht: die Analyse nennt sie nicht «nicht gemessen»', async ({ page }) => {
  test.fail(true, 'Mangel K3-1 Rest: unvaluedAxis prüft nur den Gesamtwert, nicht die Kennzahl der Achse')
  const zeilen = await analyse(page, [griff(null)])
  expect(zeilen).not.toMatch(/Relativkraft|Griffkraft/)
})
