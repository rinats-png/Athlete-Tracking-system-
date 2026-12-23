import { expect, test, type Page } from '@playwright/test'
import { REFERENCES } from '../src/data/references'
import { ageAt } from '../src/domain/age'
import { ratingContextOf, selectForResult } from '../src/domain/referenceSelection'
import { matchingReferences, possibleReferences } from '../src/features/tests/preparation'
import { resultsToCsv } from '../src/lib/export/csv'
import { formatNumber, ageFromBirthDate } from '../src/lib/format'
import { vo2maxFromBeepTest } from '../src/lib/metrics/endurance'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'
import { revisedVersionOf } from '../src/domain/protocolRevision'

/** Das Alter einer Messung ist das Alter am Messdatum — auf jeder Oberfläche. Fiktive Daten. */

/** Tag relativ zu heute, um Monate verschoben (Ortszeit, `YYYY-MM-DD`). */
function monthsAgo(months: number): string {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - months)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

test.describe('Fachregel', () => {
  test('ein reiner Tag wird nicht über die Zeitzone verschoben', () => {
    const before = process.env.TZ
    try {
      for (const zone of ['America/Los_Angeles', 'Europe/Berlin', 'Pacific/Kiritimati']) {
        process.env.TZ = zone
        const eve = new Date('2026-03-10T12:00:00')
        expect(ageFromBirthDate('2008-03-11', eve), zone).toBe(17)
        expect(ageAt('2008-03-11', '2026-03-10'), zone).toBe(17)
        expect(ageAt('2008-03-11', '2026-03-11'), zone).toBe(18)
      }
    } finally {
      if (before == null) delete process.env.TZ
      else process.env.TZ = before
    }
  })

  test('unmögliche Angaben geben kein Alter', () => {
    for (const bad of ['', '2007-02-29', '2008-13-01']) expect(ageFromBirthDate(bad)).toBeNull()
    expect(ageAt('2030-01-01', '2026-05-01')).toBeNull()
    expect(ageAt('2008-01-01', '')).toBeNull()
  })

  test('Vorschaltblock und Ergebnis passen dieselben Gruppen', () => {
    // Griffkraft sitzend: Mit 25 Jahren beginnt die erste Gruppe, deren Personenzahl belegt ist.
    const person = { sex: 'male' as const, birthDate: '1996-05-02', disciplineIds: ['judo'] }
    for (const day of ['2026-05-01', '2026-05-02']) {
      const announced = new Set([...matchingReferences(REFERENCES, person, day), ...possibleReferences(REFERENCES, person, day)])
      const result = {
        id: 'r', testSlug: 'grip_strength', performedAt: `${day}T12:00:00.000Z`, values: { gripKg: 45, gripLeftKg: 44, posture: 1 },
        metrics: { gripKg: 45, grip_mean_kg: 44.5 }, score: 45,
        protocol: { version: revisedVersionOf('grip_strength') }, ageYears: null, sex: 'male',
      } as unknown as StoredResult
      const selected = selectForResult(result, person).all
      expect(selected.length, day).toBeGreaterThan(0)
      for (const candidate of selected) expect(announced.has(candidate.comparison.entry), `${day} ${candidate.ruleId}`).toBe(true)
    }
  })

  test('die CSV nennt das Alter am Messdatum, auch wenn anderes gespeichert ist', () => {
    const data = emptyData().athletes[0]
    data.profile.birthDate = '2008-03-11'
    data.results = [{
      id: 'alt', testSlug: 'cooper_12min', performedAt: '2025-03-10T12:00:00.000Z', values: { distanceM: 2600 },
      metrics: {}, score: 2600, bodyWeightKg: null, ageYears: 30, sex: 'male', assessmentId: null, attempts: [],
      attemptSelection: null, createdAt: '2025-03-10T12:00:00.000Z',
    } as unknown as StoredResult]
    const [head, row] = resultsToCsv(data as never, 'de').split('\r\n')
    expect(row.split(',')[head.split(',').indexOf('age_years')]).toBe('16')
    expect(ratingContextOf(data.profile).birthDate).toBe('2008-03-11')
  })
})

test.describe('Oberflächen', () => {
  // Vor drei Monaten 14, heute 15.
  const birth = monthsAgo(15 * 12 + 1)
  const measured = monthsAgo(3)

  async function seed(page: Page, patch: { assessment?: string } = {}) {
    await openGuest(page)
    await page.evaluate(({ birth, assessment }) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}')
      data.athletes[0].profile.birthDate = birth
      data.athletes[0].profile.sex = 'male'
      if (assessment) {
        data.athletes[0].assessments = [{
          id: 'alt-termin', title: null, batterySlug: null, performedOn: assessment, status: 'completed',
          plannedTestSlugs: [], createdAt: `${assessment}T08:00:00.000Z`,
        }]
      }
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    }, { birth, assessment: patch.assessment })
  }

  test('nachgetragen: Vorschau und gespeichertes Ergebnis rechnen mit dem Alter am Messdatum', async ({ page }) => {
    expect(ageAt(birth, measured)).toBe(14)
    expect(ageFromBirthDate(birth)).toBe(15)
    await seed(page)
    await page.goto('/tests/beep_test_20m', { waitUntil: 'domcontentloaded' })
    await page.locator('#messdatum').fill(measured)
    await page.getByLabel(/^Stufe|^Level/).first().fill('8')
    const then = vo2maxFromBeepTest(8, 14)!
    expect(formatNumber(then, 'de', 2)).not.toBe(formatNumber(vo2maxFromBeepTest(8, 15)!, 'de', 2))
    await expect(page.getByText(`${formatNumber(then, 'de', 2)} ml/kg/min`, { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect(page).toHaveURL(/\/ergebnis\//)
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}').athletes[0].results[0])
    expect(stored.ageYears).toBe(14)
    expect(stored.metrics.vo2max_ml_kg_min).toBeCloseTo(then, 2)
  })

  test('der Bericht eines früheren Termins nennt das damalige Alter', async ({ page }) => {
    await seed(page, { assessment: measured })
    await page.goto('/bericht/alt-termin', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.report-cover')).toContainText('14 Jahre')
    await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.report-cover')).toContainText('15 Jahre')
  })
})
