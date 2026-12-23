import { expect, test } from '@playwright/test'
import { openDemo, openGuest } from './helpers'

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
    const angefragt: string[] = []
    // Bleiben unbeantwortet: wer darauf wartet, zeigt nie eine Überschrift.
    await page.route(/\/assets\/((de|en|fr)\.extra|AthleteToday|OverviewScreen|DiagnosticsHub)-[^/]*\.js$/, (route) => { angefragt.push(route.request().url()) })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 10_000 })
    expect(angefragt.filter((u) => !u.includes('.extra-'))).toEqual([])
    // Keine Schlüsselnamen, obwohl der Zusatzteil noch fehlt.
    const roh = await page.evaluate(() => (document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' ')).match(/\b[a-z][a-zA-Z]+(\.[a-zA-Z_0-9]+)+/g) ?? [])
    expect(roh).toEqual([])
  })
}

for (const [was, locale, coach, erwartet] of [
  ['Trainer', 'de', true, ['CoachToday', 'de.extra']],
  ['Französisch', 'fr', false, ['en', 'fr', 'testProcedureLibrary']],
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
