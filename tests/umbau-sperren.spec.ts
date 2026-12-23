import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { pruefeZurueckgezogen } from '../src/data/referenceBase/check'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import { REFERENCES } from '../src/data/references'
import { WITHDRAWN_REFERENCES } from '../src/data/referencesWithdrawn'
import { getTest, TEST_CATALOG } from '../src/data/testCatalog'
import { LIBRARY_PROCEDURES } from '../src/data/testProcedureLibrary'
import { changeReport, hasRatioScale } from '../src/domain/change'
import { personalBests } from '../src/domain/historyQuery'
import { rateResult } from '../src/domain/rating'
import { metricKeysFor, ruleIdOf, selectReferences, type RatingContext } from '../src/domain/referenceSelection'
import { referenceStampStatus, ruleById } from '../src/domain/referenceHistory'
import { isPersonalBest } from '../src/lib/scoring'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Zurückgezogene Altvergleiche (Sprint «sperren»), reine Fachlogik.
 *
 * Festgehalten wird: keiner der beanstandeten Werte vergleicht noch, der Grund
 * steht da, Gespeichertes bleibt unberührt — und der Vergleich mit sich selbst
 * funktioniert für jeden betroffenen Test wie zuvor.
 */

const LANGS = ['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl']
const GAP = { protocol: 'comparison_locked', license: 'license_pending', review: 'reference_withdrawn' } as const
const SLUGS = [...new Set(WITHDRAWN_REFERENCES.flatMap((w) => w.testSlugs))]

/** Ohne Pflichteingaben liesse sich nichts vergleichen. */
const pflicht = (slug: string): Record<string, number> => ({
  ...Object.fromEntries((TEST_CATALOG.find((t) => t.slug === slug)?.fields ?? []).filter((f) => f.required).map((f) => [f.key, f.min ?? 1])),
  ...(slug === 'brick_bike_run' ? { durationSeconds: 3600, runDistanceM: 5000 } : {}),
})

const result = (testSlug: string, over: Partial<StoredResult> = {}): StoredResult =>
  ({
    id: 'r1', testSlug, performedAt: '2026-05-01T09:00:00.000Z', values: {}, metrics: {}, score: null,
    bodyWeightKg: 75, ageYears: 25, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    createdAt: '2026-05-01T09:00:00.000Z', ...over,
  }) as StoredResult

test('die Liste ist in sich stimmig und enthält keine Zahlen', () => {
  expect(WITHDRAWN_REFERENCES).toHaveLength(32)
  expect(pruefeZurueckgezogen(WITHDRAWN_REFERENCES, REFERENZBASIS)).toEqual([])
  // Die Prüfung schlägt an, wenn ein Wert, eine Dublette oder eine aktive Regel dazukommt.
  const [w] = WITHDRAWN_REFERENCES
  expect(pruefeZurueckgezogen([{ ...w, mean: 50 }], REFERENZBASIS)).toHaveLength(1)
  expect(pruefeZurueckgezogen([w, w], REFERENZBASIS).join()).toContain('doppelte ID')
  expect(pruefeZurueckgezogen([{ ...w, ruleIds: [REFERENZBASIS.eintraege[0].id] }], REFERENZBASIS).join()).toContain('zugleich aktiv')
})

test('kein zurückgezogener Wert ist noch Referenz', () => {
  const aktiv = new Set(REFERENCES.map(ruleIdOf))
  for (const w of WITHDRAWN_REFERENCES) for (const id of w.ruleIds) expect(aktiv.has(id), id).toBe(false)
  // Aktiv ist nur die Referenzbasis: jeder Eintrag hat dort eine Kennung und eine gelesene Quelle.
  expect(REFERENCES.filter((e) => !e.id).map((e) => e.source.study)).toEqual([])
  // Die frühere VO2max (FRIEND) ist weg; gemessen verglichen wird nur mit den zweimal gelesenen Quellen.
  expect(REFERENCES.filter((e) => /vo2max/i.test(e.metricKey) && !/^vo2max-(hunt3|amcohf)-/.test(ruleIdOf(e)))).toEqual([])
})

