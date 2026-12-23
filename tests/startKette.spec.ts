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
