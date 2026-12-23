import { expect, test } from '@playwright/test'
import { openDemo, PLAN_ON, PLAN_OFF_REASON, SKIP_ADVICE, ADVICE_OFF_REASON } from './helpers'
import { assessmentGate, GATE_MAX_AGE_DAYS } from '../src/domain/planGate'
import type { RequirementGap, RequirementRow } from '../src/domain/requirementGap'
import { requirementGap } from '../src/domain/requirementGap'
import { radarProfile } from '../src/lib/scoring'
import { TEST_CATALOG, getTest } from '../src/data/testCatalog'
import { DISCIPLINES } from '../src/data/sportProfiles'
import { isMaximalTest } from '../src/domain/dataQuality'
import type { RatingContext } from '../src/domain/referenceSelection'
import type { StoredResult } from '../src/lib/store/localStore'

/** Trainingsbereich Etappe 6: Bewertungstor und Leistungsprofil. */

const ASOF = new Date('2026-10-05T12:00:00Z')
const DAY = 86_400_000
const person: RatingContext = { sex: 'male', birthDate: '1995-03-01', disciplineIds: [] }
let n = 0
/** Ein Ergebnis mit Werten für alle Bereiche, die der Test speist. */
function result(slug: string, daysAgo: number, over: Record<string, unknown> = {}): StoredResult {
  const test = getTest(slug)!
  const metrics = Object.fromEntries(Object.values(test.dimensionMetrics).map((key) => [key as string, 50]))
  return { id: `r${++n}`, testSlug: slug, performedAt: new Date(ASOF.getTime() - daysAgo * DAY).toISOString(), score: 50, values: {}, metrics, bodyWeightKg: 80, ageYears: 31, sex: 'male', ...over } as unknown as StoredResult
}
const contested = (slug: string, daysAgo: number) => result(slug, daysAgo, { values: { rpe: 1 } })
const row = (axisId: string, requirement: number): RequirementRow => ({ axisId, dimension: axisId as RequirementRow['dimension'], requirement, score: 40, leverage: 30, open: false, measurements: 2, measured: true, evidence: 'weak' })
const gapOf = (rows: RequirementRow[]): RequirementGap => ({ disciplineId: 'judo', ranked: rows, unmeasured: [], unweighted: [], openCount: 0 })
const oneTestPer = (dimension: string, without: string) => TEST_CATALOG.find((t) => dimension in t.dimensionMetrics && !(without in t.dimensionMetrics) && isMaximalTest(t.slug))!.slug
const A = oneTestPer('max_strength', 'power')
const B = oneTestPer('power', 'max_strength')
const gate = (rows: RequirementRow[], results: StoredResult[], context = person) => assessmentGate(gapOf(rows), results, context, ASOF)
const twice = (slug: string, latest = 10, earlier = 40) => [result(slug, latest), result(slug, earlier)]

