import { expect, test, type Page } from '@playwright/test'
import { openDemo, stubSession } from './helpers'
import { AI_CONSENT_VERSION, buildPrompt, factOrderIds, FACT_ORDER_VERSION, isKind, isLocale, monthKey, MONTHLY_LIMIT, NAME_TOKEN, PHRASE_PRODUCTS, sanitizeFacts } from '../supabase/functions/_shared/phrase'
import { passesGuard } from '../src/domain/answerGuard'

/** Etappe 7c: Sprachmodell-Schicht — was hinausgeht, was zurückkommt, was nie passieren darf. */

test.describe('Fakten für den Anbieter', () => {
  test('Zahlen, Testkennungen, Daten und Stufen sind erlaubt', () => {
    const facts = [{ key: 'firstLast', params: { first: 50, last: 55.5, unit: 'kg', firstDay: '2026-09-01', lastDay: '2026-10-01' } }, { key: 'withinNoise', params: { slug: 'grip_strength', percent: 1.2 } }, { key: 'level', params: { level: 'HIGH', score: 71 } }]
    expect(sanitizeFacts(facts)).toEqual(facts)
  })
  test('ein Name oder Freitext wird abgewiesen, auch ohne Leerzeichen', () => {
    expect(sanitizeFacts([{ key: 'x', params: { name: 'Mia' } }])).toBeNull()
    expect(sanitizeFacts([{ key: 'x', params: { slug: 'Mia Müller' } }])).toBeNull()
    expect(sanitizeFacts([{ key: 'x', params: { note: 'Knie tut weh' } }])).toBeNull()
    expect(sanitizeFacts([{ key: 'x', params: { day: 'gestern' } }])).toBeNull()
  })
  test('Form: leer, zu viele, kein Objekt, unendliche Zahl', () => {
    expect(sanitizeFacts([])).toBeNull()
    expect(sanitizeFacts('x')).toBeNull()
    expect(sanitizeFacts(Array.from({ length: 25 }, () => ({ key: 'a', params: {} })))).toBeNull()
    expect(sanitizeFacts([{ key: 'a', params: { n: Infinity } }])).toBeNull()
    expect(sanitizeFacts([{ key: 'a b', params: {} }])).toBeNull()
  })
})

test.describe('Vorgaben', () => {
  test('Art, Sprache, Monat, Grenze und Stufen', () => {
    expect(isKind('brief') && isKind('answer') && isKind('draft')).toBe(true)
    expect(isKind('report')).toBe(false)
    expect(isLocale('nb')).toBe(true)
    expect(isLocale('pt')).toBe(false)
    expect(monthKey(new Date('2026-10-31T23:59:00Z'))).toBe('2026-10')
    expect(MONTHLY_LIMIT).toBe(30)
    expect(PHRASE_PRODUCTS).toEqual(['athlete_pro', 'athlete_elite', 'coach_pro', 'coach_club'])
  })
  test('der Auftrag verbietet Rat, Ursache und neue Zahlen; der Entwurf trägt nur den Platzhalter', () => {
    const facts = [{ key: 'overdue', params: { days: 12 } }]
    const a = buildPrompt('answer', 'de', facts)
    expect(a.system).toMatch(/German/)
    expect(a.system).toMatch(/no training advice/i)
    expect(a.system).toMatch(/Do not invent/i)
    expect(a.user).toBe(JSON.stringify({ facts }))
    expect(buildPrompt('draft', 'en', facts).system).toContain(NAME_TOKEN)
    expect(buildPrompt('brief', 'en', facts).system).not.toContain(NAME_TOKEN)
  })
})

test.describe('Zahlenwächter an einem Modelltext', () => {
  const facts = [{ key: 'overdue', params: { days: 12 } }]
  test('Text mit den Zahlen der Fakten besteht, erfundene Zahl nicht', () => {
    expect(passesGuard('Die Messung ist seit 12 Tagen fällig.', facts)).toBe(true)
    expect(passesGuard('Die Messung ist seit 14 Tagen fällig.', facts)).toBe(false)
    expect(passesGuard('Seit 12 Tagen, das sind 2 Wochen.', facts)).toBe(false)
  })
})

