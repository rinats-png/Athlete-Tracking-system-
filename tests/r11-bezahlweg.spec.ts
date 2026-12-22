import { readFileSync } from 'node:fs'
import { expect, test, type Page, type Route } from '@playwright/test'
import { openGuest } from './helpers'
import { checkoutConflict, customerFields, mayTakeOverRow, planFamily, planFamilyOfPlan, planRank, planWebhook, subscriptionState } from '../supabase/functions/_shared/stripe'

/**
 * R11.11 — Abläufe des Bezahlwegs mit gestubbtem Server (keine echte Zahlung):
 * Abo aktiv, abgelaufen, Funkloch am Verlängerungstag, Rückkehr aus der Kasse,
 * Stufenwechsel eines Trainers, kein Doppelabo (M-06), Webhook liest Abos
 * frisch (M-07). Der Bezahlweg wird über den Gerätespeicher eingeschaltet
 * (`kydon.billing.mode=on`), weil der Prüfbau ohne ihn läuft.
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

// =============================================================================
// M-06 — kein Doppelabo: create-checkout lehnt ab, change-plan wechselt
// =============================================================================

const src = (name: string) => readFileSync(new URL(`../supabase/functions/${name}/index.ts`, import.meta.url), 'utf8')
const PLUS = { product: 'athlete_plus', status: 'active', stripe_subscription_id: 'sub_plus' }

test.describe('M-06: Doppelabo (Server, ohne Netz)', () => {
  test('dieselbe Stufe läuft schon → already_owned, auch in Probe und Zahlungsverzug', () => {
    expect(checkoutConflict([PLUS], { product: 'athlete_plus', interval: 'yearly' })).toBe('already_owned')
    expect(checkoutConflict([PLUS], { product: 'athlete_plus', interval: 'monthly' })).toBe('already_owned')
    expect(checkoutConflict([{ ...PLUS, status: 'trialing' }], { product: 'athlete_plus', interval: 'yearly' })).toBe('already_owned')
    expect(checkoutConflict([{ ...PLUS, status: 'past_due' }], { product: 'athlete_plus', interval: 'yearly' })).toBe('already_owned')
    expect(checkoutConflict([{ product: 'athlete_termin', status: 'active', stripe_subscription_id: null }], { product: 'athlete_termin', interval: 'once' })).toBe('already_owned')
  })

  test('anderes Athleten-Abo läuft → use_change_plan; Termin und Beendetes sperren nicht', () => {
    expect(checkoutConflict([PLUS], { product: 'athlete_pro', interval: 'yearly' })).toBe('use_change_plan')
    expect(checkoutConflict([PLUS], { product: 'athlete_elite', interval: 'monthly' })).toBe('use_change_plan')
    // Ein Einmalkauf trägt kein Abo: weder sperrt er ein Abo, noch sperrt ein Abo ihn.
    expect(checkoutConflict([{ product: 'athlete_termin', status: 'active', stripe_subscription_id: null }], { product: 'athlete_plus', interval: 'yearly' })).toBeNull()
    expect(checkoutConflict([PLUS], { product: 'athlete_termin', interval: 'once' })).toBeNull()
    // Gekündigt/abgelaufen: neu kaufen ist richtig.
    expect(checkoutConflict([{ ...PLUS, status: 'canceled' }], { product: 'athlete_pro', interval: 'yearly' })).toBeNull()
    expect(checkoutConflict([{ ...PLUS, status: 'expired' }], { product: 'athlete_plus', interval: 'yearly' })).toBeNull()
    // Plus ohne Stripe-Abo (Gutschrift): kein Wechsel möglich, Kasse frei.
    expect(checkoutConflict([{ ...PLUS, stripe_subscription_id: null }], { product: 'athlete_pro', interval: 'yearly' })).toBeNull()
    // Athlet und Trainer sind zwei Familien.
    expect(checkoutConflict([PLUS], { product: 'coach_start', interval: 'yearly' })).toBeNull()
    expect(checkoutConflict([{ product: 'coach_start', status: 'active', stripe_subscription_id: 'sub_c' }], { product: 'coach_team', interval: 'yearly' })).toBe('use_change_plan')
    expect(checkoutConflict([], { product: 'athlete_pro', interval: 'yearly' })).toBeNull()
  })

  test('Familien und Rang: Plus < Pro < Elite, Termin wechselt nicht', () => {
    expect(planFamily('athlete_plus')).toBe('athlete')
    expect(planFamily('athlete_termin')).toBeNull()
    expect(planFamily('coach_club')).toBe('coach')
    expect(planRank('athlete_plus')).toBeLessThan(planRank('athlete_pro'))
    expect(planRank('athlete_pro')).toBeLessThan(planRank('athlete_elite'))
    expect(planRank('coach_start')).toBeLessThan(planRank('coach_team'))
    expect(planRank('athlete_termin')).toBe(-1)
    expect(planFamilyOfPlan('pro')).toBe('athlete')
    expect(planFamilyOfPlan('coach_team')).toBe('coach')
    expect(planFamilyOfPlan('termin')).toBeNull()
    expect(planFamilyOfPlan(undefined)).toBeNull()
  })

  test('create-checkout prüft den Bestand, bevor es eine Kasse anlegt', () => {
    const s = src('create-checkout')
    const read = s.indexOf(".from('entitlements')")
    const conflict = s.indexOf('checkoutConflict(')
    const session = s.indexOf("stripePost('checkout/sessions'")
    expect(read, 'Bestand gelesen').toBeGreaterThan(0)
    expect(s).toMatch(/return json\(req, \{ error: conflict \}, 409\)/)
    expect(conflict, 'Prüfung vor der Kasse').toBeLessThan(session)
    expect(read).toBeLessThan(conflict)
    // Gelesen mit dem Token des Aufrufers (RLS), nicht mit dem Dienstschlüssel.
    expect(s).not.toContain('SUPABASE_SERVICE_ROLE_KEY')
  })

  test('M-13: ein bekannter Stripe-Kunde zahlt wieder — kein neuer Kunde je Kasse', () => {
    // Der neueste bekannte Kunde; customer und customer_email schliessen sich bei Stripe aus.
    expect(customerFields(['cus_neu', 'cus_alt'], 'a@b.test')).toEqual({ customer: 'cus_neu', 'customer_update[address]': 'auto', 'customer_update[name]': 'auto' })
    expect(customerFields([null, 'cus_alt'], 'a@b.test').customer).toBe('cus_alt')
    // Nichts Brauchbares bekannt: neuer Kunde über die Adresse, wie bisher.
    expect(customerFields([], 'a@b.test')).toEqual({ customer_email: 'a@b.test' })
    expect(customerFields(['', 'kein_kunde', 42], 'a@b.test')).toEqual({ customer_email: 'a@b.test' })
    expect(customerFields([], undefined)).toEqual({})
    const s = src('create-checkout')
    expect(s).toContain('customerFields(')
    expect(s).not.toMatch(/fields\.customer_email\s*=/)
    // Gelesen werden nur die eigenen Zeilen, auch hier mit dem Token des Aufrufers.
    expect(s).toMatch(/select\('stripe_customer_id'\)\s*\.eq\('user_id', userId\)/)
  })

  test('change-plan wechselt Athleten- wie Trainerstufen und löscht keine laufende Zielzeile', () => {
    const s = src('change-plan')
    expect(s).toContain('planFamilyOfPlan(body.plan)')
    expect(s).not.toMatch(/isCoachProduct\(choice\.product\)/)
    expect(s).toMatch(/planFamily\(choice\.product\) !== family/)
    const guard = s.indexOf("error: 'already_owned'")
    expect(guard, 'Doppelzeile abgelehnt').toBeGreaterThan(0)
    // (Die Rücknahme einer Vormerkung steht davor und wechselt nichts.)
    expect(guard, 'vor dem Abo-Plan der Herabstufung').toBeLessThan(s.indexOf("stripePost('subscription_schedules'"))
    expect(guard, 'vor der Hochstufung').toBeLessThan(s.indexOf('upgradeFields('))
    expect(guard).toBeLessThan(s.indexOf("from('entitlements').delete()"))
    // Plätze und Zählstand gibt es nur bei Trainern.
    expect(s).toMatch(/family === 'coach' \? await admin\.from\('teams'\)/)
    expect(s).toMatch(/if \(family === 'coach'\) await admin\.from\('coach_usage'\)/)
    // Preise weiter nur aus der Umgebung.
    expect(s).toContain('env(priceEnvName(target, interval))')
  })
})

// =============================================================================
// M-07 — Webhook: Status aus dem Abo, verzögerte Zahlung, Reihenfolge
// =============================================================================

const evt = (type: string, object: Record<string, unknown>) => ({ type, data: { object } })
const META = { user_id: 'u1', product: 'athlete_plus', interval: 'yearly' }

test.describe('M-07: Webhook (Server, ohne Netz)', () => {
  test('Abo-Kasse: nie «aktiv» aus der Kasse — das Abo wird frisch gelesen, auch bei unbezahlt', () => {
    for (const payment_status of ['paid', 'unpaid', 'no_payment_required']) {
      expect(planWebhook(evt('checkout.session.completed', { mode: 'subscription', payment_status, subscription: 'sub_1', customer: 'cus_1', metadata: META }))).toEqual({
        kind: 'subscription',
        subscriptionId: 'sub_1',
        userId: 'u1',
        product: 'athlete_plus',
        customer: 'cus_1',
        deleted: false,
      })
    }
    expect(planWebhook(evt('checkout.session.completed', { mode: 'subscription', metadata: META }))).toEqual({ kind: 'ignore', reason: 'no_subscription' })
  })

  test('Einmalkauf: unbezahlt nichts, async_payment_succeeded schaltet frei, async_payment_failed nie', () => {
    const once = { mode: 'payment', customer: 'cus_1', metadata: { user_id: 'u1', product: 'athlete_termin', interval: 'once' } }
    expect(planWebhook(evt('checkout.session.completed', { ...once, payment_status: 'unpaid' }))).toEqual({ kind: 'ignore', reason: 'unpaid' })
    const paid = { kind: 'once', userId: 'u1', product: 'athlete_termin', customer: 'cus_1', interval: 'once' }
    expect(planWebhook(evt('checkout.session.completed', { ...once, payment_status: 'paid' }))).toEqual(paid)
    expect(planWebhook(evt('checkout.session.async_payment_succeeded', { ...once, payment_status: 'paid' }))).toEqual(paid)
    expect(planWebhook(evt('checkout.session.async_payment_failed', { ...once, payment_status: 'unpaid' }))).toEqual({ kind: 'ignore', reason: 'payment_failed' })
    expect(planWebhook(evt('checkout.session.async_payment_failed', { mode: 'subscription', subscription: 'sub_1', metadata: META }))).toEqual({ kind: 'ignore', reason: 'payment_failed' })
    expect(planWebhook(evt('checkout.session.completed', { mode: 'payment', payment_status: 'paid', metadata: {} }))).toEqual({ kind: 'ignore', reason: 'no_metadata' })
  })

  test('Abo-Ereignisse führen alle zum frischen Lesen; Unbekanntes wird nur bestätigt', () => {
    expect(planWebhook(evt('customer.subscription.updated', { id: 'sub_1', status: 'active', metadata: META }))).toMatchObject({ kind: 'subscription', subscriptionId: 'sub_1', deleted: false })
    expect(planWebhook(evt('customer.subscription.deleted', { id: 'sub_1', status: 'canceled' }))).toMatchObject({ kind: 'subscription', subscriptionId: 'sub_1', deleted: true })
    expect(planWebhook(evt('customer.subscription.updated', {}))).toEqual({ kind: 'ignore', reason: 'no_id' })
    expect(planWebhook(evt('invoice.paid', { id: 'in_1' }))).toEqual({ kind: 'ignore', reason: 'invoice.paid' })
  })

  test('der geschriebene Stand ist der des frisch gelesenen Abos', () => {
    const sub = {
      id: 'sub_1',
      status: 'canceled',
      customer: 'cus_1',
      start_date: 1_700_000_000,
      metadata: { user_id: 'u1', product: 'athlete_pro' },
      items: { data: [{ current_period_start: 1_700_000_000, current_period_end: 1_731_536_000, price: { id: 'price_pro_y', recurring: { interval: 'year' } } }] },
    }
    const state = subscriptionState(sub)
    // Ein spätes «completed» (Kasse sagte Plus) setzt ein gekündigtes Abo nicht wieder auf aktiv,
    // und nach einem Wechsel gilt die Stufe aus dem Abo, nicht die der alten Kasse.
    expect(state.status).toBe('canceled')
    expect(state.product).toBe('athlete_pro')
    expect(state.userId).toBe('u1')
    expect(state.patch).toEqual({
      status: 'canceled',
      current_period_end: new Date(1_731_536_000_000).toISOString(),
      current_period_start: new Date(1_700_000_000_000).toISOString(),
      started_at: new Date(1_700_000_000_000).toISOString(),
      stripe_price_id: 'price_pro_y',
      billing_interval: 'yearly',
    })
    // Verzögerte Zahlung beim Abo: «incomplete» schaltet nicht frei.
    expect(subscriptionState({ ...sub, status: 'incomplete' }).status).toBe('expired')
    expect(subscriptionState({ ...sub, status: 'past_due' }).status).toBe('past_due')
    // Gelöscht ist beendet, was immer das Abo sonst sagt.
    expect(subscriptionState({ ...sub, status: 'active' }, true).status).toBe('canceled')
  })

  test('ein altes Abo überschreibt nicht die Zeile eines neuen, laufenden Abos derselben Stufe', () => {
    expect(mayTakeOverRow(null, 'sub_old')).toBe(true)
    expect(mayTakeOverRow({ status: 'active', stripe_subscription_id: 'sub_new' }, 'sub_old')).toBe(false)
    expect(mayTakeOverRow({ status: 'past_due', stripe_subscription_id: 'sub_new' }, 'sub_old')).toBe(false)
    expect(mayTakeOverRow({ status: 'canceled', stripe_subscription_id: 'sub_new' }, 'sub_old')).toBe(true)
    expect(mayTakeOverRow({ status: 'active', stripe_subscription_id: 'sub_old' }, 'sub_old')).toBe(true)
    expect(mayTakeOverRow({ status: 'active', stripe_subscription_id: null }, 'sub_old')).toBe(true)
  })

  test('stripe-webhook: Signatur zuerst, dann Abo frisch lesen, nie «active» fest für Abos', () => {
    const s = src('stripe-webhook')
    const signature = s.indexOf('verifyStripeSignature(raw')
    const plan = s.indexOf('planWebhook(event)')
    const fetch = s.indexOf('stripeGet(`subscriptions/${encodeURIComponent(plan.subscriptionId)}`')
    const update = s.indexOf(".update(patch).eq('stripe_subscription_id'")
    expect(signature).toBeGreaterThan(0)
    expect(signature, 'Signatur vor allem anderen').toBeLessThan(plan)
    expect(fetch, 'Abo frisch gelesen').toBeGreaterThan(plan)
    expect(fetch, 'vor dem Schreiben').toBeLessThan(update)
    expect(s).toContain('subscriptionState(fresh.body, plan.deleted)')
    // «active» steht nur noch im Pfad des bezahlten Einmalkaufs.
    expect(s.match(/status: 'active'/g)?.length ?? 0).toBe(1)
    expect(s.indexOf("status: 'active'")).toBeLessThan(s.indexOf("STRIPE_SECRET_KEY"))
    // Stripe nicht erreichbar: 500, damit Stripe wiederholt — nie den Ereignisstand schreiben.
    expect(s).toMatch(/if \(!fresh\.ok\) \{[\s\S]*?return reply\(\{ error: 'stripe_unavailable' \}, 500\)/)
    expect(s).toContain('mayTakeOverRow(occupant, plan.subscriptionId)')
  })

  test('nach einer Kontolöschung: «Abo beendet» ohne Zeile legt nichts an und löst keine Wiederholungen aus', () => {
    const s = src('stripe-webhook')
    // Beendet und keine Zeile getroffen: 200, kein Upsert (sonst Fremdschlüssel → 500 → Stripe wiederholt tagelang).
    const noRow = s.indexOf("if ((updated?.length ?? 0) === 0 && plan.deleted) return reply({ ok: true, ignored: 'no_row' }, 200)")
    expect(noRow, 'Sonderfall beendetes Abo ohne Zeile').toBeGreaterThan(0)
    expect(noRow, 'vor dem Upsert des Abo-Zweigs').toBeLessThan(s.lastIndexOf(".upsert("))
    // Nutzer gelöscht (Fremdschlüssel 23503): bestätigt, nicht 500.
    expect(s).toMatch(/upsertError\?\.code === '23503'\) return reply\(\{ ok: true, ignored: 'unknown_user' \}, 200\)/)
  })
})

// =============================================================================
// M-06 in der Oberfläche
// =============================================================================

test.describe('M-06: Preisseite', () => {
  const plusRow = () => [{ product: 'athlete_plus', status: 'active', current_period_end: new Date(Date.now() + 200 * DAY).toISOString() }]

  test('Plus läuft, Pro gewählt: kein zweites Abo, sondern Wechsel mit Betrag von Stripe', async ({ page }) => {
    await openGuest(page)
    const calls: { fn: string; body: Record<string, unknown> }[] = []
    await server(page, plusRow, async (url, route) => {
      const fn = url.includes('/functions/v1/create-checkout') ? 'create-checkout' : url.includes('/functions/v1/change-plan') ? 'change-plan' : null
      if (!fn) return false
      const body = route.request().postDataJSON() as Record<string, unknown>
      calls.push({ fn, body })
      const [status, reply] =
        fn === 'create-checkout'
          ? [409, { error: 'use_change_plan' }]
          : body.action === 'preview'
            ? [200, { direction: 'up', amountEur: 24.5, interval: 'yearly', periodStart: 1, periodEnd: 2 }]
            : [200, { ok: true, direction: 'up', product: 'athlete_pro' }]
      await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(reply) })
      return true
    })
    await billingOn(page)
    await page.goto('/preise', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /Kydon Pro wählen/ }).click()
    const offer = page.getByTestId('plan-switch-offer')
    await expect(offer).toContainText('kein zweites')
    await expect(offer.getByTestId('plan-switch-preview')).toContainText('24,50')
    await offer.getByTestId('plan-switch-confirm').click()
    await expect(offer).toContainText('Gewechselt')
    expect(calls.map((c) => [c.fn, c.body])).toEqual([
      ['create-checkout', { plan: 'pro', interval: 'yearly' }],
      ['change-plan', { action: 'preview', plan: 'pro' }],
      ['change-plan', { action: 'apply', plan: 'pro' }],
    ])
  })

  test('laufende eigene Trainerstufe: Plus und Pro sind enthalten, nur Elite ist kaufbar', async ({ page }) => {
    await openGuest(page)
    await server(page, () => [{ product: 'coach_start', status: 'active', current_period_end: new Date(Date.now() + 200 * DAY).toISOString() }])
    await billingOn(page)
    await page.goto('/preise', { waitUntil: 'domcontentloaded' })
    for (const id of ['plus', 'pro']) {
      await expect(page.getByTestId(`included-${id}`)).toHaveText('In deiner Trainerstufe enthalten')
      await expect(page.getByTestId(`plan-${id}`).getByRole('button')).toHaveCount(0)
    }
    await expect(page.getByTestId('billing-status')).toContainText('Pro über deine Trainerstufe')
    await expect(page.getByRole('button', { name: /Kydon Elite wählen/ })).toBeEnabled()
  })

  test('ohne Betrag von Stripe kein Knopf, der Geld bewegt', async ({ page }) => {
    await openGuest(page)
    await server(page, plusRow, async (url, route) => {
      if (url.includes('/functions/v1/create-checkout')) {
        await route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'use_change_plan' }) })
        return true
      }
      if (url.includes('/functions/v1/change-plan')) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ direction: 'up', amountEur: null, interval: 'yearly' }) })
        return true
      }
      return false
    })
    await billingOn(page)
    await page.goto('/preise', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /Kydon Elite wählen/ }).click()
    const offer = page.getByTestId('plan-switch-offer')
    await expect(offer).toContainText('Ohne Betrag wechselt KYDON nicht')
    await expect(offer.getByTestId('plan-switch-confirm')).toHaveCount(0)
  })

  test('dieselbe Stufe läuft schon (zweites Gerät): verständlicher Hinweis statt Kasse', async ({ page }) => {
    await openGuest(page)
    let assigned = false
    await server(page, () => [], async (url, route) => {
      if (!url.includes('/functions/v1/create-checkout')) return false
      await route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'already_owned' }) })
      return true
    })
    await billingOn(page)
    await page.goto('/preise', { waitUntil: 'domcontentloaded' })
    page.on('framenavigated', (f) => {
      if (f === page.mainFrame() && f.url().includes('stripe.com')) assigned = true
    })
    await page.getByRole('button', { name: /Kydon Plus wählen/ }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'läuft in deinem Konto schon' })).toBeVisible()
    expect(assigned).toBe(false)
  })
})
