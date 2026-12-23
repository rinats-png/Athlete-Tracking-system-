import { readFileSync } from 'node:fs'
import { expect, test, type Page, type Route } from '@playwright/test'
import { blockFonts, openGuest } from './helpers'
import { FOUNDER_OFFER, founderOfferVisible } from '../src/data/pricingOffers'
import { founderCouponFields } from '../supabase/functions/_shared/stripe'
import {
  cohortContribution,
  cohortKeyOf,
  cohortStanding,
  type CohortDistribution,
  type CohortSource,
} from '../src/domain/communityCohort'

/**
 * R12.1a — Funktionen, die in der R11-Matrix in Zustand 0–3 standen.
 *
 * Jeder Ablauf läuft über die echte Oberfläche, aber gegen einen
 * NACHGEBILDETEN Dienst (Supabase- und Stripe-Antworten hier gestellt). Nach
 * der Matrixregel aus R11 hebt das höchstens auf Zustand 4; ein Durchlauf
 * gegen das echte Projekt ist nicht Teil dieses Pakets.
 */

const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test', aud: 'authenticated' }
const DAY = 86_400_000

// --- K03 Passwort vergessen: der erste Teil, die Anforderung der Mail ---------

/** Ein Gerät ohne Konto vor der Anmeldung; nur `/auth/v1/recover` antwortet. */
async function signInScreen(page: Page, recover: (route: Route) => Promise<void>) {
  await blockFonts(page)
  await page.route('**/*.supabase.co/**', async (route) => {
    if (route.request().url().includes('/auth/v1/recover')) return recover(route)
    return route.abort()
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => {
    localStorage.clear()
    localStorage.setItem('kydon.theme', 'dark')
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  // Die Karte ist bedienbar erst, wenn die Punkte sie gebildet haben (`inert` bis dahin).
  await expect(page.locator('[data-state="formed"]')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Passwort vergessen?' })).toBeVisible()
}

const json = (route: Route, status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

test.describe('K03 Passwort vergessen: die Mail anfordern', () => {
  test('ohne Adresse geht nichts raus, und die App sagt, was fehlt — statt «unterwegs»', async ({ page }) => {
    let calls = 0
    await signInScreen(page, async (route) => {
      calls += 1
      await json(route, 200, {})
    })
    await page.getByRole('button', { name: 'Passwort vergessen?' }).click()
    await expect(page.getByRole('alert')).toContainText('Gib zuerst oben deine E-Mail-Adresse ein')
    await expect(page.getByText('ist eine Nachricht unterwegs')).toHaveCount(0)
    // Eine halbe Adresse ist auch keine.
    await page.getByLabel('E-Mail').fill('pruef@')
    await page.getByRole('button', { name: 'Passwort vergessen?' }).click()
    await expect(page.getByRole('alert')).toContainText('Gib zuerst oben deine E-Mail-Adresse ein')
    expect(calls).toBe(0)
  })

  test('mit Adresse: die Anfrage nennt Adresse und Rücksprung, die Antwort verrät kein Konto', async ({ page }) => {
    let body: { email?: string } | null = null
    let target = ''
    await signInScreen(page, async (route) => {
      body = route.request().postDataJSON() as { email?: string }
      target = new URL(route.request().url()).searchParams.get('redirect_to') ?? ''
      await json(route, 200, {})
    })
    await page.getByLabel('E-Mail').fill('  pruef@baseline.test ')
    await page.getByRole('button', { name: 'Passwort vergessen?' }).click()
    await expect(page.getByText('Wenn es ein Konto zu dieser Adresse gibt, ist eine Nachricht unterwegs.')).toBeVisible()
    expect(body!.email).toBe('pruef@baseline.test')
    // Der Rücksprung landet auf /profil; dort fängt der Wiederherstellungsbildschirm
    // den Anker ab, bevor das Tor eine Anmeldung verlangt (R11, S-02).
    expect(new URL(target).pathname).toBe('/profil')
  })

  test('ein Fehler des Dienstes zu einer Adresse sieht aus wie ein Erfolg — keine Kontoauskunft', async ({ page }) => {
    await signInScreen(page, (route) => json(route, 400, { code: 'user_not_found', msg: 'User not found' }))
    await page.getByLabel('E-Mail').fill('niemand@baseline.test')
    await page.getByRole('button', { name: 'Passwort vergessen?' }).click()
    await expect(page.getByText('ist eine Nachricht unterwegs')).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  })

  test('ohne Netz und bei zu vielen Anfragen: die App sagt es, statt eine Mail zu versprechen', async ({ page }) => {
    let mode: 'offline' | 'limit' = 'offline'
    await signInScreen(page, async (route) => {
      if (mode === 'offline') return route.abort()
      return json(route, 429, { code: 'over_email_send_rate_limit', msg: 'For security purposes, you can only request this after 60 seconds.' })
    })
    await page.getByLabel('E-Mail').fill('pruef@baseline.test')
    await page.getByRole('button', { name: 'Passwort vergessen?' }).click()
    await expect(page.getByRole('alert')).toContainText('Keine Verbindung')
    await expect(page.getByText('ist eine Nachricht unterwegs')).toHaveCount(0)

    mode = 'limit'
    await page.getByRole('button', { name: 'Passwort vergessen?' }).click()
    await expect(page.getByRole('alert')).toContainText('zu viele Links angefordert')
    await expect(page.getByText('ist eine Nachricht unterwegs')).toHaveCount(0)
  })
})

// --- Z03 Kasse und Kundenportal (Bezahlweg über den Gerätespeicher an) -------

type Row = { product: string; status: string; current_period_end: string | null }

async function billingServer(page: Page, options: { rows?: Row[]; signedIn?: boolean; extra?: (url: string, route: Route) => Promise<boolean> } = {}) {
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url()
    if (options.extra && (await options.extra(url, route))) return
    if (url.includes('/auth/v1/user')) return options.signedIn === false ? json(route, 401, { message: 'unauthorized' }) : json(route, 200, USER)
    if (url.includes('/rest/v1/entitlements')) return json(route, 200, options.rows ?? [])
    if (url.includes('/rest/v1/rpc/my_coach_plan_grant')) return json(route, 200, false)
    return route.abort()
  })
  // Stripe selbst ist hier nur das Ziel der Weiterleitung.
  await page.route('https://checkout.stripe.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Stripe Checkout (Prüffall)</title>' }))
  await page.route('https://billing.stripe.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Stripe Portal (Prüffall)</title>' }))
}

