import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { buildDemoData } from '../src/data/demoSeed'

/** Referenzansichten 001 (Athletenstart) und 002 (Testauswahl) im Stand der Vorlage 17B. */
test.use({ timezoneId: 'Europe/Berlin', viewport: { width: 390, height: 844 } })

async function oeffne(page: Page, route: string) {
  await page.clock.setFixedTime(new Date('2026-12-23T19:00:00+01:00'))
  await openGuest(page)
  const d = buildDemoData()
  d.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  await page.evaluate((x) => { localStorage.setItem('kydon.data.v1', x); localStorage.setItem('kydon.theme', 'light') }, JSON.stringify(d))
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await page.locator('h1').first().waitFor()
}

/** Oberkante der festen Leiste unten. */
const leiste = (page: Page) => page.getByTestId('dock-athleteTest').evaluate((el) => {
  let e: HTMLElement | null = el as HTMLElement
  while (e && getComputedStyle(e).position !== 'fixed') e = e.parentElement
  return (e ?? (el as HTMLElement)).getBoundingClientRect().top
})

const querScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test('001: Titelbild zeigt Klimmzüge, drei Ergebnisse über der Leiste, der weitere Test heisst Alternative', async ({ page }) => {
  await oeffne(page, '/')
  await expect(page.getByTestId('today-measure-card').locator('img')).toHaveAttribute('src', /pull_up/)
  const zeilen = page.getByTestId('today-singles').locator(':scope > div')
  await expect(zeilen.nth(2)).toBeVisible()
  const oben = await leiste(page)
  const unten = await zeilen.nth(2).evaluate((el) => el.getBoundingClientRect().bottom)
  expect(unten).toBeLessThanOrEqual(oben)
  await expect(page.getByTestId('today-next')).toContainText('Alternative')
})

test('002: Suchfeld führt in die Suche, vier Fähigkeiten über der Leiste, ohne Fülltext', async ({ page }) => {
  await oeffne(page, '/diagnostik')
  const oben = await leiste(page)
  for (const [bereich, name] of [['strength', 'Kraft'], ['endurance', 'Ausdauer'], ['power', 'Explosivität'], ['speed', 'Schnelligkeit']]) {
    const titel = page.getByTestId(`diag-area-${bereich}`).getByText(name, { exact: true })
    expect((await titel.boundingBox())!.y + (await titel.boundingBox())!.height).toBeLessThanOrEqual(oben)
  }
  await expect(page.locator('main')).not.toContainText('Relevante')
  await page.getByTestId('diag-search').click()
  await expect(page).toHaveURL(/\/suche$/)
})

for (const [breite, hoehe, schrift] of [[320, 568, 100], [320, 640, 150], [390, 844, 200], [1440, 900, 100]] as const) {
  test(`001/002: ${breite}×${hoehe}, Schrift ${schrift} % – kein Querscrollen, Haupttaste frei`, async ({ page }) => {
    await page.setViewportSize({ width: breite, height: hoehe })
    for (const [route, taste] of [['/', 'today-measure-go'], ['/diagnostik', 'diag-my-sport']]) {
      await oeffne(page, route)
      await page.evaluate((s) => (document.documentElement.style.fontSize = `${s}%`), schrift)
      const knopf = page.getByTestId(taste)
      await knopf.evaluate((el) => el.scrollIntoView({ block: 'center' }))
      expect(await knopf.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
      })).toBe(true)
      const zuBreit = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => { if (e.getBoundingClientRect().right <= document.documentElement.clientWidth + 1) return false; for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return false; return true }).slice(0, 8).map((e) => `${e.tagName}.${e.className} ${e.textContent?.slice(0, 30)}`))
      expect(await querScroll(page), `${route}: ${zuBreit.join(' | ')}`).toBeLessThanOrEqual(0)
    }
  })
}