test.describe('Bewertungstor: Fachlogik', () => {
  const rows = [row('max_strength', 0.9), row('power', 0.8), row('endurance', 0.5)]

  test('alle Pflichtbereiche an zwei Tagen gemessen: Verordnen offen; Empfohlenes darf fehlen', () => {
    const g = gate(rows, [...twice(A), ...twice(B)])
    expect(g).toMatchObject({ open: true, level: 'PRESCRIBE', requiredTotal: 2, requiredOk: 2, missing: [] })
    expect(g.rows.find((r) => r.axisId === 'endurance')).toMatchObject({ status: 'missing', required: false, test: null })
    expect(g).not.toHaveProperty('overall')
  })

  test('zu alt, einmal oder ungemessen sperrt; die Hälfte ergibt Analysieren', () => {
    const stale = gate(rows, [...twice(A, GATE_MAX_AGE_DAYS + 1, 200), ...twice(B)])
    expect(stale.missing.map((m) => [m.axisId, m.status, m.test?.gaps.filter((k) => k === 'stale')])).toEqual([['max_strength', 'stale', ['stale']]])
    expect(stale.level).toBe('ANALYZE')
    const thin = gate(rows, [result(A, 5)])
    expect(thin.missing.map((m) => m.status)).toEqual(['thin', 'missing'])
    expect(thin.level).toBe('EXPLAIN')
  })

  test('ohne Pflichtbereich öffnet nichts', () => {
    expect(gate([row('power', 0.5)], twice(B)).open).toBe(false)
  })

  test('die jüngere Messung zählt genau bis 120 Tage, die Wiederholung darf älter sein und wird genannt', () => {
    const one = [row('max_strength', 0.9)]
    expect(gate(one, twice(A, 120, 500)).open).toBe(true)
    expect(gate(one, twice(A, 121, 500)).open).toBe(false)
    const g = gate(one, twice(A, 1, 487))
    expect(g.open).toBe(true)
    expect(g.rows[0]!.test?.repeat?.ageDays).toBe(487)
  })

  test('verschiedene Tests, derselbe Tag, anderes Verfahren oder Gerät ergeben keine Wiederholung', () => {
    const one = [row('max_strength', 0.9)]
    const other = TEST_CATALOG.find((t) => 'max_strength' in t.dimensionMetrics && !('power' in t.dimensionMetrics) && t.slug !== A)!.slug
    expect(gate(one, [result(A, 10), result(other, 40)]).open).toBe(false)
    const hour = [result(A, 10), result(A, 10, { performedAt: new Date(ASOF.getTime() - 10 * DAY + 3_600_000).toISOString() })]
    expect(gate(one, hour).open).toBe(false)
    const changed = gate(one, [result(A, 10, { protocol: { version: '2' } }), result(A, 40, { protocol: { version: '1' } })])
    expect(changed.rows[0]!.test?.gaps).toContain('otherProcedure')
    expect(changed.open).toBe(false)
  })

  test('beanstandete Messungen zählen nicht; eine frische Messung an einem anderen Test heilt nichts', () => {
    const bad = gate(rows, [contested(A, 10), contested(A, 40), ...twice(B)])
    expect(bad.open).toBe(false)
    expect(bad.missing[0]!.test).toMatchObject({ gaps: ['unusable'], reason: 'quality.submaximal' })
    expect(gate(rows, [result(A, 200), result(A, 300), ...twice(B)]).open).toBe(false)
  })

  test('fehlendes Geburtsdatum sperrt nicht', () => {
    const results = [...twice(A), ...twice(B)].map((r) => ({ ...r, sex: undefined, ageYears: undefined }) as unknown as StoredResult)
    expect(gate(rows, results, { sex: null, birthDate: null, disciplineIds: [] }).open).toBe(true)
  })

  const aborted = (slug: string, daysAgo: number) => result(slug, daysAgo, { protocol: { abortReason: 'Krampf' } })
  const only = [row('max_strength', 0.9)]

  test('zwei abgebrochene Messungen an zwei Tagen öffnen das Tor nicht (K1)', () => {
    const g = gate(only, [aborted(A, 10), aborted(A, 40)])
    expect(g.open).toBe(false)
    expect(g.rows[0]!.test).toMatchObject({ gaps: ['unusable'], reason: 'quality.aborted' })
    const context = { ...person, disciplineIds: [] as string[] }
    const all = TEST_CATALOG.flatMap((t) => [aborted(t.slug, 10), aborted(t.slug, 40)])
    expect(DISCIPLINES.filter((d) => assessmentGate(requirementGap(radarProfile(all, 'population', ASOF, d.id, context), d.id), all, context, ASOF).open).map((d) => d.id)).toEqual([])
  })

  test('ein Abbruch nach zwei sauberen Messungen sperrt nicht (K2)', () => {
    const g = gate(only, [result(A, 40), result(A, 20), aborted(A, 1)])
    expect(g.open).toBe(true)
    expect(g.rows[0]!.test).toMatchObject({ ageDays: 20, reason: null })
  })

  test('anderes Verfahren heisst nicht «an einem Tag gemessen» (K3)', () => {
    const g = gate(only, [result(A, 10, { protocol: { version: '2' } }), result(A, 40, { protocol: { version: '1' } })])
    expect(g.rows[0]!.test?.gaps).toContain('otherProcedure')
    expect(g.rows[0]!.test?.gaps).not.toContain('noRepeat')
  })

  test('das Alter zählt in Kalendertagen: 6. Juni 23 Uhr bis 5. Oktober 22 Uhr sind 121 Tage (K4)', () => {
    const tz = process.env.TZ
    process.env.TZ = 'Europe/Berlin'
    try {
      const at = (iso: string) => result(A, 0, { performedAt: new Date(iso).toISOString() })
      const g = assessmentGate(gapOf(only), [at('2026-04-01T12:00:00+02:00'), at('2026-06-06T23:00:00+02:00')], person, new Date('2026-10-05T22:00:00+02:00'))
      expect(g.rows[0]!.test?.ageDays).toBe(121)
      expect(g.open).toBe(false)
    } finally {
      if (tz === undefined) delete process.env.TZ
      else process.env.TZ = tz
    }
  })

  test('in allen Sportarten: nur beanstandete, einmalige oder stundengleiche Messungen geben nie den Plan frei', () => {
    expect(DISCIPLINES.length).toBe(53)
    const maximal = TEST_CATALOG.filter((t) => isMaximalTest(t.slug))
    const sets: Record<string, StoredResult[]> = {
      beanstandet: maximal.flatMap((t) => [contested(t.slug, 10), contested(t.slug, 40)]),
      einmal: TEST_CATALOG.map((t) => result(t.slug, 10)),
      stundengleich: TEST_CATALOG.flatMap((t) => [result(t.slug, 10), result(t.slug, 10, { performedAt: new Date(ASOF.getTime() - 10 * DAY + 3_600_000).toISOString() })]),
      sauber: TEST_CATALOG.flatMap((t) => twice(t.slug)),
    }
    const open: Record<string, string[]> = {}
    for (const [name, results] of Object.entries(sets)) {
      open[name] = DISCIPLINES.filter((d) => {
        const context = { ...person, disciplineIds: [d.id] }
        const gap = requirementGap(radarProfile(results, 'population', ASOF, d.id, context), d.id)
        return assessmentGate(gap, results, context, ASOF).open
      }).map((d) => d.id)
    }
    expect({ beanstandet: open.beanstandet, einmal: open.einmal, stundengleich: open.stundengleich }).toEqual({ beanstandet: [], einmal: [], stundengleich: [] })
    // Gegenprobe: mit sauberen Wiederholungen öffnet das Tor in fast allen Sportarten.
    expect(open.sauber!.length).toBeGreaterThan(45)
  })
})

