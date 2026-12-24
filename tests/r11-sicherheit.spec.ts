import { expect, test } from '@playwright/test'
import { OFFLINE_GRACE_DAYS, accessFor, activeProducts, billingModeFrom, type Entitlement } from '../src/domain/entitlement'
import { subscriptionsToCancel } from '../supabase/functions/_shared/stripe'
import { recoveryLinkOf } from '../src/lib/supabase/session'
import { blockFonts, openGuest, stubAuth } from './helpers'
import { leaveAnyway } from './syncServer'

/**
 * R11.10 / R11.11 — Befunde der Sicherheits- und Bezahlwegprüfung, je einer
 * mit Prüffall (docs/r11/sicherheit.md, docs/r11/monetarisierung.md).
 */

const ent = (product: Entitlement['product'], status: Entitlement['status'], end: string | null): Entitlement => ({ product, status, currentPeriodEnd: end })

test.describe('Bezahlweg: Schalter im Gerätespeicher', () => {
  test('der Speicher darf die Schranken einschalten, aber nie ausschalten (S-03)', () => {
    // Auslieferung mit Bezahlweg: kein Eintrag im Speicher nimmt ihn weg.
    expect(billingModeFrom('off', true)).toBe(true)
    expect(billingModeFrom(null, true)).toBe(true)
    expect(billingModeFrom('irgendwas', true)).toBe(true)
    // Auslieferung ohne Bezahlweg: der Speicher schaltet ihn für Prüffälle ein.
    expect(billingModeFrom('on', false)).toBe(true)
    expect(billingModeFrom('off', false)).toBe(false)
    expect(billingModeFrom(null, false)).toBe(false)
  })
})

test.describe('Bezahlweg: Funkloch am Verlängerungstag (M-05, Regel 8)', () => {
  const end = '2026-12-01T00:00:00Z'
  const before = '2026-11-20T08:00:00Z'
  const day = 86_400_000
  const at = (offsetDays: number) => new Date(Date.parse(end) + offsetDays * day)

  test('ein Abo, dessen Ende das Gerät nicht bestätigt hat, trägt die Frist lang weiter', () => {
    const list = [ent('athlete_plus', 'active', end)]
    expect(activeProducts(list, at(1), before).has('athlete_plus')).toBe(true)
    expect(activeProducts(list, at(OFFLINE_GRACE_DAYS - 0.01), before).has('athlete_plus')).toBe(true)
    expect(activeProducts(list, at(OFFLINE_GRACE_DAYS), before).has('athlete_plus')).toBe(false)
    expect(accessFor('athlete', list, false, at(2), null, before).athletePlan).toBe('plus')
  })

  test('hat das Gerät NACH dem Ende mit dem Server gesprochen, gilt dessen Stand ohne Frist', () => {
    const list = [ent('athlete_plus', 'active', end)]
    expect(activeProducts(list, at(1), '2026-12-01T06:00:00Z').size).toBe(0)
    // Ohne Zeitpunkt des letzten Abrufs (Altstand, Prüffälle): keine Frist.
    expect(activeProducts(list, at(1)).size).toBe(0)
  })

  test('gekündigt, abgelaufen oder in Verzug bekommt keine Frist', () => {
    for (const status of ['canceled', 'expired', 'past_due'] as const) {
      expect(activeProducts([ent('athlete_plus', status, end)], at(1), before).size, status).toBe(0)
    }
  })
})

test.describe('Kontolöschung beendet laufende Abos (S-01)', () => {
  test('alles ausser «canceled» ist Anwärter — auch «expired» (unpaid, paused, incomplete); jedes nur einmal', () => {
    expect(
      subscriptionsToCancel([
        { status: 'active', stripe_subscription_id: 'sub_a' },
        { status: 'trialing', stripe_subscription_id: 'sub_b' },
        { status: 'past_due', stripe_subscription_id: 'sub_c' },
        { status: 'active', stripe_subscription_id: 'sub_a' },
        { status: 'canceled', stripe_subscription_id: 'sub_d' },
        { status: 'expired', stripe_subscription_id: 'sub_e' },
        { status: 'active', stripe_subscription_id: null },
        { status: 'active', stripe_subscription_id: '' },
      ]),
    ).toEqual(['sub_a', 'sub_b', 'sub_c', 'sub_e'])
  })
})

