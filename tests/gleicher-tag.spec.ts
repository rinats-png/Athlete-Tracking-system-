import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { moveToDay, resultDay } from '../src/domain/diary'
import { ergebnisse, messen, profilAngaben, tag } from './r12-ablauf-helfer'

/** Zwei Messungen desselben Tests am selben Tag: die später erfasste ist der Stand, nur die erste der Ausgangswert. */
test('zweite Messung am selben Tag: späterer Zeitpunkt, kein zweiter Ausgangswert, aktueller Wert überall', async ({ page }) => {
  test.setTimeout(90_000)
  await openGuest(page)
  await profilAngaben(page, 'Männlich', '1995-03-02')
  await messen(page, 'countermovement_jump', [38], tag(0))
  await expect(page.getByTestId('result-value-card')).toContainText('Ausgangswert')
  await messen(page, 'countermovement_jump', [40], tag(0))
  await expect(page.getByTestId('result-value-card')).toBeVisible()
  await expect(page.getByTestId('result-value-card')).not.toContainText('Ausgangswert')

  const beide = (await ergebnisse(page)).filter((r) => r.testSlug === 'countermovement_jump')
  const zeit = (wert: number) => beide.find((r) => r.score === wert)!.performedAt as string
  expect(zeit(40) > zeit(38)).toBe(true)

  await page.goto('/')
  await expect(page.getByTestId('today-changes')).toContainText('40 cm')
  await page.goto('/tests/countermovement_jump/details')
  await expect(page.getByTestId('test-last')).toContainText('40')
})

test('Tageswechsel: auf einen belegten Tag wird die Zeit eindeutig später, sonst bleibt die Uhrzeit', () => {
  const um = (day: string, uhr = '12:00:00') => new Date(`${day}T${uhr}`).toISOString()
  const da = [{ performedAt: um('2026-03-01') }, { performedAt: um('2026-03-01', '12:00:01') }]
  expect(moveToDay(um('2026-03-02'), '2026-03-01', da)).toBe(um('2026-03-01', '12:00:02'))
  expect(resultDay(moveToDay(um('2026-03-02'), '2026-03-01', da))).toBe('2026-03-01')
  expect(moveToDay(um('2026-03-02', '09:30:00'), '2026-02-27', da)).toBe(um('2026-02-27', '09:30:00'))
  expect(moveToDay(um('2026-03-01'), '2026-03-01', da)).toBe(um('2026-03-01'))
})

test('Wert korrigieren auf den Vortag: die verschobene Messung ist die spätere', async ({ page }) => {
  test.setTimeout(90_000)
  await openGuest(page)
  await profilAngaben(page, 'Männlich', '1995-03-02')
  await messen(page, 'countermovement_jump', [38], tag(-1))
  await messen(page, 'countermovement_jump', [40], tag(0))
  await page.getByRole('button', { name: 'Wert korrigieren' }).click()
  await page.getByLabel('Messtag').fill(tag(-1))
  await page.getByRole('button', { name: 'Korrektur speichern' }).click()
  await expect(page.getByTestId('result-value-card')).not.toContainText('Ausgangswert')
  const beide = (await ergebnisse(page)).filter((r) => r.testSlug === 'countermovement_jump')
  const zeit = (wert: number) => beide.find((r) => r.score === wert)!.performedAt as string
  expect(zeit(40) > zeit(38)).toBe(true)
})
