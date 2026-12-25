import { expect, test, type Page } from '@playwright/test'
import { getTest } from '../src/data/testCatalog'
import { procedureFor } from '../src/data/testProcedure'
import { openDemo, openGuest } from './helpers'

/**
 * Befunde der Prüfung zum Bereich «Messen» (17B). Bewusst OHNE `openDetails`:
 * der Helfer setzt `open = true` und verdeckt, was wirklich zu sehen ist.
 */

const abort = (slug: string) => procedureFor(getTest(slug)!).procedure.abort[0].de
const SUITABILITY = 'KYDON prüft nicht, ob dieser Test für dich geeignet ist.'

/** Steht `a` im Dokument vor `b`? */
const precedes = (page: Page, a: string, b: string) =>
  page.evaluate(([x, y]) => !!(document.querySelector(x)!.compareDocumentPosition(document.querySelector(y)!) & Node.DOCUMENT_POSITION_FOLLOWING), [a, b])

async function open(page: Page, path: string) {
  await openGuest(page)
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

test.describe('Abbruchhinweise und Eignung stehen offen da', () => {
  for (const [path, slug, after] of [
    ['/tests/cooper_12min', 'cooper_12min', '[data-testid="effort-gate"]'],
    ['/tests/vt1_talk_test', 'vt1_talk_test', '#ergebnis-erfassen'],
    ['/tests/cooper_12min/details', 'cooper_12min', '[data-testid="test-guide"]'],
  ]) {
    test(path, async ({ page }) => {
      await open(page, path)
      const notice = page.getByTestId('safety-notice')
      await expect(notice).toBeVisible()
      await expect(notice).toContainText(abort(slug))
      await expect(notice).toContainText(SUITABILITY)
      expect(await notice.evaluate((n) => !!n.closest('details'))).toBe(false)
      expect(await precedes(page, '[data-testid="safety-notice"]', after)).toBe(true)
    })
  }

  for (const path of ['/tests/cooper_12min', '/tests/cooper_12min/details']) {
    test(`Anleitung öffnet per Tipp und per Tastatur: ${path}`, async ({ page }) => {
      await open(page, path)
      const summary = page.getByTestId('test-guide').locator('> summary')
      // Ein Feld aus der Karte. Ohne Messung steht sie offen (messen-anleitung).
      const body = page.locator('[data-testid="preparation"] [data-field="instructions"]')
      await expect(body).toBeVisible()
      await summary.click()
      await expect(body).toBeHidden()
      await summary.click()
      await expect(body).toBeVisible()
      await summary.focus()
      await page.keyboard.press('Enter')
      await expect(body).toBeHidden()
    })
  }
})

test('«Vorhandenes Ergebnis eintragen» zeigt die Erfassung und setzt den Fokus aufs Messdatum', async ({ page }) => {
  await open(page, '/tests/cooper_12min/details')
  await page.getByRole('link', { name: 'Vorhandenes Ergebnis eintragen' }).click()
  await expect(page.locator('#ergebnis-erfassen')).toBeInViewport()
  await expect(page.locator('#messdatum')).toBeFocused()
})

test('Anzahl «mit deiner Ausrüstung» zählt nur Zeilen ohne «fehlt»', async ({ page }) => {
  await openDemo(page)
  await page.evaluate(() => localStorage.setItem('kydon.equipment', JSON.stringify(['screen_device'])))
  await page.goto('/tests', { waitUntil: 'domcontentloaded' })
  // Die Fähigkeiten stehen beim Katalog; die Leiste trägt den Umschalter des Entwurfs.
  const filter = page.getByRole('radiogroup', { name: /Kategorie/ }).getByRole('radio')
  const section = page.getByTestId('catalog-rest')
  for (const index of [1, 2, 3]) {
    await filter.nth(index).click()
    const rows = section.locator('a[href^="/tests/"]:not([href$="/details"])')
    await expect(rows.first()).toBeVisible()
    const doable = await rows.filter({ hasNotText: 'fehlt:' }).count()
    await expect(section.getByTestId('catalog-count')).toHaveText(`${doable} davon mit deiner Ausrüstung`)
  }
})

test('Stufenzähler läuft bei 320 px nicht quer', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await open(page, '/tests/beep_test_20m')
  const reset = page.getByRole('button', { name: 'Zurücksetzen' })
  await expect(reset).toBeVisible()
  const box = (await reset.boundingBox())!
  expect(box.x + box.width).toBeLessThanOrEqual(320)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('Filterwechsel in der klebenden Leiste führt an den Anfang der neuen Liste', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openDemo(page)
  await page.goto('/tests', { waitUntil: 'domcontentloaded' })
  const section = page.getByTestId('catalog-rest')
  await expect(section).toBeAttached()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const bar = page.getByTestId('tests-filterbar')
  await section.getByRole('radio', { name: 'Ausdauer', exact: true }).click()
  await expect.poll(async () => {
    const top = (await section.boundingBox())!.y
    const end = await bar.boundingBox()
    return top >= end!.y + end!.height - 4 && top < 400
  }).toBe(true)
})

test('Zahlenfeld: ein Rahmen um Zahl und Einheit, der Fokus liegt darauf', async ({ page }) => {
  await open(page, '/tests/cooper_12min')
  const input = page.getByLabel(/^Distanz/)
  const frame = input.locator('xpath=ancestor::*[contains(concat(" ", @class, " "), " field-box ")]')
  const style = () => frame.evaluate((n) => ({ radius: getComputedStyle(n).borderTopLeftRadius, color: getComputedStyle(n).borderTopColor }))
  const before = await style()
  expect(before.radius).toBe('16px')
  // Rahmen mit 3:1 zur Karte (--line-strong), nicht die leise Trennlinie.
  const strong = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.color = 'var(--line-strong)'
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  })
  expect(before.color).toBe(strong)
  await expect(page.locator('#messdatum')).toHaveCSS('border-top-color', strong)
  await input.focus()
  await expect.poll(async () => (await style()).color).not.toBe(before.color)
})

test('Detailseite bei 390 × 844: Bildkarte als Weg zu den Hinweisen und letzter Wert ohne Rollen sichtbar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openDemo(page)
  for (const slug of ['cooper_12min', 'special_judo_fitness_test']) {
    await page.goto(`/tests/${slug}/details`, { waitUntil: 'domcontentloaded' })
    // Entwurf 013: die Tasten folgen nach Strecke und Zeitplan; die Bildkarte führt zum selben Ziel.
    await expect(page.getByRole('link', { name: 'Vorhandenes Ergebnis eintragen' })).toBeVisible()
    const nav = (await page.getByRole('navigation', { name: 'Hauptnavigation' }).filter({ visible: true }).last().boundingBox())!
    for (const id of ['test-detail-hero', 'test-facts']) {
      const box = (await page.getByTestId(id).boundingBox())!
      expect(box.y + box.height, `${slug} ${id}`).toBeLessThanOrEqual(nav.y)
    }
  }
})
