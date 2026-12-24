import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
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
