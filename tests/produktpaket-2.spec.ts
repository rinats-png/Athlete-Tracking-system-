import { expect, test, type Page } from '@playwright/test'
import { openDemo, openGuest } from './helpers'

/**
 * Ergänzungspaket Produktverbesserung, K06 bis K13: je Abnahmefall ein Prüffall
 * gegen die App (Zuordnung und Stand: docs/sprint/PRODUKTPAKET.md).
 */

const store = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string))
/** Den gespeicherten Bestand ändern (`fn` läuft im Browser) und neu laden. */
async function mutate(page: Page, fn: (data: any, arg: any) => void, arg?: unknown) {
  await page.evaluate(([src, a]) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    new Function('data', 'arg', `(${src})(data, arg)`)(data, a)
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, [fn.toString(), arg ?? null] as const)
  await page.reload({ waitUntil: 'domcontentloaded' })
}

async function startFreeStrength(page: Page) {
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('free-name')).not.toHaveValue('')
  await page.getByTestId('free-search').fill('Goblet')
  await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
}

test.describe('K06: Heute mit Begründung', () => {
  test('K06.1: erster Start führt zum Einstieg statt zu einer leeren Liste', async ({ page }) => {
    await openGuest(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('first-step')).toBeVisible()
    await expect(page.getByTestId('today-data')).toHaveCount(0)
  })

  test('K06.2: läuft eine Einheit, ist Fortsetzen die Hauptaktion und die Wiederholung Nebenaktion', async ({ page }) => {
    await openDemo(page)
    await mutate(page, (data) => {
      const old = new Date(Date.now() - 400 * 86_400_000).toISOString()
      for (const r of data.athletes[0].results) r.performedAt = old
    })
    await startFreeStrength(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('today-running')).toBeVisible()
    await expect(page.getByTestId('today-measure')).toHaveCount(0)
    await expect(page.getByTestId('today-session')).toHaveCount(0)
    await expect(page.getByTestId('today-running-alt')).toContainText('Auch fällig')
    await expect(page.getByTestId('today-running-go')).toContainText('Zurück')
    await page.getByTestId('today-running-go').click()
    await expect(page).toHaveURL(/\/plan\/frei/)
  })

  test('K06.3: ohne Angaben steht kein Bereitschaftswert da', async ({ page }) => {
    await openDemo(page)
    await mutate(page, (data) => {
      data.athletes[0].diary = []
      data.athletes[0].assessments = []
    })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('athlete-today')).toBeVisible()
    await expect(page.locator('main')).not.toContainText(/Bereitschaft\s*[0-9]/)
    await expect(page.getByTestId('readiness-summary')).toHaveCount(0)
  })
})