test.describe('Passwort zurücksetzen: der Rücksprung aus der Mail (S-02)', () => {
  test('erkennt den Wiederherstellungslink und den abgelaufenen Link — und sonst nichts', () => {
    expect(recoveryLinkOf('#access_token=x&refresh_token=y&type=recovery')).toBe('session')
    expect(recoveryLinkOf('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')).toBe('error')
    expect(recoveryLinkOf('')).toBeNull()
    expect(recoveryLinkOf('#abc123')).toBeNull() // Teambeitritt trägt den Code im Anker
    expect(recoveryLinkOf('#access_token=x&type=signup')).toBeNull()
  })

  // Ein Zugriffstoken in der Form, die der Dienst schickt (drei Teile).
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test', exp: Math.floor(Date.now() / 1000) + 3600, aud: 'authenticated', role: 'authenticated' })}.c2ln`

  async function coldDevice(page: import('@playwright/test').Page) {
    await blockFonts(page)
    await stubAuth(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => {
      localStorage.clear()
      localStorage.setItem('kydon.theme', 'dark')
      localStorage.setItem('kydon.locale', 'de')
      localStorage.setItem('kydon.intro', 'off')
      localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
    })
  }

  test('mit gültigem Link: neues Passwort setzen, danach angemeldet und der Anker ist weg', async ({ page }) => {
    await coldDevice(page)
    let newPassword: string | null = null
    await page.route('**/auth/v1/user', async (route) => {
      if (route.request().method() === 'PUT') newPassword = (route.request().postDataJSON() as { password?: string }).password ?? null
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test', aud: 'authenticated' }) })
    })
    await page.goto(`/profil#access_token=${jwt}&expires_at=${Math.floor(Date.now() / 1000) + 3600}&expires_in=3600&refresh_token=stub&token_type=bearer&type=recovery`, { waitUntil: 'domcontentloaded' })
    const screen = page.getByTestId('recovery-screen')
    await expect(screen.getByRole('heading', { name: 'Neues Passwort' })).toBeVisible()
    await expect(screen).toContainText('pruef@baseline.test')
    expect(page.url()).not.toContain('access_token')

    // Zu kurz: abgelehnt, bevor etwas den Server erreicht.
    await screen.getByLabel('Neues Passwort').fill('kurz')
    await screen.getByRole('button', { name: 'Passwort speichern' }).click()
    expect(newPassword).toBeNull()

    await screen.getByLabel('Neues Passwort').fill('ein-neues-passwort')
    await screen.getByRole('button', { name: 'Passwort speichern' }).click()
    await expect(page.getByRole('button', { name: /Eigenen Bestand anlegen/ })).toBeVisible()
    expect(newPassword).toBe('ein-neues-passwort')
    expect(await page.evaluate(() => localStorage.getItem('kydon.account.v1'))).toContain('pruef@baseline.test')
  })

  test('abgelaufener Link: kein Formular, sondern der Weg zurück zur Anmeldung', async ({ page }) => {
    await coldDevice(page)
    await page.goto('/profil#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired', { waitUntil: 'domcontentloaded' })
    const screen = page.getByTestId('recovery-screen')
    await expect(screen.getByRole('alert')).toContainText('abgelaufen')
    await expect(screen.getByLabel('Neues Passwort')).toHaveCount(0)
    await screen.getByRole('button', { name: 'Zurück zur Anmeldung' }).click()
    await expect(page.getByRole('button', { name: 'Passwort vergessen?' })).toBeVisible()
  })
})

test.describe('Abmelden nimmt die Freischaltungen des Kontos mit (S-04)', () => {
  test('nach dem Abmelden erbt das nächste Konto weder Stufe noch Trainerstand', async ({ page }) => {
    await openGuest(page)
    await page.evaluate(() => {
      localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: [{ product: 'athlete_pro', status: 'active', currentPeriodEnd: null }], coachGrant: false, checkedAt: '2026-12-01T00:00:00.000Z' }))
      localStorage.setItem('kydon.coachStatus.v1', JSON.stringify({ raw: {}, checkedAt: '2026-12-01T00:00:00.000Z' }))
    })
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
    await leaveAnyway(page)
    await expect(page.getByRole('button', { name: 'Passwort vergessen?' })).toBeVisible()
    const left = await page.evaluate(() => [localStorage.getItem('kydon.billing.v1'), localStorage.getItem('kydon.coachStatus.v1')])
    expect(left).toEqual([null, null])
    // Der Bestand bleibt (§32): Abmelden ist kein Leeren.
    expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).not.toBeNull()
  })
})
