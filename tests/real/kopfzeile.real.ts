import { expect, test, type Page } from '@playwright/test'
import { emptyData } from '../../src/lib/store/schema'
import { API, APP, festhalten, konto } from './stack'

/**
 * Kommt «kydon-schema/<Nummer>» im Browser durch? Anders als überall sonst wird
 * hier nichts abgefangen: eine abgefangene Anfrage hat keine echte Voranfrage.
 *
 * K1 geht den ganzen Weg durch die Schnittstelle, die Voranfragen lokal selbst
 * beantwortet. K2 spricht jeden Dienst unmittelbar an: REAL_ABWEISUNG (PostgREST,
 * siehe abweisung.real.ts) und REAL_KOPF_AUTH. K3 ebenso die Functions, die die App
 * ruft: REAL_KOPF_FUNCTIONS, {"neu phrase": "http://127.0.0.1:…", "alt phrase": …},
 * am geprüften Stand und am Stand davor, mit Platzhaltern statt Schlüsseln und ohne
 * Weg nach aussen.
 */
const { REAL_ABWEISUNG: REST = '', REAL_KOPF_AUTH: AUTH = '', REAL_KOPF_FUNCTIONS: FUNCTIONS = '' } = process.env
const KOPF = `kydon-schema/${emptyData().version}`

interface Anfrage { weg: string; kopf: string | null; status?: number; fehler?: string }
/** Alles, was wirklich hinausging, Voranfragen eingeschlossen. */
async function mitschreiben(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  const alle = new Map<string, Anfrage>()
  cdp.on('Network.requestWillBeSent', ({ requestId, request }) => {
    const u = new URL(request.url)
    if (u.origin !== API) return
    const kopf = Object.entries(request.headers).find(([n]) => n.toLowerCase() === (request.method === 'OPTIONS' ? 'access-control-request-headers' : 'x-client-info'))
    alle.set(requestId, { weg: `${request.method} ${u.pathname}`, kopf: kopf?.[1] ?? null })
  })
  cdp.on('Network.responseReceived', ({ requestId, response }) => {
    const a = alle.get(requestId)
    if (a) a.status = response.status
  })
  cdp.on('Network.loadingFailed', ({ requestId, errorText, corsErrorStatus }) => {
    const a = alle.get(requestId)
    if (a) a.fehler = corsErrorStatus?.corsError ?? errorText
  })
  return () => [...alle.values()]
}

test('K1 durch die Schnittstelle: Anmeldung, Daten und Functions, mit echter Voranfrage', async ({ browser }) => {
  const k = await konto('k1')
  const context = await browser.newContext({ baseURL: APP, ignoreHTTPSErrors: true, serviceWorkers: 'block', locale: 'de-DE', reducedMotion: 'reduce' })
  const page = await context.newPage()
  const store = emptyData()
  store.athletes[0].profile.onboardingCompletedAt = new Date().toISOString()
  await page.goto('/icon-192.png')
  await page.evaluate((s) => {
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
    localStorage.setItem('kydon.mode', 'own')
    localStorage.setItem('kydon.theme', 'dark')
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, store)
  const anfragen = await mitschreiben(page)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.locator('input[type=email]').fill(k.email)
  await page.locator('input[type=password]').fill(k.passwort)
  await page.locator('form button[type=submit]').click()
  await expect(page.locator('input[type=password]')).toHaveCount(0, { timeout: 20_000 })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4_000)
  // Eine Function, mit genau den Köpfen der App, ohne gültige Anmeldung: sie darf nur antworten, nichts tun.
  const fn = await senden(page, `${API}/functions/v1/delete-account`, 'POST', 'ungueltig')
  const alle = anfragen()
  festhalten('k1', { fn, alle })
  const echte = alle.filter((a) => !a.weg.startsWith('OPTIONS'))
  const vor = alle.filter((a) => a.weg.startsWith('OPTIONS'))
  for (const teil of ['/auth/v1/', '/rest/v1/', '/functions/v1/']) {
    expect(echte.filter((a) => a.weg.includes(teil)).length, `${teil} wurde gerufen`).toBeGreaterThan(0)
    expect(vor.filter((a) => a.weg.includes(teil) && a.kopf?.includes('x-client-info')).length, `${teil} hatte eine Voranfrage mit dem Kopf`).toBeGreaterThan(0)
  }
  expect(echte.filter((a) => a.kopf !== KOPF), 'jede Anfrage trägt die Nummer').toEqual([])
  expect(alle.filter((a) => a.fehler && a.fehler !== 'net::ERR_ABORTED'), 'nichts scheitert an der Freigabe').toEqual([])
  expect(fn.status).toBe(401)
  await context.close()
})

