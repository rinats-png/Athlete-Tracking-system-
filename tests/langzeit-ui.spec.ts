import { expect, test, type Page } from '@playwright/test'
import { openGuest, PLAN_ON, PLAN_OFF_REASON } from './helpers'
import { bestand, messen } from './r12-ablauf-helfer'
import { occurrences } from '../src/domain/trainingBlock'

/**
 * Zwölf Wochen Nutzung über die Oberfläche: die Uhr wird mit `page.clock`
 * vorgestellt, alles andere tut der Prüffall wie ein Mensch (öffnen, abhaken,
 * speichern, verschieben, nachholen). Der Bestand wird nur gelesen.
 */

test.use({ timezoneId: 'Europe/Berlin' })

/** Montag der ersten Woche. */
const START = '2027-01-04'
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
/** Tag `wd` (1 = Montag) der Woche `w` (ab 1). */
const day = (w: number, wd: number) => addDays(START, (w - 1) * 7 + wd - 1)

/** Die Uhr auf einen Tag stellen (Ortszeit 07:00; der Versatz ist für den Prüfling gleichgültig). */
const clockTo = (page: Page, d: string, hour = 7) => page.clock.setSystemTime(new Date(`${d}T${String(hour).padStart(2, '0')}:00:00+01:00`))

const athlete = async (page: Page) => (await bestand(page)).athletes[0]
const block = async (page: Page) => (await athlete(page)).trainingBlocks.find((b: { status: string }) => b.status === 'active')

/** Die offene Einheit des Tages im Player abschliessen: ein Satz abgehakt, RPE, speichern. */
async function trainieren(page: Page, rpe = 7) {
  await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('session-player')).toBeVisible()
  const haken = page.getByTestId('setlog-tick-0-0')
  if (await haken.count()) await haken.click()
  await page.getByTestId(`player-rpe-${rpe}`).click()
  await page.getByTestId('player-done').click()
  await expect(page.getByTestId('workout-summary')).toBeVisible()
  await page.getByTestId('summary-done').click()
}

/** Wochenprüfung auf dem Block-Bildschirm lesen: «n von m». */
async function wochenpruefung(page: Page, w: number) {
  await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
  return page.getByTestId(`block-check-${w}`).innerText()
}