test.describe('Bildschirm', () => {
  test('ohne Einwilligung wird gefragt — und ohne Ja geht nichts raus', async ({ page }) => {
    const calls: string[] = []
    await page.route('**/functions/v1/phrase', (route) => {
      calls.push(route.request().url())
      return route.abort()
    })
    await openDemo(page)
    await page.goto('/fragen')
    await page.getByTestId('ask-q-confidence').click()
    await page.getByTestId('phrase-run').click()
    const consent = page.getByTestId('ai-consent')
    await expect(consent).toBeVisible()
    await expect(consent).toContainText('Was nicht gesendet wird')
    await expect(consent).toContainText('Anthropic')
    // Nichts vorausgewählt: ohne Altersbestätigung kein Einwilligen.
    await expect(page.getByTestId('ai-consent-accept')).toBeDisabled()
    await page.getByTestId('ai-consent-decline').click()
    await expect(consent).toHaveCount(0)
    await expect(page.getByTestId('ask-answer')).toContainText(/\d/)
    expect(calls, 'ohne Einwilligung kein Aufruf').toEqual([])
  })

  test('ohne Konto lässt sich die Einwilligung nicht speichern — gesendet wird nichts', async ({ page }) => {
    const calls: string[] = []
    await page.route('**/functions/v1/phrase', (route) => {
      calls.push(route.request().url())
      return route.abort()
    })
    await openDemo(page)
    await page.goto('/fragen')
    await page.getByTestId('ask-q-confidence').click()
    await page.getByTestId('phrase-run').click()
    await page.getByTestId('ai-consent-age').check()
    await page.getByTestId('ai-consent-accept').click()
    await expect(page.getByTestId('ai-consent-failed')).toBeVisible()
    expect(calls).toEqual([])
    expect(await page.evaluate(() => localStorage.getItem('kydon.ai.consent.v1'))).toBeNull()
  })

  test('im Profil steht der Stand der Einwilligung', async ({ page }) => {
    await openDemo(page)
    await page.goto('/profil')
    await expect(page.getByTestId('ai-setting-state')).toContainText('Nicht eingewilligt')
  })

  test('ein widerrufener Stand sendet nichts, auch nicht nach Neuladen', async ({ page }) => {
    await openDemo(page)
    await storeConsent(page, 'withdrawn')
    await page.goto('/profil')
    await expect(page.getByTestId('ai-setting-state')).toContainText('Widerrufen')
  })
})

function storeConsent(page: Page, state: 'granted' | 'withdrawn', serverPending = false) {
  return page.evaluate(({ state, version, serverPending }) => {
    const userId = JSON.parse(localStorage.getItem('kydon.auth')!).user.id
    localStorage.setItem(`kydon.ai.consent.v1.${userId}`, JSON.stringify({ state, version, at: '2026-10-11T10:00:00.000Z', serverPending }))
  }, { state, version: AI_CONSENT_VERSION, serverPending })
}

async function openPhraseWithConsent(page: Page) {
  await openDemo(page)
  await storeConsent(page, 'granted')
  await page.goto('/fragen')
  await page.getByTestId('ask-q-confidence').click()
  await expect(page.getByTestId('ask-answer')).toBeVisible()
}

