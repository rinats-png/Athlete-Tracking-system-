import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { pruefeReferenzbasis } from '../src/data/referenceBase/check'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import { compareToEntry, REFERENCES, WITHHELD_REFERENCES } from '../src/data/references'
import type { ReferenceEntry } from '../src/data/referenceModel'
import { selectReferences } from '../src/domain/referenceSelection'
import { formerRatingOf } from '../src/domain/referenceHistory'
import type { StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'
import { withReference } from './referenceFixture'

/**
 * Was eine Gruppe nach ihrer Grösse zeigen darf (Betreiberentscheid vom
 * 22.12.2026, docs/masterauftraege/06-BETREIBERENTSCHEIDUNGEN-1900.md).
 * Reine Fachlogik (KYDON_NO_SERVER=1 reicht), Normzahlen erfunden. Geprüft
 * wird über die Auswahl, die jede Oberfläche benutzt, nicht über die Regel
 * selbst: so läuft der Fall auch gegen einen Stand ohne sie.
 */

const TEST = 'sprint_30m'
const KEY = 'jumpHeightCm'
const CMJ = 'countermovement_jump'
const PERSON = { sex: 'male' as const, ageYears: 25, disciplineIds: ['mma'], method: 'contact_mat', protocolVersion: '1.0' }
const STELLEN = [3, 5, 10, 25, 50, 75, 90, 95, 97]
const WERTE = [18, 20, 24, 28, 32, 36, 40, 44, 46]
const quelle = (n: number | null) => ({ study: 'Erfundener Eintrag für die Prüfung', n, license: 'published_values' as const })
const perzentile = { testSlug: CMJ, metricKey: KEY, method: 'percentiles' as const, values: WERTE, percentileAnchors: STELLEN }

/** Alles, was die Auswahl zu einem Wert sagt, auf das Sichtbare verkürzt. */
function bei(entry: Partial<ReferenceEntry> & Pick<ReferenceEntry, 'testSlug' | 'metricKey' | 'method'>, wert: number) {
  return withReference(entry, (e) => {
    const sel = selectReferences(entry.testSlug, { [entry.metricKey]: wert }, PERSON)
    const c = sel.all.find((x) => x.comparison.entry === e)
    return {
      gezeigt: !!c, stufe: c?.level ?? null, grund: sel.gap,
      perzentil: c?.comparison.percentile ?? null, bereich: c?.comparison.percentileRange ?? null,
      band: c?.comparison.band?.label.de ?? null,
      median: c?.comparison.percentFromMedian ?? null, mittel: c?.comparison.percentFromMean ?? null,
      klein: c?.comparison.smallSample ?? null,
    }
  })
}
const NICHTS = { gezeigt: false, stufe: null, perzentil: null, bereich: null, band: null, median: null, mittel: null, klein: null }

test.describe('Grenzen', () => {
  test('29 und 30: erst ab 30 überhaupt ein Fremdvergleich', () => {
    expect(bei({ ...perzentile, source: quelle(29) }, 32)).toMatchObject(NICHTS)
    expect(bei({ ...perzentile, source: quelle(30) }, 34)).toEqual({ ...NICHTS, gezeigt: true, klein: { kind: 'median', value: 32 }, grund: 'small_sample' })
  })

  test('49 und 50: erst ab 50 der Abstand zum Median', () => {
    expect(bei({ ...perzentile, source: quelle(49) }, 40)).toEqual({ ...NICHTS, gezeigt: true, klein: { kind: 'median', value: 32 }, grund: 'small_sample' })
    expect(bei({ ...perzentile, source: quelle(50) }, 40)).toEqual({ ...NICHTS, gezeigt: true, median: 25, grund: 'median_only' })
  })

  test('119 und 120: erst ab 120 das Viertel, kein genauer Rang', () => {
    expect(bei({ ...perzentile, source: quelle(119) }, 40)).toEqual({ ...NICHTS, gezeigt: true, median: 25, grund: 'median_only' })
    for (const [wert, bereich] of [
      [27.9, { from: null, to: 25 }], [28, { from: 25, to: 50 }], [31.9, { from: 25, to: 50 }], [32, { from: 50, to: 75 }],
      [35.9, { from: 50, to: 75 }], [36, { from: 75, to: null }], [46, { from: 75, to: null }],
    ] as const) expect(bei({ ...perzentile, source: quelle(120) }, wert), String(wert)).toMatchObject({ gezeigt: true, perzentil: null, stufe: null, median: null, bereich })
  })

  test('199 und 200: erst ab 200 ein Rang, von P10 bis P90', () => {
    expect(bei({ ...perzentile, source: quelle(199) }, 30)).toMatchObject({ perzentil: null, stufe: null, bereich: { from: 25, to: 50 } })
    expect(bei({ ...perzentile, source: quelle(200) }, 30)).toMatchObject({ perzentil: 37.5, stufe: 'average', bereich: null })
    expect(bei({ ...perzentile, source: quelle(200) }, 24)).toMatchObject({ perzentil: 10 })
    expect(bei({ ...perzentile, source: quelle(200) }, 40)).toMatchObject({ perzentil: 90 })
    expect(bei({ ...perzentile, source: quelle(200) }, 23.9)).toMatchObject({ perzentil: null, bereich: { from: null, to: 10 } })
    expect(bei({ ...perzentile, source: quelle(200) }, 42)).toMatchObject({ perzentil: null, bereich: { from: 90, to: null } })
  })

  test('399 und 400: erst ab 400 P5 und P95, nie darüber hinaus', () => {
    expect(bei({ ...perzentile, source: quelle(399) }, 42)).toMatchObject({ perzentil: null, bereich: { from: 90, to: null } })
    expect(bei({ ...perzentile, source: quelle(400) }, 42)).toMatchObject({ perzentil: 92.5 })
    expect(bei({ ...perzentile, source: quelle(400) }, 20)).toMatchObject({ perzentil: 5 })
    for (const n of [400, 50_000]) {
      expect(bei({ ...perzentile, source: quelle(n) }, 45)).toMatchObject({ perzentil: null, bereich: { from: 95, to: null } })
      expect(bei({ ...perzentile, source: quelle(n) }, 19)).toMatchObject({ perzentil: null, bereich: { from: null, to: 5 } })
    }
  })

  test('kürzer ist besser: dieselben Grenzen, Abstand und Viertel zeigen zur besseren Seite', () => {
    const zeit = { testSlug: TEST, metricKey: 'durationSeconds', method: 'percentiles' as const, values: [6, 5.5, 5, 4.5, 4], percentileAnchors: [10, 25, 50, 75, 90] } satisfies Partial<ReferenceEntry>
    const mit = (n: number, s: number) => bei({ ...zeit, source: quelle(n) }, s)
    expect(mit(50, 4.5).median).toBeCloseTo(10, 9)
    expect(mit(120, 4.4)).toMatchObject({ bereich: { from: 75, to: null }, perzentil: null })
    expect(mit(120, 5.6)).toMatchObject({ bereich: { from: null, to: 25 } })
    expect(mit(200, 4.5)).toMatchObject({ perzentil: 75 })
  })
})

test('unbekannte Personenzahl zählt wie zu wenige', () => {
  expect(bei({ ...perzentile, source: quelle(null) }, 32)).toMatchObject(NICHTS)
})

test('im Unsicherheitsbereich des Medians steht kein Abstand, nur «im Bereich der Mitte»', () => {
  const vergleich = (n: number, wert: number, ci: [number, number] | undefined) =>
    withReference({ ...perzentile, source: quelle(n), medianCi: ci }, (e) => {
      const c = compareToEntry(e, wert, 'higher_is_better')
      return [c.nearCenter, c.percentFromMedian, !!c.smallSample]
    })
  for (const wert of [30, 32, 35]) expect(vergleich(60, wert, [30, 35]), String(wert)).toEqual([true, null, false])
  expect(vergleich(60, 29.9, [30, 35])).toEqual([false, expect.closeTo(-6.5625, 9), false])
  expect(vergleich(60, 40, [30, 35])).toEqual([false, 25, false])
  expect(vergleich(40, 33, [30, 35])).toEqual([true, null, true])
  expect(vergleich(40, 40, [30, 35])).toEqual([false, null, true])
  // Ohne bekanntes Intervall wird keines behauptet; ab 120 Personen spricht das Viertel.
  expect(vergleich(60, 32, undefined)).toEqual([undefined, 0, false])
  expect(vergleich(120, 32, [30, 35])[0]).toBeUndefined()
})

test('eine belegte Untergrenze gilt vor der Zählung der Quelle', () => {
  // Die Quelle zählt 5000 Einträge; belegt sind nur 45 verschiedene Personen.
  expect(bei({ ...perzentile, source: quelle(5000), persons: 45 }, 40)).toMatchObject({ perzentil: null, stufe: null, klein: { kind: 'median', value: 32 } })
})

test('Klassen einer Quelle erst ab 400 Personen', () => {
  const klassen = { testSlug: CMJ, metricKey: KEY, method: 'bands', bands: [{ upTo: 20, label: { de: 'tief', en: 'low' } }, { upTo: 40, label: { de: 'mittel', en: 'mid' } }, { upTo: null, label: { de: 'hoch', en: 'high' } }] } as const
  const mit = (n: number) => bei({ ...klassen, bands: [...klassen.bands] as ReferenceEntry['bands'], source: quelle(n) }, 45)
  expect(mit(399)).toMatchObject(NICHTS)
  expect(mit(400)).toMatchObject({ band: 'hoch', stufe: null })
})

test('ein Mittelwert heisst Mittelwert und wird bei keiner Grösse zum Rang', () => {
  for (const n of [30, 49, 50, 119, 120, 200, 400, 100_000]) {
    const r = bei({ testSlug: CMJ, metricKey: KEY, method: 'mean', mean: 40, sd: 4, source: quelle(n) }, 44)
    expect(r, String(n)).toMatchObject({ gezeigt: true, perzentil: null, bereich: null, stufe: null, median: null })
    expect(n < 50 ? r.klein : r.mittel, String(n)).toEqual(n < 50 ? { kind: 'mean', value: 40 } : expect.closeTo(10, 9))
  }
})

test('Bestand: kein Perzentil aus Mittel und Streuung, jede Gruppe mit mindestens 30 belegten Personen', () => {
  expect(REFERENCES.length).toBeGreaterThan(400)
  for (const e of REFERENCES) {
    expect(e.method, e.id).not.toBe('mean_sd')
    expect(e.persons ?? e.source.n ?? 0, e.id).toBeGreaterThanOrEqual(30)
  }
})

test('die Quellen ohne belegte Personenzahl vergleichen nicht und nennen den Grund', () => {
  const faelle: [string, Record<string, number>, Parameters<typeof selectReferences>[2]][] = [
    ['beep_test_20m', { level: 5 }, { sex: 'male', ageYears: 12, disciplineIds: [], method: 'audio_protocol', protocolVersion: '1.0' }],
    ['standing_broad_jump', { distanceM: 1.4 }, { sex: 'female', ageYears: 10, disciplineIds: [], method: 'tape_measure', protocolVersion: '1.0' }],
    ['grace', { durationSeconds: 200, workoutLoad: 1 }, { sex: 'female', ageYears: 40, disciplineIds: ['functional_fitness'] }],
    ['special_judo_fitness_test', { sjft_index: 12 }, { sex: 'male', ageYears: 25, disciplineIds: ['judo'] }],
    ['grip_strength', { gripKg: 40, posture: 1 }, { sex: 'male', ageYears: 22, disciplineIds: [] }],
    ['grip_strength', { gripKg: 30, posture: 1 }, { sex: 'male', ageYears: 82, disciplineIds: [] }],
  ]
  for (const [slug, werte, s] of faelle) expect(selectReferences(slug, werte, s), `${slug} ${s.ageYears}`).toMatchObject({ all: [], primary: null, gap: 'sample_unproven' })
})

test('eine früher gespeicherte Einordnung aus einer Gruppe ohne belegte Personen wird nicht wiederholt', () => {
  const ohne = WITHHELD_REFERENCES.filter((w) => w.reason === 'sample')
  for (const ruleId of ['kdk-squat-male-18-35', 'sjft-meta-sjft_index-male-senior']) {
    expect(ohne.some((w) => w.basisId === ruleId), ruleId).toBe(true)
    const [testSlug, key] = ruleId.startsWith('kdk') ? ['back_squat_1rm', 'relative_strength_bw'] : ['special_judo_fitness_test', 'sjft_index']
    const r = { id: 'r', testSlug, values: {}, metrics: { [key]: ruleId.startsWith('kdk') ? 2.2 : 12 }, reference: { ruleId, referenceVersion: '2026-12-22T19:00' } } as unknown as StoredResult
    expect(formerRatingOf(r), ruleId).toBeNull()
  }
})

test('Vergleich ohne Auswahl (Testseite, Zielwert) hält dieselben Grenzen', () => {
  const e = { ...perzentile, values: [...WERTE], percentileAnchors: [...STELLEN], cohort: 'athlete', cohortLabel: { de: 'x', en: 'x' }, sex: 'male', ageMin: 18, ageMax: 40, quality: 'B' } as unknown as ReferenceEntry
  const mit = (n: number) => compareToEntry({ ...e, source: quelle(n) }, 42, 'higher_is_better')
  expect([29, 49, 119, 199, 399, 400].map((n) => mit(n).percentile)).toEqual([null, null, null, null, null, 92.5])
})

test('gesperrte Schwimmwerte stehen in keiner ausgelieferten Datei', () => {
  expect(REFERENZBASIS.eintraege.some((e) => /schwimm|swim/.test(`${e.gruppe.id} ${e.testSlug}`))).toBe(false)
  expect(pruefeReferenzbasis(REFERENZBASIS)).toEqual([])
})

test('die Texte der Regel stehen in allen 8 Sprachen und sind übersetzt', () => {
  const texte = ['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl'].map((lang) => {
    const d = JSON.parse(readFileSync(new URL(`../src/i18n/${lang}.extra.json`, import.meta.url), 'utf-8'))
    for (const p of ['{{center}}', '{{value}}', '{{n}}']) expect(d.result.smallSample, lang).toContain(p)
    expect(d.testInfo.nAtLeast, lang).toContain('{{n}}')
    expect(d.result.nearCenter?.length ?? 0, lang).toBeGreaterThan(8)
    for (const p of ['{{value}}', '{{from}}', '{{to}}']) expect(d.result.centerRange, lang).toContain(p)
    expect(new Set(Object.values(d.result.fieldQuarter)).size, lang).toBe(4)
    return d.result.smallSample as string
  })
  expect(new Set(texte).size).toBe(8)
})

/**
 * Dieselbe Messung an jeder Stelle, an der ein Vergleich steht: Ergebnis und Analyse.
 * Bankdrücken, Frauen 70 bis 79, geprüft; Personen je Klasse aus docs/forschung/referenzdb/werte/openpowerlifting.json.
 */
for (const [name, koerper, last, soll] of [
  ['42 Personen, im Bereich der Mitte', 80, 45, ['kleine Stichprobe', '42 Personen', '95-%-Bereich 42,5 kg bis 50,0 kg', 'im Bereich der Mitte']],
  ['42 Personen, ausserhalb', 80, 70, ['kleine Stichprobe', '42 Personen', '95-%-Bereich 42,5 kg bis 50,0 kg']],
  ['99 Personen, im Bereich der Mitte', 60, 41, ['im Bereich der Mitte', '95-%-Bereich 37,5 kg bis 42,5 kg']],
  ['99 Personen, ausserhalb', 60, 50, ['+25', '95-%-Bereich 37,5 kg bis 42,5 kg']],
] as const)
  for (const theme of ['light', 'dark'])
    test(`Oberfläche ${theme}, 320 px: ${name}`, async ({ page }) => {
      const data = emptyData()
      Object.assign(data.athletes[0].profile, { sex: 'female', birthDate: '1953-01-01', disciplineId: 'powerlifting', onboardingCompletedAt: '2026-01-01T00:00:00.000Z' })
      data.athletes[0].biometrics = [{ id: 'b1', measuredOn: '2026-01-01', bodyWeightKg: koerper, createdAt: '2026-01-01T08:00:00.000Z' }] as never
      await resetState(page)
      await page.evaluate(([d, t]) => { localStorage.setItem('kydon.data.v1', d); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', 'de'); localStorage.setItem('kydon.theme', t) }, [JSON.stringify(data), theme])
      await page.setViewportSize({ width: 320, height: 720 })
      await page.goto('/tests/bench_press_1rm', { waitUntil: 'domcontentloaded' })
      const felder = page.locator('main input[inputmode="decimal"], main input[inputmode="numeric"], main input[type="number"]')
      await felder.nth(0).fill(String(last))
      await felder.nth(1).fill('1')
      for (const feld of ['liftEvent', 'liftGear', 'dopingTested']) await page.getByTestId(`variant-${feld}`).selectOption('1')
      await page.getByRole('button', { name: /speichern/i }).first().click()
      await page.waitForURL('**/ergebnis/**')
      const main = page.locator('main')
      const pruefe = async (wo: string) => {
        for (const text of soll) await expect(main, wo).toContainText(text, { useInnerText: true })
        const inhalt = (await main.innerText()).replace(/\s+/g, ' ')
        expect(inhalt, wo).not.toMatch(/Perzentil \d|innerhalb des Wettkampffelds|(unteren|oberen) Viertel/)
        if (name.startsWith('42')) expect(inhalt, wo).not.toMatch(/[+−-]\d+ % (zum|gegenüber|vom)/)
        expect(await page.evaluate(() => document.documentElement.scrollWidth), wo).toBeLessThanOrEqual(320)
      }
      await pruefe('Ergebnis')
      // Zwei Marken allein ergäben eine Achse, auf der auch fast gleiche Werte an den Enden liegen.
      await expect(page.locator('.spectrum-axis')).toHaveCount(0)
      const befund = await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa']).analyze()
      expect(befund.violations.map((v) => v.id)).toEqual([])
      await page.goto('/analyse', { waitUntil: 'domcontentloaded' })
      await expect(main).toContainText('Wettkampffeld')
      await pruefe('Analyse')
    })
