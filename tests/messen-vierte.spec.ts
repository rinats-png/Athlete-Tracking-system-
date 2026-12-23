import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { openGuest } from './helpers'

/**
 * Dritte Nachprüfung «Messen»: Entwurf über Termin, Sitzung und vollen
 * Speicher hinweg, fehlendes Gerät, offene Hinweise. Gezählt wird, was
 * wirklich gespeichert ist.
 */

const SLUG = 'cooper_12min'

const visit = (page: Page, path: string) =>
  page.evaluate((to) => {
    history.pushState({}, '', to)
    dispatchEvent(new PopStateEvent('popstate'))
  }, path)

const athlete = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0])
const results = async (page: Page, slug = SLUG) =>
  ((await athlete(page)).results as { testSlug: string; assessmentId: string | null; values: Record<string, number> }[])
    .filter((r) => r.testSlug === slug)
const draftKeys = (page: Page) =>
  page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('kydon.draft.test.')))

async function open(page: Page, path: string) {
  await openGuest(page)
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

/** Legt über die Batterie einen laufenden Termin an und gibt seine Kennung zurück. */
async function startBattery(page: Page) {
  await page.goto('/batterie/endurance', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Batterie starten' }).click()
  await expect(page).toHaveURL(/diagnostik\/(?!neu)[^/]+$/)
  const id = page.url().split('/').pop()!
  const planned = ((await athlete(page)).assessments as { id: string; plannedTestSlugs: string[] }[]).find((a) => a.id === id)!
  expect(planned.plannedTestSlugs).toContain(SLUG)
  return id
}

const distance = (page: Page) => page.getByLabel(/^Distanz/)
const saveButton = (page: Page) => page.getByRole('button', { name: 'Ergebnis speichern' })

const box = (page: Page) => page.getByRole('checkbox', { name: /laufenden Termin/ })

test('B1 Entwurf aus Termin A wandert nicht still in Termin B', async ({ page }) => {
  await open(page, '/')
  await startBattery(page)
  await page.goto(`/tests/${SLUG}`, { waitUntil: 'domcontentloaded' })
  await distance(page).fill('2480')
  await startBattery(page)
  await page.goto(`/tests/${SLUG}`, { waitUntil: 'domcontentloaded' })
  await expect(distance(page)).toHaveValue('2480')
  await expect(box(page)).not.toBeChecked()
  await expect(page.getByTestId('draft-other-appointment')).toBeVisible()
  await saveButton(page).click()
  await expect(page).toHaveURL(/\/ergebnis\//)
  expect((await results(page)).map((r) => r.assessmentId)).toEqual([null])
})

test('B2 Sitzung endet bei offenem Formular: nach dem Speichern kein Entwurfsrest', async ({ page }) => {
  await open(page, `/tests/${SLUG}`)
  await distance(page).fill('2400')
  const session = await page.evaluate(() => {
    const value = localStorage.getItem('kydon.auth')!
    localStorage.removeItem('kydon.auth')
    return value
  })
  await distance(page).fill('2480')
  await saveButton(page).click()
  await expect(page).toHaveURL(/\/ergebnis\//)
  await page.evaluate((value) => localStorage.setItem('kydon.auth', value), session)
  await visit(page, `/tests/${SLUG}`)
  await expect(distance(page)).toHaveValue('')
  expect(await draftKeys(page)).toEqual([])
})

/** Der Bestand lässt sich nicht schreiben, bis `freeStorage` kommt. */
const fillStorage = (page: Page) =>
  page.evaluate(() => {
    const set = Storage.prototype.setItem
    ;(window as unknown as { free: () => void }).free = () => { Storage.prototype.setItem = set }
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'kydon.data.v1') throw new DOMException('voll', 'QuotaExceededError')
      return set.call(this, key, value)
    }
  })
const freeStorage = (page: Page) => page.evaluate(() => (window as unknown as { free: () => void }).free())

async function saveOnFullStorage(page: Page) {
  await open(page, `/tests/${SLUG}`)
  await distance(page).fill('2480')
  await fillStorage(page)
  await saveButton(page).click()
  await expect(page.getByTestId('entry-unsaved')).toBeVisible()
}

test('B3 voller Speicher, weg, Platz frei, zurück, speichern: ein Wert', async ({ page }) => {
  await saveOnFullStorage(page)
  // Nach dem Speichern ist gesperrt: eine Änderung ginge still verloren.
  await expect(distance(page)).toBeDisabled()
  await visit(page, '/tests')
  await freeStorage(page)
  await visit(page, `/tests/${SLUG}`)
  await expect(distance(page)).toHaveValue('2480')
  await expect(distance(page)).toBeDisabled()
  await saveButton(page).click()
  await expect(page).toHaveURL(/\/ergebnis\//)
  expect(await results(page)).toHaveLength(1)
  expect(await draftKeys(page)).toEqual([])
})

test('B3 voller Speicher, neu laden: Wert aus der Zweitschrift, kein Entwurf mehr', async ({ page }) => {
  await saveOnFullStorage(page)
  // Die Zweitschrift läuft nebenher und wird dann als neuer markiert.
  await page.waitForTimeout(2000)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(distance(page)).toHaveValue('')
  expect(await draftKeys(page)).toEqual([])
})

test('B4 fehlendes Gerät wird genannt, markiert und angesprungen', async ({ page }) => {
  await open(page, '/tests/grip_strength')
  await page.getByRole('spinbutton', { name: 'Griffkraft rechts' }).fill('52,5')
  await expect(saveButton(page)).toBeDisabled()
  const reason = page.getByRole('button', { name: /hängt das Ergebnis am Messgerät/ })
  await expect(reason).toBeVisible()
  const device = page.locator('#messgeraet')
  await expect(device).toHaveAttribute('aria-invalid', 'true')
  await reason.click()
  await expect(device).toBeFocused()
  await expect(device).toBeInViewport()
  await device.fill('Jamar')
  await saveButton(page).click()
  await expect(page).toHaveURL(/\/ergebnis\//)
  expect(await results(page, 'grip_strength')).toHaveLength(1)
})

test('B5 nach «Verwerfen» steht das Datum des Termins da', async ({ page }) => {
  await open(page, '/')
  const id = await startBattery(page)
  await page.evaluate((assessment) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.athletes[0].assessments.find((a: { id: string }) => a.id === assessment).performedOn = '2026-12-01'
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, id)
  await page.goto(`/tests/${SLUG}`, { waitUntil: 'domcontentloaded' })
  await box(page).uncheck()
  await distance(page).fill('2480')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Verwerfen' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Verwerfen' }).click()
  await expect(box(page)).toBeChecked()
  await expect(page.locator('#messdatum')).toHaveValue('2026-12-01')
  expect(await draftKeys(page)).toEqual([])
})

test('B6 CMJ-Details bei 390 px: alle Ziele gross genug (axe target-size)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/tests/countermovement_jump/details')
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)))
  const found = await new AxeBuilder({ page }).options({ runOnly: { type: 'rule', values: ['target-size'] } }).analyze()
  expect(found.violations.flatMap((v) => v.nodes.map((n) => n.html))).toEqual([])
})

for (const [slug, hint] of [
  ['downhill_run_test', 'Nicht in der Woche vor einem Wettkampf'],
  ['judogi_chin_up_reps', 'Judogi sicher über der Stange befestigen'],
  ['run_1_5_mile', 'Gelände und Wind können das Ergebnis verändern'],
  ['cooper_12min', 'Hitze und Wind verändern die Distanz'],
]) {
  test(`Hinweis steht ohne Aufklappen da: ${slug}`, async ({ page }) => {
    await open(page, `/tests/${slug}`)
    for (const path of ['', '/details']) {
      await page.goto(`/tests/${slug}${path}`, { waitUntil: 'domcontentloaded' })
      // Im Hinweiskasten oder in der offenen Anleitung; zugeklappt zählt nicht.
      await expect(page.locator('[data-testid^="safety-"], [data-field="instructions"]').filter({ hasText: hint, visible: true }).first()).toBeVisible()
      const guide = page.getByTestId('test-guide')
      await guide.locator('> summary').click()
      await expect(page.locator('[data-testid^="safety-"]').filter({ hasText: hint, visible: true }).first()).toBeVisible()
    }
  })
}