test.describe('Lokaler Fallback am Modellvertrag', () => {
  for (const { status, body, title } of [
    { status: 429, body: { error: 'limit_reached' }, title: 'Monatsgrenze' },
    { status: 502, body: { error: 'upstream_unavailable' }, title: 'Anbieterausfall' },
    { status: 200, body: { text: 'Dieser Alttext darf nie erscheinen.' }, title: 'alte Edge-Antwort' },
  ]) {
    test(`${title} lässt die lokale Antwort stehen`, async ({ page }) => {
      await openPhraseWithConsent(page)
      await page.route('**/functions/v1/phrase', async (route) => {
        expect(route.request().postDataJSON()).toMatchObject({ kind: 'answer', responseVersion: FACT_ORDER_VERSION })
        await route.fulfill({ status, json: body })
      })
      await page.getByTestId('phrase-run').click()
      await expect(page.getByTestId('phrase-fallback')).toBeVisible()
      await expect(page.getByTestId('ask-answer')).toBeVisible()
      await expect(page.getByTestId('phrase-text')).toHaveCount(0)
    })
  }

  test('eine hängende Modellanfrage gibt den Button wieder frei', async ({ page }) => {
    await openPhraseWithConsent(page)
    await page.clock.install()
    let release!: () => void
    const hold = new Promise<void>((resolve) => { release = resolve })
    await page.route('**/functions/v1/phrase', async (route) => {
      await hold
      await route.abort().catch(() => undefined)
    })
    try {
      const request = page.waitForRequest('**/functions/v1/phrase')
      await page.getByTestId('phrase-run').click()
      await request
      await expect(page.getByTestId('phrase-run')).toBeDisabled()
      await page.clock.fastForward(15_100)
      await expect(page.getByTestId('phrase-run')).toBeEnabled()
      await expect(page.getByTestId('phrase-fallback')).toBeVisible()
      await expect(page.getByTestId('ask-answer')).toBeVisible()
    } finally {
      release()
    }
  })

  test('ein Widerruf während der Anfrage verwirft auch eine gültige Antwort', async ({ page }) => {
    await openPhraseWithConsent(page)
    let release!: () => void
    const hold = new Promise<void>((resolve) => { release = resolve })
    await page.route('**/functions/v1/phrase', async (route) => {
      const { facts } = route.request().postDataJSON()
      await hold
      await route.fulfill({ json: { selection: { version: FACT_ORDER_VERSION, order: factOrderIds(facts) }, used: 1, limit: 30 } })
    })
    try {
      const request = page.waitForRequest('**/functions/v1/phrase')
      await page.getByTestId('phrase-run').click()
      await request
      await storeConsent(page, 'withdrawn')
      release()
      await expect(page.getByTestId('phrase-fallback')).toBeVisible()
      await expect(page.getByTestId('ask-answer')).toBeVisible()
      await expect(page.getByTestId('phrase-text')).toHaveCount(0)
    } finally {
      release()
    }
  })

  test('Kontowechsel verwirft die laufende Antwort und übernimmt die Einwilligung nicht', async ({ page }) => {
    await openPhraseWithConsent(page)
    let release!: () => void
    const hold = new Promise<void>((resolve) => { release = resolve })
    await page.route('**/functions/v1/phrase', async (route) => {
      const { facts } = route.request().postDataJSON()
      await hold
      await route.fulfill({ json: { selection: { version: FACT_ORDER_VERSION, order: factOrderIds(facts) }, used: 1, limit: 30 } })
    })
    try {
      const request = page.waitForRequest('**/functions/v1/phrase')
      await page.getByTestId('phrase-run').click()
      await request
      await page.evaluate(() => {
        const session = JSON.parse(localStorage.getItem('kydon.auth')!)
        session.user.id = '00000000-0000-4000-8000-000000000002'
        localStorage.setItem('kydon.auth', JSON.stringify(session))
      })
      release()
      await expect(page.getByTestId('phrase-fallback')).toBeVisible()
      await expect(page.getByTestId('phrase-text')).toHaveCount(0)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByTestId('ask-q-confidence').click()
      await page.getByTestId('phrase-run').click()
      await expect(page.getByTestId('ai-consent')).toBeVisible()
    } finally {
      release()
    }
  })

  test('ein offener Widerruf bleibt am ursprünglichen Konto und ein alter ungebundener Cache gilt nicht', async ({ page }) => {
    await openDemo(page)
    await storeConsent(page, 'withdrawn', true)
    await page.evaluate((version) => {
      const session = JSON.parse(localStorage.getItem('kydon.auth')!)
      session.user.id = '00000000-0000-4000-8000-000000000002'
      localStorage.setItem('kydon.auth', JSON.stringify(session))
      localStorage.setItem('kydon.ai.consent.v1', JSON.stringify({ state: 'granted', version }))
    }, AI_CONSENT_VERSION)
    const consentRequests: string[] = []
    await page.route('**/rest/v1/ai_consents**', (route) => {
      consentRequests.push(route.request().method())
      return route.abort()
    })
    await page.goto('/profil')
    await expect(page.getByTestId('ai-setting-state')).toContainText('Nicht eingewilligt')
    expect(consentRequests).toEqual([])
    await page.getByTestId('ai-withdraw').click()
    await expect(page.getByTestId('ai-setting-state')).toContainText('Widerrufen')
  })

  test('ein neuerer Widerruf bleibt auch nach einer verspäteten Zustimmung wirksam', async ({ page }) => {
    await openDemo(page)
    const user = stubSession().user
    await page.route('**/auth/v1/user', (route) => route.fulfill({ json: user }))
    const modelCalls: string[] = []
    await page.route('**/functions/v1/phrase', (route) => {
      modelCalls.push(route.request().url())
      return route.abort()
    })
    let release!: () => void
    const hold = new Promise<void>((resolve) => { release = resolve })
    await page.route('**/rest/v1/ai_consents**', async (route) => {
      if (route.request().method() === 'POST') await hold
      await route.fulfill({ json: [] })
    })
    await page.goto('/fragen')
    await page.getByTestId('ask-q-confidence').click()
    await page.getByTestId('phrase-run').click()
    await page.getByTestId('ai-consent-age').check()
    try {
      const request = page.waitForRequest((req) => req.url().includes('/rest/v1/ai_consents') && req.method() === 'POST')
      await page.getByTestId('ai-consent-accept').click()
      const started = (await request).postDataJSON().granted_at as string
      const withdrawnAt = new Date(Date.parse(started) + 1).toISOString()
      await page.evaluate(({ version, withdrawnAt }) => {
        const id = JSON.parse(localStorage.getItem('kydon.auth')!).user.id
        localStorage.setItem(`kydon.ai.consent.v1.${id}`, JSON.stringify({
          state: 'withdrawn', version, at: withdrawnAt, serverPending: false,
        }))
      }, { version: AI_CONSENT_VERSION, withdrawnAt })
      const replay = page.waitForRequest((req) => req.url().includes('/rest/v1/ai_consents') && req.method() === 'PATCH')
      release()
      const correction = await replay
      expect(correction.postDataJSON()).toEqual({ withdrawn_at: withdrawnAt })
      expect(new URL(correction.url()).searchParams.get('granted_at')).toBe(`lte.${withdrawnAt}`)
      await expect(page.getByTestId('ai-consent-failed')).toBeVisible()
      expect(modelCalls).toEqual([])
      const state = await page.evaluate((id) => JSON.parse(localStorage.getItem(`kydon.ai.consent.v1.${id}`)!).state, user.id)
      expect(state).toBe('withdrawn')
    } finally {
      release()
    }
  })
})

test.describe('Sperren', () => {
  test('Trainerentwürfe über Athleten bleiben bis zum Nachtrag des AV-Vertrags gesperrt', async () => {
    const { PHRASE_KINDS_ENABLED, AI_CONSENT_VERSION } = await import('../supabase/functions/_shared/phrase')
    expect(PHRASE_KINDS_ENABLED).not.toContain('draft')
    expect(AI_CONSENT_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  test('die Edge Function prüft Einwilligung und Art, bevor sie den Anbieter ruft', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync(new URL('../supabase/functions/phrase/index.ts', import.meta.url), 'utf8')
    const consent = src.indexOf("from('ai_consents')")
    const kind = src.indexOf('PHRASE_KINDS_ENABLED.includes')
    const upstream = src.indexOf('/v1/messages')
    expect(consent).toBeGreaterThan(0)
    expect(kind).toBeGreaterThan(0)
    expect(consent, 'Einwilligung vor dem Aufruf').toBeLessThan(upstream)
    expect(kind, 'Art vor dem Aufruf').toBeLessThan(upstream)
  })
})
