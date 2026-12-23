import { expect, test, type Page } from '@playwright/test'
import { emptyAthlete } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { messung, openStore, trainerDemo } from './trainerDemo'

/**
 * Zwölf Personen mit demselben langen Namen bei 320 px: die unterscheidende
 * Kennung steht überall ganz da — nie abgeschnitten, nie zerteilt.
 */

const TODAY = new Date().toISOString().slice(0, 10)
const NAME = 'Maximiliane-Alexandra Hohenstein-Wartburg'
const IDS = Array.from({ length: 12 }, (_, i) => `zwilling-ab${String(i).padStart(2, '0')}`)
const CODES = IDS.map((id) => `#${id.slice(-4).toUpperCase()}`)

function store(): StoredData {
  const s = trainerDemo()
  const twins = IDS.map((id, i) => {
    const a = emptyAthlete(id) as unknown as StoredAthlete
    a.name = NAME
    a.profile = { ...a.profile, sex: 'female', birthDate: '1998-05-01', disciplineId: 'judo', sportCategoryId: 'combat', onboardingCompletedAt: '2026-01-01T00:00:00.000Z' }
    a.consent = { grantedAt: '2026-01-01T00:00:00.000Z', grantedBy: 'Athlet', forMinor: false, withdrawnAt: null }
    a.results = [60, 30].map((days) => messung('grip_strength', { gripKg: 30 + i }, days, `${id}-${days}`))
    return a
  })
  s.athletes = [s.athletes[0], ...twins]
  s.activeAthleteId = IDS[3]
  const day: StoredTestDay = {
    id: 'd1', title: 'Testtag', plannedOn: TODAY, batterySlug: null, testSlugs: ['grip_strength', 'countermovement_jump'],
    athleteIds: IDS, absentIds: [], skipped: [], stationMinutes: 20, startTime: null, breakMinutes: 0,
    conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: '2026-01-01T00:00:00.000Z', completedAt: null,
  }
  s.testDays = [day]
  return s
}

/**
 * Jede gezeigte Kennung im Ausschnitt prüfen: in einem Stück, innerhalb der
 * Seite und von keinem Behälter beschnitten (nach dem Hinscrollen).
 */
async function codes(page: Page, selector: string) {
  return page.evaluate((selector) => {
    const whole = new Set<string>()
    const cut: string[] = []
    for (const root of document.querySelectorAll(selector)) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const element = node.parentElement!
        if (element.closest('option, .print\\:block, .hidden') || !element.getClientRects().length) continue
        // Nur für Vorleseprogramme (1 px gross, abgeschnitten): nicht sichtbar gemeint.
        let spoken = false
        for (let box: Element | null = element; box; box = box.parentElement) spoken ||= box.getBoundingClientRect().width <= 1 && getComputedStyle(box).overflow === 'hidden'
        if (spoken) continue
        for (const match of node.textContent!.matchAll(/#[0-9A-Z]{4}/g)) {
          element.scrollIntoView({ block: 'center', inline: 'nearest' })
          const range = document.createRange()
          range.setStart(node, match.index!)
          range.setEnd(node, match.index! + match[0].length)
          const rects = range.getClientRects()
          const r = range.getBoundingClientRect()
          let ok = rects.length === 1 && r.left >= -0.5 && r.right <= document.documentElement.clientWidth + 0.5
          for (let box: Element | null = element; box && box !== document.body; box = box.parentElement) {
            if (getComputedStyle(box).overflowX === 'visible') continue
            const b = box.getBoundingClientRect()
            if (r.left < b.left - 0.5 || r.right > b.right + 0.5) ok = false
          }
          if (ok) whole.add(match[0])
          else cut.push(`${match[0]} in «${element.textContent!.slice(0, 60)}»`)
        }
      }
    }
    return { whole: [...whole].sort(), cut }
  }, selector)
}

async function all(page: Page, selector: string, expected = CODES) {
  await expect.poll(() => codes(page, selector)).toEqual({ whole: expected, cut: [] })
}

async function open(page: Page, url: string) {
  await page.setViewportSize({ width: 320, height: 720 })
  await openStore(page, store())
  await page.goto(url, { waitUntil: 'domcontentloaded' })
}

test.describe('Gleiche lange Namen bei 320 px', () => {
  test('Kiosk: Liste, Eingabe und Bestätigung', async ({ page }) => {
    await open(page, `/trainer/kiosk?test=grip_strength&tag=${TODAY}&testtag=d1`)
    await all(page, '[data-testid="kiosk-list"]')
    await page.getByTestId(`kiosk-athlete-${IDS[5]}`).click()
    await all(page, '[data-testid="kiosk-entry"]', [CODES[5]])
    await page.getByTestId('kiosk-input-1').fill('41')
    await page.getByTestId('kiosk-save').click()
    // Nach dem Speichern: Bestätigung mit der einen, Eingabe mit der nächsten Person.
    await all(page, 'main', [CODES[5], CODES[6]])
  })

  test('Testtag: Eingabekarte, Ergebnisse, Teilnahme, Laufplan', async ({ page }) => {
    await open(page, '/trainer/testtag/d1')
    await all(page, '[data-testid="station-entry"]', [CODES[0]])
    await all(page, '[data-testid="station-results-grip_strength"]')
    await all(page, 'main', CODES)
    await page.getByTestId('station-entry').getByRole('spinbutton').fill('40')
    await page.getByTestId('station-entry').getByRole('spinbutton').press('Enter')
    // Nach dem Speichern: neue Person in der Karte, Bestätigung darunter.
    await all(page, '[data-testid="station-entry"]', [CODES[1]])
    await all(page, 'main', CODES)
  })

  test('Gruppentest und Testtagbericht', async ({ page }) => {
    await open(page, `/trainer/gruppentest?test=grip_strength&tag=${TODAY}&testtag=d1`)
    await all(page, 'main')
    await page.goto('/trainer/gruppenbericht?testtag=d1', { waitUntil: 'domcontentloaded' })
    await all(page, '[data-testid="report-station-grip_strength"]')
  })

  test('Athletenwahl in der Kopfzeile', async ({ page }) => {
    await open(page, '/trainer')
    await all(page, 'header.sticky, .sticky.top-0', [CODES[3]])
    await page.locator('.sticky.top-0 button[aria-haspopup="listbox"]').click()
    await all(page, '[role="listbox"]')
  })

  for (const [url, selector] of [
    ['/trainer', 'main'],
    ['/profil', 'main'],
    ['/trainer/heatmap', 'main'],
    ['/trainer/nachweis', 'main'],
    ['/trainer/vergleich', 'main'],
  ]) {
    test(`Athletenlisten ${url}`, async ({ page }) => {
      await open(page, url)
      await expect(page.locator(selector).getByText(/#AB/).first()).toBeAttached()
      await expect.poll(async () => (await codes(page, selector)).cut).toEqual([])
    })
  }

  test('Auswahlfelder zeigen die Kennung auch geschlossen', async ({ page }) => {
    await open(page, '/trainer/wochenbericht')
    // Geschlossen zeigt ein Auswahlfeld nur den Anfang: die Kennung muss dort stehen.
    const chosen = (testid: string) => page.getByTestId(testid).evaluate((s: HTMLSelectElement) => s.selectedOptions[0].text.slice(0, 5))
    await page.getByTestId('report-athlete').selectOption(IDS[5])
    await expect.poll(() => chosen('report-athlete')).toMatch(/^#AB\d\d$/)
    await page.goto('/profil/import', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => chosen('import-target')).toBe('#AB03')
  })
})
