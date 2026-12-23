import { expect, test, type Page } from '@playwright/test'
import type { StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { openStore, trainerDemo } from './trainerDemo'

/** Dritte Nachprüfung: Verwerfen, Neuladen bei vollem Speicher, Testtagwahl, Kiosk. */

const TODAY = new Date().toISOString().slice(0, 10)
const DETAIL = '/trainer/testtag/d1'
const group = (id = 'd1') => `/trainer/gruppentest?test=grip_strength&tag=${TODAY}&testtag=${id}`
const KIOSK = `/trainer/kiosk?test=grip_strength&tag=${TODAY}&testtag=d1`

const day = (id: string, athleteIds = ['kader-tim', 'kader-jonas', 'kader-mira']): StoredTestDay => ({
  id, title: id, plannedOn: TODAY, batterySlug: null, testSlugs: ['grip_strength'], athleteIds, absentIds: [], skipped: [],
  stationMinutes: 20, startTime: null, breakMinutes: 0,
  conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: '2026-01-01T00:00:00.000Z', completedAt: null,
})
function store(days = [day('d1')], saved?: number): StoredData {
  const s = trainerDemo()
  s.testDays = days
  if (saved != null) {
    const tim = s.athletes.find((a) => a.id === 'kader-tim')!
    tim.results.push({ ...s.athletes.flatMap((a) => a.results)[0], id: 'frueher', testSlug: 'grip_strength', performedAt: `${TODAY}T08:00:00.000Z`, values: { gripKg: saved }, metrics: {}, score: saved })
  }
  return s
}

const card = (page: Page) => page.getByTestId('station-entry')
const who = (page: Page) => page.getByTestId('station-entry-name')
const field = (page: Page) => card(page).getByRole('spinbutton')
const save = (page: Page) => page.getByTestId('station-entry-save')
const groupSave = (page: Page) => page.getByTestId('group-save-card').getByRole('button', { name: /speichern/i })
const rowOf = (page: Page, name: string) => page.getByTestId('station-results-grip_strength').getByRole('listitem').filter({ hasText: name })

async function open(page: Page, url = DETAIL, s = store()) {
  // Voller Speicher, der auch ein Neuladen übersteht.
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === 'kydon.data.v1' && sessionStorage.getItem('test.voll')) throw new DOMException('Speicher voll', 'QuotaExceededError')
      return original.call(this, k, v)
    }
  })
  await openStore(page, s)
  await page.goto(url, { waitUntil: 'domcontentloaded' })
}
const go = (page: Page, url: string) => page.goto(url, { waitUntil: 'domcontentloaded' })
const full = (page: Page) => page.evaluate(() => sessionStorage.setItem('test.voll', '1'))
const free = (page: Page) => page.evaluate(() => sessionStorage.removeItem('test.voll'))
/** Die Zweitschrift läuft nebenher; die Marke steht erst, wenn sie den Stand hat. */
const backedUp = async (page: Page) => {
  await page.waitForFunction(() => !!localStorage.getItem('kydon.data.backupNewer'))
  await page.waitForTimeout(500)
}

const device = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: { id: string; results: { testSlug: string; performedAt: string; values: Record<string, number> }[] }[]; testDays: { id: string; skipped: { athleteId: string }[] }[] })
const values = async (page: Page, id = 'kader-tim') =>
  (await device(page)).athletes.find((a) => a.id === id)!.results.filter((r) => r.testSlug === 'grip_strength' && r.performedAt.slice(0, 10) === TODAY).map((r) => r.values.gripKg)
const skipped = async (page: Page) => (await device(page)).testDays[0].skipped.map((s) => s.athleteId)

