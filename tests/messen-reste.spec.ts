/**
 * Reste der unabhängigen Nachprüfung am Stand 00270532: Check-in und
 * Beobachtungswert überleben das Neuladen, «Zurück» sperrt nichts, keine Sätze
 * doppelt, Testbild ohne Netz ohne Fehlerzeichen.
 */
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openDetails, openGuest } from './helpers'
import { netz } from './ohneNetz'
import { TEST_CATALOG } from '../src/data/testCatalog'

async function open(page: Page, path: string) {
  await openGuest(page)
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

const diary = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].diary as { energy: number | null; soreness: number | null; stress: number | null }[])

const sheet = (page: Page) => page.getByTestId('checkin-panel')
const answer = (page: Page, n: number) => sheet(page).getByRole('radio', { name: String(n), exact: true }).click()

async function reloadInCheckin(page: Page) {
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(sheet(page)).toBeVisible()
}

async function finish(page: Page) {
  await sheet(page).getByTestId('checkin-next').click()
  await answer(page, 2)
  await sheet(page).getByTestId('checkin-save').click()
  await expect(sheet(page).getByTestId('checkin-saved')).toBeVisible()
}

for (const existing of [false, true]) {
  test(`Check-in, ${existing ? 'mit' : 'ohne'} Tageswert: Neuladen mitten drin verliert keine Antwort`, async ({ page }) => {
    await open(page, '/checkin')
    if (existing) {
      await answer(page, 1)
      await sheet(page).getByTestId('checkin-next').click()
      await answer(page, 1)
      await finish(page)
      await page.reload({ waitUntil: 'domcontentloaded' })
    }
    await answer(page, 4)
    await sheet(page).getByTestId('checkin-next').click()
    await reloadInCheckin(page)
    await expect(sheet(page).getByTestId('checkin-restored')).toBeVisible()
    // Weiter bei Frage 2, die erste Antwort steht noch.
    await sheet(page).getByTestId('checkin-back').click()
    await expect(sheet(page).getByRole('radio', { name: '4', exact: true })).toHaveAttribute('aria-checked', 'true')
    await sheet(page).getByTestId('checkin-next').click()
    await answer(page, 3)
    await finish(page)
    expect((await diary(page)).map((d) => [d.energy, d.soreness, d.stress])).toEqual([[4, 3, 2]])
    expect(await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('kydon.draft.')))).toEqual([])
  })
}

test('Beobachtungswert: Neuladen mitten in der Eingabe behält Auswahl und Wert', async ({ page }) => {
  await open(page, '/beobachtung')
  const select = page.getByRole('combobox', { name: 'Beobachtungswerte' })
  const value = page.getByLabel('Wert', { exact: true })
  const key = await select.locator('option').nth(3).getAttribute('value')
  await select.selectOption(key!)
  await value.fill('12,5')
  await page.getByTestId('observation-more').locator('summary').click()
  await page.getByLabel('Gerät', { exact: false }).first().fill('Kiste')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(select).toHaveValue(key!)
  await expect(value).toHaveValue('12,5')
  await page.getByRole('button', { name: 'Wert erfassen' }).click()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(value).toHaveValue('')
})

/** Ein Bildschirmpaket, das lange braucht (schwaches Netz). */
async function slow(page: Page, chunk: string) {
  await page.route(`**/assets/${chunk}-*.js`, async (route) => {
    await new Promise((r) => setTimeout(r, 4000))
    await route.continue().catch(() => undefined)
  })
}

async function saveCooper(page: Page) {
  await page.getByTestId('effort-gate').getByRole('checkbox').check()
  await page.getByLabel(/^Distanz/).fill('2600')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
}

