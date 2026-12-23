import { readdirSync, readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { ARCHIVED_REFERENCES } from '../src/data/referencesArchive'
import { ruleIdOf } from '../src/data/referenceModel'
import { formerRatingOf } from '../src/domain/referenceHistory'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'
import { resetState } from './helpers'
import { PRUEF_DIST } from '../playwright.config'

/** Gegenprüfung: Das Referenzarchiv kommt erst mit den Bildschirmen — offline, bei Abbruch. */

const MARKE = '2026-12-22T23:30' // steht nur im Archiv
const assets = () => readdirSync(`${PRUEF_DIST}/assets`).filter((f) => f.endsWith('.js'))
const teil = () => assets().filter((f) => readFileSync(`${PRUEF_DIST}/assets/${f}`, 'utf8').includes(MARKE))

/** Ein gespeichertes Ergebnis, dessen Einordnung nur das Archiv noch nachrechnen kann. */
function altesErgebnis(): StoredResult {
  for (const a of ARCHIVED_REFERENCES) {
    const r = { id: 'alt', testSlug: a.entry.testSlug, performedAt: '2026-12-22T10:00:00.000Z', createdAt: '2026-12-22T10:00:00.000Z', values: { [a.entry.metricKey]: 12 }, metrics: { [a.entry.metricKey]: 12 }, score: null, reference: { ruleId: ruleIdOf(a.entry), referenceVersion: a.from } } as unknown as StoredResult
    const f = formerRatingOf(r)
    if (f && (f.level || f.comparison.band) && a.entry.sex !== 'female') return r
  }
  throw new Error('kein Archivfall')
}

async function mitErgebnis(page: Page) {
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { sex: 'male', birthDate: '1990-01-01', onboardingCompletedAt: '2026-01-01T00:00:00.000Z' })
  data.athletes[0].results = [altesErgebnis()]
  await resetState(page)
  await page.evaluate((d) => { localStorage.setItem('kydon.data.v1', d); localStorage.setItem('kydon.mode', 'guest') }, JSON.stringify(data))
  await page.reload({ waitUntil: 'domcontentloaded' })
}

test('das Archiv liegt in genau einem Teil, nicht im Startpaket, und im Vorab-Speicher', () => {
  const start = /src="\/(assets\/[^"]+\.js)"/.exec(readFileSync(`${PRUEF_DIST}/index.html`, 'utf8'))![1]
  expect(teil()).toHaveLength(1)
  expect(start).not.toContain(teil()[0])
  const sw = readFileSync(`${PRUEF_DIST}/sw.js`, 'utf8')
  expect(assets().filter((f) => !sw.includes(f))).toEqual([])
})

test.describe('mit Service Worker', () => {
  test.use({ serviceWorkers: 'allow' })

  test('offline nach dem ersten Laden: die frühere Einordnung ist da', async ({ page, context }) => {
    await mitErgebnis(page)
    await page.evaluate(async () => { await navigator.serviceWorker.ready })
    await context.setOffline(true)
    await page.reload({ waitUntil: 'domcontentloaded' })
    const geladen: string[] = []
    page.on('response', (r) => { if (r.url().includes(teil()[0])) geladen.push(`${r.status()} ${r.fromServiceWorker()}`) })
    await page.goto('/ergebnis/alt', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('former-rating')).toBeVisible()
    expect(geladen).toContain('200 true')
  })
})

test.describe('Abbruch beim Nachladen (ohne Service Worker)', () => {
  test.use({ serviceWorkers: 'block' })

  test('dauerhaft gescheitert: Fehleransicht, keine Ladeschleife, Bestand unverändert; danach geht es', async ({ page }) => {
    await mitErgebnis(page)
    const vorher = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
    let seitenladungen = 0
    page.on('request', (r) => { if (r.isNavigationRequest()) seitenladungen++ })
    await page.route(`**/assets/${teil()[0]}`, (r) => r.abort())
    await page.goto('/ergebnis/alt', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('route-error')).toBeVisible()
    await page.waitForTimeout(3000)
    // Der Aufruf selbst und höchstens ein Neuladen von selbst.
    expect(seitenladungen).toBeLessThanOrEqual(2)
    expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).toBe(vorher)
    await page.unroute(`**/assets/${teil()[0]}`)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('former-rating')).toBeVisible()
  })

  test('Startseite und Testdurchführung hängen nicht am Archivteil', async ({ page }) => {
    await mitErgebnis(page)
    await page.route(`**/assets/${teil()[0]}`, (r) => r.abort())
    await page.goto('/tests/bench_press_1rm', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main input[inputmode="decimal"], main input[inputmode="numeric"], main input[type="number"]').first()).toBeVisible()
    await expect(page.getByTestId('route-error')).toHaveCount(0)
  })
})