async function failOnCard(page: Page, value = '40') {
  await field(page).fill(value)
  await full(page)
  await save(page).click()
  await expect(page.getByTestId('station-entry-failed')).toBeVisible()
}
async function failInKiosk(page: Page) {
  await page.getByTestId('kiosk-athlete-kader-tim').click()
  await page.getByTestId('kiosk-input-1').fill('40')
  await full(page)
  await page.getByTestId('kiosk-save').click()
  await expect(page.getByTestId('kiosk-save-failed')).toBeVisible()
}
const yes = (page: Page) => page.once('dialog', (d) => void d.accept())
const skipTim = (page: Page) => rowOf(page, 'Tim Berger').getByRole('button', { name: 'Station auslassen' }).click()
async function saveJonasOnCard(page: Page) {
  await rowOf(page, 'Jonas Weber').getByRole('button', { name: 'Erfassen' }).click()
  await field(page).fill('55')
  await save(page).click()
  await expect.poll(() => values(page, 'kader-jonas')).toEqual([55])
}

test.describe('N1 Verwerfen nach gescheitertem Speichern', () => {
  test('Testtag, Auslassen: der Wert kommt nie in den Bestand', async ({ page }) => {
    await open(page)
    await failOnCard(page)
    await free(page)
    let asked = ''
    page.once('dialog', (d) => {
      asked = d.message()
      void d.accept()
    })
    await skipTim(page)
    await expect(rowOf(page, 'Tim Berger')).toContainText('Ausgelassen')
    expect(asked).toContain('40')
    await saveJonasOnCard(page)
    expect(await values(page)).toEqual([])
    expect(await skipped(page)).toEqual(['kader-tim'])
  })

  test('Speicher beim Verwerfen noch voll: auch die Zweitschrift bringt ihn nicht zurück', async ({ page }) => {
    await open(page)
    await failOnCard(page)
    await backedUp(page)
    yes(page)
    await skipTim(page)
    await expect(rowOf(page, 'Tim Berger')).toContainText('Ausgelassen')
    await page.waitForTimeout(800)
    await free(page)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(() => skipped(page)).toEqual(['kader-tim'])
    expect(await values(page)).toEqual([])
  })

  test('Testtag, geleertes Feld', async ({ page }) => {
    await open(page)
    await failOnCard(page)
    await free(page)
    await field(page).fill('')
    await saveJonasOnCard(page)
    expect(await values(page)).toEqual([])
  })

  test('ein früher gesicherter Wert derselben Person bleibt', async ({ page }) => {
    await open(page, group(), store([day('d1')], 38))
    await page.getByLabel('Tim Berger').fill('40')
    await page.getByTestId('group-again').check()
    await full(page)
    await groupSave(page).click()
    await expect(page.getByTestId('group-save-failed')).toBeVisible()
    await free(page)
    await page.getByLabel('Tim Berger').fill('')
    await page.getByLabel('Jonas Weber').fill('55')
    await groupSave(page).click()
    await expect.poll(() => values(page, 'kader-jonas')).toEqual([55])
    expect(await values(page)).toEqual([38])
  })

  for (const [name, id] of [['Zur Liste', 'kiosk-back'], ['Auslassen', 'kiosk-skip']] as const) {
    test(`Kiosk, ${name}`, async ({ page }) => {
      await open(page, KIOSK)
      await failInKiosk(page)
      await free(page)
      yes(page)
      await page.getByTestId(id).click()
      if (id === 'kiosk-skip') await expect(page.getByTestId('kiosk-athlete-name')).toHaveText('Jonas Weber')
      else await page.getByTestId('kiosk-athlete-kader-jonas').click()
      await page.getByTestId('kiosk-input-1').fill('55')
      await page.getByTestId('kiosk-save').click()
      await expect.poll(() => values(page, 'kader-jonas')).toEqual([55])
      expect(await values(page)).toEqual([])
    })
  }

  test('Kiosk, alle Felder geleert', async ({ page }) => {
    await open(page, KIOSK)
    await failInKiosk(page)
    await free(page)
    await page.getByTestId('kiosk-input-1').fill('')
    await page.getByTestId('kiosk-back').click()
    await page.getByTestId('kiosk-athlete-kader-jonas').click()
    await page.getByTestId('kiosk-input-1').fill('55')
    await page.getByTestId('kiosk-save').click()
    await expect.poll(() => values(page, 'kader-jonas')).toEqual([55])
    expect(await values(page)).toEqual([])
  })
})

