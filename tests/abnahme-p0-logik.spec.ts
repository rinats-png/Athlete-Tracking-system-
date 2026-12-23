import { expect, test, type Page } from '@playwright/test'
import { directionOf } from '../src/data/metricDirection'
import { REFERENCES } from '../src/data/references'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { ageAt } from '../src/domain/age'
import { selectForResult } from '../src/domain/referenceSelection'
import type { StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/**
 * Logik- und Anzeigefälle der ersten unabhängigen Prüfung, vom gesicherten
 * Arbeitsstand übernommen. Dort schrieben sie ihre Beobachtungen nur ins
 * Protokoll; hier ist jede Beobachtung eine Bedingung. Fiktive Daten.
 */

const iso = (y: number, m: number, d: number) => { const x = new Date(y, m - 1, d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const now = new Date()
const year = now.getFullYear()
/** Der 20. des Vormonats: vor dem Geburtstag am Monatsersten. */
const day = iso(year, now.getMonth(), 20)
const result = (id: string, testSlug: string, values: object, metrics: object, score: number) => ({ id, testSlug, performedAt: `${day}T12:00:00.000Z`, values, metrics, score, bodyWeightKg: 75, ageYears: null, sex: 'male', assessmentId: 't1', attempts: [], attemptSelection: null, protocol: { version: null }, createdAt: `${day}T12:00:00.000Z` })
const session = (slug: string) => ({ id: 't1', title: null, batterySlug: null, performedOn: day, status: 'completed', plannedTestSlugs: [slug], createdAt: `${day}T08:00:00.000Z` })
/** Die Vergleichswerte der Griffkraft gelten sitzend; ohne Angabe zur Haltung gibt es keinen Vergleich. */
const SITZEND = { posture: 1 }

async function put(page: Page, birth: string, results: object[], assessments: object[] = []) {
  await openGuest(page)
  await page.evaluate(({ birth, results, assessments }) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}')
    Object.assign(data.athletes[0].profile, { birthDate: birth, sex: 'male', disciplineId: 'judo' })
    data.athletes[0].results = results
    data.athletes[0].assessments = assessments
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, { birth, results, assessments })
}
async function textOf(page: Page, route: string): Promise<string> {
  await page.goto(route)
  await page.waitForTimeout(1200)
  return page.locator('body').innerText()
}

test('Richtungen: der Hauptwert jedes Tests läuft wie der Test, jede Referenz gehört zu einem Test', () => {
  for (const t of TEST_CATALOG) expect(directionOf(t.slug, t.primaryMetric), t.slug).toBe(t.direction)
  const slugs = new Set(TEST_CATALOG.map((t) => t.slug))
  expect(REFERENCES.filter((r) => !slugs.has(r.testSlug)).map((r) => r.testSlug)).toEqual([])
})

test('Alter in vier Zeitzonen, auch aus einem Zeitstempel', () => {
  const before = process.env.TZ
  try {
    for (const zone of ['Europe/Berlin', 'Pacific/Auckland', 'Pacific/Honolulu', 'America/Los_Angeles']) {
      process.env.TZ = zone
      // 11 Uhr UTC ist in Auckland Mitternacht des 21. — dort ist der Geburtstag schon da.
      expect(ageAt('2008-11-21', '2026-11-20T10:00:00.000Z'), zone).toBe(17)
      expect(ageAt('2008-11-20', '2026-11-20T11:00:00.000Z'), zone).toBe(18)
    }
  } finally {
    if (before == null) delete process.env.TZ
    else process.env.TZ = before
  }
})

test('die Referenzgruppe folgt dem Alter am Messtag (29), nicht dem heutigen (30)', () => {
  const r = { ...result('c', 'grip_strength', { gripKg: 50, ...SITZEND }, {}, 50), performedAt: '2026-11-20T12:00:00.000Z', context: { equipment: '' }, protocol: { version: null, invalidAttempts: [] } } as unknown as StoredResult
  const picked = selectForResult(r, { sex: 'male', birthDate: '1996-12-01', disciplineIds: [] }).all
  expect(picked.length).toBeGreaterThan(0)
  // Der Cooper-Vergleichswert von damals ist zurückgezogen; die Griffkraft hat heute die Altersgruppen.
  expect(picked.some((c) => c.comparison.entry.ageMin === 25 && c.comparison.entry.ageMax === 29)).toBe(true)
  for (const c of picked) {
    const { ageMin, ageMax } = c.comparison.entry
    expect((ageMin ?? 0) <= 29 && (ageMax ?? 99) >= 29, c.ruleId).toBe(true)
  }
})

test('Oberfläche: beim Messen 29, heute 30 — keine Seite ordnet in die Gruppe ab 30 ein', async ({ page }) => {
  await put(page, iso(year - 30, now.getMonth() + 1, 1), [result('c1', 'grip_strength', { gripKg: 50, ...SITZEND }, {}, 50)], [session('grip_strength')])
  // Die Seite nennt keine Altersgruppe, wohl aber deren Median: 49,3 kg mit 25–29 Jahren, 49,7 kg in der Gruppe ab 30.
  expect(await textOf(page, '/ergebnis/c1')).toContain('Median der Gruppe 49,3 kg')
  for (const route of ['/ergebnis/c1', '/bericht', '/bericht/t1', '/einseiter', '/uebersicht', '/analyse', '/performance', '/verlauf']) {
    const text = await textOf(page, route)
    expect.soft(text, route).not.toMatch(/30–3[49]/)
    expect.soft(text, route).not.toContain('Alter fehlt')
  }
  // Der Bericht des Termins nennt das Alter von damals; `/bericht` trägt das heutige Datum und darf 30 sagen.
  const report = await textOf(page, '/bericht/t1')
  expect(report).toContain('29 Jahre')
  expect(report).not.toContain('30 Jahre')
})

test('Oberfläche: wo der alte SJFT-Wert steht, steht auch «frühere Anleitung» und keine Einordnung', async ({ page }) => {
  await put(page, '1996-01-01', [result('s1', 'special_judo_fitness_test', { throwsA: 5, throwsB: 10, throwsC: 10, hrEnd: 180, hrAfter1min: 150 }, { sjft_index: 13.2, totalThrows: 25 }, 13.2)], [session('special_judo_fitness_test')])
  let shown = 0
  for (const route of ['/ergebnis/s1', '/bericht', '/einseiter', '/uebersicht', '/tests/special_judo_fitness_test', '/verlauf', '/verlauf/kalender', '/diagnostik/t1', '/diagnostik/t1/abschluss', '/', '/performance', '/diagnostik', '/diagnostik/bereich/combat', '/sport/judo', '/batterie/judo', '/tests']) {
    const text = await textOf(page, route)
    if (!/13[,.]2/.test(text)) continue
    shown++
    expect.soft(text, route).toMatch(/früheren? Anleitung/i)
    expect.soft(text, route).not.toMatch(/Perzentil \d+|≈?\bP\d\d\b/)
  }
  expect(shown, 'der Wert ist überhaupt zu sehen').toBeGreaterThanOrEqual(2)
})

test('Oberfläche: SWFT und SJFT nennen Uhr und Serie, die Dauer steht in der Anleitung', async ({ page }) => {
  await put(page, '1996-01-01', [])
  for (const [slug, clock] of [['special_wrestling_fitness_test', '2:10'], ['special_judo_fitness_test', '1:35']] as const) {
    await page.goto(`/tests/${slug}`)
    await page.waitForTimeout(1000)
    for (const s of await page.locator('details:not([open]) > summary').all()) await s.click().catch(() => undefined)
    const text = await page.locator('body').innerText()
    expect.soft(text, slug).toContain(clock)
    expect.soft(text, slug).toMatch(/Serie 1 von/)
  }
})
