import { expect, test, type Page } from '@playwright/test'
import type { StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { openStore, trainerDemo } from './trainerDemo'

/** Gruppentest und Kiosk: Entwürfe je Konto UND Testtag; Verschwundenes und Abgewiesenes bleibt. */

const TODAY = new Date().toISOString().slice(0, 10)
const slot = (rest: string) => `kydon.draft.group.${rest}`

const day = (id: string, testSlug = 'grip_strength'): StoredTestDay => ({
  id, title: id, plannedOn: TODAY, batterySlug: null, testSlugs: [testSlug], athleteIds: ['kader-tim', 'kader-jonas'], absentIds: [], skipped: [],
  stationMinutes: 20, startTime: null, breakMinutes: 0,
  conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: '2026-01-01T00:00:00.000Z', completedAt: null,
})
const store = (days = [day('d1'), day('d2')]): StoredData => ({ ...trainerDemo(), testDays: days })
const group = (id = 'd1', slug = 'grip_strength') => `/trainer/gruppentest?test=${slug}&tag=${TODAY}&testtag=${id}`
const go = (page: Page, url: string) => page.goto(url, { waitUntil: 'domcontentloaded' })

async function open(page: Page, url = group(), s = store()) {
  await openStore(page, s)
  await go(page, url)
}
const account = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.auth')!) as { user: { id: string } }).user.id)
const signIn = (page: Page, id: string) =>
  page.evaluate((user) => {
    const session = JSON.parse(localStorage.getItem('kydon.auth')!) as { user: { id: string } }
    localStorage.setItem('kydon.auth', JSON.stringify({ ...session, user: { ...session.user, id: user } }))
  }, id)
const session = (page: Page, key: string) => page.evaluate((k) => sessionStorage.getItem(k), key)
const tim = (page: Page) => page.getByLabel('Tim Berger')
const select = (page: Page, id: string) => page.getByTestId('testday-select').selectOption(id)
const save = (page: Page) => page.getByTestId('group-save-card').getByRole('button', { name: /speichern/i })
const stored = (page: Page) =>
  page.evaluate((today) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: { id: string; results: { testSlug: string; performedAt: string }[] }[] }
    return data.athletes.flatMap((a) => a.results.filter((r) => r.testSlug === 'grip_strength' && r.performedAt.slice(0, 10) === today).map(() => a.id))
  }, TODAY)
const copies = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as unknown[]).length)
/** Ein zweites Fenster löscht die Person. */
async function deleteElsewhere(page: Page, id: string) {
  const other = await page.context().newPage()
  await go(other, '/trainer')
  await other.evaluate((gone) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: { id: string }[] }
    localStorage.setItem('kydon.data.v1', JSON.stringify({ ...data, athletes: data.athletes.filter((a) => a.id !== gone) }))
  }, id)
  await other.close()
}

test('der Entwurf hängt an Konto und Testtag; nichts wandert dazwischen', async ({ page }) => {
  await open(page)
  const first = await account(page)
  const key = slot(`${first}|grip_strength|${TODAY}|d1`)
  await tim(page).fill('40')
  expect(await session(page, key)).toBe('{"kader-tim":40}')
  await select(page, 'd2')
  await expect(tim(page)).toHaveValue('')
  await signIn(page, 'anderes-konto')
  await go(page, group('d1'))
  await expect(tim(page)).toHaveValue('')
  await select(page, 'd2')
  await expect(tim(page)).toHaveValue('')
  await expect(page.getByRole('status').filter({ hasText: 'ungespeicherte' })).toHaveCount(0)
  expect(await session(page, key)).toBe('{"kader-tim":40}')
  await signIn(page, first)
  await go(page, group('d1'))
  await expect(tim(page)).toHaveValue('40')
})

test('ein alter Entwurf ohne Konto (mit Testtag) wird genau einmal übernommen', async ({ page }) => {
  await open(page, '/trainer')
  const first = await account(page)
  const rest = `grip_strength|${TODAY}|d1`
  await page.evaluate((k) => sessionStorage.setItem(k, '{"kader-tim":40}'), slot(rest))
  await go(page, group('d1'))
  await expect(tim(page)).toHaveValue('40')
  expect(await session(page, slot(rest))).toBeNull()
  expect(await session(page, slot(`${first}|${rest}`))).toBe('{"kader-tim":40}')
  await signIn(page, 'anderes-konto')
  await go(page, group('d1'))
  await expect(tim(page)).toHaveValue('')
})

