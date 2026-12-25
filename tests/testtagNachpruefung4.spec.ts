import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import type { StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { ENTWURF, openStore, trainerDemo, zweitschriftVorn } from './trainerDemo'

/** Vierte Nachprüfung: zweites Fenster, Entwürfe zweier Testtage, Löschen, erledigte Entwürfe. */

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
  await zweitschriftVorn(page)
  await page.waitForTimeout(500)
}

const device = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: { id: string; results: { testSlug: string; performedAt: string; values: Record<string, number> }[] }[]; testDays: { id: string; skipped: { athleteId: string }[] }[] })
const values = async (page: Page, id = 'kader-tim') =>
  (await device(page)).athletes.find((a) => a.id === id)!.results.filter((r) => r.testSlug === 'grip_strength' && r.performedAt.slice(0, 10) === TODAY).map((r) => r.values.gripKg)

async function failOnCard(page: Page, value = '40') {
  await field(page).fill(value)
  await full(page)
  await save(page).click()
  await expect(page.getByTestId('station-entry-failed')).toBeVisible()
}
const yes = (page: Page) => page.once('dialog', (d) => void d.accept())
async function saveJonasOnCard(page: Page) {
  await rowOf(page, 'Jonas Weber').getByRole('button', { name: 'Erfassen' }).click()
  await field(page).fill('55')
  await save(page).click()
  await expect.poll(() => values(page, 'kader-jonas')).toEqual([55])
}

/** Die Werte von Tim in der Zweitschrift; sie liegt je Bestandsfassung (`current:58`), hier gibt es genau eine. */
const inBackup = (page: Page) =>
  page.evaluate(
    (day) =>
      new Promise<number[]>((resolve) => {
        const request = indexedDB.open('kydon')
        request.onsuccess = () => {
          const get = request.result.transaction('snapshots').objectStore('snapshots').getAll(IDBKeyRange.bound('current:', 'current:~'))
          get.onsuccess = () => {
            if (get.result.length !== 1) throw new Error(`Zweitschriften: ${get.result.length}`)
            const tim = (get.result[0].data.athletes as { id: string; results: { testSlug: string; performedAt: string; values: Record<string, number> }[] }[]).find((a) => a.id === 'kader-tim')!
            request.result.close()
            resolve(tim.results.filter((r) => r.testSlug === 'grip_strength' && r.performedAt.slice(0, 10) === day).map((r) => r.values.gripKg))
          }
        }
      }),
    TODAY,
  )

/** Fenster 2 öffnet, sichert die 42 aus der Zweitschrift und berichtigt auf 43. */
async function correctElsewhere(context: BrowserContext) {
  const other = await context.newPage()
  await go(other, DETAIL)
  await expect.poll(() => values(other)).toEqual([42])
  await rowOf(other, 'Tim Berger').getByRole('button', { name: 'Ansehen und korrigieren' }).click()
  await other.getByRole('button', { name: 'Wert korrigieren' }).click()
  const form = other.locator('form').filter({ has: other.locator('input[type="date"]') })
  await form.locator('input[inputmode="decimal"]').first().fill('43')
  await form.locator('button[type="submit"]').click()
  await expect.poll(() => values(other)).toEqual([43])
  await expect.poll(() => inBackup(other)).toEqual([43])
  await other.close()
}

test.describe('S1 das zweite Fenster hat den Wert gesichert und berichtigt', () => {
  async function failThenCorrect(page: Page, context: BrowserContext) {
    await open(page)
    await failOnCard(page, '42')
    await backedUp(page)
    // Danach neu getippt und nicht gespeichert: weicht vom Gesicherten ab.
    await field(page).fill('41')
    await free(page)
    await correctElsewhere(context)
    await expect(rowOf(page, 'Tim Berger')).not.toContainText('Nicht gesichert')
    await expect(page.getByTestId('station-entry-existing')).toContainText('43')
  }

  test('unveränderter Entwurf ist erledigt, die 43 bleibt in beiden Speichern', async ({ page, context }) => {
    await open(page)
    await failOnCard(page, '42')
    await backedUp(page)
    await free(page)
    await correctElsewhere(context)
    await expect(rowOf(page, 'Tim Berger')).not.toContainText('Nicht gesichert')
    await expect(rowOf(page, 'Tim Berger')).toContainText('43')
    await expect(who(page)).toHaveText('Jonas Weber')
    await saveJonasOnCard(page)
    expect(await values(page)).toEqual([43])
    await expect.poll(() => inBackup(page)).toEqual([43])
  })

  test('Feld leeren lässt die 43 in beiden Speichern', async ({ page, context }) => {
    await failThenCorrect(page, context)
    await field(page).fill('')
    await saveJonasOnCard(page)
    expect(await values(page)).toEqual([43])
    await expect.poll(() => inBackup(page)).toEqual([43])
  })

  test('Speichern überschreibt die 43 nicht', async ({ page, context }) => {
    await failThenCorrect(page, context)
    await expect(save(page)).toHaveText('Als weiteren Wert speichern')
    await save(page).click()
    await expect.poll(async () => (await values(page)).sort()).toEqual([41, 43])
  })

  test('Kiosk «Zur Liste» lässt die 43 in beiden Speichern', async ({ page, context }) => {
    await open(page, KIOSK)
    await page.getByTestId('kiosk-athlete-kader-tim').click()
    await page.getByTestId('kiosk-input-1').fill('42')
    await full(page)
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-save-failed')).toBeVisible()
    await backedUp(page)
    await free(page)
    await correctElsewhere(context)
    await expect(page.getByTestId('kiosk-existing')).toContainText('43')
    await expect(page.getByTestId('kiosk-save-failed')).toHaveCount(0)
    yes(page)
    await page.getByTestId('kiosk-back').click()
    await page.getByTestId('kiosk-athlete-kader-jonas').click()
    await page.getByTestId('kiosk-input-1').fill('55')
    await page.getByTestId('kiosk-save').click()
    await expect.poll(() => values(page, 'kader-jonas')).toEqual([55])
    expect(await values(page)).toEqual([43])
    await expect.poll(() => inBackup(page)).toEqual([43])
  })
})