async function billingOn(page: Page, entitlements: { product: string; status: string; currentPeriodEnd: string | null }[] = []) {
  await page.evaluate((e) => {
    localStorage.setItem('kydon.billing.mode', 'on')
    localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: e, coachGrant: false, checkedAt: e.length > 0 ? new Date().toISOString() : null }))
  }, entitlements)
}

test.describe('Z03 Kasse, Abbruch, Fehler und Kundenportal', () => {
  test('Plus jährlich wählen: die Kasse wird angelegt, die App leitet zu Stripe — der Körper nennt nur Stufe und Takt', async ({ page }) => {
    await openGuest(page)
    let sent: unknown = null
    await billingServer(page, {
      extra: async (url, route) => {
        if (!url.includes('/functions/v1/create-checkout')) return false
        sent = route.request().postDataJSON()
        await json(route, 200, { url: 'https://checkout.stripe.com/c/pay/cs_test_pruef' })
        return true
      },
    })
    await billingOn(page)
    await page.goto('/preise', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('billing-status')).toContainText('Deine Stufe: kostenlos')
    await page.getByRole('button', { name: /Kydon Plus wählen/ }).click()
    await page.waitForURL(/checkout\.stripe\.com/)
    expect(sent).toEqual({ plan: 'plus', interval: 'yearly' })
  })

  test('Rückkehr nach Abbruch: «nichts wurde belastet», die Stufe bleibt kostenlos', async ({ page }) => {
    await openGuest(page)
    await billingServer(page)
    await billingOn(page)
    await page.goto('/preise?checkout=cancel', { waitUntil: 'domcontentloaded' })
    const status = page.getByTestId('billing-status')
    await expect(status).toContainText('Abgebrochen. Nichts wurde belastet.')
    await expect(status).toContainText('Deine Stufe: kostenlos')
  })

  test('Kasse scheitert, kein Netz, nicht angemeldet: jeweils eine eigene Auskunft und keine Weiterleitung', async ({ page }) => {
    await openGuest(page)
    let answer: 'failed' | 'offline' = 'failed'
    await billingServer(page, {
      extra: async (url, route) => {
        if (!url.includes('/functions/v1/create-checkout')) return false
        if (answer === 'offline') await route.abort()
        else await json(route, 502, { error: 'checkout_failed' })
        return true
      },
    })
    await billingOn(page)
    await page.goto('/preise', { waitUntil: 'domcontentloaded' })
    const buy = page.getByRole('button', { name: /Kydon Plus wählen/ })
    await buy.click()
    await expect(page.getByRole('alert').filter({ hasText: 'Die Kasse konnte nicht geöffnet werden' })).toBeVisible()
    answer = 'offline'
    await buy.click()
    await expect(page.getByRole('alert').filter({ hasText: 'Zum Kaufen braucht es Netz' })).toBeVisible()
    expect(page.url()).toContain('/preise')
  })

  test('ohne Anmeldung beim Dienst: der Kauf verweist aufs Konto, statt eine Kasse zu öffnen', async ({ page }) => {
    await openGuest(page)
    let checkouts = 0
    await billingServer(page, {
      signedIn: false,
      extra: async (url, route) => {
        if (!url.includes('/functions/v1/create-checkout')) return false
        checkouts += 1
        await json(route, 200, { url: 'https://checkout.stripe.com/c/pay/cs_test_pruef' })
        return true
      },
    })
    await billingOn(page)
    await page.goto('/preise', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /Kydon Plus wählen/ }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'Zum Kaufen musst du angemeldet sein' })).toBeVisible()
    expect(checkouts).toBe(0)
  })

  test('Abo verwalten: mit laufendem Abo öffnet das Profil das Kundenportal bei Stripe', async ({ page }) => {
    await openGuest(page)
    const end = new Date(Date.now() + 200 * DAY).toISOString()
    let portal = 0
    await billingServer(page, {
      rows: [{ product: 'athlete_plus', status: 'active', current_period_end: end }],
      extra: async (url, route) => {
        if (!url.includes('/functions/v1/billing-portal')) return false
        portal += 1
        await json(route, 200, { url: 'https://billing.stripe.com/p/session/test_pruef' })
        return true
      },
    })
    await billingOn(page, [{ product: 'athlete_plus', status: 'active', currentPeriodEnd: end }])
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Deine Stufe: Kydon Plus').first()).toBeVisible()
    await page.getByRole('button', { name: 'Abo verwalten' }).click()
    await page.waitForURL(/billing\.stripe\.com/)
    expect(portal).toBe(1)
  })
})

