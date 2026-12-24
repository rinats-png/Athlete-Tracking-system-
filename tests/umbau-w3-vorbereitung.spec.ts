import { expect, test, type Page } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { procedureFor } from '../src/data/testProcedure'
import { REFERENCES } from '../src/data/references'
import { matchingReferences, needsEffortConfirmation } from '../src/features/tests/preparation'
import { suitabilityOf, timeNeeded } from '../src/domain/testPreparation'
import { openGuest, openDetails } from './helpers'

/**
 * Welle 3, Testvorbereitung und Erfassung (F3): was vor dem Test dasteht,
 * dass kein Maximaltest ohne Bestätigung startet, und dass ein vorhandenes
 * Ergebnis mit seinem Messdatum erfasst wird.
 */

const FIELDS = ['purpose', 'material', 'duration', 'instructions', 'suitability', 'abort', 'context']

/** Wechsel ohne Neuladen: der Katalog ist gross. */
async function visit(page: Page, path: string) {
  await page.evaluate((to) => {
    history.pushState({}, '', to)
    dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

test.describe('Fachregeln', () => {
  test('ohne Alter nur Gruppen ohne Altersgrenze, ohne Geschlecht nur «alle»', () => {
    const found = matchingReferences(REFERENCES, { sex: null, birthDate: null, disciplineIds: [] }, '2026-05-01')
    expect(found.every((e) => e.sex === 'all' && e.ageMin <= 0 && e.ageMax >= 120)).toBe(true)
  })

  test('nur benannte submaximale Tests starten ohne Bestätigung', () => {
    const free = TEST_CATALOG.filter((t) => !needsEffortConfirmation(t)).map((t) => t.slug).sort()
    expect(free).toEqual(['hr_drift_test', 'reaction_choice_tap', 'reaction_simple_tap', 'submax_efficiency_bike', 'vt1_talk_test'])
  })
})

test.describe('Vorschaltblock', () => {
  test('jeder Test mit vollständiger Vorschrift zeigt alle Angaben, die er hergibt', async ({ page }) => {
    test.setTimeout(180_000)
    await openGuest(page)
    await page.goto('/tests/cooper_12min/details', { waitUntil: 'domcontentloaded' })
    await openDetails(page)
    await expect(page.getByTestId('preparation')).toBeVisible()
    for (const item of TEST_CATALOG.filter((t) => procedureFor(t).source === 'specific')) {
      await visit(page, `/tests/${item.slug}/details`)
      await expect(page.getByRole('heading', { level: 1, name: item.name.de, exact: true })).toBeVisible()
      // Ohne Aufklappen: die Abbruchhinweise stehen offen da.
      for (const stop of procedureFor(item).procedure.abort) {
        await expect(page.getByTestId('safety-notice'), item.slug).toContainText(stop.de)
      }
      await expect(page.getByTestId('safety-notice')).toBeVisible()
      for (const field of FIELDS) {
        // Dauer nur, wo die Anleitung sie hergibt (A08-4).
        if (field === 'duration' && !timeNeeded(item.slug) && !procedureFor(item).procedure.timeSpec) {
          await expect(page.locator('[data-testid="preparation"] [data-field="duration"]'), item.slug).toHaveCount(0)
          continue
        }
        // Eignung nur, wo sie für diesen Test etwas Eigenes sagt (A08-12).
        if (field === 'suitability' && !suitabilityOf(item)) {
          await expect(page.locator('[data-testid="preparation"] [data-field="suitability"]'), item.slug).toHaveCount(0)
          continue
        }
        await expect(page.locator(`[data-testid="preparation"] [data-field="${field}"] dd`), `${item.slug}/${field}`).not.toBeEmpty()
      }
    }
  })

  test('was die Anleitung nicht hergibt, fehlt, statt als Lücke dazustehen', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/peak_power_5s/details', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('preparation')).toBeVisible()
    await expect(page.locator('[data-field="duration"]')).toHaveCount(0)
    await expect(page.getByTestId('preparation')).not.toContainText('nicht hinterlegt')
  })
})

test.describe('Kein Start ohne Bestätigung', () => {
  for (const slug of ['cooper_12min', 'yo_yo_ir1', 'run_5k', 'special_judo_fitness_test']) {
    test(slug, async ({ page }) => {
      await openGuest(page)
      await page.goto(`/tests/${slug}`, { waitUntil: 'domcontentloaded' })
      const gate = page.getByTestId('effort-gate')
      // Vor dem Start sichtbar, ohne etwas aufzuklappen.
      const notice = page.getByTestId('safety-notice')
      await expect(notice).toBeVisible()
      for (const stop of procedureFor(TEST_CATALOG.find((t) => t.slug === slug)!).procedure.abort) {
        await expect(notice).toContainText(stop.de)
      }
      await expect(notice).toContainText('Brich sofort ab')
      expect(await notice.evaluate((n) => !!n.closest('details'))).toBe(false)
      await expect(gate.getByRole('checkbox')).not.toBeChecked()
      await expect(gate.locator('[aria-live]')).toContainText('Ohne Bestätigung nicht starten')
      const start = page.getByRole('button', { name: 'Start', exact: true })
      if (await start.count()) await expect(start).toBeDisabled()
      await gate.getByRole('checkbox').check()
      await expect(gate.locator('[aria-live]')).toContainText('Bestätigt')
      if (await start.count()) await expect(start).toBeEnabled()
    })
  }

  test('der Stufenzähler zählt erst nach der Bestätigung', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/beep_test_20m', { waitUntil: 'domcontentloaded' })
    const up = page.getByRole('button', { name: 'Eine Stufe weiter' })
    await expect(up).toBeDisabled()
    await page.getByTestId('effort-gate').getByRole('checkbox').check()
    await expect(up).toBeEnabled()
  })
})

test.describe('Vorhandenes Ergebnis', () => {
  const past = () => {
    const day = new Date()
    day.setMonth(day.getMonth() - 3)
    return day.toISOString().slice(0, 10)
  }

  test('wird ohne Bestätigung mit Messdatum und Protokoll gespeichert', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    const day = past()
    await page.locator('#messdatum').fill(day)
    await page.getByLabel(/^Distanz/).fill('2600')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect(page).toHaveURL(/\/ergebnis\//)
    const stored = await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}')
      return data.athletes[0].results[0]
    })
    expect(stored.performedAt.slice(0, 10)).toBe(day)
    expect(stored.protocol.method).toBeTruthy()

    await page.goto('/tests/cooper_12min/details', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('preparation-last')).toContainText('Zuletzt gemessen am')
  })

})

