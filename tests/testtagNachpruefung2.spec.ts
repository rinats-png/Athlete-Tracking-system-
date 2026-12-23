import { expect, test, type Page } from '@playwright/test'
import type { StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { openStore, trainerDemo } from './trainerDemo'

/** Zweite Nachprüfung: voller Speicher ohne Doppel, Warnhinweis, Rohwert-Entwürfe, Kiosk, zwei Testtage, zwei Fenster. */

const TODAY = new Date().toISOString().slice(0, 10)
const DETAIL = '/trainer/testtag/d1'
const group = (test: string, id = 'd1') => `/trainer/gruppentest?test=${test}&tag=${TODAY}&testtag=${id}`
const kiosk = (test: string) => `/trainer/kiosk?test=${test}&tag=${TODAY}&testtag=d1`

function store(slugs = ['grip_strength', 'countermovement_jump'], day = TODAY): StoredData {
  const s = trainerDemo()
  const d: StoredTestDay = {
    id: 'd1', title: 'Testtag', plannedOn: day, batterySlug: null,
    testSlugs: slugs, athleteIds: ['kader-tim', 'kader-jonas', 'kader-mira'], absentIds: [], skipped: [],
    stationMinutes: 20, startTime: null, breakMinutes: 0,
    conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: '2026-01-01T00:00:00.000Z', completedAt: null,
  }
  s.testDays = [d]
  return s
}
const twoDays = () => {
  const s = store()
  s.testDays.push({ ...s.testDays[0], id: 'd2', title: 'Nachmittag' })
  return s
}

const card = (page: Page) => page.getByTestId('station-entry')
const who = (page: Page) => page.getByTestId('station-entry-name')
const field = (page: Page) => card(page).getByRole('spinbutton')
const save = (page: Page) => page.getByTestId('station-entry-save')
const groupSave = (page: Page) => page.getByTestId('group-save-card').getByRole('button', { name: /speichern/i })
const rowOf = (page: Page, slug: string, name: string) => page.getByTestId(`station-results-${slug}`).getByRole('listitem').filter({ hasText: name })

async function open(page: Page, url = DETAIL, s = store()) {
  await openStore(page, s)
  await page.goto(url, { waitUntil: 'domcontentloaded' })
}
const go = (page: Page, url: string) => page.goto(url, { waitUntil: 'domcontentloaded' })

/** Heutige Werte des Speichers auf dem Gerät. */
const values = (page: Page, who: string, slug = 'grip_strength') =>
  page.evaluate(
    ([who, slug, day]) => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: { id: string; results: { testSlug: string; performedAt: string; values: Record<string, number> }[] }[] }
      return s.athletes.find((a) => a.id === who)!.results.filter((r) => r.testSlug === slug && r.performedAt.slice(0, 10) === day).map((r) => r.values.gripKg)
    },
    [who, slug, TODAY],
  )
/** Gerätespeicher voll, bis `free` gerufen wird. */
const full = (page: Page) =>
  page.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === 'kydon.data.v1') throw new DOMException('Speicher voll', 'QuotaExceededError')
      return original.call(this, k, v)
    }
    ;(window as unknown as { free: () => void }).free = () => {
      Storage.prototype.setItem = original
      // Länger als jedes Wiederholfenster.
      const now = Date.now
      Date.now = () => now() + 60_000
    }
  })
const free = (page: Page) => page.evaluate(() => (window as unknown as { free: () => void }).free())

test.describe('B1/B3 voller Speicher: ein Wert, sichtbar ungesichert', () => {
  for (const second of ['40', '41']) {
    test(`Testtag, Wiederholen mit ${second}`, async ({ page }) => {
      await open(page)
      await field(page).fill('40')
      await full(page)
      await save(page).click()
      await expect(page.getByTestId('station-entry-failed')).toBeVisible()
      await expect(who(page)).toHaveText('Tim Berger')
      await expect(rowOf(page, 'grip_strength', 'Tim Berger')).toContainText('Nicht gesichert')
      await expect(rowOf(page, 'grip_strength', 'Tim Berger')).not.toContainText('Gespeichert')
      await expect(page.getByTestId('station-toggle-grip_strength')).toContainText('0 von 3')
      await free(page)
      await field(page).fill(second)
      await save(page).click()
      await expect(who(page)).toHaveText('Jonas Weber')
      expect(await values(page, 'kader-tim')).toEqual([Number(second)])
      await expect(rowOf(page, 'grip_strength', 'Tim Berger')).toContainText('Gespeichert')
    })

    test(`Gruppentest, Wiederholen mit ${second}`, async ({ page }) => {
      await open(page, group('grip_strength'))
      await page.getByLabel('Tim Berger').fill('40')
      await full(page)
      await groupSave(page).click()
      await expect(page.getByTestId('group-save-failed')).toBeVisible()
      await free(page)
      await page.getByLabel('Tim Berger').fill(second)
      await groupSave(page).click()
      expect(await values(page, 'kader-tim')).toEqual([Number(second)])
      await expect(page.getByTestId('group-save-failed')).toHaveCount(0)
    })

    test(`Kiosk, Wiederholen mit ${second}`, async ({ page }) => {
      await open(page, kiosk('grip_strength'))
      await page.getByTestId('kiosk-athlete-kader-tim').click()
      await page.getByTestId('kiosk-input-1').fill('40')
      await full(page)
      await page.getByTestId('kiosk-save').click()
      await expect(page.getByTestId('kiosk-save-failed')).toBeVisible()
      await free(page)
      await page.getByTestId('kiosk-input-1').fill(second)
      await page.getByTestId('kiosk-save').click()
      await expect(page.getByTestId('kiosk-flash')).toBeVisible()
      expect(await values(page, 'kader-tim')).toEqual([Number(second)])
    })
  }
})