/** Aus der Seite der App heraus rufen; ohne lesbare Antwort steht der Fehler da. */
const senden = (page: Page, url: string, method: string, token: string, apikey = true) =>
  page.evaluate(
    async ({ url, method, token, kopf, apikey }) => {
      try {
        const r = await fetch(url, { method, headers: { 'X-Client-Info': kopf, ...(apikey ? { apikey: token } : {}), authorization: `Bearer ${token}`, 'content-type': 'application/json' }, ...(method === 'POST' ? { body: '{}' } : {}) })
        return { status: r.status, fehler: null }
      } catch (e) {
        return { status: 0, fehler: String(e) }
      }
    },
    { url, method, token, kopf: KOPF, apikey },
  )

test('K2 ohne die Schnittstelle: jeder Dienst lässt den Kopf in der eigenen Voranfrage zu', async ({ browser }) => {
  test.skip(!REST || !AUTH, 'REAL_ABWEISUNG oder REAL_KOPF_AUTH fehlt')
  const page = await (await browser.newContext({ baseURL: APP })).newPage()
  await page.goto('/icon-192.png')
  const schluessel = process.env.REAL_ANON_KEY!
  const ankunft = page.waitForResponse((r) => r.url().startsWith(REST) && r.request().method() === 'GET').then((r) => r.headerValue('x-probe-ankunft'))
  const stand = {
    daten: await senden(page, `${REST}/accounts?limit=1`, 'GET', schluessel),
    anmeldung: await senden(page, `${AUTH}/token?grant_type=password`, 'POST', schluessel, false), // «apikey» nimmt die Schnittstelle davor, die Anmeldung kennt ihn nicht
  }
  festhalten('k2', { ...stand, ankunft: await ankunft })
  expect.soft(await ankunft, 'PostgREST hat die Nummer erhalten').toBe(KOPF)
  expect.soft(stand.daten.status, 'PostgREST antwortet lesbar').toBeGreaterThan(0)
  expect.soft(stand.anmeldung.status, 'die Anmeldung antwortet lesbar').toBeGreaterThan(0)
})

test('K3 jede Function ohne die Schnittstelle: die Voranfrage geht durch, ohne gültige Anmeldung weist sie ab', async ({ browser }) => {
  test.skip(!FUNCTIONS, 'REAL_KOPF_FUNCTIONS fehlt')
  const page = await (await browser.newContext({ baseURL: APP })).newPage()
  await page.goto('/icon-192.png')
  const adressen = JSON.parse(FUNCTIONS) as Record<string, string>
  const stand: Record<string, unknown> = {}
  for (const [name, adresse] of Object.entries(adressen)) {
    const url = `${adresse}/${name.split(' ')[1]}`
    // Am Browser vorbei: hier zählt nur, was die Function selbst sagt.
    const ohne = await page.request.post(url, { data: {}, headers: { origin: APP } })
    const fremd = await page.request.fetch(url, { method: 'OPTIONS', headers: { origin: 'https://fremd.example' } })
    stand[name] = {
      browser: await senden(page, url, 'POST', 'ungueltig'),
      ohneAnmeldung: [ohne.status(), await ohne.json()],
      fremdeHerkunft: fremd.headers()['access-control-allow-origin'] ?? null,
    }
  }
  festhalten('k3', stand)
  for (const name of Object.keys(adressen))
    expect.soft(stand[name], name).toEqual({
      browser: name.startsWith('neu') ? { status: 401, fehler: null } : { status: 0, fehler: expect.stringContaining('Failed to fetch') },
      ohneAnmeldung: [401, { error: 'unauthorized' }],
      fremdeHerkunft: null,
    })
})