// Platz-Regel: ein Entwurf wechselt seinen Platz nie von selbst, auch nicht beim Übernehmen ins Konto.
test('ein alter Entwurf ohne Konto und ohne Testtag bleibt «ohne Testtag» und geht nur auf Tastendruck mit', async ({ page }) => {
  await open(page, '/trainer')
  const first = await account(page)
  const rest = `grip_strength|${TODAY}`
  await page.evaluate((k) => sessionStorage.setItem(k, '{"kader-tim":40}'), slot(rest))
  await go(page, group('d1'))
  await expect(tim(page)).toHaveValue('')
  page.on('dialog', (d) => void d.accept())
  await page.getByTestId('group-take-here').click()
  await expect(tim(page)).toHaveValue('40')
  expect(await session(page, slot(rest))).toBeNull()
  expect(await session(page, slot(`${first}|${rest}|d1`))).toBe('{"kader-tim":40}')
  await signIn(page, 'anderes-konto')
  await go(page, group('d1'))
  await expect(tim(page)).toHaveValue('')
})

test('Kiosk: das Messverfahren gehört zum Konto', async ({ page }) => {
  const url = `/trainer/kiosk?test=sprint_30m&tag=${TODAY}&testtag=d1`
  await open(page, url, store([day('d1', 'sprint_30m')]))
  const method = page.getByTestId('method-field').locator('select')
  const first = await account(page)
  await method.selectOption('light_gate')
  expect(await session(page, `${slot(`${first}|sprint_30m|${TODAY}|d1`)}#meta`)).toContain('light_gate')
  await signIn(page, 'anderes-konto')
  await go(page, url)
  await expect(method).toHaveValue('')
})

test('auf einem anderen Gerät gelöscht: die Zeile und ihr Wert bleiben beim Testtag, gespeichert wird als Sicherung', async ({ page }) => {
  await open(page)
  await tim(page).fill('40')
  await deleteElsewhere(page, 'kader-tim')
  // Tim ist nicht die gewählte Person des Fensters: kein Hinweis darüber, aber die Zeile bleibt.
  await expect(tim(page)).toHaveValue('40')
  await select(page, 'd2')
  await expect(tim(page)).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'ungespeicherte' })).toContainText('1')
  await select(page, 'd1')
  await expect(tim(page)).toHaveValue('40')
  await save(page).click()
  await expect.poll(() => copies(page)).toBe(1)
  await expect(tim(page)).toHaveCount(0)
  expect(await stored(page)).toEqual([])
})

test('fremdes Konto in einem anderen Fenster: nichts geschrieben, als Sicherung behalten, nicht als «Nicht gesichert»', async ({ page }) => {
  await open(page)
  await tim(page).fill('40')
  await signIn(page, 'anderes-konto')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  // Der Inhalt ist verdeckt: die Taste dahinter trifft nur ein direktes Ereignis.
  await page.locator('[data-testid="group-save-card"] button').last().dispatchEvent('click')
  await expect.poll(() => copies(page)).toBe(1)
  expect(await stored(page)).toEqual([])
  await expect(page.getByTestId('group-save-failed')).toHaveCount(0)
})

test('Kiosk: Verwerfen nimmt die abgelegte Sicherung nicht weg', async ({ page }) => {
  await open(page, `/trainer/kiosk?test=grip_strength&tag=${TODAY}&testtag=d1`)
  await page.getByTestId('kiosk-athlete-kader-tim').click()
  await page.getByTestId('kiosk-input-1').fill('40')
  await deleteElsewhere(page, 'kader-tim')
  await expect(page.getByTestId('kiosk-input-1')).toHaveValue('40')
  await page.getByTestId('kiosk-save').click()
  await expect.poll(() => copies(page)).toBe(1)
  page.on('dialog', (d) => void d.accept())
  await page.getByTestId('kiosk-back').click()
  await expect(page.getByTestId('kiosk-list')).toBeVisible()
  expect(await copies(page)).toBe(1)
  expect(await stored(page)).toEqual([])
})
