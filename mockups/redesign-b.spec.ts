import { test, type Page } from '@playwright/test'
import { openDemo } from '../tests/helpers'

/**
 * Redesign Gruppe B (Diagnostik und Entwicklung): Aufnahmen der Routen aus
 * `design/redesign/pruefung/belege-b.csv` je in Hell und Dunkel, 390 × 844
 * CSS-Pixel (`scale: 'css'`), reduzierte Bewegung. Dynamische Adressen aus
 * den Demo-Daten (`kydon.data.v1`). Keine Prüfung — Belegbilder zum Abgleich
 * mit den Referenzen 63461/63462. Bericht und Einseiter zusätzlich im
 * Druckmedium.
 *
 * Aufruf: SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/redesign-b.spec.ts --project=phone
 * Einschränken: ONLY=diagnostik,ergebnis (Teilwörter der Dateinamen)
 */
const OUT = process.env.SHOTS ?? 'mockups-redesign-b'
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean)

async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
  await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
}

async function shot(page: Page, name: string, theme: string, fullPage = false) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${OUT}/${theme}-${name}.png`, scale: 'css', fullPage })
}

type Ids = { result: string | null; resultSlug: string | null; assessment: string | null }

async function ids(page: Page): Promise<Ids> {
  return page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const a = d.athletes?.[0] ?? {}
    const r = [...(a.results ?? [])].sort((x: { date: string }, y: { date: string }) => (x.date < y.date ? 1 : -1))[0]
    return { result: r?.id ?? null, resultSlug: r?.testSlug ?? null, assessment: a.assessments?.[0]?.id ?? null }
  })
}

for (const theme of ['light', 'dark'] as const) {
  test(`Redesign B ${theme}`, async ({ page }) => {
    page.setDefaultTimeout(20_000)
    await page.setViewportSize({ width: 390, height: 844 })
    await openDemo(page)
    await setTheme(page, theme)
    const id = await ids(page)
    const routes: [string, string][] = [
      ['diagnostik', '/diagnostik'],
      ['diagnostik-bereich', '/diagnostik/bereich/strength'],
      ['diagnostik-termine', '/diagnostik/termine'],
      ['diagnostik-neu', '/diagnostik/neu'],
      ['sport', '/sport/functional_fitness'],
      ['batterie', '/batterie/general_fitness'],
      ['tests', '/tests'],
      ['tests-lauf', '/tests/standing_broad_jump'],
      ['tests-lauf-timer', '/tests/plank_hold'],
      ['tests-details', '/tests/standing_broad_jump/details'],
      ['verlauf', '/verlauf'],
      ['verlauf-test', `/verlauf/test/${id.resultSlug ?? 'grip_strength'}`],
      ['verlauf-werte', '/verlauf/werte'],
      ['verlauf-kalender', '/verlauf/kalender'],
      ['verlauf-erinnerungen', '/verlauf/erinnerungen'],
      ['analyse', '/analyse'],
      ['analyse-jahr', '/analyse/jahr'],
      ['performance', '/performance'],
      ['uebersicht', '/uebersicht'],
      ['checkin', '/checkin'],
      ['bericht', '/bericht'],
      ['einseiter', '/einseiter'],
      ['sportmodul', '/sportmodul'],
      ['sportanalyse', '/sportanalyse'],
    ]
    if (id.result) routes.push(['ergebnis', `/ergebnis/${id.result}`])
    if (id.assessment) {
      routes.push(['diagnostik-detail', `/diagnostik/${id.assessment}`])
      routes.push(['diagnostik-abschluss', `/diagnostik/${id.assessment}/abschluss`])
      routes.push(['bericht-termin', `/bericht/${id.assessment}`])
    }
    for (const [name, path] of routes) {
      if (ONLY.length && !ONLY.some((o) => name.includes(o))) continue
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await page.locator('main h1, h1').first().waitFor({ timeout: 15_000 }).catch(() => {})
      await shot(page, name, theme)
      if (process.env.FULL) await shot(page, `${name}-voll`, theme, true)
    }
    if (!ONLY.length || ONLY.includes('druck')) {
      await page.emulateMedia({ media: 'print', colorScheme: theme, reducedMotion: 'reduce' })
      for (const [name, path] of [['druck-bericht', '/bericht'], ['druck-einseiter', '/einseiter']]) {
        await page.goto(path, { waitUntil: 'domcontentloaded' })
        await page.locator('h1').first().waitFor({ timeout: 15_000 }).catch(() => {})
        await shot(page, name, theme, true)
      }
      await page.emulateMedia({ media: 'screen' })
    }
  })
}