// --- Z04 Gründerpreis ----------------------------------------------------------

test.describe('Z04 Gründerpreis', () => {
  test('der Hinweis erscheint nur mit Schalter UND eingeschaltetem Bezahlweg', () => {
    expect(founderOfferVisible('on', true)).toBe(true)
    // Bis R12: Rabatt unter «Noch kann nichts gekauft werden».
    expect(founderOfferVisible('on', false)).toBe(false)
    expect(founderOfferVisible(undefined, true)).toBe(false)
    expect(founderOfferVisible('off', true)).toBe(false)
    expect(founderOfferVisible('ON', true)).toBe(false)
  })

  test('die Zahlen des Angebots stehen in der Preisliste, nicht im Bildschirm', () => {
    const screen = readFileSync('src/features/profile/PricingScreen.tsx', 'utf-8')
    expect(screen).toContain('founderOfferVisible(import.meta.env?.VITE_FOUNDER_OFFER, billing.enabled)')
    expect(screen).toMatch(/percent: FOUNDER_OFFER\.percentOff, count: FOUNDER_OFFER\.firstCoaches/)
    expect(Object.keys(FOUNDER_OFFER).sort()).toEqual(['firstCoaches', 'percentOff'])
  })

  test('der Gutschein gilt an der Kasse nur für Trainerstufen und nur, wenn einer hinterlegt ist', () => {
    const fields = { mode: 'subscription', 'line_items[0][price]': 'price_x' }
    for (const product of ['coach_start', 'coach_team', 'coach_pro', 'coach_club']) {
      expect(founderCouponFields(fields, product, 'FOUNDER30')).toEqual({ ...fields, 'discounts[0][coupon]': 'FOUNDER30' })
    }
    for (const product of ['athlete_plus', 'athlete_pro', 'athlete_elite', 'athlete_termin', 'coach_free', 'irgendwas', null]) {
      expect(founderCouponFields(fields, product, 'FOUNDER30'), String(product)).toBeNull()
    }
    expect(founderCouponFields(fields, 'coach_start', '')).toBeNull()
    expect(founderCouponFields(fields, 'coach_start', undefined)).toBeNull()
    // Die übergebenen Felder bleiben unverändert: der zweite Versuch ohne Gutschein braucht sie.
    expect(fields).toEqual({ mode: 'subscription', 'line_items[0][price]': 'price_x' })
  })

  test('create-checkout: ist der Gutschein aufgebraucht, folgt ein Versuch ohne ihn — der Trainer sieht keinen Fehler', () => {
    const s = readFileSync('supabase/functions/create-checkout/index.ts', 'utf-8')
    expect(s).toContain("founderCouponFields(fields, choice.product, env('STRIPE_COUPON_FOUNDER'))")
    expect(s).toMatch(/if \(withFounder && !res\.ok\) res = await stripePost\('checkout\/sessions', secretKey, fields\)/)
  })
})