for (const w of WITHDRAWN_REFERENCES) {
  test(`${w.id}: kein Fremdvergleich, der Grund steht da`, () => {
    const sex = w.sex === 'all' ? 'female' : w.sex
    for (const testSlug of w.testSlugs) {
      for (const disciplineId of w.disciplineIds ?? [null]) {
        for (const ageYears of [w.ageMin, w.ageMax]) {
          const metric = w.metricKeys.find((k) => metricKeysFor(getTest(testSlug)!).includes(k))
          expect(metric, `${testSlug} führt keine der Kennzahlen`).toBeTruthy()
          const sel = selectReferences(testSlug, { [metric!]: 50 }, { sex, ageYears, disciplineIds: disciplineId ? [disciplineId] : [] })
          expect(sel.all.filter((c) => c.comparison.entry.cohort === 'athlete'), `${testSlug} ${disciplineId} ${ageYears}`).toEqual([])
          // Wo inzwischen eine belegte Quelle steht (Griffkraft, VO2max …), nennt die App deren Grund.
          if (REFERENCES.some((e) => e.testSlug === testSlug && e.metricKey === metric)) {
            expect(sel.all.filter((c) => w.ruleIds.includes(c.ruleId))).toEqual([])
            expect(sel.all.length > 0 || sel.gap != null).toBe(true)
          } else {
            expect(sel.all).toEqual([])
            // Treffen mehrere Sperren zu, zählt die dauerhaftere.
            const gruende = WITHDRAWN_REFERENCES.filter(
              (x) =>
                x.testSlugs.includes(testSlug) && x.metricKeys.includes(metric!) && (x.sex === 'all' || x.sex === sex) &&
                ageYears >= x.ageMin && ageYears <= x.ageMax && (!x.disciplineIds || x.disciplineIds.includes(disciplineId ?? '')),
            ).map((x) => x.reason)
            const erwartet = (['protocol', 'license', 'review'] as const).find((g) => gruende.includes(g))!
            expect(sel.gap, `${testSlug} ${disciplineId} ${ageYears}`).toBe(GAP[erwartet])
          }
        }
      }
    }
  })
}

test('gespeicherte Ergebnisse mit alter Regel bleiben unverändert und heissen «zurückgezogen»', () => {
  for (const w of WITHDRAWN_REFERENCES) {
    for (const ruleId of w.ruleIds) {
      const context: RatingContext = { sex: 'male', birthDate: null, disciplineIds: w.disciplineIds ?? [] }
      const stored = result(w.testSlugs[0], {
        values: { [w.metricKeys[0]]: 50 }, score: 50, reference: { ruleId, referenceVersion: '2026-12-22T07:00' },
      })
      const vorher = JSON.stringify(stored)
      expect(ruleById(ruleId), ruleId).toBeNull()
      expect(referenceStampStatus(stored, context), ruleId).toBe('withdrawn')
      expect(() => rateResult(stored, context)).not.toThrow()
      expect(JSON.stringify(stored)).toBe(vorher)
    }
  }
})

test.describe('Vergleich mit sich selbst', () => {
  for (const slug of SLUGS) {
    test(slug, () => {
      const higher = getTest(slug)!.direction === 'higher_is_better'
      // Streuung um 1 %, dann eine deutliche Verbesserung in der Richtung des Tests.
      const scores = [100, 101, 100, 101, 100, higher ? 120 : 80]
      const series = scores.map((score, i) => result(slug, { id: `r${i}`, score, values: pflicht(slug), performedAt: `2026-0${i + 1}-01T09:00:00.000Z` }))
      const last = series[series.length - 1]
      const report = changeReport(series, last)
      expect(report.previous?.id).toBe('r4')
      // Gegen die letzte Messung 20 %, gegen das Mittel der vier davor (100,5) etwas weniger oder mehr.
      expect(report.sincePrevious?.difference).toBe(higher ? 20 : -20)
      expect(report.sincePrevious?.changePercent).toBe(hasRatioScale(slug) ? 20 : null)
      expect(report.base).toMatchObject({ value: 100.5, count: 4 })
      expect(report.points).toBe(6)
      expect(report.verdict).toBe('better')
      expect(report.typicalErrorPercent != null).toBe(hasRatioScale(slug))
      expect(isPersonalBest(series, last)).toBe(true)
      expect(isPersonalBest(series, series[1])).toBe(false)
      expect(personalBests(series).map((b) => b.result.id)).toEqual(['r5'])
    })
  }
})