test('S2 ein Entwurf des anderen Testtags wandert nicht mit', async ({ page }) => {
  const sprint = (id: string) => ({ ...day(id), testSlugs: ['sprint_30m'] })
  await open(page, '/trainer', store([sprint('d1'), sprint('d2')]))
  await page.evaluate((k) => {
    sessionStorage.setItem(k, '{"kader-tim":3.3}')
    sessionStorage.setItem(`${k}#meta`, '{"method":"contact_mat","variant":{}}')
  }, `${ENTWURF}sprint_30m|${TODAY}|d2`)
  await go(page, `/trainer/gruppentest?test=sprint_30m&tag=${TODAY}&testtag=d1`)
  const draft = (id: string) => page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) ?? '{}') as Record<string, number>, `${ENTWURF}sprint_30m|${TODAY}|${id}`)
  const select = (id: string) => page.getByTestId('testday-select').selectOption(id)
  const method = page.getByTestId('method-field').locator('select')
  await method.selectOption('light_gate')
  await page.getByLabel('Jonas Weber').fill('5.1')
  const stays = async () => {
    expect(await draft('d1')).toEqual({ 'kader-jonas': 5.1 })
    expect(await draft('d1#meta')).toEqual({ method: 'light_gate', variant: {} })
    expect(await draft('d2')).toEqual({ 'kader-tim': 3.3 })
    expect(await draft('d2#meta')).toEqual({ method: 'contact_mat', variant: {} })
  }
  const inFields = async () => {
    await expect(page.getByLabel('Jonas Weber')).toHaveValue(/^5[.,]1$/)
    await expect(page.getByLabel('Tim Berger')).toHaveValue('')
    await expect(method).toHaveValue('light_gate')
  }
  await select('d2')
  await expect(page.getByLabel('Jonas Weber')).toHaveValue('')
  await expect(page.getByLabel('Tim Berger')).toHaveValue(/^3[.,]3$/)
  await stays()
  await select('d1')
  await inFields()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await inFields()
  await stays()
})

test.describe('Testtag löschen', () => {
  const days = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1')!) as { testDays: unknown[] }).testDays.length)
  const remove = (page: Page) => page.getByRole('button', { name: 'Testtag löschen' }).click()

  test('fragt nach und nennt Ungespeichertes', async ({ page }) => {
    await open(page)
    await field(page).fill('40')
    let asked = ''
    page.once('dialog', (d) => {
      asked = d.message()
      void d.dismiss()
    })
    await remove(page)
    expect(asked).toContain('Tim Berger')
    expect(asked).toContain('40')
    expect(await days(page)).toBe(1)
    await expect(field(page)).toHaveValue('40')
    yes(page)
    await remove(page)
    await expect.poll(() => days(page)).toBe(0)
    expect(await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('kydon.draft.group.') && k.includes('grip_strength|') && !k.endsWith('#meta')))).toEqual([])
  })

  test('nach gescheitertem Speichern kommt der Wert nicht nachträglich in den Bestand', async ({ page }) => {
    await open(page)
    await failOnCard(page)
    await free(page)
    yes(page)
    await remove(page)
    await expect.poll(() => days(page)).toBe(0)
    expect(await values(page)).toEqual([])
  })
})

test('nach dem Neuladen ist ein gleicher Entwurf erledigt und die nächste Person dran', async ({ page }) => {
  await open(page)
  await failOnCard(page)
  await backedUp(page)
  await free(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect.poll(() => values(page)).toEqual([40])
  await expect(who(page)).toHaveText('Jonas Weber')
  await expect(field(page)).toHaveValue('')
  expect(await values(page)).toEqual([40])
  await expect.poll(() => inBackup(page)).toEqual([40])
})

test('Gruppentest nennt bei abweichendem Entwurf beide Werte', async ({ page }) => {
  await open(page, group())
  await page.getByLabel('Tim Berger').fill('40')
  await full(page)
  await groupSave(page).click()
  await expect(page.getByTestId('group-save-failed')).toBeVisible()
  await backedUp(page)
  await page.getByLabel('Tim Berger').fill('41')
  await free(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect.poll(() => values(page)).toEqual([40])
  const row = page.getByRole('listitem').filter({ hasText: 'Tim Berger' })
  await expect(row).toContainText('Gemessen: 40')
  await expect(row).toContainText('41')
})
