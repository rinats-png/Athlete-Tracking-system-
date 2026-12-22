import { expect, test } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { compareAssessments, testTrend } from '../src/domain/analytics'
import { changeReport, directedPercent } from '../src/domain/change'
import { deltaPercent } from '../src/lib/scoring'
import { toSummaries } from '../src/lib/resultView'
import type { StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/*
 * Richtung über ALLE Tests des Katalogs: eine bessere zweite Messung ist an
 * jeder Stelle positiv, eine schlechtere negativ (Mangel A04-1: «Alle
 * Ergebnisse» drehte die schon gerichtete Prozentzahl ein zweites Mal um).
 */

const paar = (slug: string, lower: boolean, besser: boolean): StoredResult[] =>
  [10, besser === lower ? 9 : 11].map(
    (score, i) =>
      ({
        id: `${slug}-${i}`,
        testSlug: slug,
        performedAt: `2026-0${i + 1}-10T11:00:00.000Z`,
        createdAt: `2026-0${i + 1}-10T11:00:00.000Z`,
        values: {},
        metrics: {},
        score,
        ageYears: null,
        sex: null,
        bodyWeightKg: null,
      }) as unknown as StoredResult,
  )

test('Fachlogik: jeder Test urteilt in seiner Richtung', () => {
  expect(TEST_CATALOG.length).toBeGreaterThanOrEqual(160)
  const falsch: string[] = []
  for (const t of TEST_CATALOG) {
    for (const besser of [true, false]) {
      const soll = besser ? 1 : -1
      const rs = paar(t.slug, t.direction === 'lower_is_better', besser)
      const werte = {
        deltaPercent: deltaPercent(rs, rs[1]),
        liste: toSummaries(rs, 'de')[1].deltaPercent,
        directedPercent: directedPercent(t.slug, rs[0].score!, rs[1].score!),
        changeReport: changeReport(rs, rs[1]).changePercent,
        // Trend erst ab drei Punkten, Assessment-Vergleich zwischen zwei Testtagen.
        trend: testTrend([...rs, { ...rs[1], id: 'c', performedAt: '2026-03-10T11:00:00.000Z' }], t.slug).changeOverSpanPercent,
        assessment: compareAssessments({ results: rs.map((r, i) => ({ ...r, assessmentId: String(i) })) } as never, '0', '1')[0].changePercent,
      }
      for (const [name, v] of Object.entries(werte)) if (v == null || Math.sign(v) !== soll) falsch.push(`${t.slug}:${name}:${besser}:${v}`)
    }
  }
  expect(falsch).toEqual([])
})

for (const besser of [true, false]) {
  test(`«Alle Ergebnisse»: ${besser ? 'bessere' : 'schlechtere'} Messung in allen Tests gleich gefärbt und mit Vorzeichen`, async ({ page }) => {
    await openGuest(page)
    const results = TEST_CATALOG.flatMap((t) => paar(t.slug, t.direction === 'lower_is_better', besser))
    await page.evaluate((results) => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.athletes[0].results = results
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    }, results)
    await page.goto('/verlauf/werte', { waitUntil: 'domcontentloaded' })
    const zeilen = page.getByRole('main').locator('table').last().locator('tbody tr')
    await expect(zeilen).toHaveCount(results.length)
    const zellen = await zeilen.evaluateAll((rows) =>
      rows.map((r) => {
        const badge = r.querySelectorAll('td')[3].querySelector('span')!
        return { text: badge.textContent!, klasse: badge.className }
      }),
    )
    // Die Hälfte sind erste Messungen («—»); jede andere folgt der Leistung.
    const bewertet = zellen.filter((z) => z.text.includes('%'))
    expect(bewertet).toHaveLength(TEST_CATALOG.length)
    const falsch = bewertet.filter((z) => !z.klasse.includes(besser ? 'text-delta-up' : 'text-delta-down') || !z.text.startsWith(besser ? '+' : '-'))
    expect(falsch).toEqual([])
  })
}
