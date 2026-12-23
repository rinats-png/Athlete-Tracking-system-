import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'

// Nachprüfung R2-1, R2-2 und der alte Überlauf in der Lademeldung. Fiktive Daten.

async function mit(page: Page, path: string, results: { id: string; testSlug: string; tag: string; values: Record<string, number>; metrics: Record<string, number>; score: number }[]) {
  await openGuest(page)
  await page.evaluate((list) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes[0].results = list.map((r) => ({ ...r, performedAt: `${r.tag}T11:00:00.000Z`, createdAt: `${r.tag}T11:00:00.000Z`, ageYears: 30, sex: 'male', attempts: [] }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, results)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.goto(path, { waitUntil: 'domcontentloaded' })
}

const css = (id: string, tag: string, values: Record<string, number>, pace: number) => ({ id, testSlug: 'swim_css_test', tag, values, metrics: { css_pace_s_100m: pace }, score: pace })
const entfallen = css('a', '2026-12-01', { time400S: 300, time200S: 160 }, 70)
const ohneEingabe = css('b', '2026-11-20', { time400S: 340 }, 70)
const gut = [css('c', '2026-10-01', { time400S: 340, time200S: 160 }, 90), css('d', '2026-11-01', { time400S: 330, time200S: 158 }, 86)]

test('R2-1: ist das einzige Ergebnis entfallen, zeigt der Verlauf es mit Grund', async ({ page }) => {
  await mit(page, '/verlauf', [entfallen])
  await expect(page.getByTestId('history-without-value')).toContainText('früheren Regel')
  await expect(page.locator('main')).not.toContainText('Noch kein Verlauf')
})

test('R2-1: neben anderen Tests steht es unter der Verlaufskarte', async ({ page }) => {
  await mit(page, '/verlauf', [entfallen, { id: 'x', testSlug: 'cooper_12min', tag: '2026-09-01', values: { distanceM: 2600 }, metrics: {}, score: 2600 }])
  await expect(page.getByTestId('history-trend')).toBeVisible()
  await expect(page.getByTestId('history-without-value')).toContainText('früheren Regel')
})

test('R2-2: fehlende Pflichteingabe nennt den eigenen Grund, nicht «anders gemessen»', async ({ page }) => {
  await mit(page, '/verlauf', [...gut, ohneEingabe])
  await expect(page.getByTestId('history-incomparable')).toContainText('Pflichtangabe fehlt')
  await expect(page.getByTestId('history-protocol')).toHaveCount(0)
  await page.goto('/verlauf/werte', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main table').last()).toContainText('kein Vergleich')
})

test('Lademeldung: kein roher Fehlertext, kein Überlauf bei 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await mit(page, '/heute', [{ id: 'sehr-lange-kennung-ohne-trennstelle-0123456789012345678901234567890123456789', testSlug: 'cooper_12min', tag: 'kein-datum', values: {}, metrics: {}, score: 1 }])
  const notice = page.getByTestId('rejected-notice')
  await expect(notice).toBeVisible()
  await expect(notice).not.toContainText(/Invalid|expected/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
})

test('R2-4: bei unklarer Form führt ein Weg ins Tagebuch', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const tag = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
    const run = (n: number) => ({ id: `${n}`, source: 'strava', day: tag(n), startedAt: `${tag(n)}T08:00:00Z`, hour: 8, sport: 'run', name: 'Lauf', distanceM: 20000, movingS: 7200, elapsedS: 7200, avgHr: 140, maxHr: 180, elevM: 0, gear: null, calories: null, cadence: null })
    s.athletes[0].activities = [...Array.from({ length: 40 }, (_, i) => run(80 + i)), ...Array.from({ length: 35 }, (_, i) => run(i))]
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('form-old').getByRole('link')).toHaveAttribute('href', '/tagebuch')
})
