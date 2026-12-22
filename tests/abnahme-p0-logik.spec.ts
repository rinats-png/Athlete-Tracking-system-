import { test } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { directionOf } from '../src/data/metricDirection'
import { REFERENCES } from '../src/data/references'
test('Richtungen', () => {
  for (const t of TEST_CATALOG) {
    const keys = new Set([t.primaryMetric, ...(t.derivedMetrics ?? [])])
    const odd = [...keys].filter((k) => directionOf(t.slug, k) !== t.direction).map((k) => k + ':' + directionOf(t.slug, k))
    console.log(t.slug, t.direction, [...keys].join(','), odd.length ? 'ABWEICHEND ' + odd : '')
  }
  for (const r of REFERENCES) console.log('REF', r.testSlug, r.metricKey, r.sex, r.ageMin, r.ageMax, r.disciplineIds, (r as any).use ?? (r as any).status ?? '', r.cohortLabel?.de)
})
import { openGuest } from './helpers'
import { expect } from '@playwright/test'
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
async function put(page: any, birth: string, results: object[], assessments: object[] = []) {
  await openGuest(page)
  await page.evaluate(({ birth, results, assessments }: any) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}')
    Object.assign(data.athletes[0].profile, { birthDate: birth, sex: 'male', disciplineId: 'judo' })
    data.athletes[0].results = results; data.athletes[0].assessments = assessments
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, { birth, results, assessments })
}
const res = (id: string, testSlug: string, day: string, values: object, metrics: object, score: number, version: string | null, assessmentId: string | null = null) => ({ id, testSlug, performedAt: `${day}T12:00:00.000Z`, values, metrics, score, bodyWeightKg: 75, ageYears: null, sex: 'male', assessmentId, attempts: [], attemptSelection: null, protocol: { version }, createdAt: `${day}T12:00:00.000Z` })
const now = new Date(), y = now.getFullYear()
test('UI Alter: 29 beim Messen, 30 heute', async ({ page }) => {
  const birth = iso(y - 30, now.getMonth() + 1, 1), day = iso(y, now.getMonth(), 20)
  await put(page, birth, [res('c1', 'cooper_12min', day, { distanceM: 2600 }, {}, 2600, null, 't1')], [{ id: 't1', title: null, batterySlug: null, performedOn: day, status: 'completed', plannedTestSlugs: ['cooper_12min'], createdAt: `${day}T08:00:00.000Z` }])
  for (const r of ['/ergebnis/c1', '/bericht', '/bericht/t1', '/einseiter', '/uebersicht', '/analyse', '/performance', '/tests/cooper_12min', '/verlauf']) {
    await page.goto(r); await page.waitForTimeout(1200)
    const t = await page.locator('body').innerText()
    for (const m of [...t.matchAll(/Alter fehlt.{0,60}/g)].slice(0, 2)) console.log('   ', m[0])
    console.log('ALTER', r, page.url(), 'alt20-29:', /20–29/.test(t), 'alt30-39:', /30–39/.test(t), (t.match(/.{0,20}\d\d Jahre/g) ?? []).slice(0, 4))
  }
})
test('UI Kennzeichnung: nur alter SJFT-Wert', async ({ page }) => {
  const day = iso(y, now.getMonth(), 20)
  await put(page, '1996-01-01', [res('s1', 'special_judo_fitness_test', day, { throwsA: 5, throwsB: 10, throwsC: 10, hrEnd: 180, hrAfter1min: 150 }, { sjft_index: 13.2, totalThrows: 25 }, 13.2, null, 't1')], [{ id: 't1', title: null, batterySlug: null, performedOn: day, status: 'completed', plannedTestSlugs: ['special_judo_fitness_test'], createdAt: `${day}T08:00:00.000Z` }])
  for (const r of ['/ergebnis/s1', '/bericht', '/einseiter', '/uebersicht', '/tests/special_judo_fitness_test', '/verlauf', '/verlauf/kalender', '/diagnostik/t1', '/diagnostik/t1/abschluss', '/', '/performance', '/diagnostik', '/diagnostik/bereich/combat', '/sport/judo', '/batterie/judo', '/tests']) {
    await page.goto(r); await page.waitForTimeout(1200)
    const t = await page.locator('body').innerText()
    for (const m of [...t.matchAll(/SJFT|Special Judo Fitness Test/g)].slice(0, 6)) console.log('   ', JSON.stringify(t.slice(Math.max(0, m.index! - 30), m.index! + 90)))
    console.log('MARKE', r, new URL(page.url()).pathname, 'Wert:', /13[,.]2/.test(t), 'Hinweis:', /Frühere Anleitung|früheren Anleitung/i.test(t), 'Referenz:', (t.match(/Metaanalyse|Perzentil \d+|≈?P\d\d/g) ?? []).slice(0, 3))
  }
})
test('UI SWFT/SJFT: Uhr und Quellenstufen', async ({ page }) => {
  await put(page, '1996-01-01', [])
  for (const s of ['special_wrestling_fitness_test', 'special_judo_fitness_test', 'gi_grip_hang', 'judogi_chin_up_hold']) {
    await page.goto(`/tests/${s}`); await page.waitForTimeout(1000)
    for (const b of await page.locator('details:not([open]) > summary').all()) await b.click().catch(() => {})
    const t = await page.locator('body').innerText()
    console.log('PROT', s, new URL(page.url()).pathname, t.match(/\d?\d:\d\d/g)?.slice(0, 4), t.match(/(Quellenklass|Quellenwerte|Quellenanker).{0,120}/g))
    await page.screenshot({ path: `/tmp/abn-p0/${s}.png`, fullPage: true })
  }
})

import { assessQuality } from '../src/domain/dataQuality'
import { ageAt } from '../src/domain/age'
import { selectForResult } from '../src/domain/referenceSelection'
test('LOGIK Alter', () => {
  const r = { ...res('c', 'cooper_12min', '2026-11-20', { distanceM: 2600 }, {}, 2600, null), context: { equipment: '' }, protocol: { version: null, invalidAttempts: [] } } as any
  console.log('Q', JSON.stringify(assessQuality(r)), selectForResult(r, { sex: 'male', birthDate: '1996-12-01', disciplineIds: [] }).percentile?.comparison.entry.cohortLabel.de, selectForResult(r, { sex: 'male', birthDate: '1996-12-01', disciplineIds: [] }).primary?.ruleId)
  const z = process.env.TZ
  for (const tz of ['Europe/Berlin', 'Pacific/Auckland', 'Pacific/Honolulu', 'America/Los_Angeles']) { process.env.TZ = tz; console.log('TZ', tz, ageAt('2008-11-21', '2026-11-20T11:00:00.000Z'), ageAt('2008-11-20', '2026-11-20T11:00:00.000Z')) }
  process.env.TZ = z
})
