import { expect, test, type Page } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { openDemo, openGuest, readDict } from './helpers'
import { availabilitySignals } from '../src/domain/availability'
import { emptyData } from '../src/lib/store/schema'
import type { StoredAssessment, StoredAthlete } from '../src/lib/store/localStore'

/**
 * Keine zusammengefassten Kunstzahlen in der Anzeige (Produktdoktrin §9, §10, §14).
 * Was statt einer Zahl steht, ist abzählbar: benannte Lücken und Anzahlen.
 */

const SPRACHEN = ['de', 'en', 'es', 'fr', 'nl', 'da', 'sv', 'nb']

async function alsTrainer(page: Page) {
  await openDemo(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
}

test.describe('Testabdeckung ohne Prozent', () => {
  test('Kerntests der Sportart als Anzahl, je Achse «x / y», kein Prozent', async ({ page }) => {
    await openDemo(page)
    await page.goto('/analyse', { waitUntil: 'domcontentloaded' })
    const panel = page.getByTestId('coverage-panel')
    await expect(panel).toContainText(/\d+ \/ \d+/)
    await expect(panel).toContainText(/\d+ von \d+ Kerntests der Sportart in den letzten 18 Monaten gemessen/)
    await expect(panel).not.toContainText(/%|Gesamtwert/)
    await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
    const tabelle = page.locator('table').filter({ has: page.getByRole('columnheader', { name: 'Testabdeckung' }) })
    await expect(tabelle).toContainText(/\d+ \/ \d+/)
    await expect(tabelle).not.toContainText('%')
    await expect(page.locator('main')).toContainText(/\d+ von \d+ Kerntests der Sportart in den letzten 18 Monaten gemessen/)
    await expect(page.locator('main')).not.toContainText('Gesamtwert von')
  })
})

test.describe('Bereitschaft ohne Prozent', () => {
  test('Erfassen und Anzeige beim Testtermin zeigen nur die Einzelantworten', async ({ page }) => {
    await openGuest(page)
    await page.goto('/diagnostik/neu', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Diagnostik anlegen' }).click()
    await page.getByRole('button', { name: 'Erfassen' }).click()
    await page.getByLabel('Motivation').fill('9')
    const formular = page.locator('main')
    await expect(formular).toContainText('1 von 6 Fragen beantwortet')
    await expect(formular).not.toContainText(/\d\s*%|Zusammenfassung/)
    await page.getByRole('button', { name: 'Übernehmen' }).click()
    const block = page.getByTestId('readiness-summary')
    await expect(block.locator('[data-part="motivation"]')).toContainText('9/10')
    await expect(block).not.toContainText(/\d\s*%|Zusammenfassung/)
  })

  const termin = (day: string, angaben: Record<string, number>): StoredAssessment =>
    ({
      id: `a-${day}`, title: null, batterySlug: null, performedOn: day, status: 'completed', plannedTestSlugs: [],
      readiness: { sleepMinutes: null, sleepQuality: null, fatigue: null, stress: null, soreness: null, motivation: null, ...angaben, recordedAt: `${day}T08:00:00.000Z` },
      nextAssessmentOn: null, createdAt: `${day}T08:00:00.000Z`, completedAt: `${day}T10:00:00.000Z`,
    }) as StoredAssessment
  const person = (assessments: StoredAssessment[]): StoredAthlete => ({ ...emptyData().athletes[0], id: 'a', name: 'a', assessments })

  test('Verfügbarkeit vergleicht nur Termine mit denselben beantworteten Fragen', () => {
    const gut = (d: string) => termin(d, { motivation: 9, sleepQuality: 9 })
    // Andere Fragen, deutlich tiefer: kein Vergleich mit den Terminen davor.
    const anders = (d: string) => termin(d, { fatigue: 9, stress: 9 })
    const [s] = availabilitySignals([person([gut('2026-01-01'), gut('2026-02-01'), anders('2026-03-01'), anders('2026-04-01')])])
    expect(s.status).toBe('insufficient')
    expect(s.points).toBe(2)
    // Dazwischenliegende andere Termine werden übergangen.
    const tief = (d: string) => termin(d, { motivation: 2, sleepQuality: 2 })
    const [t] = availabilitySignals([person([gut('2026-01-01'), gut('2026-02-01'), gut('2026-03-01'), tief('2026-04-01'), anders('2026-04-15'), tief('2026-05-01')])])
    expect(t.status).toBe('declining')
    expect(t.points).toBe(5)
  })

  test('der Hinweis beim Trainer trägt keine Bereitschaftszahlen', () => {
    for (const sprache of SPRACHEN) expect.soft(readDict(sprache).coachDash.signals.declining, sprache).not.toMatch(/\{\{(latest|baseline|drop)\}\}|%/)
  })
})

test.describe('Trainernachweis ohne Median über Tests', () => {
  test('die Kennzahlen nennen nur Anzahlen', async ({ page }) => {
    await alsTrainer(page)
    await page.goto('/trainer/nachweis', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('proof-stats')).toBeVisible()
    await expect(page.getByTestId('proof-stats')).not.toContainText(/Median|%/)
  })
})

test('der tote Text «Kydon-Index» ist in keiner Sprache mehr', () => {
  for (const sprache of SPRACHEN) expect.soft(readDict(sprache).body?.index, sprache).toBeUndefined()
})

test.describe('Datenlage ohne Mischzahl und ohne Stufe', () => {
  test('Mischzahl und Schwelle stehen nicht mehr im Quelltext', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f))
    const hits = files.filter((f) => /confidenceScore|THIN_DATA_CONFIDENCE|dataConfidence/.test(readFileSync(`src/${f}`, 'utf8')))
    expect(hits).toEqual([])
  })

  test('Analyse, Bericht und Einseiter nennen dieselbe zählbare Zeile', async ({ page }) => {
    await openDemo(page)
    await page.goto('/analyse', { waitUntil: 'domcontentloaded' })
    const line = (await page.getByTestId('basis-line').innerText()).trim()
    expect(line).toMatch(/(\d+ von \d+ Kerntests in den letzten 18 Monaten|\d+ Tests) gemessen\./)
    for (const path of ['/analyse', '/bericht', '/einseiter', '/performance']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('main')).toContainText(line)
      await expect(page.locator('main')).not.toContainText(/Belastbarkeit|\/ 100/)
    }
  })
})

test('ohne Sportart nennt der Trainerhinweis «Tests», nicht «Kerntests»', async ({ page }) => {
  await alsTrainer(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const [a] = d.athletes
    a.profile.disciplineId = null
    a.profile.additionalDisciplineIds = []
    a.results = a.results.slice(0, 1)
    // Eine Messung von heute und kein Termin: sonst steht «überfällig» vor dem Datenhinweis.
    a.assessments = []
    a.results[0].performedAt = a.results[0].createdAt = new Date().toISOString()
    d.athletes = [a]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
  for (const path of ['/trainer', '/']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main').getByText('Tests ohne Wiederholung', { exact: true }).first()).toBeVisible()
    await expect(page.locator('main')).not.toContainText('Kerntests ohne Wiederholung')
  }
})