test.describe('Zwölf Wochen über die Oberfläche', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test.describe.configure({ timeout: 300_000 })

  test('eigener Plan: trainieren, auslassen, verschieben, nachholen, Blockende, Nachmessung', async ({ page }) => {
    await page.clock.install({ time: new Date(`${START}T07:00:00+01:00`) })
    await openGuest(page)

    // Woche 1, Montag: erst messen, dann planen.
    await messen(page, 'countermovement_jump', [35, 36, 34])

    await page.goto('/plan/eigen', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('own-name').fill('Zwölf Wochen')
    await page.getByTestId('own-weeks').fill('12')
    await page.getByTestId('own-create-button').click()
    for (const wd of [1, 4]) {
      await page.getByTestId('own-day').selectOption(String(wd))
      await page.getByTestId('own-title').fill(wd === 1 ? 'Montag Beine' : 'Donnerstag Druck')
      await page.getByTestId('own-add-button').click()
      await expect(page.getByTestId('own-list')).toContainText(wd === 1 ? 'Montag Beine' : 'Donnerstag Druck')
    }
    let b = await block(page)
    const [mo, do_] = b.sessions.slice().sort((x: { day: number }, y: { day: number }) => x.day - y.day)
    for (const s of [mo, do_]) {
      await page.getByTestId(`own-ex-search-${s.id}`).fill('kniebeuge')
      await page.locator(`[data-testid^="own-ex-hit-"]`).first().click()
      await page.getByTestId(`own-ex-reps-${s.id}`).fill('5')
      await page.getByTestId(`own-ex-add-${s.id}`).click()
    }
    b = await block(page)
    expect(b.startDay, 'Beginn am Montag der ersten Woche').toBe(START)

    /** Erwartete erledigte Einheiten je Woche, aus dem, was hier getan wird. */
    const soll: Record<number, number> = {}
    const tue = async (w: number, wd: number) => {
      await clockTo(page, day(w, wd))
      await trainieren(page)
      soll[w] = (soll[w] ?? 0) + 1
    }

    for (let w = 1; w <= 12; w++) {
      if (w === 4) {
        // Ganze Woche ausgelassen (Urlaub).
        soll[w] = 0
        continue
      }
      if (w === 3) {
        await tue(w, 1)
        continue
      }
      if (w === 5) {
        // Donnerstag auf Samstag verschieben.
        await tue(w, 1)
        await clockTo(page, day(w, 2))
        await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
        await page.getByTestId(`cal-session-${do_.id}`).click()
        await page.getByTestId('cal-move-6').click()
        await page.getByTestId('cal-confirm').click()
        await expect(page.getByTestId(`cal-moved-${do_.id}`)).toBeVisible()
        // Am Donnerstag ist nichts offen.
        await clockTo(page, day(w, 4))
        await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
        await expect(page.getByTestId('session-player')).toHaveCount(0)
        await tue(w, 6)
        continue
      }
      if (w === 6) {
        // Montag verpasst, am Mittwoch nachgeholt.
        await clockTo(page, day(w, 3))
        await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
        await expect(page.getByTestId('cal-missed')).toBeVisible()
        await page.getByTestId(`cal-catchup-${mo.id}`).last().click()
        await trainieren(page)
        soll[w] = 1
        await tue(w, 4)
        continue
      }
      await tue(w, 1)
      await tue(w, 4)
    }

    // Wochenprüfung nach Woche 12 (Sonntag).
    await clockTo(page, day(12, 7), 20)
    for (let w = 1; w <= 12; w++) expect(await wochenpruefung(page, w), `Woche ${w}`).toContain(`${soll[w] ?? 0} von 2`)

    let a = await athlete(page)
    const done = Object.values(soll).reduce((x, y) => x + y, 0)
    expect(a.trainingBlocks[0].completions).toHaveLength(done)
    expect(a.workouts).toHaveLength(done)
    expect(a.diary.flatMap((e: { sessions: unknown[] }) => e.sessions)).toHaveLength(done)

    // Woche 13: Block zu Ende. Bericht, Nachmessung, Abschliessen.
    await clockTo(page, day(13, 1))
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('block-next')).toBeVisible()
    await expect(page.getByTestId('block-report')).toContainText(`${done} von 24`)
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('session-player')).toHaveCount(0)
    await page.goto('/plan', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('hub-week')).toContainText(/.+/)

    await messen(page, 'countermovement_jump', [39, 40, 38])
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('block-close').click()
    await expect(page.getByTestId('block-closed')).toBeVisible()
    a = await athlete(page)
    expect(a.results.filter((r: { testSlug: string }) => r.testSlug === 'countermovement_jump')).toHaveLength(2)

    // Neun Wochen später (nach der Zeitumstellung): die Nachmessung ist überfällig.
    await clockTo(page, day(22, 3))
    await page.goto('/verlauf/erinnerungen', { waitUntil: 'domcontentloaded' })
    await page.getByRole('checkbox').first().check()
    // Zweite Messung am 29.03., heute 02.06.: seit 9 Wochen.
    await expect(page.getByText(/seit 9 Wochen nicht mehr getestet/)).toBeVisible()
    await page.goto('/woche', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('week-review-due')).toBeVisible()
  })

  test('Bibliotheksplan: acht Wochen, Blockende, Planwechsel, noch vier Wochen', async ({ page }) => {
    await page.clock.install({ time: new Date(`${START}T07:00:00+01:00`) })
    await openGuest(page)
    const uebernehmen = async (id: string) => {
      await page.goto(`/plan/programme/${id}`, { waitUntil: 'domcontentloaded' })
      await page.getByTestId('prog-adopt-button').click()
      const aktiv = async () => (await athlete(page)).trainingBlocks.filter((b: { status: string; libraryPlanId: string }) => b.status === 'active' && b.libraryPlanId === id).length
      if ((await aktiv()) === 0) await page.getByTestId('prog-adopt-button').click()
      await expect.poll(aktiv).toBe(1)
    }
    await uebernehmen('PLN_STR_BASE_8W')
    let n = 0
    const soll: Record<number, number> = {}
    /** Alle Termine der Blockwoche trainieren, ausser denen, die `skip` auslässt. */
    const woche = async (w: number, blockW: number, skip: number[] = []) => {
      await clockTo(page, day(w, 1))
      await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
      const b = await block(page)
      const tage = occurrences(b).filter((o) => o.week === blockW).map((o) => o.date)
      for (const [i, d] of tage.entries()) {
        if (skip.includes(i)) continue
        await clockTo(page, d)
        await trainieren(page)
        soll[blockW] = (soll[blockW] ?? 0) + 1
        n++
      }
      return tage.length
    }
    let geplant = 0
    for (let w = 1; w <= 8; w++) geplant = await woche(w, w, w === 3 ? [1] : w === 6 ? [0, 1, 2] : [])
    await clockTo(page, day(8, 7), 20)
    for (let w = 1; w <= 8; w++) expect(await wochenpruefung(page, w), `Woche ${w}`).toContain(`${soll[w] ?? 0} von ${geplant}`)

    await clockTo(page, day(9, 1))
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('block-next')).toBeVisible()
    await uebernehmen('PLN_HYP_GK_8W')
    for (const k of Object.keys(soll)) delete soll[Number(k)]
    // Der neue Block beginnt am Montag der Woche 9 oder danach.
    const start = (await block(page)).startDay
    expect(start).toBe(day(9, 1))
    for (let w = 9; w <= 12; w++) geplant = await woche(w, w - 8)
    await clockTo(page, day(12, 7), 20)
    for (let w = 1; w <= 4; w++) expect(await wochenpruefung(page, w), `Woche ${w}`).toContain(`${soll[w] ?? 0} von ${geplant}`)

    const a = await athlete(page)
    expect(a.trainingBlocks).toHaveLength(2)
    expect(a.trainingBlocks.flatMap((b: { completions: unknown[] }) => b.completions)).toHaveLength(n)
    expect(a.diary.flatMap((e: { sessions: unknown[] }) => e.sessions)).toHaveLength(n)
  })
})
