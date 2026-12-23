import { expect, test } from '@playwright/test'
import { accessFor, PAYMENT_GRACE_DAYS, type Entitlement } from '../src/domain/entitlement'
import { openGuest } from './helpers'

/** Sieben Tage Kulanz nach gescheiterter Zahlung: ein ausgeschalteter Vorschlag. Die Meldung kommt immer. */

const failed: Entitlement = { product: 'athlete_plus', status: 'past_due', currentPeriodEnd: '2027-12-01T00:00:00.000Z', currentPeriodStart: '2026-12-01T00:00:00.000Z' }
const plan = (day: number, grace?: number) => accessFor('athlete', [failed], false, new Date(Date.UTC(2026, 11, 1 + day)), null, null, grace).athletePlan

test.describe('Kulanz', () => {
  test('ausgeschaltet ändert sich nichts', () => {
    expect(plan(1)).toBe('free')
  })

  test('eingeschaltet trägt die Stufe sieben Tage ab dem Scheitern, nicht länger', () => {
    expect([plan(6, PAYMENT_GRACE_DAYS), plan(7, PAYMENT_GRACE_DAYS)]).toEqual(['plus', 'free'])
  })

  test('ohne bekannten Beginn gibt es keine Frist', () => {
    expect(accessFor('athlete', [{ ...failed, currentPeriodStart: null }], false, new Date(Date.UTC(2026, 11, 2)), null, null, 7).athletePlan).toBe('free')
  })
})

test('gescheiterte Zahlung: die Meldung steht sofort auf der Startseite', async ({ page }) => {
  await openGuest(page)
  await expect(page.getByTestId('payment-failed')).toHaveCount(0)
  await page.evaluate((e) => {
    localStorage.setItem('kydon.billing.mode', 'on')
    localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: [e], coachGrant: false, checkedAt: null }))
  }, failed)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('payment-failed')).toContainText('Deine letzte Zahlung ist gescheitert')
  await expect(page.getByTestId('payment-failed')).toContainText('ruht')
})
