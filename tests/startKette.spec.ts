import { expect, test } from '@playwright/test'
import { openDemo, openGuest, resetState } from './helpers'

/**
 * Die Startseite darf beim Start nicht auf etwas warten, das erst NACH dem
 * Startpaket angefordert wird (Kette statt parallel): weder auf den
 * Zusatzteil des Wörterbuchs noch auf ein eigenes Teilpaket.
 */
test.use({ serviceWorkers: 'block' })

for (const [locale, start] of [['de', openGuest], ['fr', openGuest], ['de', openDemo]] as const) {
  test(`Startseite ${locale} (${start.name}) steht, ohne auf Zusatzteil oder eigenes Teilpaket zu warten`, async ({ page }) => {
    await start(page)
    await page.evaluate(() => localStorage.removeItem('kydon.whatsnew.seen'))
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), locale)
    // Die vorige Seite lädt im Leerlauf noch Teile vor: erst verlassen, sonst zählen ihre Anfragen hier mit.
    await page.goto('about:blank')
    const angefragt: { url: string; um: number }[] = []
    // Hält fest, wann die Überschrift da ist: danach darf im Leerlauf vorgeladen werden.
    await page.addInitScript(() => {
      new MutationObserver((_, o) => {
        if (!document.querySelector('main h1')) return
        ;(window as unknown as { __titelUm: number }).__titelUm = Date.now()
        o.disconnect()
      }).observe(document, { childList: true, subtree: true })
    })
    // Bleiben unbeantwortet: wer darauf wartet, zeigt nie eine Überschrift.
    await page.route(/\/assets\/((de|en|fr)\.extra|AthleteToday|OverviewScreen|DiagnosticsHub)-[^/]*\.js$/, (route) => { angefragt.push({ url: route.request().url(), um: Date.now() }) })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 10_000 })
    const titelUm = await page.evaluate(() => (window as unknown as { __titelUm: number }).__titelUm)
    expect(titelUm).toBeGreaterThan(0)
    expect(angefragt.filter((a) => a.um < titelUm && !a.url.includes('.extra-')).map((a) => a.url)).toEqual([])
    // Keine Schlüsselnamen, obwohl der Zusatzteil noch fehlt.
    const roh = await page.evaluate(() => (document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' ')).match(/\b[a-z][a-zA-Z]+(\.[a-zA-Z_0-9]+)+/g) ?? [])
    expect(roh).toEqual([])
  })
}

test('Ergebnisse, aber noch kein bewertetes: der Titel steht, auch wenn die Übersicht nicht nachkommt', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes[0].results = [{ id: 'r1', testSlug: 'grip-strength', performedAt: '2026-12-01T10:00:00.000Z', values: { value: 48 }, metrics: {}, score: null, createdAt: '2026-12-01T10:00:00.000Z' }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
  // Seit dem neuen Startbildschirm braucht er die Übersicht nicht mehr: Er steht fertig da, nicht nur ihr Lade-Platzhalter.
  const geholt: string[] = []
  await page.route(/\/assets\/OverviewScreen-[^/]*\.js$/, (route) => { geholt.push(route.request().url()) })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1').first()).toBeVisible({ timeout: 10_000 })
  await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0)
  expect(geholt).toEqual([])
})