test('B2 der Warnhinweis steht im Testtag offen vor der Eingabe', async ({ page }) => {
  await open(page)
  const warning = page.getByTestId('group-warning')
  await expect(warning).toBeVisible()
  expect(await warning.evaluate((w) => !!(w.compareDocumentPosition(document.querySelector('[data-testid="station-entry"]')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true)
})

test('B4 Auslassen fragt auch bei Rohwerten nach und räumt sie', async ({ page }) => {
  await open(page, group('drop_jump_rsi'), store(['drop_jump_rsi']))
  const tim = page.getByTestId('group-row-kader-tim')
  await tim.getByRole('spinbutton').first().fill('30')
  await go(page, DETAIL)
  const skip = () => rowOf(page, 'drop_jump_rsi', 'Tim Berger').getByRole('button', { name: 'Station auslassen' }).click()
  await skip() // Abbrechen ist die Vorgabe.
  await expect(rowOf(page, 'drop_jump_rsi', 'Tim Berger')).toContainText('Offen')
  let asked = ''
  page.once('dialog', (d) => {
    asked = d.message()
    void d.accept()
  })
  await skip()
  await expect(rowOf(page, 'drop_jump_rsi', 'Tim Berger')).toContainText('Ausgelassen')
  expect(asked).toContain('30')
  await go(page, group('drop_jump_rsi'))
  await expect(tim.getByRole('spinbutton').first()).toHaveValue('')
})

test('B5 Kiosk: ein unlesbarer Versuch wird begründet und nichts gespeichert', async ({ page }) => {
  await open(page, kiosk('grip_strength'))
  await page.getByTestId('kiosk-athlete-kader-tim').click()
  await page.getByTestId('kiosk-input-2').fill('42')
  for (const bad of ['1.234,5', '52 5', '0x2A', '4e1']) {
    await page.getByTestId('kiosk-input-1').fill(bad)
    await expect(page.getByTestId('kiosk-attempt-1').getByRole('alert'), bad).toBeVisible()
    await expect(page.getByTestId('kiosk-save'), bad).toBeDisabled()
  }
  expect(await values(page, 'kader-tim')).toEqual([])
  await page.getByTestId('kiosk-input-1').fill('43,5')
  await page.getByTestId('kiosk-save').click()
  expect(await values(page, 'kader-tim')).toEqual([43.5])
})

test('B6 Kiosk verwirft Angefangenes nur nach Rückfrage', async ({ page }) => {
  await open(page, kiosk('grip_strength'))
  await page.getByTestId('kiosk-athlete-kader-tim').click()
  await page.getByTestId('kiosk-input-1').fill('40')
  for (const id of ['kiosk-back', 'kiosk-exit', 'kiosk-skip']) {
    await page.getByTestId(id).click() // Abbrechen ist die Vorgabe.
    await expect(page.getByTestId('kiosk-input-1'), id).toHaveValue('40')
  }
  page.once('dialog', (d) => void d.accept())
  await page.getByTestId('kiosk-back').click()
  await expect(page.getByTestId('kiosk-list')).toBeVisible()
})

test('B7 Kiosk: ein Doppeltipp auf «Station auslassen» lässt nur eine Person aus', async ({ page }) => {
  await open(page, kiosk('grip_strength'))
  await page.getByTestId('kiosk-athlete-kader-tim').click()
  await page.getByTestId('kiosk-skip').dblclick()
  await page.waitForTimeout(300)
  const skipped = await page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1')!) as { testDays: { skipped: unknown[] }[] }).testDays[0].skipped.length)
  expect(skipped).toBe(1)
})

test.describe('B8 zwei Testtage am selben Tag', () => {
  test('der Entwurf bleibt bei seinem Testtag, auch nach «Abwesend» im anderen', async ({ page }) => {
    await open(page, DETAIL, twoDays())
    await field(page).fill('40')
    await go(page, '/trainer/testtag/d2')
    await expect(field(page)).toHaveValue('')
    await page.getByTestId('station-entry-absent').click()
    await go(page, group('grip_strength', 'd2'))
    await expect(page.getByLabel('Jonas Weber')).toHaveValue('')
    await go(page, group('grip_strength'))
    await expect(page.getByLabel('Tim Berger')).toHaveValue('40')
    await go(page, DETAIL)
    await expect(field(page)).toHaveValue('40')
  })

  test('ein Entwurf ohne Testtag-Kennung geht nicht verloren', async ({ page }) => {
    await open(page, '/trainer', twoDays())
    await page.evaluate((day) => sessionStorage.setItem(`kydon.draft.group.grip_strength|${day}`, '{"kader-tim":39}'), TODAY)
    // Strengere Regel: nichts wandert von selbst in einen Testtag. Der alte Entwurf zählt als
    // «ohne Testtag», steht in der Hinweiszeile und kommt nur auf Tastendruck hierher.
    await go(page, DETAIL)
    await expect(field(page)).toHaveValue('')
    await go(page, group('grip_strength'))
    await expect(page.getByLabel('Tim Berger')).toHaveValue('')
    await expect(page.getByRole('status').filter({ hasText: 'ungespeicherte' })).toContainText('«Ohne Testtag»')
    page.once('dialog', (d) => void d.accept())
    await page.getByTestId('group-take-here').click()
    await expect(page.getByLabel('Tim Berger')).toHaveValue('39')
    await go(page, DETAIL)
    await expect(field(page)).toHaveValue('39')
    await go(page, '/trainer/testtag/d2')
    await expect(field(page)).toHaveValue('')
  })
})

test('B9 zwei Fenster: die Person bleibt stehen und der neue Wert wird genannt', async ({ page, context }) => {
  await open(page)
  await field(page).fill('4')
  const other = await context.newPage()
  await go(other, group('grip_strength'))
  await other.getByLabel('Tim Berger').fill('45')
  await groupSave(other).click()
  await expect(page.getByTestId('station-entry-existing')).toContainText('45')
  await expect(who(page)).toHaveText('Tim Berger')
  await expect(field(page)).toHaveValue('4')
  expect(await values(page, 'kader-tim')).toEqual([45])
})

test.describe('Kleines', () => {
  test('die Sperre nach dem Weiterspringen ist an der Taste zu sehen', async ({ page }) => {
    await open(page)
    await rowOf(page, 'grip_strength', 'Jonas Weber').getByRole('button', { name: 'Erfassen' }).click()
    await field(page).fill('55')
    await rowOf(page, 'grip_strength', 'Tim Berger').getByRole('button', { name: 'Erfassen' }).click()
    await field(page).fill('40')
    await save(page).click()
    await expect(who(page)).toHaveText('Jonas Weber')
    expect(await save(page).isDisabled()).toBe(true)
    await expect(save(page)).toBeEnabled()
  })

  test('nach «abwesend» steht der Fokus wieder in der Eingabe', async ({ page }) => {
    await open(page)
    await page.getByTestId('station-entry-absent').click()
    await expect(who(page)).toHaveText('Jonas Weber')
    await expect(field(page)).toBeFocused()
  })

  test('«heute» steht nur beim heutigen Datum an der Ankreuzzeile', async ({ page }) => {
    const past = '2026-03-02'
    const s = store(['grip_strength'], past)
    s.athletes.find((a) => a.id === 'kader-tim')!.results.push({ ...s.athletes.flatMap((a) => a.results)[0], id: 'alt-1', testSlug: 'grip_strength', performedAt: `${past}T12:00:00.000Z`, values: { gripKg: 40 }, metrics: {}, score: 40 })
    await open(page, `/trainer/gruppentest?test=grip_strength&tag=${past}&testtag=d1`, s)
    await page.getByLabel('Tim Berger').fill('41')
    const row = page.locator('label', { has: page.getByTestId('group-again') })
    await expect(row).toContainText('an diesem Tag')
    await expect(row).not.toContainText('heute')
  })

  test('die Wahlzeilen beim Beitreten sind 44 px hoch', async ({ page }) => {
    await open(page, '/profil')
    await page.evaluate((now) => {
      const raw = { pool_owner: 'o', is_owner: true, product: 'coach_start', limit: 10, seats: 1, measured: 1, window_start: now, over_limit_since: null, auto_upgrade: false, interval: 'yearly', period_end: now, scheduled_product: null, has_subscription: true, team: null }
      localStorage.setItem('kydon.billing.mode', 'on')
      localStorage.setItem('kydon.coachStatus.v1', JSON.stringify({ raw, checkedAt: now }))
    }, new Date().toISOString())
    await page.reload({ waitUntil: 'domcontentloaded' })
    const rows = page.getByTestId('team-panel').locator('label', { has: page.locator('input[name="carry"]') })
    await expect(rows).toHaveCount(2)
    for (const row of await rows.all()) expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })
})