test.describe('Bedienung', () => {
  test('jedes Eingabefeld hat eine Beschriftung', async ({ page }) => {
    await openGuest(page)
    for (const slug of ['cooper_12min', 'countermovement_jump', 'back_squat_1rm']) {
      await page.goto(`/tests/${slug}`, { waitUntil: 'domcontentloaded' })
      await openDetails(page)
      await expect(page.getByTestId('preparation')).toBeVisible()
      const unnamed = await page.$$eval('main input, main select, main textarea', (nodes) =>
        nodes
          .filter((n) => !(n as HTMLInputElement).labels?.length && !n.getAttribute('aria-label') && !n.getAttribute('aria-labelledby'))
          .map((n) => n.outerHTML.slice(0, 120)),
      )
      expect(unnamed, slug).toEqual([])
    }
  })

  for (const [width, scale] of [[320, 100], [640, 200]]) {
    test(`kein Überlauf bei ${width} px und ${scale} % Schrift`, async ({ page }) => {
      await openGuest(page)
      await page.setViewportSize({ width, height: 800 })
      for (const slug of ['cooper_12min', 'copenhagen_adductor_hold', 'countermovement_jump']) {
        for (const path of [`/tests/${slug}`, `/tests/${slug}/details`]) {
          await page.goto(path, { waitUntil: 'domcontentloaded' })
          await openDetails(page)
          await expect(page.getByTestId('preparation')).toBeVisible()
          await page.addStyleTag({ content: `html { font-size: ${scale}% }` })
          const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
          expect(over, path).toBeLessThanOrEqual(0)
        }
      }
    })
  }

  test('die Kamera steht nie ohne Unsicherheit und Weg von Hand da', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/kamera', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('camera-estimate')).toContainText('Schätzung')
    await expect(page.getByTestId('camera-manual')).toHaveAttribute('href', '/plan/frei/neu')
  })
})