test('N2 nach Neuladen bei vollem Speicher steht «Nicht gesichert»', async ({ page }) => {
  await open(page)
  await failOnCard(page)
  await backedUp(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(rowOf(page, 'Tim Berger')).toContainText('Nicht gesichert')
  await expect(rowOf(page, 'Tim Berger')).not.toContainText('Gespeichert')
  expect(await values(page)).toEqual([])
  await free(page)
  await expect(field(page)).toHaveValue('40')
  await save(page).click()
  await expect.poll(() => values(page)).toEqual([40])
})

test('N3 nach dem Neuladen werden der gesicherte und der getippte Wert genannt', async ({ page }) => {
  await open(page)
  await failOnCard(page)
  await backedUp(page)
  await field(page).fill('41')
  await free(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect.poll(() => values(page)).toEqual([40])
  await expect(who(page)).toHaveText('Tim Berger')
  await expect(page.getByTestId('station-entry-existing')).toContainText('40')
  await expect(field(page)).toHaveValue('41')
  await field(page).fill('')
  await expect(who(page)).toHaveText('Tim Berger')
})

test('N4 die Testtagwahl nimmt nur gemeinsame Personen mit und lässt den Zieltag in Ruhe', async ({ page }) => {
  // Sprint: ein Test mit Messverfahren.
  const sprint = (id: string, athleteIds?: string[]) => ({ ...day(id, athleteIds), testSlugs: ['sprint_30m'] })
  await open(page, `/trainer/gruppentest?test=sprint_30m&tag=${TODAY}&testtag=d2`, store([sprint('d1'), sprint('d2', ['kader-jonas', 'kader-mira'])]))
  const method = page.getByTestId('method-field').locator('select')
  await method.selectOption('light_gate')
  await page.getByLabel('Mira').fill('4.3')
  await page.getByTestId('testday-select').selectOption('d1')
  await page.getByTestId('testday-select').selectOption('d2')
  // Mira ist in beiden Tagen: der Wert ist mitgegangen und wieder zurück.
  await expect(page.getByLabel('Mira')).toHaveValue(/^4[.,]3$/)
  await page.getByTestId('testday-select').selectOption('d1')
  await method.selectOption('hand_stopwatch')
  await page.getByLabel('Tim Berger').fill('4.1')
  await page.getByLabel('Jonas Weber').fill('5.1')
  await page.evaluate((d) => sessionStorage.setItem(`kydon.draft.group.sprint_30m|${d}|d2`, '{"kader-jonas":4.9}'), TODAY)
  await page.getByTestId('testday-select').selectOption('d2')
  await expect(page.getByLabel('Jonas Weber')).toHaveValue(/^4[.,]9$/)
  await expect(method).toHaveValue('light_gate')
  await page.getByTestId('testday-select').selectOption('d1')
  await expect(page.getByLabel('Tim Berger')).toHaveValue(/^4[.,]1$/)
  await expect(page.getByLabel('Jonas Weber')).toHaveValue(/^5[.,]1$/)
  await expect(method).toHaveValue('hand_stopwatch')
})

test('N4 wer nicht im Zieltag steht, behält den Entwurf, und dessen Verfahren bleibt', async ({ page }) => {
  const sprint = (id: string, athleteIds?: string[]) => ({ ...day(id, athleteIds), testSlugs: ['sprint_30m'] })
  await open(page, `/trainer/gruppentest?test=sprint_30m&tag=${TODAY}&testtag=d2`, store([sprint('d1'), sprint('d2', ['kader-jonas', 'kader-mira'])]))
  const method = page.getByTestId('method-field').locator('select')
  await method.selectOption('light_gate')
  await page.getByTestId('testday-select').selectOption('d1')
  await method.selectOption('hand_stopwatch')
  await page.getByLabel('Tim Berger').fill('4.1')
  await page.getByLabel('Jonas Weber').fill('5.1')
  const draft = (id: string) => page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) ?? '{}') as unknown, `kydon.draft.group.sprint_30m|${TODAY}|${id}`)
  const stays = async () => {
    expect(await draft('d1')).toEqual({ 'kader-tim': 4.1, 'kader-jonas': 5.1 })
    expect(await draft('d1#meta')).toEqual({ method: 'hand_stopwatch', variant: {} })
    expect(await draft('d2')).toEqual({})
    expect(await draft('d2#meta')).toEqual({ method: 'light_gate', variant: {} })
  }
  const inFields = async () => {
    await expect(page.getByLabel('Tim Berger')).toHaveValue(/^4[.,]1$/)
    await expect(page.getByLabel('Jonas Weber')).toHaveValue(/^5[.,]1$/)
    await expect(method).toHaveValue('hand_stopwatch')
  }
  await page.getByTestId('testday-select').selectOption('d2')
  await expect(page.getByLabel('Jonas Weber')).toHaveValue('')
  await expect(page.getByLabel('Mira')).toHaveValue('')
  await expect(method).toHaveValue('light_gate')
  await stays()
  await page.getByTestId('testday-select').selectOption('d1')
  await inFields()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await inFields()
  await stays()
})

