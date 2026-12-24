import { expect, test, type Page } from '@playwright/test'
import { ageAt } from '../src/domain/age'
import { cohortContribution, type CohortSource } from '../src/domain/communityCohort'
import { formatNumber } from '../src/lib/format'
import { vo2maxFromBeepTest } from '../src/lib/metrics/endurance'
import { openGuest } from './helpers'

/**
 * Alter am Messdatum (AP-04): nachgetragene und korrigierte Geburtsangaben
 * wirken in der Anzeige, Gespeichertes bleibt stehen. Fiktive Daten.
 */

test.describe('Fachregel', () => {
  const base: CohortSource = {
    testSlug: 'cooper_12min',
    performedAt: '2026-05-01T12:00:00.000Z',
    values: { distanceM: 2650 },
    metrics: {},
    bodyWeightKg: null,
    ageYears: 30,
    sex: 'female',
    protocol: { version: '1.0', method: 'hand_stopwatch', tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
  }

  test('die Vergleichsgruppe nimmt nach einer Korrektur das Alter am Messdatum', () => {
    const out = cohortContribution(base, 'distanceM', true, '2008-11-01')
    expect(out).toEqual({ ok: false, reason: 'minor' })
  })

  test('eine nachgetragene Geburtsangabe genügt für die Vergleichsgruppe', () => {
    const out = cohortContribution({ ...base, ageYears: null }, 'distanceM', true, '1990-01-01')
    expect(out.ok && out.record.ageBand).toBe('30s')
  })

  test('die Tagesgrenze hängt nicht an der Zeitzone des Lesenden (Berlin/Auckland)', () => {
    // So speichert die App: 12 Uhr Ortszeit des gewählten Tags.
    const before = process.env.TZ
    const noon = (zone: string, day: string) => {
      process.env.TZ = zone
      return new Date(`${day}T12:00:00`).toISOString()
    }
    try {
      for (const recorded of ['Europe/Berlin', 'Pacific/Auckland', 'America/Los_Angeles', 'Pacific/Honolulu']) {
        const eve = noon(recorded, '2026-03-10')
        const birthday = noon(recorded, '2026-03-11')
        for (const reading of ['Europe/Berlin', 'Pacific/Auckland', 'America/Los_Angeles']) {
          process.env.TZ = reading
          expect(ageAt('2008-03-11', eve), `${recorded} → ${reading}, Vortag`).toBe(17)
          expect(ageAt('2008-03-11', birthday), `${recorded} → ${reading}, Geburtstag`).toBe(18)
        }
      }
    } finally {
      if (before == null) delete process.env.TZ
      else process.env.TZ = before
    }
  })
})

test.describe('Anzeige', () => {
  const measured = '2026-03-01'

  async function seed(page: Page, birthDate: string, ageYears: number | null) {
    await openGuest(page)
    const metrics: Record<string, number> = { level: 8 }
    if (ageYears != null) metrics.vo2max_ml_kg_min = Math.round(vo2maxFromBeepTest(8, ageYears)! * 1000) / 1000
    await page.evaluate(({ birthDate, ageYears, metrics, measured }) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}')
      data.athletes[0].profile.birthDate = birthDate
      data.athletes[0].profile.sex = 'male'
      data.athletes[0].results = [{
        id: 'alt', testSlug: 'beep_test_20m', performedAt: `${measured}T11:00:00.000Z`, values: { level: 8 },
        metrics, score: 8, ageYears, sex: 'male', createdAt: `${measured}T11:00:00.000Z`,
      }]
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    }, { birthDate, ageYears, metrics, measured })
    await page.goto('/ergebnis/alt', { waitUntil: 'domcontentloaded' })
    return metrics
  }

  const stored = (page: Page) =>
    page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}').athletes[0].results[0])
  /** Mit Einheit, wie sie am Ergebnis steht. */
  const number = (age: number) => `${formatNumber(vo2maxFromBeepTest(8, age)!, 'de', 2)} ml/kg/min`

  test('nachgetragen: VO2max erscheint mit dem Alter am Messdatum, das Alt-Ergebnis bleibt', async ({ page }) => {
    await seed(page, '2012-01-01', null)
    await expect(page.locator('dd', { hasText: number(14) })).toBeVisible()
    await expect(page.getByTestId('age-recalculated')).toContainText('14 Jahre')
    const after = await stored(page)
    expect(after.ageYears).toBeNull()
    expect(after.metrics).toEqual({ level: 8 })
  })

  test('korrigiert: neuer Wert angezeigt, gespeicherter genannt und unverändert', async ({ page }) => {
    const before = await seed(page, '2010-01-01', 14)
    await expect(page.getByText(number(16), { exact: true })).toBeVisible()
    await expect(page.getByTestId('age-recalculated')).toContainText(formatNumber(vo2maxFromBeepTest(8, 14)!, 'de', 2))
    const after = await stored(page)
    expect(after.ageYears).toBe(14)
    expect(after.metrics).toEqual(before)
  })

  test('unverändert: kein Hinweis', async ({ page }) => {
    await seed(page, '2012-01-01', 14)
    await expect(page.locator('dd', { hasText: number(14) })).toBeVisible()
    await expect(page.getByTestId('age-recalculated')).toHaveCount(0)
  })
})
