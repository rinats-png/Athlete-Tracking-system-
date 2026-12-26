import { expect, test, type Locator, type Page } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { procedureFor } from '../src/data/testProcedure'
import { heatKey, needsEffortConfirmation } from '../src/features/tests/preparation'
import de from '../src/i18n/de.extra.json' with { type: 'json' }
import { openDemo, openGuest } from './helpers'

/**
 * Nachprüfung der Gestaltung «Messen». Wie messen-befunde.spec.ts bewusst
 * OHNE `openDetails`: gezählt wird nur, was ohne Aufklappen dasteht.
 */

const WARNING = de.prep.warningSigns
const HEAT = [de.prep.heat, de.prep.heatOutdoor, de.prep.heatWater]

/** Wechsel ohne Neuladen. */
const visit = (page: Page, path: string) =>
  page.evaluate((to) => {
    history.pushState({}, '', to)
    dispatchEvent(new PopStateEvent('popstate'))
  }, path)

async function open(page: Page, path: string) {
  await openGuest(page)
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

/** Was auf der Seite offen dasteht (ohne zugeklappte Karten). */
const shown = (page: Page) =>
  page.locator('[data-testid="safety-urgent"], [data-testid="safety-notice"]').evaluateAll((nodes) =>
    nodes.filter((n) => !n.closest('details') && (n as HTMLElement).offsetParent !== null).map((n) => (n as HTMLElement).innerText).join('\n'))

for (const [name, path] of [['Durchführung', ''], ['Details', '/details']]) {
  test(`N1 Abbruch, Warnzeichen und Hitze stehen ohne Aufklappen da: ${name}`, async ({ page }) => {
    test.setTimeout(240_000)
    await open(page, `/tests/cooper_12min${path}`)
    for (const item of TEST_CATALOG) {
      await visit(page, `/tests/${item.slug}${path}`)
      await expect(page.getByRole('heading', { level: 1, name: item.name.de, exact: true })).toBeVisible()
      const text = await shown(page)
      for (const stop of procedureFor(item).procedure.abort) expect(text, item.slug).toContain(stop.de)
      expect(text.includes(WARNING), `${item.slug} Warnzeichen`).toBe(needsEffortConfirmation(item))
      const key = heatKey(item)
      expect(HEAT.filter((h) => text.includes(h)), `${item.slug} Hitze`).toEqual(key ? [de.prep[key.slice(5) as 'heat']] : [])
      expect(text.includes(de.prep.heatWhy), `${item.slug} Begründung`).toBe(key != null)
    }
  })
}

test('N1/N12 Detailseite bei 390 × 844: Warnzeichen und Hitze vor der Taste, Taste ohne Rollen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openDemo(page)
  for (const slug of ['cooper_12min', 'special_judo_fitness_test', 'back_squat_1rm']) {
    await page.goto(`/tests/${slug}/details`, { waitUntil: 'domcontentloaded' })
    const urgent = page.getByTestId('safety-urgent')
    await expect(urgent).toContainText(WARNING)
    const button = page.getByRole('link', { name: 'Start vorbereiten' })
    const u = (await urgent.boundingBox())!
    const b = (await button.boundingBox())!
    expect(u.y + u.height, slug).toBeLessThanOrEqual(b.y + 1)
    // Ohne Rollen steht die Bildkarte als Weg zu «Sicherheit und Ablauf»; die Starttaste folgt erst nach allen Hinweisen.
    const way = (await page.getByTestId('test-detail-hero').boundingBox())!
    const nav = (await page.getByRole('navigation', { name: 'Hauptnavigation' }).filter({ visible: true }).last().boundingBox())!
    expect(way.y + way.height, slug).toBeLessThanOrEqual(nav.y)
  }
})

