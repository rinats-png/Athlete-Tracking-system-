import { expect, test, type Page } from '@playwright/test'
import type { StoredResult } from '../src/lib/store/localStore'
import { openDemo } from './helpers'

/**
 * Reaktionszeit am Bildschirm (`deviceBound: 'critical'`): Messfehler und
 * «besser/schlechter» in Verlauf, Analyse und Jahresrückblick nur aus den
 * Messungen auf EINEM Gerät (Regel 7). Einen Literatur-Messfehler gibt es für
 * diese Tests nicht (docs/reaktionszeit.md) — ohne eigene Streuung (ab 5
 * Messungen auf dem Gerät) steht «keine Aussage» da, kein erfundenes Band.
 */

const A = 'Android · Chrome · 412×915 · 120 Hz · touch'
const B = 'iOS · Safari · 390×844 · 60 Hz · touch'
const res = (id: string, date: string, score: number, equipment: string | null, assessmentId: string | null = null): StoredResult =>
  ({ id, testSlug: 'reaction_simple_tap', performedAt: `${date}T12:00:00.000Z`, score, values: { rtMedianMs: score }, metrics: {}, assessmentId, context: equipment ? { equipment } : {}, createdAt: `${date}T12:05:00.000Z`, updatedAt: `${date}T12:05:00.000Z` }) as unknown as StoredResult

// Gerät A: fünf Messungen (Messfehler bekannt); Gerät B: die jüngsten zwei (Messfehler unbekannt).
const SERIES = [res('a1', '2026-03-01', 250, A), res('a2', '2026-04-01', 254, A), res('a3', '2026-05-01', 248, A), res('a4', '2026-06-01', 252, A), res('a5', '2026-07-01', 251, A), res('b1', '2026-08-01', 330, B), res('b2', '2026-09-01', 300, B)]

test.describe('Reaktionszeit: Messfehler je Gerät (Fachlogik)', () => {
  test('Messfehler und vergleichbare Messungen nur auf dem Gerät der jüngsten Messung; andere Tests unverändert', async () => {
    const { comparableDevice, comparableResults, typicalErrorPercent, missingForError } = await import('../src/domain/change')
    expect(comparableDevice(SERIES, 'reaction_simple_tap')).toBe(B)
    expect(comparableResults(SERIES, 'reaction_simple_tap').map((r) => r.id)).toEqual(['b1', 'b2'])
    // Auf B gibt es (noch) keine Streuung — und nicht die von A ersatzweise.
    expect(typicalErrorPercent(SERIES, 'reaction_simple_tap')).toBeNull()
    expect(missingForError(SERIES, 'reaction_simple_tap')).toBe(3)
    expect(typicalErrorPercent(SERIES, 'reaction_simple_tap', A)).not.toBeNull()
    // Ohne Gerätetrennung (alle Messungen) wäre die Streuung vom Gerätewechsel aufgebläht.
    expect(typicalErrorPercent(SERIES, 'reaction_simple_tap', null)!).toBeGreaterThan(typicalErrorPercent(SERIES, 'reaction_simple_tap', A)!)
    // Nicht gerätegebunden: keine Trennung, auch bei unterschiedlicher Geräteangabe.
    const sprint = SERIES.map((r) => ({ ...r, testSlug: 'cooper_12min' }) as StoredResult)
    expect(comparableDevice(sprint, 'cooper_12min')).toBeNull()
    expect(comparableResults(sprint, 'cooper_12min')).toHaveLength(7)
  })

  test('Verlauf über die Zeit, erste gegen letzte Messung, Terminvergleich und Jahresrückblick nur am selben Gerät', async () => {
    const { testTrend, baselineComparisons, compareAssessments } = await import('../src/domain/analytics')
    const { yearReview } = await import('../src/domain/yearReview')
    const trend = testTrend(SERIES, 'reaction_simple_tap')
    expect(trend.device).toBe(B)
    expect(trend.label).toBe('insufficient') // zwei Messungen auf B
    const row = baselineComparisons(SERIES).find((r) => r.testSlug === 'reaction_simple_tap')!
    expect([row.baseline.id, row.current.id, row.device]).toEqual(['b1', 'b2', B])
    expect(row.judged.changePercent).toBeCloseTo(9.1, 1) // 330 → 300 ms, schneller = besser
    // Jahresrückblick: B 330 → 300, Messfehler auf B unbekannt → kein Urteil.
    const year = yearReview(SERIES, [], 2026)
    expect(year.changes.find((c) => c.testSlug === 'reaction_simple_tap')).toMatchObject({ first: 330, last: 300, proven: null })
    expect(year.biggestGain).toBeNull()
    // Fünf Messungen auf B: die vier davor tragen die Streuung, Urteil gegen sie.
    const more = [...SERIES, res('b3', '2026-09-15', 302, B), res('b4', '2026-10-01', 298, B), res('b5', '2026-10-15', 301, B)]
    const t2 = testTrend(more, 'reaction_simple_tap')
    expect(t2.typicalErrorPercent).not.toBeNull()
    expect(t2.points).toBe(5)
    expect(yearReview(more, [], 2026).changes.find((c) => c.testSlug === 'reaction_simple_tap')?.proven).not.toBeNull()
    // Terminvergleich über zwei Geräte: nicht vergleichbar, keine Prozentzahl.
    const data = { results: [res('x1', '2026-08-01', 330, A, 'as1'), res('x2', '2026-09-01', 300, B, 'as2')] } as never
    const pair = compareAssessments(data, 'as1', 'as2').find((r) => r.testSlug === 'reaction_simple_tap')!
    expect(pair).toMatchObject({ otherDevice: true, judged: null })
    const same = compareAssessments({ results: [res('y1', '2026-08-01', 330, B, 'as1'), res('y2', '2026-09-01', 300, B, 'as2')] } as never, 'as1', 'as2')[0]
    expect(same).toMatchObject({ otherDevice: false, judged: { typicalErrorPercent: null, verdict: 'unknown_error' } })
  })
})