test('die Bewertungstexte nennen die zurückgezogenen Zahlen in keiner Sprache mehr', () => {
  const SCORED = [
    'countermovement_jump', 'squat_jump', 'sprint_10m', 'sprint_30m', 'special_judo_fitness_test', 'special_wrestling_fitness_test',
    'gi_grip_hang', 'pull_up_max_reps', 'vo2max_ergospirometry', 'ksat_karate', 'cooper_12min', 'ftp_20min', 'ramp_test_bike',
    'swim_css_test', 'hand_release_push_up', 'sprint_drag_carry', 'plank_hold', 'run_2_mile', 'grip_strength',
  ]
  // Zahlen, die in Formeln und Protokollangaben vorkommen, sind erlaubt — alles übrige nicht.
  const ERLAUBT = /T400|T200|400|200|100 ?m|30[ -]m|\b10\b|\b20\b|1 min|\/ ?2\b|VO2max|VO₂max/g
  for (const slug of SCORED) {
    const scoring = LIBRARY_PROCEDURES[slug]?.scoring
    if (!scoring) continue
    const texte = [scoring.de, scoring.en]
    for (const lang of LANGS.slice(2)) {
      const dict = JSON.parse(readFileSync(new URL(`../src/i18n/content/${lang}.json`, import.meta.url), 'utf-8'))
      expect(dict[scoring.en], `${lang}: ${slug}`).toBeTruthy()
      texte.push(dict[scoring.en])
    }
    for (const text of texte) expect(text.replace(ERLAUBT, ''), `${slug}: ${text}`).not.toMatch(/\d/)
  }
})

test('der Grund «zurückgezogen» steht in allen 8 Sprachen', () => {
  const texte = LANGS.map((lang) => JSON.parse(readFileSync(new URL(`../src/i18n/${lang}.json`, import.meta.url), 'utf-8')).rating.gap.reference_withdrawn)
  for (const text of texte) expect(text?.length ?? 0).toBeGreaterThan(40)
  expect(new Set(texte).size).toBe(LANGS.length)
})

test('Ergebnisansicht: Grund und Eigenvergleich stehen da, die alte Einordnung nicht', async ({ page }) => {
  const { resetState } = await import('./helpers')
  const cooper = WITHDRAWN_REFERENCES.find((w) => w.id === 'cooper-1968')!
  const messung = (id: string, day: string, distanceM: number) => ({
    ...result('cooper_12min', { id, performedAt: `${day}T09:00:00.000Z`, values: { distanceM }, metrics: {}, score: distanceM, ageYears: 28 }),
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    photo: null,
    reference: { ruleId: cooper.ruleIds[0], referenceVersion: '2026-12-22T07:00' },
  })
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1998-01-01' })
  data.athletes[0].results = [messung('alt', '2026-03-01', 2500), messung('neu', '2026-05-01', 2700)] as StoredResult[]
  await resetState(page)
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
  await page.goto('/ergebnis/neu', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('self-comparison')).toContainText('+200 m')
  await expect(page.getByTestId('self-comparison')).toContainText('2.500 m')
  await expect(page.getByTestId('reclassified')).toBeVisible()
  // Der Cooper-Test hat wieder Vergleichsgruppen, aber keine mit 28 Jahren: Der Grund ist das Alter, die Rücknahme steht am alten Stempel.
  await expect(page.getByTestId('reclassified')).toContainText('zurückgezogen')
  await expect(page.getByTestId('result-comparison')).not.toContainText(/Perzentil|Cooper-Originalnormen/)
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results.map((r: { reference: unknown }) => r.reference))
  expect(gespeichert).toEqual(data.athletes[0].results.map((r) => r.reference))
})
