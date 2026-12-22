import { expect, test, type Page } from '@playwright/test'
import { emptyAthlete, emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/**
 * Der Trainer-Alltag über die Oberfläche: testen (Gruppe und Kiosk) und
 * zuweisen, mit 1, 30 und 250 Athleten. Jeder Fall hier stammt aus einem
 * beim Durchspielen gefundenen Bruch.
 */

const DAY = '2026-05-01'
const GRIFF = 'grip_strength'

function person(i: number, over: { minor?: boolean; name?: string } = {}): StoredAthlete {
  const a = emptyAthlete(`p-${String(i).padStart(4, '0')}`)
  return {
    ...a,
    isSelf: false,
    name: over.name ?? `Person ${i}`,
    profile: { ...a.profile, birthDate: over.minor ? '2012-03-01' : '1995-03-01', sex: 'male', onboardingCompletedAt: '2026-01-01T00:00:00.000Z' },
  }
}

async function seed(page: Page, athletes: StoredAthlete[], testDays: unknown[] = []) {
  await openGuest(page)
  const own = emptyAthlete()
  own.profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  const parsed = parseStoredData(JSON.parse(JSON.stringify({ ...emptyData(), role: 'coach', athletes: [own, ...athletes], activeAthleteId: athletes[0].id, testDays })))
  expect(parsed.report.rejected).toEqual([])
  await page.evaluate((s) => localStorage.setItem('kydon.data.v1', s), JSON.stringify(parsed.data))
}
const go = (page: Page, path: string) => page.goto(path, { waitUntil: 'domcontentloaded' })
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const resultsOf = async (page: Page) =>
  (await stored(page)).athletes.filter((a: { results: unknown[] }) => a.results.length).map((a: { id: string }) => a.id) as string[]
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })

test.describe('Gruppentest: gesperrte Personen', () => {
  test('Minderjährige ohne Einwilligung: kein Eingabefeld, das Werte beim Speichern verschluckt', async ({ page }) => {
    await seed(page, [person(0), person(1, { minor: true }), person(2)])
    await go(page, `/trainer/gruppentest?test=${GRIFF}`)
    // Die gesperrte Zeile nimmt keinen Wert an und nennt den Grund samt Weg.
    await expect(field(page, 'Person 1')).toHaveCount(0)
    const locked = page.getByTestId('group-locked-p-0001')
    await expect(locked).toContainText('gesperrt')
    await field(page, 'Person 0').fill('40')
    await field(page, 'Person 2').fill('42')
    await expect(page.getByText('2 von 2 eingetragen')).toBeVisible()
    await page.getByRole('button', { name: /Werte speichern/ }).click()
    expect(await resultsOf(page)).toEqual(['p-0000', 'p-0002'])
  })

  test('der Weg zur Einwilligung führt zur richtigen Person', async ({ page }) => {
    await seed(page, [person(0), person(1, { minor: true })])
    await go(page, `/trainer/gruppentest?test=${GRIFF}`)
    await page.getByTestId('group-locked-p-0001').getByRole('button', { name: 'Einwilligung erfassen' }).click()
    await expect(page).toHaveURL(/\/profil/)
    expect((await stored(page)).activeAthleteId).toBe('p-0001')
    await expect(page.getByRole('textbox', { name: 'Erteilt von: Person 1' })).toBeAttached()
  })
})

test.describe('Gruppentest: angefangene Eingaben', () => {
  test('30: Verlassen und Neuladen kostet die eingetragenen Werte nicht', async ({ page }) => {
    await seed(page, Array.from({ length: 30 }, (_, i) => person(i)))
    await go(page, `/trainer/gruppentest?test=${GRIFF}&tag=${DAY}`)
    for (const i of [0, 1, 29]) await field(page, `Person ${i}`).fill(String(30 + i))
    // Weg und zurück innerhalb der App, dann Neuladen.
    await page.getByRole('link', { name: 'Trainerbereich' }).first().click()
    await expect(page).toHaveURL(/\/trainer$/)
    await page.goBack()
    await expect(field(page, 'Person 29')).toHaveValue('59')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(field(page, 'Person 0')).toHaveValue('30')
    await expect(page.getByText('3 von 30 eingetragen')).toBeVisible()
    // Ein anderer Test zeigt nichts davon.
    await go(page, `/trainer/gruppentest?test=sprint_10m&tag=${DAY}`)
    await expect(field(page, 'Person 0')).toHaveValue('')
    await go(page, `/trainer/gruppentest?test=${GRIFF}&tag=${DAY}`)
    await expect(field(page, 'Person 1')).toHaveValue('31')
    // Gespeichert ist gespeichert: danach ist kein Entwurf mehr da.
    await page.getByRole('button', { name: /Werte speichern/ }).click()
    expect((await resultsOf(page)).length).toBe(3)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(field(page, 'Person 0')).toHaveValue('')
  })
})

test.describe('Kiosk: gesperrte Personen', () => {
  test('sind alle übrigen gemessen, gibt es kein totes «nächster» und der Bericht ist erreichbar', async ({ page }) => {
    await seed(page, [person(0), person(1, { minor: true }), person(2)])
    await go(page, `/trainer/kiosk?test=${GRIFF}&tag=${DAY}`)
    await expect(page.getByTestId('kiosk-progress')).toHaveText('0 von 2 gemessen')
    await page.getByTestId('kiosk-next-open').click()
    await page.getByTestId('kiosk-input-1').fill('40')
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-athlete-name')).toHaveText('Person 2')
    await page.getByTestId('kiosk-input-1').fill('41')
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-all-done')).toContainText('1')
    await expect(page.getByTestId('kiosk-next-open')).toHaveCount(0)
    await expect(page.getByTestId('kiosk-all-done').getByRole('link')).toBeVisible()
  })
})