async function expectFreeForm(page: Page) {
  await expect(page.getByTestId('effort-gate')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Gespeichert' })).toHaveCount(0)
  await expect(page.getByLabel(/^Distanz/)).toBeEditable()
  await expect(page.getByLabel(/^Distanz/)).toHaveValue('')
}

test.describe('ohne Service Worker', () => {
  test.use({ serviceWorkers: 'block' })

  test('«Zurück», während die Auswertung noch lädt: kein gesperrtes Formular', async ({ page }) => {
    await open(page, '/tests/cooper_12min')
    await slow(page, 'ResultScreen')
    await saveCooper(page)
    await page.waitForURL('**/ergebnis/**')
    await page.goBack()
    await expectFreeForm(page)
  })

  test('«Zurück» sofort nach dem Speichern: man bleibt dort und kommt auf kein gesperrtes Formular', async ({ page }) => {
    await open(page, '/tests')
    // Die Detailseite ist noch nicht geladen, der Verlauf führt aber dorthin.
    await page.evaluate(() => {
      for (const to of ['/tests/cooper_12min/details?x', '/tests/cooper_12min']) history.pushState({}, '', to)
      dispatchEvent(new PopStateEvent('popstate'))
    })
    await slow(page, 'TestDetailScreen')
    await saveCooper(page)
    await page.goBack()
    await page.waitForTimeout(1500)
    expect(new URL(page.url()).pathname).toBe('/tests/cooper_12min/details')
    await page.goForward()
    await expectFreeForm(page)
  })
})

test('Testbild ohne Netz: ruhige Fläche statt Fehlerzeichen', async ({ page, context }) => {
  await open(page, '/tests')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload()
  await page.route('**/testbilder/**', (route) => route.abort())
  await netz(context, false)
  await page.goto('/tests/countermovement_jump/details', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('test-detail-hero')).toBeVisible()
  await page.waitForTimeout(1000)
  const broken = await page.$$eval('main img', (nodes) =>
    nodes.filter((n) => (n as HTMLImageElement).complete && (n as HTMLImageElement).naturalWidth === 0).map((n) => (n as HTMLImageElement).src))
  expect(broken).toEqual([])
})

/** Sätze, die auf einer Seite ohne Antippen mehr als einmal dastehen. */
const doubled = (page: Page) =>
  page.evaluate(() => {
    const seen = new Map<string, number>()
    for (const line of (document.querySelector('main') as HTMLElement).innerText.split('\n')) {
      for (const part of line.split(/(?<=[.!?])\s+/)) {
        const s = part.trim().replace(/[.!?]$/, '')
        // Nur ganze Sätze, keine Beschriftungen.
        if (s.length >= 25 && /\s\S+\s\S+\s/.test(s)) seen.set(s, (seen.get(s) ?? 0) + 1)
      }
    }
    return [...seen].filter(([, n]) => n > 1).map(([s]) => s)
  })

test('kein Satz steht doppelt da (alle Tests, Durchführung und Details, erste Messung)', async ({ page }) => {
  test.setTimeout(600_000)
  await open(page, '/tests')
  const found: string[] = []
  for (const item of TEST_CATALOG) {
    for (const path of [`/tests/${item.slug}`, `/tests/${item.slug}/details`]) {
      await page.evaluate((to) => { history.pushState({}, '', to); dispatchEvent(new PopStateEvent('popstate')) }, path)
      await expect(page.getByRole('heading', { level: 1, name: item.name.de, exact: true })).toBeVisible()
      const list = await doubled(page)
      if (list.length) found.push(`${path}: ${list.join(' | ')}`)
    }
  }
  expect(found).toEqual([])
})

for (const theme of ['light', 'dark']) {
  test(`CMJ-Detail (${theme}): Tippziele nach axe gross genug`, async ({ page }) => {
    await open(page, '/tests')
    await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const found: string[] = []
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 })
      for (const all of [false, true]) {
        await page.goto('/tests/countermovement_jump/details', { waitUntil: 'domcontentloaded' })
        await expect(page.getByTestId('test-guide')).toBeVisible()
        if (all) await openDetails(page)
        await page.waitForTimeout(300)
        const r = await new AxeBuilder({ page }).withRules(['target-size']).analyze()
        for (const n of r.violations.flatMap((v) => v.nodes)) found.push(`${width} ${all}: ${n.html.slice(0, 90)} | ${n.any[0]?.message}`)
      }
    }
    expect(found).toEqual([])
  })
}

for (const width of [320, 390]) {
  test(`CMJ-Detail bei ${width}: die Bildkarte wird nicht zum Streifen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await open(page, '/tests/countermovement_jump/details')
    const box = (await page.getByTestId('test-detail-hero').boundingBox())!
    // Entwurf: flache Bildkarte von 156 px Höhe.
    expect(box.height).toBeGreaterThanOrEqual(150)
  })
}
