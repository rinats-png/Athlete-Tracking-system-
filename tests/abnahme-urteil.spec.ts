import { expect, test, type Page } from '@playwright/test'
import { PUBLISHED_ERRORS, type PublishedError } from '../src/data/measurementError'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { baselineComparisons } from '../src/domain/analytics'
import { answer } from '../src/domain/askKydon'
import { changeReport, judgeAgainst } from '../src/domain/change'
import { coachProof } from '../src/domain/coachProof'
import { flagsFor, largestRegression } from '../src/domain/flags'
import { assessPerformance, judgedBetween, judgedChange } from '../src/domain/performanceAssessment'
import { recentChanges } from '../src/domain/performanceView'
import { ratingContextOf } from '../src/domain/referenceSelection'
import { weekReview } from '../src/domain/weekReview'
import { yearReview } from '../src/domain/yearReview'
import type { StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import { APP_LOCALES } from '../src/i18n/locales'
import { resetState } from './helpers'

/**
 * Unabhängige Abnahme A19/D9: ein Vergleich, ein Urteil an allen Stellen.
 * Eigene Aufrufe jeder Stelle, nicht der Fall des Erbauers. Erfundene Messungen.
 */
const SLUG = 'vertical_jump_reach'
const mess = (slug: string, v: number, i: number): StoredResult => ({
  id: `v${i}`, testSlug: slug, performedAt: new Date(Date.UTC(2026, 6, 1 + i * 14, 9)).toISOString(), createdAt: '2026-07-01T09:00:00.000Z',
  values: { jumpHeightCm: v, takeOff: 1 }, metrics: {}, score: v, bodyWeightKg: 80, ageYears: null, sex: null, assessmentId: null, photo: null,
  attempts: [{ jumpHeightCm: v - 1 }, { jumpHeightCm: v }], attemptSelection: 'best',
  protocol: { version: null, method: 'reach_height', tester: 'A', deviation: '', abortReason: '', invalidAttempts: [] },
  context: { surface: '', temperatureC: null, timeOfDay: null, equipment: 'Kreide', trainingStatus: '' },
}) as unknown as StoredResult
const reihe = (w: number[], slug = SLUG) => w.map((v, i) => mess(slug, v, i))
/** Prüfwert, kein Eintrag des Bestands. */
const WERT: PublishedError = {
  id: 'pruefwert', testSlug: SLUG, sem: 0.97, review: 'zweitgelesen_mit_auflage', expertReviewed: false, sample: 41, retestDays: [7, 7], minEarlier: 2,
  procedure: { method: 'reach_height', variant: { takeOff: 1 }, bestOf: 2 }, group: { sex: 'male', ageMin: 16, ageMax: 18, levels: null, disciplineIds: ['rugby'] },
  source: { title: 'Prüfquelle', doi: '10.0000/pruefung', license: 'CC BY 4.0' },
}
const athlet = (rs: StoredResult[], o: object = {}) => {
  const a = emptyData().athletes[0]
  Object.assign(a.profile, { sex: 'male', birthDate: '2009-03-01', disciplineId: 'rugby', ...o })
  a.results = rs
  return a
}
const mitWert = <T,>(lauf: () => T): T => { PUBLISHED_ERRORS.push(WERT); try { return lauf() } finally { PUBLISHED_ERRORS.splice(PUBLISHED_ERRORS.indexOf(WERT), 1) } }

/** Jede Stelle, die über die letzte Messung urteilt, in einem Wort. */
function stellen(a: ReturnType<typeof athlet>) {
  const rs = a.results
  const last = rs[rs.length - 1]
  const c = ratingContextOf(a.profile)
  const asOf = new Date(Date.parse(last.performedAt) + 86_400_000)
  const wort = (b: boolean, s: boolean) => (b ? 'better' : s ? 'worse' : '-')
  const flags = flagsFor(last, rs, a.profile, c).map((f) => f.kind)
  const jahr = yearReview(rs, [], 2026, c)
  const reminders = { remindersEnabled: false, reminderIntervalDays: {} }
  const frage = answer('changed', { athlete: { profile: a.profile, results: rs, workouts: [] }, reminders, testSlug: SLUG }, asOf)
  return {
    ergebnis: assessPerformance(rs, last, { context: c }).reliable.verdict,
    verlauf: judgedBetween(rs, last, [rs[0]], c).verdict,
    analyse: baselineComparisons(rs, c)[0].judged.verdict,
    hinweise: wort(flags.includes('significant_improvement'), flags.includes('significant_regression')),
    rueckgang: largestRegression(rs, c) ? 'worse' : 'kein',
    heute: recentChanges(rs, 3, c)[0].report.verdict,
    jahr: wort(jahr.biggestGain != null, jahr.biggestDrop != null),
    woche: weekReview({ diary: [], results: rs, reminders, context: c }, asOf),
    nachweis: JSON.stringify(coachProof([athlet([]), { ...a, id: 'zweiter', isSelf: false, name: 'Beispiel' }], asOf, 365)),
    frage: JSON.stringify(frage),
  }
}

test('D9: mit Prüfwert sagt jede Stelle dasselbe, in beide Richtungen', () => {
  for (const [werte, wort] of [[[48, 48, 53], 'better'], [[53, 53, 48], 'worse']] as const) {
    const s = mitWert(() => stellen(athlet(reihe([...werte]))))
    expect(s).toMatchObject({ ergebnis: wort, verlauf: wort, analyse: wort, hinweise: wort, heute: wort, jahr: wort, rueckgang: wort === 'worse' ? 'worse' : 'kein' })
    expect(JSON.stringify(s.woche).includes('"better"')).toBe(wort === 'better')
    expect(s.nachweis).toContain(wort === 'better' ? '"gains":1,"drops":0' : '"gains":0,"drops":1')
    expect(s.frage).toContain(`"${wort}"`)
  }
})

test('D9: ohne passende Person urteilt keine Stelle; ohne Wert im Bestand ebenso', () => {
  const rs = () => reihe([48, 48, 53])
  for (const s of [stellen(athlet(rs())), ...[{ sex: 'female' }, { birthDate: '1990-01-01' }, { disciplineId: 'mma' }].map((o) => mitWert(() => stellen(athlet(rs(), o))))]) {
    expect(s).toMatchObject({ verlauf: 'unknown_error', analyse: 'unknown_error', hinweise: '-', heute: 'unknown_error', jahr: '-', rueckgang: 'kein' })
    expect(s.ergebnis ?? 'unknown_error').toBe('unknown_error')
    expect(s.nachweis).toContain('"gains":0,"drops":0,"withinNoise":0,"unknown":1')
    expect(s.frage).toContain('noneProven')
  }
})

test('Ohne freigegebenen Wert ändert das gemeinsame Urteil an keinem Test etwas (A25)', () => {
  let saat = 5
  const zufall = () => (saat = (saat * 48271) % 2147483647) / 2147483647
  expect(PUBLISHED_ERRORS.map((e) => e.testSlug).sort()).toEqual(['burpee_test_3min', 'ift_30_15'])
  const c = ratingContextOf(athlet([]).profile)
  for (const t of TEST_CATALOG) for (let n = 2; n <= 7; n++) {
    const rs = reihe(Array.from({ length: n }, () => Math.round(400 + zufall() * 60) / 10), t.slug)
    const last = rs[n - 1]
    expect(judgedChange(rs, last, c), t.slug).toEqual(changeReport(rs, last))
    expect(judgedBetween(rs, last, [rs[0]], c), t.slug).toEqual(judgeAgainst(rs, last, [rs[0]]))
  }
})

async function oeffne(page: Page, pfad: string, werte: number[]) {
  await resetState(page)
  const data = emptyData()
  data.athletes[0] = { ...athlet(reihe(werte)), id: data.athletes[0].id }
  data.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  await page.evaluate((d) => { localStorage.setItem('kydon.data.v1', JSON.stringify(d)); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', 'de') }, data)
  await page.goto(pfad, { waitUntil: 'domcontentloaded' })
}

test('MF-4 am Bildschirm: Ergebnis, Bericht und Verlauf nennen Urteil und Grenze gleich; knapp darunter keines', async ({ page }) => {
  for (const [werte, besser] of [[[48, 49, 48, 49, 56], true], [[48, 49, 48, 49, 49.5], false]] as const) {
    await oeffne(page, '/ergebnis/v4', [...werte])
    const ergebnis = page.getByTestId('development')
    await expect(ergebnis).toBeVisible()
    const text = await ergebnis.innerText()
    expect(/Besser, mehr als/.test(text)).toBe(besser)
    await page.goto('/bericht')
    const grenze = page.getByTestId('judged-limit').first()
    await expect(grenze).toBeVisible()
    const zeile = await grenze.locator('xpath=ancestor::tr').innerText()
    expect(/über der Messschwankung, besser/.test(zeile), zeile).toBe(besser)
    await expect(page.locator('main')).not.toContainText('Messschwankung noch unbekannt')
    await page.goto('/verlauf')
    await expect(page.getByTestId('history-verdict').first()).toHaveAttribute('data-verdict', besser ? 'improved' : /.*/)
    if (!besser) await expect(page.getByTestId('history-verdict').first()).not.toHaveAttribute('data-verdict', /improved|declined|worse/)
  }
})

test('Drei Sprünge auf Reichhöhe: kein Urteil und keine Studie auf Ergebnis, Analyse, Verlauf und Bericht', async ({ page }) => {
  for (const pfad of ['/ergebnis/v2', '/analyse', '/verlauf', `/verlauf/test/${SLUG}`, '/bericht']) {
    await oeffne(page, pfad, [48, 48, 53])
    const main = page.locator('main')
    await expect(main).toContainText('Reichhöhe', { timeout: 15_000 })
    await expect(main, pfad).not.toContainText(/Literaturwert:|Chiwaridzo|veröffentlichten Messfehler|Besser, mehr als|über der Messschwankung/)
  }
})

test('«erreicht» fehlt bei anderer Last mit Grund, in 8 Sprachen bei 320 px', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 320, height: 720 })
  const texte = new Set<string>()
  const last = (loadKg: number, s: number, i: number) => ({ ...mess('farmers_carry', s, i), values: { loadKg, distanceM: 20 }, attempts: [], attemptSelection: null }) as unknown as StoredResult
  for (const locale of APP_LOCALES) {
    await resetState(page)
    const data = emptyData()
    data.athletes[0] = { ...athlet([last(24, 30, 0), last(40, 80, 1), last(40, 55, 2)]), id: data.athletes[0].id }
    Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', testGoals: { farmers_carry: 60 } })
    await page.evaluate(([d, l]) => { localStorage.setItem('kydon.data.v1', JSON.stringify(d)); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', l as string) }, [data, locale] as const)
    await page.goto('/ergebnis/v2', { waitUntil: 'load' })
    await expect(page.getByTestId('goal-variant')).toBeVisible()
    await expect(page.getByTestId('goal-state')).toHaveCount(0)
    texte.add(await page.getByTestId('goal-variant').innerText())
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  }
  expect(texte.size).toBe(APP_LOCALES.length)
  for (const satz of texte) expect(satz).not.toMatch(/outlook|\{\{/)
})
