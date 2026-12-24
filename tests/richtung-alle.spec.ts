import { expect, test } from '@playwright/test'
import { getTest, TEST_CATALOG } from '../src/data/testCatalog'
import { compareAssessments, testTrend } from '../src/domain/analytics'
import { changeReport, directedPercent, hasRatioScale } from '../src/domain/change'
import { toSummaries } from '../src/lib/resultView'
import type { StoredResult } from '../src/lib/store/localStore'
import { incomparableReason } from '../src/domain/protocolMatch'
import { openGuest } from './helpers'

/*
 * Richtung über ALLE Tests des Katalogs: eine bessere zweite Messung ist an
 * jeder Stelle positiv, eine schlechtere negativ (Mangel A04-1: «Alle
 * Ergebnisse» drehte die schon gerichtete Prozentzahl ein zweites Mal um).
 */

// Pflichtvorgaben (Last, Bahnlänge …) müssen dastehen, sonst wird zu Recht nichts verglichen.
// Ohne Pflichteingabe liesse sich der Wert nicht nachprüfen; beim Koppeltest muss die Gesamtzeit möglich sein.
const vorgaben = (slug: string) => ({
  ...Object.fromEntries((getTest(slug)?.fields ?? []).filter((f) => f.required).map((f) => [f.key, f.min ?? 1])),
  ...(slug === 'brick_bike_run' ? { durationSeconds: 3600, runDistanceM: 5000 } : {}),
  // Die Summe der 10RM wird nur mit benanntem Übungspaar verglichen.
  ...(slug === 'strength_10rm' ? { squatExercise: 1, pressExercise: 1 } : {}),
})
// Das Sprungprofil wird nie verglichen (kein passender Messfehler); es steht im letzten Fall.
const VERGLEICHBAR = TEST_CATALOG.filter((t) => t.slug !== 'fv_profile_jump')

const paar = (slug: string, lower: boolean, besser: boolean): StoredResult[] =>
  [10, besser === lower ? 9 : 11].map(
    (score, i) =>
      ({
        id: `${slug}-${i}`,
        testSlug: slug,
        performedAt: `2026-0${i + 1}-10T11:00:00.000Z`,
        createdAt: `2026-0${i + 1}-10T11:00:00.000Z`,
        values: vorgaben(slug),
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
  for (const t of VERGLEICHBAR) {
    for (const besser of [true, false]) {
      const soll = besser ? 1 : -1
      const rs = paar(t.slug, t.direction === 'lower_is_better', besser)
      if (!hasRatioScale(t.slug)) {
        if (directedPercent(t.slug, rs[0].score!, rs[1].score!) != null) falsch.push(`${t.slug}:ohne Verhältnis:${besser}`)
        continue
      }
      const werte = {
        liste: toSummaries(rs, 'de')[1].delta?.changePercent,
        directedPercent: directedPercent(t.slug, rs[0].score!, rs[1].score!),
        changeReport: changeReport(rs, rs[1]).changePercent,
        seitVorwert: changeReport(rs, rs[1]).sincePrevious?.changePercent,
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
  test(`«Alle Ergebnisse»: ${besser ? 'bessere' : 'schlechtere'} Messung in allen Tests mit richtigem Vorzeichen, ohne Farbe`, async ({ page }) => {
    await openGuest(page)
    const results = VERGLEICHBAR.flatMap((t) => paar(t.slug, t.direction === 'lower_is_better', besser))
    await page.evaluate((results) => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.athletes[0].results = results
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    }, results)
    await page.goto('/verlauf/werte', { waitUntil: 'domcontentloaded' })
    const zeilen = page.getByRole('main').locator('table').last().locator('tbody tr')
    await expect(zeilen).toHaveCount(results.length)
    const zellen = await zeilen.evaluateAll((rows) => rows.map((r) => r.querySelectorAll('td')[3].outerHTML))
    expect(zellen.filter((z) => z.includes('text-delta'))).toEqual([])
    // Die Hälfte sind erste Messungen («—»). Prozent folgen der Leistung, eine blosse Differenz dem Messwert.
    const texte = zellen.map((z) => z.replace(/<[^>]*>/g, '')).filter((z) => z !== '—')
    expect(texte).toHaveLength(VERGLEICHBAR.length)
    // Mit Verhältnisskala ist «+» = besser; ohne sie «+» = gestiegener Messwert (10 → 11 statt 9).
    const plus = VERGLEICHBAR.filter((t) => (hasRatioScale(t.slug) ? besser : besser !== (t.direction === 'lower_is_better'))).length
    expect(texte.filter((z) => z.startsWith('+'))).toHaveLength(plus)
    expect(texte.filter((z) => /^[-−]/.test(z))).toHaveLength(VERGLEICHBAR.length - plus)
  })
}

test('Ausgenommen ist nur das Sprungprofil: keine Veränderung in beide Richtungen', () => {
  const ausgenommen = TEST_CATALOG.filter((t) => incomparableReason(paar(t.slug, false, true)[1]) != null).map((t) => t.slug)
  expect(ausgenommen).toEqual(['fv_profile_jump'])
  for (const besser of [true, false]) {
    const rs = paar('fv_profile_jump', false, besser)
    expect(changeReport(rs, rs[1])).toMatchObject({ verdict: 'first', changePercent: null })
    expect(toSummaries(rs, 'de')[1]).toMatchObject({ delta: null, isPersonalBest: false })
  }
})