for (const [was, locale, coach, erwartet] of [
  ['Trainer', 'de', true, ['CoachToday']],
  ['Französisch', 'fr', false, ['fr', 'testProcedureLibrary']],
  ['Englisch', 'en', false, ['en']],
] as const) {
  test(`${was}: was die Startseite braucht, wird angefragt, bevor das Startpaket da ist`, async ({ page }) => {
    await openGuest(page)
    await page.evaluate(([l, c]) => {
      localStorage.setItem('kydon.locale', l as string)
      const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      if (c) d.role = 'coach'
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, [locale, coach] as const)
    const start = await page.evaluate(() => document.querySelector('script[type="module"][src]')!.getAttribute('src')!)
    const angefragt: string[] = []
    page.on('request', (r) => angefragt.push(r.url().split('/').pop()!))
    // Das Startpaket bleibt aus: alles, was jetzt trotzdem angefragt wird, läuft gleichzeitig.
    await page.route('**' + start, () => {})
    await page.goto('/', { waitUntil: 'commit' })
    for (const name of erwartet) {
      await expect.poll(() => angefragt.some((u) => u.startsWith(`${name}-`)), { message: name, timeout: 8000 }).toBe(true)
    }
  })
}

// Befund LZ-1: vorab.js ist nur Beschleunigung. Was immer damit geschieht, die App muss starten.
for (const [was, antwort] of [
  ['hängt', null],
  ['fehlt', { status: 404, contentType: 'text/html', body: '<!doctype html>' }],
  ['ist veraltet', { contentType: 'text/javascript', body: "var e=document.createElement('link');e.rel='modulepreload';e.href='/assets/CoachToday-veraltet.js';document.head.appendChild(e)" }],
] as const) {
  test(`vorab.js ${was}: die App startet trotzdem`, async ({ page }) => {
    await openGuest(page)
    let angefragt = false
    await page.route('**/vorab.js', (route) => {
      angefragt = true
      if (antwort) void route.fulfill(antwort)
    })
    await page.goto('/', { waitUntil: 'commit' })
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 10_000 })
    expect(angefragt).toBe(true)
  })
}

test('Französisch: der englische Rückfall wird nur geholt, wenn die eigene Sprache nicht ankommt', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => localStorage.setItem('kydon.locale', 'fr'))
  const geholt: string[] = []
  page.on('request', (r) => { const n = r.url().split('/').pop()!; if (/^en[.-].*\.js$/.test(n)) geholt.push(n) })
  await page.goto('/verlauf', { waitUntil: 'networkidle' })
  await expect(page.locator('main h1').first()).toBeVisible()
  expect(geholt).toEqual([])
  // Jetzt fehlt das französische Wörterbuch: Englisch springt ein.
  await page.route(/\/assets\/fr-[^/]*\.js$/, (route) => route.abort())
  await page.goto('/', { waitUntil: 'networkidle' })
  expect(geholt.length).toBeGreaterThan(0)
})

test('Demo: der Beispielsatz kommt nachgeladen und übersteht einen Neustart', async ({ page }) => {
  await openDemo(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1').first()).toBeVisible()
  await expect(page.getByText('Finde heraus, wo du stehst.')).toHaveCount(0)
})

test('Trainer: «Heute» steht ohne den Zusatzteil, ohne Schlüsselnamen', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
  await page.route(/\/assets\/de\.extra-[^/]*\.js$/, () => {})
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1').first()).toBeVisible({ timeout: 10_000 })
  const roh = await page.evaluate(() => document.body.innerText.match(/\b[a-z][a-zA-Z]+(\.[a-zA-Z_0-9]+)+/g) ?? [])
  expect(roh).toEqual([])
})

// Folgebesuch: die Teile liegen im Vorrat. Ein Platzhalter mit Aufdecken danach kostet rund 0,3 s.
test('Trainer: «Heute» erscheint ohne Lade-Platzhalter davor', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('main [aria-busy="true"]')) (window as unknown as { platzhalter: boolean }).platzhalter = true
    }).observe(document, { subtree: true, childList: true, attributes: true })
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1').first()).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { platzhalter?: boolean }).platzhalter ?? false)).toBe(false)
})

test('Demo getippt, dann doch eigener Bestand: der späte Beispielsatz ändert den Modus nicht', async ({ page }) => {
  await resetState(page)
  let frei = () => {}
  const tor = new Promise<void>((r) => (frei = r))
  await page.route(/\/assets\/demoSeed-[^/]*\.js$/, async (route) => {
    await tor
    await route.continue()
  })
  await page.getByRole('button', { name: /Demo ansehen/ }).click()
  await page.getByRole('button', { name: /Eigenen Bestand anlegen/ }).click()
  await expect(page.getByRole('button', { name: /Demo ansehen/ })).toHaveCount(0)
  const geladen = page.waitForResponse(/demoSeed/)
  frei()
  await geladen
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => localStorage.getItem('kydon.mode'))).toBe('own')
})
