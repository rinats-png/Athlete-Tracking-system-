import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { addSeconds, elapsedS, isDone, parseQuickTimer, pause, remainingS, resume, startCountdown, startStopwatch } from '../src/domain/quickTimer'

/** Timer für überall: Countdown und Stoppuhr, gegen die Wanduhr, auf jedem Bildschirm. */

test.describe('Timer: Fachlogik', () => {
  test('Countdown gegen die Wanduhr, Pause hält an, ±15 s nie unter die gelaufene Zeit', () => {
    const t0 = 1_000_000
    let t = startCountdown(90, t0)
    expect(remainingS(t, t0 + 30_000)).toBe(60)
    t = pause(t, t0 + 30_000)
    expect(remainingS(t, t0 + 90_000)).toBe(60)
    t = resume(t, t0 + 90_000)
    expect(remainingS(t, t0 + 100_000)).toBe(50)
    expect(addSeconds(t, 15, t0 + 100_000).durationS).toBe(105)
    expect(addSeconds(t, -200, t0 + 100_000).durationS).toBe(40)
    expect(isDone(t, t0 + 200_000)).toBe(true)
    expect(remainingS(t, t0 + 200_000)).toBe(0)
  })

  test('Stoppuhr zählt hoch, ohne Ende; Gespeichertes wird geprüft', () => {
    const s = startStopwatch(0)
    expect(elapsedS(s, 65_000)).toBe(65)
    expect(remainingS(s, 65_000)).toBeNull()
    expect(isDone(s, 9_999_999)).toBe(false)
    expect(parseQuickTimer({ kind: 'countdown', startedAt: 1, durationS: 60, pausedAt: null, pausedMs: 0 })).not.toBeNull()
    expect(parseQuickTimer({ kind: 'countdown', startedAt: 1, pausedMs: 0 })).toBeNull()
    expect(parseQuickTimer('kaputt')).toBeNull()
  })
})

test.describe('Timer: Bildschirm', () => {
  test('aus dem Plus-Knopf starten, schliessen, auf einem anderen Bildschirm weiterlaufen sehen, beenden', async ({ page }) => {
    await openDemo(page)
    await page.getByRole('button', { name: 'Schnellaktionen öffnen' }).click()
    await page.getByTestId('orb-timer').filter({ visible: true }).click()
    // Das Feld selbst: «quick-timer» trägt auch die Kachel unter «Sofort los».
    await expect(page.getByRole('dialog', { name: 'Timer' })).toBeVisible()
    await page.getByTestId('quick-timer-90').click()
    await expect(page.getByTestId('quick-timer-time')).toContainText(/1:[23]\d/)
    await page.getByTestId('quick-timer-plus').click()
    await page.getByTestId('quick-timer-close').click()
    await expect(page.getByTestId('quick-timer-pill')).toBeVisible()
    await page.goto('/tests', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('quick-timer-pill')).toContainText(/1:[34]\d/)
    await page.getByTestId('quick-timer-pill').click()
    await page.getByTestId('quick-timer-stop').click()
    await page.getByTestId('quick-timer-close').click()
    await expect(page.getByTestId('quick-timer-pill')).toHaveCount(0)
  })

  test('Stoppuhr aus «Sofort los» auf Heute', async ({ page }) => {
    await openDemo(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('quick-timer').click()
    await page.getByTestId('quick-timer-stopwatch').click()
    await expect(page.getByTestId('quick-timer-time')).toBeVisible()
    await expect.poll(async () => page.getByTestId('quick-timer-time').textContent()).not.toBe('0:00')
  })
})
