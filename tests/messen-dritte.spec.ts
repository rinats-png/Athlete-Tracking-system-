import { expect, test, type Page } from '@playwright/test'
import { openDemo, openGuest } from './helpers'

/**
 * Zweite Nachprüfung «Messen»: Entwurf, Doppelauslösung, voller Speicher und
 * Anzeige = Speicherung. Gezählt wird, was wirklich gespeichert ist.
 */

const RESTORED = 'Deine begonnene Eingabe wurde wiederhergestellt.'
const SLUG = 'cooper_12min'

/** Ein simulierter Gurt: sendet jede Sekunde ein Paket mit einem RR-Intervall. */
const FAKE_STRAP = `
(() => {
  const listeners = new Set()
  const characteristic = {
    value: null,
    addEventListener: (_t, fn) => listeners.add(fn),
    removeEventListener: (_t, fn) => listeners.delete(fn),
    startNotifications: async () => {
      let i = 0
      window.__strapTimer = setInterval(() => {
        const rr = i++ % 2 ? 1020 : 980
        const units = Math.round(rr / 1000 * 1024)
        characteristic.value = new DataView(new Uint8Array([0x16, 60, units & 255, units >> 8]).buffer)
        for (const fn of listeners) fn({ target: characteristic })
      }, 1000)
      return characteristic
    },
    stopNotifications: async () => { clearInterval(window.__strapTimer); return characteristic },
  }
  const server = {
    connected: true,
    getPrimaryService: async () => ({ getCharacteristic: async () => characteristic }),
    disconnect: () => { server.connected = false },
  }
  const device = { name: 'Polar H10 TEST', gatt: { connect: async () => server }, addEventListener() {}, removeEventListener() {} }
  Object.defineProperty(navigator, 'bluetooth', {
    configurable: true,
    value: { getAvailability: async () => true, requestDevice: async () => device },
  })
})()
`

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

test('M1 Haken «Zum laufenden Termin zählen» weg übersteht das Neuladen', async ({ page }) => {
  await open(page, '/')
  await startBattery(page)
  await page.goto(`/tests/${SLUG}`, { waitUntil: 'domcontentloaded' })
  const box = page.getByRole('checkbox', { name: /laufenden Termin/ })
  await box.uncheck()
  await distance(page).fill('2480')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(distance(page)).toHaveValue('2480')
  await expect(box).not.toBeChecked()
  await saveButton(page).click()
  await expect(page).toHaveURL(/\/ergebnis\//)
  const saved = await results(page)
  expect(saved).toHaveLength(1)
  expect(saved[0].assessmentId).toBeNull()
})

test('M2a nach dem Speichern im Termin kommt der alte Entwurf nicht wieder', async ({ page }) => {
  await open(page, `/tests/${SLUG}`)
  await distance(page).fill('2480')
  const id = await startBattery(page)
  await page.goto(`/tests/${SLUG}?diagnostik=${id}`, { waitUntil: 'domcontentloaded' })
  await distance(page).fill('2480')
  await saveButton(page).click()
  await expect(page).toHaveURL(new RegExp(`diagnostik/${id}$`))
  await visit(page, `/tests/${SLUG}`)
  await expect(distance(page)).toHaveValue('')
  await expect(page.getByText(RESTORED)).toHaveCount(0)
  expect(await draftKeys(page)).toEqual([])
  expect(await results(page)).toHaveLength(1)
})

test('M2b Termin kommt während der Eingabe von aussen dazu: ein Entwurf, ein Wert', async ({ page, context }) => {
  await open(page, `/tests/${SLUG}`)
  await distance(page).fill('2480')
  const other = await context.newPage()
  await other.goto('/', { waitUntil: 'domcontentloaded' })
  await startBattery(other)
  await expect(page.getByRole('checkbox', { name: /laufenden Termin/ })).toBeVisible()
  await distance(page).fill('2490')
  expect(await draftKeys(page)).toHaveLength(1)
  await saveButton(page).click()
  await expect(page).toHaveURL(/diagnostik\//)
  expect(await draftKeys(page)).toEqual([])
  expect(await results(page)).toHaveLength(1)
})

test('M2 der Entwurf eines anderen, noch offenen Termins mit anderem Wert bleibt', async ({ page }) => {
  await open(page, '/')
  const a = await startBattery(page)
  const b = await startBattery(page)
  await page.goto(`/tests/${SLUG}?diagnostik=${b}`, { waitUntil: 'domcontentloaded' })
  await distance(page).fill('3000')
  await visit(page, `/tests/${SLUG}?diagnostik=${a}`)
  // Erst wenn der Bildschirm des anderen Termins steht (leeres Feld).
  await expect(distance(page)).toHaveValue('')
  await distance(page).fill('2480')
  await saveButton(page).click()
  await expect(page).toHaveURL(new RegExp(`diagnostik/${a}$`))
  await visit(page, `/tests/${SLUG}?diagnostik=${b}`)
  await expect(distance(page)).toHaveValue('3000')
})

/** Der Bestand lässt sich nicht mehr schreiben (voller Speicher). */
const fillStorage = (page: Page) =>
  page.evaluate(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'kydon.data.v1') throw new DOMException('voll', 'QuotaExceededError')
      return set.call(this, key, value)
    }
  })