// --- E12 Community-Kohortenvergleich: nur die Regeln, ohne Server -------------
//
// Alle Zahlen hier sind PRÜFDATEN, keine Normen: die Verteilung ist erfunden,
// damit sich die Rechnung nachprüfen lässt.

test.describe('E12 Kohortenregeln (ohne Server)', () => {
  const base: CohortSource = {
    testSlug: 'cooper_12min',
    performedAt: '2026-11-03T09:00:00.000Z',
    values: { distanceM: 2650 },
    metrics: {},
    ageYears: 34,
    sex: 'female',
    protocol: { version: '1.0', method: 'hand_stopwatch', tester: 'Name', deviation: '', abortReason: '', invalidAttempts: [] },
  }
  const withProtocol = (patch: Partial<CohortSource['protocol']>): CohortSource => ({
    ...base,
    protocol: { ...base.protocol, ...patch },
  })

  test('ein vollständiges Ergebnis trägt de-identifiziert bei', () => {
    const out = cohortContribution(base, 'distanceM', true)
    expect(out).toEqual({
      ok: true,
      record: {
        testSlug: 'cooper_12min',
        metricKey: 'distanceM',
        protocolVersion: '1.0',
        method: 'hand_stopwatch',
        sex: 'female',
        ageBand: '30s',
        year: 2026,
        value: 2650,
      },
    })
    // Kein Tester, kein Datum, kein Alter, keine Notiz im Beitrag.
    const json = JSON.stringify(out)
    expect(json).not.toContain('Name')
    expect(json).not.toContain('2026-11-03')
    expect(json).not.toContain('34')
  })

  test('jede Voraussetzung aus §40 schliesst einzeln aus', () => {
    const reason = (source: CohortSource, consent = true, key = 'distanceM') => {
      const out = cohortContribution(source, key, consent)
      return out.ok ? 'ok' : out.reason
    }
    expect(reason(base, false)).toBe('no_consent')
    expect(reason({ ...base, testSlug: 'eigener_test' })).toBe('not_standardized')
    expect(reason(withProtocol({ version: null }))).toBe('protocol_unknown')
    expect(reason(withProtocol({ method: null }))).toBe('method_unknown')
    // Lichtschranke ist für den Cooper-Test in v1.0 nicht zugelassen.
    expect(reason(withProtocol({ method: 'light_gate' }))).toBe('method_unknown')
    expect(reason(withProtocol({ method: 'erfunden' }))).toBe('method_unknown')
    expect(reason(withProtocol({ deviation: 'Strecke 380 m' }))).toBe('protocol_deviation')
    expect(reason(withProtocol({ abortReason: 'Wadenkrampf' }))).toBe('protocol_deviation')
    expect(reason(base, true, 'vo2max_ml_kg_min')).toBe('no_value')
    expect(reason({ ...base, sex: null })).toBe('sex_unknown')
    expect(reason({ ...base, ageYears: null })).toBe('age_unknown')
    expect(reason({ ...base, ageYears: 17 })).toBe('minor')
    expect(reason({ ...base, ageYears: 18 })).toBe('ok')
  })

  test('abgeleitete Kennzahl geht vor dem Rohwert', () => {
    const out = cohortContribution({ ...base, metrics: { distanceM: 2700 } }, 'distanceM', true)
    expect(out.ok && out.record.value).toBe(2700)
  })

  const record = (value: number) => {
    const out = cohortContribution({ ...base, values: { distanceM: value } }, 'distanceM', true)
    if (!out.ok) throw new Error(out.reason)
    return out.record
  }
  const dist = (n: number): CohortDistribution => ({
    testSlug: 'cooper_12min',
    metricKey: 'distanceM',
    protocolVersion: '1.0',
    method: 'hand_stopwatch',
    sex: 'female',
    ageBand: '30s',
    n,
    quantiles: [
      { p: 10, value: 2000 },
      { p: 50, value: 2400 },
      { p: 90, value: 2800 },
    ],
  })

  test('ohne ausdrückliche Mindestgrösse wird nicht gelesen', () => {
    for (const bad of [0, -1, 2.5, Number.NaN]) {
      expect(() => cohortStanding(record(2600), dist(500), 'higher_is_better', bad)).toThrow(/minSample/)
    }
  })

  test('zu kleine Stichprobe: keine Norm, aber n wird genannt', () => {
    expect(cohortStanding(record(2600), dist(29), 'higher_is_better', 30)).toEqual({
      kind: 'insufficient',
      n: 29,
      minSample: 30,
    })
    expect(cohortStanding(record(2600), dist(30), 'higher_is_better', 30).kind).toBe('standing')
  })

  test('nur gleiche Messung wird verglichen', () => {
    const other = { ...dist(500), method: 'light_gate' as const }
    expect(cohortStanding(record(2600), other, 'higher_is_better', 30)).toEqual({ kind: 'mismatch' })
    expect(cohortStanding(record(2600), { ...dist(500), ageBand: '40s' }, 'higher_is_better', 30)).toEqual({
      kind: 'mismatch',
    })
    expect(cohortKeyOf(record(2600))).toBe(cohortKeyOf(dist(500)))
  })

  test('Lage wird zwischen den Punkten gelesen, ausserhalb nicht hochgerechnet', () => {
    expect(cohortStanding(record(2600), dist(500), 'higher_is_better', 30)).toEqual({
      kind: 'standing',
      n: 500,
      percentile: 70,
    })
    expect(cohortStanding(record(2400), dist(500), 'higher_is_better', 30)).toMatchObject({ percentile: 50 })
    expect(cohortStanding(record(1900), dist(500), 'higher_is_better', 30)).toEqual({
      kind: 'outside',
      n: 500,
      side: 'below',
      boundary: 10,
    })
    expect(cohortStanding(record(3000), dist(500), 'higher_is_better', 30)).toEqual({
      kind: 'outside',
      n: 500,
      side: 'above',
      boundary: 90,
    })
  })

  test('bei «kleiner ist besser» dreht die Lage', () => {
    // Gleiche Verteilung, als Zeit gelesen: der kleinere Wert ist der bessere.
    expect(cohortStanding(record(2600), dist(500), 'lower_is_better', 30)).toMatchObject({ percentile: 30 })
    expect(cohortStanding(record(1900), dist(500), 'lower_is_better', 30)).toEqual({
      kind: 'outside',
      n: 500,
      side: 'above',
      boundary: 90,
    })
  })

  test('die Platzhalterseite bleibt, solange kein Server liefert', () => {
    const screen = readFileSync('src/features/analysis/CommunityScreen.tsx', 'utf8')
    expect(screen).not.toContain('communityCohort')
  })
})