async function seedResults(page: Page, results: StoredResult[]) {
  await page.evaluate((list) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].results = [...d.athletes[0].results.filter((r: { testSlug: string }) => r.testSlug !== 'reaction_simple_tap'), ...list]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, results)
}

test.describe('Reaktionszeit: Messfehler je Gerät (Bildschirme)', () => {
  test('Verlauf: nur Messungen dieses Geräts, ohne bekannten Messfehler «Keine Aussage»; mit fünf Messungen ein Urteil mit Grenze', async ({ page }) => {
    await openDemo(page)
    await seedResults(page, SERIES)
    await page.goto('/verlauf/test/reaction_simple_tap', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('history-device')).toContainText(B)
    await expect(page.getByTestId('history-verdict')).toHaveAttribute('data-verdict', 'noVerdict')
    await expect(page.getByTestId('history-verdict')).toHaveText('Keine Aussage')
    await expect(page.getByTestId('history-error')).toContainText('ab fünf Messungen bekannt')

    await seedResults(page, [...SERIES, res('b3', '2026-09-15', 302, B), res('b4', '2026-10-01', 298, B), res('b5', '2026-10-15', 301, B)])
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('history-verdict')).toHaveAttribute('data-verdict', /improved|withinNoise/)
    await expect(page.getByTestId('history-error')).toContainText('deine übliche Schwankung')
  })

  test('Analyse: erste gegen letzte Messung am selben Gerät, «keine Aussage» ohne Messfehler, Hinweis aufs Gerät', async ({ page }) => {
    await openDemo(page)
    await seedResults(page, SERIES)
    await page.goto('/analyse', { waitUntil: 'domcontentloaded' })
    const cell = page.getByTestId('analysis-change-reaction_simple_tap')
    await cell.scrollIntoViewIfNeeded()
    await expect(cell).toContainText('+9,1 %')
    await expect(page.getByTestId('analysis-noise-reaction_simple_tap')).toContainText('keine Aussage')
    await expect(page.getByTestId('analysis-device-reaction_simple_tap')).toContainText(B)
  })
})

// M-C78: Bildschirme mit 50 oder 75 Hz hiessen vorher 48 oder 72 Hz; die Reihe beginnt dort neu.
const H = (hz: number) => `Android · Chrome · 412×915 · ${hz} Hz · touch`

test.describe('Reaktionszeit: neu begonnene Reihe nach der Berichtigung der Bildrate', () => {
  test('erkannt wird nur dasselbe Gerät mit früher 48 statt 50 und 72 statt 75 Hz', async () => {
    const { rateRenamed } = await import('../src/domain/reactionTime')
    expect(rateRenamed(H(50), [H(48), H(50)])).toEqual({ now: 50, before: 48 })
    expect(rateRenamed(H(75), [H(72)])).toEqual({ now: 75, before: 72 })
    expect(rateRenamed(H(50), [H(50), B, null])).toBeNull()
    expect(rateRenamed(H(60), [H(48), H(72)])).toBeNull()
    expect(rateRenamed(H(48), [H(50)])).toBeNull()
    expect(rateRenamed(null, [H(48)])).toBeNull()
  })

  test('der Verlauf sagt, warum die Reihe neu beginnt', async ({ page }) => {
    await openDemo(page)
    await page.evaluate((results) => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.athletes[0].results = results
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    }, [res('o1', '2026-10-01', 260, H(48)), res('n1', '2026-12-01', 255, H(50))])
    await page.goto('/verlauf/test/reaction_simple_tap', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('history-rate')).toContainText('jetzt 50 Hz statt 48 Hz')
  })
})