for (const width of [320, 360, 390, 1024]) {
  test(`N2 Versuchsfeld bei ${width} px lesbar, Tasten 44 px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page, '/tests/countermovement_jump')
    await page.getByRole('button', { name: 'Versuch', exact: true }).click()
    const field = page.getByLabel('Versuch 1', { exact: true })
    await field.fill('43,75')
    const size = await field.evaluate((n) => ({ width: n.getBoundingClientRect().width, cut: n.scrollWidth - n.clientWidth }))
    expect(size.width).toBeGreaterThanOrEqual(88)
    expect(size.cut).toBeLessThanOrEqual(0)
    const remove = (await page.getByRole('button', { name: 'Versuch 1 entfernen' }).boundingBox())!
    expect(Math.min(remove.width, remove.height)).toBeGreaterThanOrEqual(44)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })
}

const assessments = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].assessments.length as number)
/** Zwei Auslösungen in derselben Aufgabe: vor dem nächsten Rendern. */
const twice = (button: Locator) => button.evaluate((n) => { (n as HTMLElement).click(); (n as HTMLElement).click() })

for (const [path, name] of [['/diagnostik/neu', 'Diagnostik anlegen'], ['/batterie/endurance', 'Batterie starten']]) {
  test(`N4 Doppeltipp legt nur einen Termin an: ${path}`, async ({ page }) => {
    await open(page, path)
    const before = await assessments(page)
    await twice(page.getByRole('button', { name }))
    await expect(page).toHaveURL(/diagnostik\/(?!neu)[^/]+$/)
    expect(await assessments(page)).toBe(before + 1)
  })
}

test('N5 Beep-Test: die Taste zählt ganze Stufen, halbe Handeingabe bleibt', async ({ page }) => {
  await open(page, '/tests/beep_test_20m')
  await page.getByTestId('effort-gate').getByRole('checkbox').check()
  const up = page.getByRole('button', { name: 'Eine Stufe weiter' })
  const out = page.locator('output').first()
  await up.click()
  await expect(out).toHaveText('1')
  await up.click()
  await expect(out).toHaveText('2')
  await page.getByLabel(/^Stufe/).first().fill('7,5')
  await up.click()
  await expect(out).toHaveText('8,5')
})

test.describe('N6 Entwurf der Erfassung', () => {
  const RESTORED = 'Deine begonnene Eingabe wurde wiederhergestellt.'

  test('übersteht das Neuladen, ist gekennzeichnet und geht mit dem Speichern', async ({ page }) => {
    await open(page, '/tests/cooper_12min')
    await expect(page.getByText(RESTORED)).toHaveCount(0)
    await page.getByLabel(/^Distanz/).fill('2480')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByLabel(/^Distanz/)).toHaveValue('2480')
    await expect(page.getByText(RESTORED)).toBeVisible()
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect(page).toHaveURL(/\/ergebnis\//)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await expect(page.getByLabel(/^Distanz/)).toHaveValue('')
    await expect(page.getByText(RESTORED)).toHaveCount(0)
  })

  test('«Verwerfen» leert die Felder', async ({ page }) => {
    await open(page, '/tests/cooper_12min')
    await page.getByLabel(/^Distanz/).fill('2480')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Verwerfen' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Verwerfen' }).click()
    await expect(page.getByLabel(/^Distanz/)).toHaveValue('')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByLabel(/^Distanz/)).toHaveValue('')
  })

  test('wandert weder zum anderen Test noch zur anderen Person', async ({ page }) => {
    await open(page, '/tests/cooper_12min')
    const note = page.getByLabel(/Notiz/)
    await note.fill('nur Cooper')
    await visit(page, '/tests/beep_test_20m')
    await expect(page.getByRole('heading', { level: 1, name: /Beep/ })).toBeVisible()
    await expect(note).toHaveValue('')
    await visit(page, '/tests/cooper_12min')
    await expect(note).toHaveValue('nur Cooper')
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      data.athletes.push({ ...data.athletes[0], id: 'athlete-2' })
      data.activeAthleteId = 'athlete-2'
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(note).toHaveValue('')
  })
})

test('N8 unbekannter Bereich und andere fehlende Seiten: Überschrift und Rückweg', async ({ page }) => {
  await openDemo(page)
  for (const path of ['/diagnostik/bereich/gibtsnicht', '/tests/gibtsnicht', '/tests/gibtsnicht/details', '/batterie/gibtsnicht', '/sport/gibtsnicht', '/diagnostik/gibtsnicht', '/diagnostik/gibtsnicht/abschluss', '/ergebnis/gibtsnicht']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main h1'), path).toContainText('gibt es nicht')
    await expect(page.locator('main a').first(), path).toBeVisible()
  }
})

test('N9 abgeleitete Werte tragen ihre Einheit, eine Skala liest sich als «von»', async ({ page }) => {
  await open(page, '/tests/cooper_12min')
  await page.getByLabel(/^Distanz/).fill('2480')
  await expect(page.locator('#ergebnis-erfassen')).toContainText('ml/kg/min')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect(page).toHaveURL(/\/ergebnis\//)
  await expect(page.locator('main')).toContainText(/VO2max[\s\S]{0,40}ml\/kg\/min/)

  await page.goto('/beobachtung', { waitUntil: 'domcontentloaded' })
  const scale = await page.locator('select option').filter({ hasText: /./ }).evaluateAll((n) => n.map((o) => (o as HTMLOptionElement).value))
  for (const key of scale) {
    await page.getByLabel('Beobachtung', { exact: false }).first().selectOption(key)
    if ((await page.getByText('(1–10)').count()) > 0) break
  }
  await page.getByLabel('Wert', { exact: true }).fill('6')
  await page.getByRole('button', { name: 'Wert erfassen' }).click()
  await expect(page.locator('main li').filter({ hasText: '6 von 10' })).toBeVisible()
})

test('N10 nächster Termin in der Vergangenheit wird benannt; N11 gesperrte Taste nennt den Grund', async ({ page }) => {
  await open(page, '/diagnostik/neu')
  await page.getByRole('button', { name: 'Diagnostik anlegen' }).click()
  await expect(page).toHaveURL(/diagnostik\/(?!neu)[^/]+$/)
  const finish = page.getByRole('button', { name: 'Diagnostik abschliessen' })
  await expect(finish).toBeDisabled()
  await expect(finish).toHaveAccessibleDescription(/mindestens ein Ergebnis/)
  const url = page.url()
  await page.goto(`${url}/abschluss`, { waitUntil: 'domcontentloaded' })
  const next = page.getByLabel('Nächster Termin')
  await next.fill('2020-01-01')
  await expect(page.getByText('Dieses Datum liegt in der Vergangenheit.')).toBeVisible()
})