test.describe('Bewertungstor: Bildschirm', () => {
  test('mit einer einzigen Messung gesperrt mit Liste und Weg zu den Tests; Abdeckung als Anzahl', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    await openDemo(page)
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      data.athletes[0].profile.disciplineId = 'judo'
      data.athletes[0].results = data.athletes[0].results.slice(0, 1)
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    })
    await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('plan-gate')).toBeVisible()
    await expect(page.getByTestId('gate-level-EXPLAIN')).toHaveAttribute('data-reached', 'true')
    await expect(page.getByTestId('gate-level-PRESCRIBE')).toHaveAttribute('data-reached', 'false')
    await expect(page.getByTestId('gate-closed')).toBeVisible()
    await expect(page.getByTestId('gate-profile')).toContainText(/von \d+ Pflichtbereichen/)
    await expect(page.getByTestId('gate-profile')).not.toContainText('%')
    await expect(page.locator('[data-testid^="gate-missing-"]').first()).toBeVisible()
    await expect(page.getByTestId('gate-plan-tests')).toHaveAttribute('href', '/diagnostik')
  })

  test('das Demo-Profil zeigt je Bereich Status und benannte Lücken', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    await openDemo(page)
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      data.athletes[0].profile.disciplineId = 'judo'
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    })
    await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('gate-overall')).toHaveCount(0)
    const rows = page.locator('[data-testid^="gate-row-"]')
    await expect(rows.first()).toBeVisible()
    expect(await rows.count()).toBeGreaterThan(2)
    for (const s of await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-status')))) expect(['ok', 'thin', 'stale', 'missing']).toContain(s)
    await expect(page.getByTestId('gate-profile')).not.toContainText('Datenzuverlässigkeit')
    // Je Bereich die benannte Lücke oder die Wiederholung, keine Stufe.
    await expect(page.getByTestId('gate-profile')).toContainText(/Eine zweite Messung|Wiederholung vom|noch nicht gemessen|letzte Messung vor/)
  })
})
