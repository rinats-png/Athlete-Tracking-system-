import { expect, test, type Page } from '@playwright/test'
import { computeRunMetrics } from '../src/domain/runMetrics'
import type { StoredActivity } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/** Laufform: Der Startwert wirkt nach. Von Tag 28 bis 84 steht «vorläufig» dabei. Fiktive Läufe, einer je Tag. */
const tag = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
const laeufe = (tage: number, letzte7S = 3600) =>
  Array.from({ length: tage }, (_, i) => ({
    id: `l${i}`, source: 'strava', day: tag(i), startedAt: `${tag(i)}T08:00:00Z`, hour: 8, sport: 'run', name: 'Lauf', distanceM: 10_000,
    movingS: i < 7 ? letzte7S : 3600, elapsedS: i < 7 ? letzte7S : 3600, avgHr: 140, maxHr: 180, elevM: 0, gear: null, calories: null, cadence: null,
  })) as unknown as StoredActivity[]

async function mit(page: Page, list: StoredActivity[], sprache = 'de') {
  await openGuest(page)
  await page.evaluate(([a, l]) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes[0].activities = a
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    localStorage.setItem('kydon.locale', l as string)
  }, [list, sprache] as const)
  await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
}

test('Grenzen: 27 Tage keine Form, 28 und 84 vorläufig, 85 nicht mehr', () => {
  const form = (n: number) => computeRunMetrics(laeufe(n), { now: tag(0) })!.form
  expect(form(27)).toBeNull()
  expect(form(28)!.earlyDay).toBe(28)
  expect(form(84)!.earlyDay).toBe(84)
  expect(form(85)!.earlyDay).toBeNull()
  // Anteil des Startwerts an der Fitness, von Hand: (41/42)^n.
  expect((41 / 42) ** 28).toBeCloseTo(0.51, 2)
  expect((41 / 42) ** 84).toBeCloseTo(0.13, 2)
})

test('Anzeige am Tag 84 mit Hinweis, am Tag 85 ohne', async ({ page }) => {
  await mit(page, laeufe(84))
  await expect(page.getByTestId('runs-form')).toContainText('· vorläufig')
  await expect(page.getByTestId('runs-form').getByTestId('form-early')).toContainText('Tag 84; ab Tag 85')
  await mit(page, laeufe(85))
  await expect(page.getByTestId('runs-form')).toBeVisible()
  await expect(page.getByTestId('form-early')).toHaveCount(0)
})

test('auch der Belastungsbefund, der auf der Form beruht, nennt es; kein Überlauf bei 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  for (const l of ['de', 'fr', 'sv']) {
    await mit(page, laeufe(40, 14_400), l)
    await expect(page.locator('[data-testid="runs-finding"][data-kind="overload"]').getByTestId('form-early')).toBeVisible()
    await expect(page.getByTestId('runs-form').getByTestId('form-early')).toContainText('40')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  }
  if (process.env.BILD) await page.getByTestId('runs-form').screenshot({ path: process.env.BILD })
})
