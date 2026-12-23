import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'

/** Ein Tipp direkt nach Mitternacht geht nicht verloren: er steht am neuen Tag, und die Oberfläche sagt das. */

const diary = (page: Page) =>
  page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId)
    return (a.diary as { day: string; energy: number | null; soreness: number | null; stress: number | null }[])
      .map((e) => [e.day, e.energy, e.soreness, e.stress])
      .sort()
  })

const VOR = new Date('2026-12-23T23:59:00')
/** Die Uhr springt, ohne dass ein Zeitgeber lief: die Seite steht noch auf dem 23. */
const mitternacht = (page: Page) => page.clock.setSystemTime(new Date('2026-12-24T00:01:00'))

test('Übersicht: der Energie-Tipp nach 0 Uhr steht am neuen Tag', async ({ page }) => {
  await page.clock.install({ time: VOR })
  await openGuest(page)
  const card = page.getByTestId('diary-today')
  await expect(card.getByRole('radio', { name: /: 4$/ })).toBeVisible()
  await mitternacht(page)
  await card.getByRole('radio', { name: /: 4$/ }).click()
  await expect.poll(() => diary(page)).toEqual([['2026-12-24', 4, null, null]])
  await expect(card.getByTestId('new-day-booked')).toContainText('24.')
  await expect(card.getByRole('radio', { name: /: 4$/ })).toBeChecked()
})

test('Check-in: der Tipp nach 0 Uhr bleibt stehen und wird am neuen Tag gespeichert', async ({ page }) => {
  await page.clock.install({ time: VOR })
  await openGuest(page)
  await page.goto('/checkin', { waitUntil: 'domcontentloaded' })
  const sheet = page.getByTestId('checkin-panel')
  await expect(sheet.getByRole('radio', { name: '4', exact: true })).toBeVisible()
  await mitternacht(page)
  await sheet.getByRole('radio', { name: '4', exact: true }).click()
  await expect(sheet.getByRole('radio', { name: '4', exact: true })).toBeChecked()
  await expect(sheet.getByTestId('checkin-new-day')).toContainText('24.')
  await sheet.getByTestId('checkin-next').click()
  await sheet.getByTestId('checkin-next').click()
  await sheet.getByTestId('checkin-save').click()
  await expect.poll(() => diary(page)).toEqual([['2026-12-24', 4, null, null]])
})

test('Check-in: über Mitternacht offen übernimmt keine Werte des Vortags', async ({ page }) => {
  await page.clock.install({ time: VOR })
  await openGuest(page)
  // Der 23. trägt schon alle drei Angaben.
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const at = new Date().toISOString()
    s.athletes[0].diary = [{ id: 'v', day: '2026-12-23', energy: 2, soreness: 2, stress: 2, sessions: [], note: '', createdAt: at, updatedAt: at }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await page.goto('/checkin', { waitUntil: 'domcontentloaded' })
  const sheet = page.getByTestId('checkin-panel')
  await expect(sheet.getByRole('radio', { name: '2', exact: true })).toBeChecked()
  await mitternacht(page)
  await sheet.getByRole('radio', { name: '5', exact: true }).click()
  await sheet.getByTestId('checkin-next').click()
  await sheet.getByTestId('checkin-next').click()
  await sheet.getByTestId('checkin-save').click()
  await expect.poll(() => diary(page)).toEqual([['2026-12-23', 2, 2, 2], ['2026-12-24', 5, null, null]])
})