test('N1 voller Speicher: Entwurf bleibt, der Bildschirm sagt es und geht nicht weiter', async ({ page }) => {
  await open(page, `/tests/${SLUG}`)
  await distance(page).fill('2480')
  await fillStorage(page)
  await saveButton(page).click()
  await expect(page.getByTestId('entry-unsaved')).toBeVisible()
  await page.waitForTimeout(1500)
  await expect(page).toHaveURL(new RegExp(`/tests/${SLUG}$`))
  expect(await draftKeys(page)).toHaveLength(1)
  expect(await results(page)).toHaveLength(0)
})

test('N3 «Verwerfen» fragt nach, danach steht der Fokus im ersten Feld', async ({ page }) => {
  await open(page, `/tests/${SLUG}`)
  await distance(page).fill('2480')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Verwerfen' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(distance(page)).toHaveValue('2480')
  await dialog.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(distance(page)).toHaveValue('2480')
  await page.getByRole('button', { name: 'Verwerfen' }).click()
  await dialog.getByRole('button', { name: 'Verwerfen' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(distance(page)).toHaveValue('')
  await expect(page.locator('#messdatum')).toBeFocused()
  expect(await draftKeys(page)).toEqual([])
})

test('N4 Beep-Test: «Zurücksetzen» leert auch das Shuttle, Komma im Zähler', async ({ page }) => {
  await open(page, '/tests/beep_test_20m')
  await page.getByTestId('effort-gate').getByRole('checkbox').check()
  const level = page.getByLabel(/^Stufe/).first()
  const shuttle = page.getByLabel(/^Shuttle/)
  await shuttle.fill('5')
  await level.fill('7,5')
  await page.getByRole('button', { name: 'Eine Stufe weiter' }).click()
  await expect(page.locator('output').first()).toHaveText('8,5')
  await page.getByRole('button', { name: /Zurücksetzen/ }).last().click()
  await expect(level).toHaveValue('')
  await expect(shuttle).toHaveValue('')
})

for (const [slug, text] of [
  ['back_squat_1rm', 'Spotter'],
  ['bench_press_1rm', 'Spotter'],
  ['strength_3rm', 'Nur mit sicherer Technik und Sicherung'],
]) {
  test(`N5 ${slug}: «${text}» steht ohne Aufklappen da`, async ({ page }) => {
    await open(page, `/tests/${slug}`)
    for (const path of ['', '/details']) {
      await page.goto(`/tests/${slug}${path}`, { waitUntil: 'domcontentloaded' })
      // Im Hinweiskasten oder in der offenen Anleitung; zugeklappt zählt nicht.
      await expect(page.locator('[data-testid^="safety-"], [data-field="instructions"]').filter({ hasText: text, visible: true }).first()).toBeVisible()
      const guide = page.getByTestId('test-guide')
      await guide.locator('> summary').click()
      await expect(page.locator('[data-testid^="safety-"]').filter({ hasText: text, visible: true }).first()).toBeVisible()
    }
  })
}

test('N6 angezeigt ist, was gespeichert wird (Feld trotz Versuchen)', async ({ page }) => {
  await open(page, '/tests/countermovement_jump')
  await page.getByRole('button', { name: 'Versuch', exact: true }).click()
  await page.getByLabel('Versuch 1', { exact: true }).fill('40')
  const field = page.locator('#ergebnis-erfassen').getByRole('spinbutton').first()
  if (await field.isEditable()) await field.fill('50')
  const shown = Number((await field.inputValue()).replace(',', '.'))
  await saveButton(page).click()
  await expect(page).toHaveURL(/\/ergebnis\//)
  const saved = await results(page, 'countermovement_jump')
  expect(Object.values(saved[0].values)).toContain(shown)
})

test('N7 Beobachtung: zwei Auslösungen speichern einen Wert', async ({ page }) => {
  await open(page, '/beobachtung')
  const before = (await athlete(page)).observations?.length ?? 0
  await page.getByLabel('Wert', { exact: true }).fill('5')
  await page.getByRole('button', { name: 'Wert erfassen' }).evaluate((n) => { (n as HTMLElement).click(); (n as HTMLElement).click() })
  await expect(page.getByLabel('Wert', { exact: true })).toHaveValue('')
  expect((await athlete(page)).observations.length).toBe(before + 1)
})

test('N8 wer nach dem Speichern weggeht, wird nicht zurückgeholt', async ({ page }) => {
  await open(page, `/tests/${SLUG}`)
  await distance(page).fill('2480')
  await saveButton(page).click()
  await visit(page, '/tests')
  await page.waitForTimeout(1500)
  await expect(page).toHaveURL(/\/tests$/)
})

test('N7 HRV: zwei Auslösungen speichern je einen Wert', async ({ page }) => {
  await page.clock.install()
  await page.addInitScript(FAKE_STRAP)
  await open(page, '/hrv-messung')
  await page.getByRole('button', { name: 'Einverstanden' }).click()
  await page.getByRole('button', { name: 'Gurt verbinden und starten' }).click()
  await expect(page.getByTestId('hrv-live')).toBeVisible()
  await page.clock.runFor(125_000)
  await page.getByRole('button', { name: 'Ergebnis speichern' }).evaluate((n) => { (n as HTMLElement).click(); (n as HTMLElement).click() })
  await expect(page.getByTestId('hrv-saved')).toBeVisible()
  const saved = (await athlete(page)).observations as { key: string }[]
  expect(saved.filter((o) => o.key === 'hrv_rmssd_ms')).toHaveLength(1)
})

test('N9 echte 200-%-Schrift bei 320 px: «Versuch» und berechnete Werte bleiben im Bild', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  // Wie die Einstellung im Browser: auch rem-Umbrüche rechnen damit.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Page.enable')
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } })
  await openDemo(page)
  await page.goto(`/tests/countermovement_jump`, { waitUntil: 'domcontentloaded' })
  const button = page.getByRole('button', { name: 'Versuch', exact: true })
  await button.click()
  await page.getByLabel('Versuch 1', { exact: true }).fill('43,7')
  const panel = (await page.locator('#ergebnis-erfassen').boundingBox())!
  const b = (await button.boundingBox())!
  expect(b.x + b.width).toBeLessThanOrEqual(panel.x + panel.width)
  const values = page.locator('#ergebnis-erfassen li .readout')
  await expect(values.first()).toBeVisible()
  for (const box of await values.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().right))) {
    expect(box).toBeLessThanOrEqual(320)
  }
})