test.describe('Kiosk', () => {
  test('B9 ein vorhandener Wert wird genannt, ein zweiter nur bewusst', async ({ page }) => {
    await open(page, KIOSK, store([day('d1')], 38))
    await page.getByTestId('kiosk-athlete-kader-tim').click()
    await expect(page.getByTestId('kiosk-existing')).toContainText('38')
    await expect(page.getByTestId('kiosk-save')).toHaveText('Als weiteren Wert speichern')
  })

  test('B9 Wert aus dem anderen Fenster', async ({ page, context }) => {
    await open(page, KIOSK)
    await page.getByTestId('kiosk-athlete-kader-tim').click()
    await page.getByTestId('kiosk-input-1').fill('41')
    const other = await context.newPage()
    await go(other, group())
    await other.getByLabel('Tim Berger').fill('45')
    await groupSave(other).click()
    await expect(page.getByTestId('kiosk-existing')).toContainText('45')
    await expect(page.getByTestId('kiosk-save')).toBeDisabled()
    await expect(page.getByTestId('kiosk-save')).toBeEnabled()
    await expect(page.getByTestId('kiosk-save')).toHaveText('Als weiteren Wert speichern')
    await expect(page.getByTestId('kiosk-input-1')).toHaveValue('41')
  })

  test('B6 die Zurück-Taste fragt nach, das Neuladen warnt', async ({ page }) => {
    await open(page)
    await page.getByTestId('station-card').waitFor()
    await page.locator(`a[href*="/trainer/kiosk"]`).first().click()
    await page.getByTestId('kiosk-athlete-kader-tim').click()
    await page.getByTestId('kiosk-input-1').fill('40')
    const warns = () => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))
    expect(await warns()).toBe(true)
    let asked = ''
    page.once('dialog', (d) => {
      asked = d.message()
      void d.dismiss()
    })
    await page.evaluate(() => history.back())
    await expect.poll(() => asked).not.toBe('')
    await expect(page.getByTestId('kiosk-input-1')).toHaveValue('40')
    await expect(page).toHaveURL(/\/trainer\/kiosk/)
    yes(page)
    await page.evaluate(() => history.back())
    await expect(page.getByTestId('station-card')).toBeVisible()
    expect(await warns()).toBe(false)
  })

  test('B7 ein Doppeltipp auf «Doch messen» lässt niemanden wieder aus', async ({ page }) => {
    const d = day('d1')
    d.skipped = [{ athleteId: 'kader-tim', testSlug: 'grip_strength' }]
    await open(page, KIOSK, store([d]))
    await page.getByTestId('kiosk-athlete-kader-tim').click()
    await page.getByTestId('kiosk-skip').dblclick()
    await page.waitForTimeout(300)
    expect(await skipped(page)).toEqual([])
  })
})
