import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'

/** Sammelbestätigung, Belastung null und Einheiten ohne RPE auf dem Bildschirm (Betreiberentscheidung Nr. 30). */

type Tag = { day: string; restDay?: boolean; sessions: { rpe: number | null; loadZero?: boolean }[] }
const tagebuch = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    return s.athletes.find((a: { id: string }) => a.id === s.activeAthleteId).diary as Tag[]
  })
const tag = (page: import('@playwright/test').Page, i: number) =>
  page.evaluate((n) => {
    const d = new Date()
    d.setDate(d.getDate() - n)
    return d.toLocaleDateString('sv')
  }, i)

/** Gast mit Einheiten: je Eintrag [Tage zurück, RPE]. */
async function mitEinheiten(page: import('@playwright/test').Page, list: [number, number | null][]) {
  await openGuest(page)
  await page.evaluate((entries) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId)
    const at = new Date().toISOString()
    a.diary = entries.map(([n, rpe]) => {
      const d = new Date()
      d.setDate(d.getDate() - n)
      return { id: `e${n}`, day: d.toLocaleDateString('sv'), sessions: [{ id: `s${n}`, kind: 'strength', durationMin: 60, rpe, ...(rpe == null ? { rpeNotRecorded: true } : {}), note: '' }], note: '', createdAt: at, updatedAt: at }
    })
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, list)
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
}

test('mehrere Ruhetage: nichts vorausgewählt, Trainingstage gesperrt, Rückgängig', async ({ page }) => {
  await mitEinheiten(page, [[2, 5]])
  const panel = page.getByTestId('rest-bulk')
  await panel.getByText('Mehrere Ruhetage bestätigen').click()
  await panel.getByLabel('Von').fill(await tag(page, 4))
  await panel.getByLabel('Bis').fill(await tag(page, 1))
  const zeilen = panel.getByRole('listitem')
  await expect(zeilen).toHaveCount(4)
  await expect(panel.getByRole('checkbox', { checked: true })).toHaveCount(0)
  const training = panel.locator(`li[data-day="${await tag(page, 2)}"]`)
  await expect(training).toContainText('Training oder Aktivität')
  await expect(training.getByRole('checkbox')).toBeDisabled()
  await expect(panel.getByRole('button', { name: /als Ruhetag bestätigen/ })).toBeDisabled()
  expect((await tagebuch(page)).length).toBe(1)
  for (const n of [1, 3]) await panel.locator(`li[data-day="${await tag(page, n)}"]`).getByRole('checkbox').check()
  await panel.getByRole('button', { name: '2 Tage als Ruhetag bestätigen' }).click()
  await expect.poll(async () => (await tagebuch(page)).filter((e) => e.restDay === true).map((e) => e.day).sort()).toEqual([await tag(page, 3), await tag(page, 1)])
  await panel.getByRole('button', { name: 'Rückgängig' }).click()
  await expect.poll(async () => (await tagebuch(page)).filter((e) => e.restDay === true)).toEqual([])
  expect((await tagebuch(page)).length).toBe(1)
})

test('Einheit mit Belastung null lässt sich erfassen und heisst nicht «nicht erfasst»', async ({ page }) => {
  await openGuest(page)
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Einheit hinzufügen' }).click()
  await page.getByTestId('session-zero').check()
  await page.getByRole('button', { name: 'Einheit eintragen' }).click()
  await expect(page.getByTestId('session-load-zero')).toHaveText('Belastung null angegeben')
  await expect(page.getByTestId('session-rpe-missing')).toHaveCount(0)
  expect((await tagebuch(page))[0].sessions[0]).toMatchObject({ rpe: null, loadZero: true })
})

test('nur Einheiten ohne RPE: /belastung zeigt keine 0 AU und nennt, was fehlt', async ({ page }) => {
  await mitEinheiten(page, [0, 1, 2, 3, 4, 5, 6].map((n) => [n, null]))
  await page.goto('/belastung', { waitUntil: 'domcontentloaded' })
  const sums = page.getByTestId('load-sums')
  await expect(sums.getByTestId('load-unrated')).toContainText('7 Einheiten ohne erfasste Anstrengung')
  await expect(sums).not.toContainText('0 AU')
  await expect(sums).not.toContainText('Datenmenge: hoch')
})

test('Mitternacht: das Tagebuch auf «Heute» geht mit, die offene Eingabe bleibt an ihrem Tag', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-23T23:59:00') })
  await openGuest(page)
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('diary-day')).toContainText('Heute')
  await page.clock.fastForward('02:00')
  await expect(page.getByTestId('diary-day')).toContainText('24')
  await expect(page.getByTestId('diary-day')).toContainText('Heute')
  await page.getByRole('button', { name: 'Einheit hinzufügen' }).click()
  await page.clock.fastForward('24:00:00')
  await expect(page.getByTestId('diary-day')).toContainText('Gestern')
})
