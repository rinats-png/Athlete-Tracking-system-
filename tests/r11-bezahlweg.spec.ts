import { expect, test, type Page, type Route } from '@playwright/test'
import { openGuest } from './helpers'

/**
 * R11.11 — Abläufe des Bezahlwegs mit gestubbtem Server (keine echte Zahlung):
 * Abo aktiv, abgelaufen, Funkloch am Verlängerungstag, Rückkehr aus der Kasse,
 * Stufenwechsel eines Trainers. Der Bezahlweg wird über den Gerätespeicher
 * eingeschaltet (`kydon.billing.mode=on`), weil der Prüfbau ohne ihn läuft.
 */

const DAY = 86_400_000
const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test', aud: 'authenticated' }

type Row = { product: string; status: string; current_period_end: string | null }

/** Dienst mit festen Freischaltungen; alles Übrige gilt als «kein Netz». */
async function server(page: Page, rows: () => Row[], extra?: (url: string, route: Route) => Promise<boolean>) {
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url()
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (extra && (await extra(url, route))) return
    if (url.includes('/auth/v1/user')) return json(200, USER)
    if (url.includes('/rest/v1/entitlements')) return json(200, rows())
    if (url.includes('/rest/v1/rpc/my_coach_plan_grant')) return json(200, false)
    return route.abort()
  })
}

async function billingOn(page: Page, stored?: { entitlements: { product: string; status: string; currentPeriodEnd: string | null }[]; checkedAt: string | null }) {
  await page.evaluate((s) => {
    localStorage.setItem('kydon.billing.mode', 'on')
    if (s) localStorage.setItem('kydon.billing.v1', JSON.stringify({ ...s, coachGrant: false }))
  }, stored ?? null)
}

test.describe('Athlet', () => {
  test('Abo aktiv laut Server: Plus-Merkmale offen, Pro-Merkmale zeigen die Schranke', async ({ page }) => {
    await openGuest(page)
    await server(page, () => [{ product: 'athlete_plus', status: 'active', current_period_end: new Date(Date.now() + 100 * DAY).toISOString() }])
    await billingOn(page)
    await page.goto('/training', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(page.getByTestId('gate-trainingLog')).toHaveCount(0)
    await page.goto('/ernaehrung', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('gate-nutrition')).toContainText('Kydon Pro')
  })

  test('Abo abgelaufen: der Server-Stand ersetzt die Gerätekopie, die Schranke sagt, dass die Daten bleiben', async ({ page }) => {
    await openGuest(page)
    await server(page, () => [{ product: 'athlete_plus', status: 'canceled', current_period_end: new Date(Date.now() - 3 * DAY).toISOString() }])
    await billingOn(page, { entitlements: [{ product: 'athlete_plus', status: 'active', currentPeriodEnd: new Date(Date.now() + 30 * DAY).toISOString() }], checkedAt: new Date(Date.now() - 40 * DAY).toISOString() })
    await page.goto('/training', { waitUntil: 'domcontentloaded' })
    const gate = page.getByTestId('gate-trainingLog')
    await expect(gate).toBeVisible()
    await expect(gate).toContainText('bleibt in deinem Bestand')
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.billing.v1') ?? '{}'))
    expect(stored.entitlements[0].status).toBe('canceled')
  })

  test('Funkloch am Verlängerungstag: das unbestätigte Ende sperrt nicht (Regel 8)', async ({ page }) => {
    await openGuest(page) // openGuest: Dienst nicht erreichbar
    await billingOn(page, {
      entitlements: [{ product: 'athlete_plus', status: 'active', currentPeriodEnd: new Date(Date.now() - 1 * DAY).toISOString() }],
      checkedAt: new Date(Date.now() - 10 * DAY).toISOString(),
    })
    await page.goto('/training', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(page.getByTestId('gate-trainingLog')).toHaveCount(0)
  })

  test('nach dem Ende bestätigt und dann offline: die Schranke steht', async ({ page }) => {
    await openGuest(page)
    await billingOn(page, {
      entitlements: [{ product: 'athlete_plus', status: 'active', currentPeriodEnd: new Date(Date.now() - 2 * DAY).toISOString() }],
      checkedAt: new Date(Date.now() - 1 * DAY).toISOString(),
    })
    await page.goto('/training', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('gate-trainingLog')).toBeVisible()
  })

  test('Rückkehr aus der Kasse: der Stand wird geholt und die neue Stufe genannt', async ({ page }) => {
    await openGuest(page)
    let paid = false
    await server(page, () => (paid ? [{ product: 'athlete_pro', status: 'active', current_period_end: new Date(Date.now() + 365 * DAY).toISOString() }] : []))
    await billingOn(page)
    paid = true // der Webhook hat inzwischen geschrieben
    await page.goto('/preise?checkout=success', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Deine Stufe: Kydon Pro')).toBeVisible()
    await page.goto('/ernaehrung', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(page.getByTestId('gate-nutrition')).toHaveCount(0)
  })
})

test.describe('Trainer: Stufenwechsel', () => {
  const status = {
    pool_owner: 'owner-1',
    is_owner: true,
    product: 'coach_start',
    limit: 10,
    seats: 1,
    measured: 4,
    window_start: new Date(Date.now() - 100 * DAY).toISOString(),
    over_limit_since: null,
    auto_upgrade: false,
    interval: 'yearly',
    period_end: new Date(Date.now() + 265 * DAY).toISOString(),
    scheduled_product: null,
    has_subscription: true,
    team: null,
  }

  test('Hochstufen: Vorschau mit Betrag von Stripe, dann Wechsel — der Körper nennt nur die Stufe', async ({ page }) => {
    await openGuest(page)
    const bodies: Record<string, unknown>[] = []
    await server(
      page,
      () => [{ product: 'coach_start', status: 'active', current_period_end: status.period_end }],
      async (url, route) => {
        if (!url.includes('/functions/v1/change-plan')) return false
        const body = route.request().postDataJSON() as Record<string, unknown>
        bodies.push(body)
        const reply =
          body.action === 'preview'
            ? { direction: 'up', amountEur: 123.45, interval: 'yearly', periodStart: 1, periodEnd: 2 }
            : { ok: true, direction: 'up', product: body.plan }
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply) })
        return true
      },
    )
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('radio', { name: 'Trainer' }).click()
    await page.evaluate((raw) => {
      localStorage.setItem('kydon.billing.mode', 'on')
      localStorage.setItem('kydon.coachStatus.v1', JSON.stringify({ raw, checkedAt: new Date().toISOString() }))
    }, status)
    await page.reload({ waitUntil: 'domcontentloaded' })
    const panel = page.getByTestId('coach-plan')
    await panel.getByRole('button', { name: /↑ Coach Team/ }).click()
    await expect(panel.getByTestId('plan-preview')).toContainText('123,45')
    await panel.getByTestId('plan-confirm').click()
    await expect(panel).toContainText('Gewechselt')
    expect(bodies).toEqual([
      { action: 'preview', plan: 'coach_team' },
      { action: 'apply', plan: 'coach_team' },
    ])
  })
})
