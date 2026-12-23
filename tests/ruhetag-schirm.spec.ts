import { expect, test } from '@playwright/test'
import { openDemo, openGuest } from './helpers'

/** Ruhetag auf dem Bildschirm: ein Tipp setzt, ein Tipp nimmt zurück, Training hebt ihn sichtbar auf. */

const gespeichert = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    return s.athletes.find((a: { id: string }) => a.id === s.activeAthleteId).diary as { restDay?: boolean }[]
  })

test('Übersicht: ein Tipp setzt den Ruhetag, ein Tipp nimmt ihn zurück', async ({ page }) => {
  await openGuest(page)
  const card = page.getByTestId('diary-today')
  await expect(card.getByTestId('day-state')).toHaveText('Noch nichts zum Training dokumentiert – zählt nicht als 0.')
  await card.getByRole('button', { name: 'Ruhetag', exact: true }).click()
  await expect(card.getByTestId('day-state')).toHaveText('Ruhetag – zählt als 0.')
  expect((await gespeichert(page)).map((e) => e.restDay)).toEqual([true])
  await card.getByRole('button', { name: 'Ruhetag zurücknehmen' }).click()
  await expect(card.getByTestId('day-state')).toContainText('Noch nichts')
  // Ein Eintrag, der nur den Ruhetag trug, ist danach wieder keiner.
  expect(await gespeichert(page)).toEqual([])
})

test('rückwirkend: Ruhetag für gestern, Training hebt ihn sichtbar auf', async ({ page }) => {
  await openGuest(page)
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Vortag' }).click()
  const state = page.getByTestId('day-state')
  await page.getByRole('button', { name: 'Ruhetag', exact: true }).click()
  await expect(state).toHaveText('Ruhetag – zählt als 0.')

  await page.getByRole('button', { name: 'Einheit hinzufügen' }).click()
  await page.getByRole('radio', { name: /: 5$/ }).last().click()
  await page.getByRole('button', { name: 'Einheit eintragen' }).click()
  await expect(state).toContainText('Ruhetag aufgehoben')
  await page.getByRole('button', { name: 'Ruhetag zurücknehmen' }).click()
  await expect(state).toHaveCount(0)
  // An einem Trainingstag wird kein Ruhetag angeboten.
  await expect(page.getByRole('button', { name: 'Ruhetag', exact: true })).toHaveCount(0)
})

test('Wochenbericht des Trainers trennt Ruhetag von nichts Dokumentiertem', async ({ page }) => {
  await openDemo(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId)
    const d = new Date()
    d.setDate(d.getDate() - 1)
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const at = d.toISOString()
    a.diary = [{ id: 'r1', day, sessions: [], restDay: true, note: '', createdAt: at, updatedAt: at }]
    a.workouts = []
    a.activities = []
    s.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await page.goto('/trainer/wochenbericht', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('weekly-report')).toContainText('Training 0, Ruhetag 1, nichts dokumentiert 6')
})

test('ein alter Eintrag ohne Einheit heisst nirgends Ruhetag', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId)
    const tag = (i: number) => {
      const d = new Date()
      d.setDate(d.getDate() - i)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    }
    const at = new Date().toISOString()
    a.diary = [
      { id: 'u', day: tag(2), sessions: [{ id: 's', kind: 'strength', durationMin: 60, rpe: 5, note: '' }], note: '', createdAt: at, updatedAt: at },
      { id: 'o', day: tag(1), sleepHours: 7, sessions: [], note: '', createdAt: at, updatedAt: at },
    ]
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('load-rest-days')).toHaveCount(0)
  await page.getByRole('button', { name: 'Vortag' }).click()
  await expect(page.getByTestId('day-state')).toHaveText('Noch nichts zum Training dokumentiert – zählt nicht als 0.')
})
