import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { directionOf } from '../src/data/metricDirection'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import { REFERENCE_VERSION } from '../src/data/referenceModel'
import { compareToReferences, REFERENCES, roundTo, WITHHELD_REFERENCES } from '../src/data/references'
import { BASIS_REFERENCES, BINDUNG, PROTOKOLLHINWEIS, referencesFromBase } from '../src/data/referencesBase'
import { lookupCandidate } from '../src/domain/benchmark'
import { rateResult } from '../src/domain/rating'
import { referenceStampAfterEdit, referenceStampOf, ruleIdOf, selectReferences, type RatingContext, type SubjectContext } from '../src/domain/referenceSelection'
import { formerRatingOf, REFERENCES_CHECKED_SINCE, referenceStampStatus, ruleById } from '../src/domain/referenceHistory'
import { ARCHIVED_REFERENCES } from '../src/data/referencesArchive'
import { REFERENZSTAENDE } from '../src/data/referenceBase/staende.generated'
import { resultsToCsv } from '../src/lib/export/csv'
import { radarProfile } from '../src/lib/scoring'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'
import { revisedVersionOf } from '../src/domain/protocolRevision'
import { mitSjftKlassen, mitStufe } from './referenceFixture'

/**
 * Anbindung der zweitgelesenen Referenzbasis (Sprint «refint»).
 *
 * Reine Fachlogik (KYDON_NO_SERVER=1 reicht). Festgehalten wird, was aus den
 * Entscheidungen der Leitung folgt: Dodds (5, 10, 15 Jahre) und Tomkinson ab 20
 * nur zur Orientierung, SJFT-Metaanalyse mit Rundung und Richtung (im Bestand
 * ohne Vergleich: zu wenige belegte Personen), SWFT gesperrt, Agostinho nur Fundstelle — und dass jede Oberfläche dieselbe
 * Regel nennt, unabhängig von der Reihenfolge der Dateien.
 */

const result = (testSlug: string, metrics: Record<string, number>, over: Partial<StoredResult> = {}): StoredResult =>
  ({
    id: 'r1', testSlug, performedAt: '2026-05-01T09:00:00.000Z', values: {}, metrics, score: Object.values(metrics)[0],
    protocol: { version: revisedVersionOf(testSlug), invalidAttempts: [] },
    bodyWeightKg: 60, ageYears: 25, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    createdAt: '2026-05-01T09:00:00.000Z', ...over,
  }) as StoredResult
const ctx = (disciplineIds: string[] = [], over: Partial<RatingContext> = {}): RatingContext => ({ sex: 'male', birthDate: null, disciplineIds, ...over })
const SJFT = 'special_judo_fitness_test'
const SWFT = 'special_wrestling_fitness_test'

function csvOf(results: StoredResult[], disciplineId: string | null = null): string {
  const data = emptyData().athletes[0]
  data.profile = { ...data.profile, sex: 'male', disciplineId }
  data.results = results.map((r) => ({ ...r, context: {} as StoredResult['context'] }))
  return resultsToCsv({ ...data, branding: emptyData().branding } as Parameters<typeof resultsToCsv>[0], 'de')
}

const radarScores = (r: StoredResult, context: RatingContext) =>
  radarProfile([r], 'population', new Date('2026-06-01T00:00:00Z'), context.disciplineIds[0] ?? null, context)
    .map((a) => a.score)
    .filter((s): s is number => s != null)

// --- Bindung der Basis -------------------------------------------------------

test.describe('Bindung der Referenzbasis', () => {
  test('jede Gruppe der Basis hat eine Entscheidung — sonst geht sie nicht ein', () => {
    const gruppen = new Set(REFERENZBASIS.eintraege.map((e) => e.gruppe.id))
    // Schwimmen: Bindung bereit, die Werte sind bis zur Klärung der Rechte nicht im Paket.
    expect([...gruppen, 'schwimmen_kurzbahn'].sort()).toEqual(Object.keys(BINDUNG).sort())
    // Eine unbekannte Gruppe bleibt draussen, statt still mitzurechnen.
    const fremd = { ...REFERENZBASIS.eintraege[0], id: 'x-1', gruppe: { ...REFERENZBASIS.eintraege[0].gruppe, id: 'neu' } }
    expect(referencesFromBase([fremd])).toEqual([])
  })

  test('Bestand: 6 Dodds-Stützstellen, 22 Tomkinson-Bänder, SJFT und SWFT nur gesperrt', () => {
    const by = (prefix: string) => BASIS_REFERENCES.filter((e) => e.id!.startsWith(prefix))
    expect(by('grip-dodds-')).toHaveLength(6)
    expect(by('grip-intl-')).toHaveLength(22)
    expect(by('sjft-meta-')).toHaveLength(0)
    expect(WITHHELD_REFERENCES.filter((w) => w.testSlug === SJFT && w.reason === 'sample')).toHaveLength(4)
    expect(by('swft-')).toHaveLength(0)
    expect(WITHHELD_REFERENCES.filter((w) => w.testSlug === SWFT && w.reason === 'protocol')).toHaveLength(2)
  })

  test('Richtung der Quelle stimmt mit der Richtung der Kennzahl überein', () => {
    for (const e of BASIS_REFERENCES) expect(e.direction, e.id).toBe(directionOf(e.testSlug, e.metricKey))
  })

  test('der Protokollhinweis gleicht dem der Basis und steht an jedem Orientierungseintrag', () => {
    const quelle = new Map(REFERENZBASIS.eintraege.map((e) => [e.gruppe.id, e.verfahren.protokollhinweis]))
    for (const [gruppe, note] of Object.entries(PROTOKOLLHINWEIS)) if (gruppe !== 'schwimmen_kurzbahn') expect(note.de).toBe(quelle.get(gruppe))
    // Wer nur orientiert oder nur ein Mittel hergibt, sagt am Vergleich, warum.
    for (const e of BASIS_REFERENCES.filter((x) => x.orientationOnly || x.method === 'mean')) expect(e.protocolNote, e.id).toBeTruthy()
    const orientierung = BASIS_REFERENCES.filter((e) => e.orientationOnly && e.testSlug === 'grip_strength' && e.metricKey === 'gripKg')
    // 22 Bänder Tomkinson, 6 Stützstellen Dodds.
    expect(orientierung).toHaveLength(28)
    for (const e of orientierung) {
      expect(e.protocolNote?.de, e.id).toMatch(/sitzend/i)
      expect(e.protocolNote?.en, e.id).toMatch(/seated/)
    }
  })

  test('Griffkraft sitzend: Dodds nur mit genau 5, 10 und 15 Jahren, Tomkinson von 25 bis 79 lückenlos, sonst nichts', () => {
    for (const sex of ['male', 'female'] as const) {
      for (let age = 0; age <= 110; age++) {
        const hits = BASIS_REFERENCES.filter((e) => e.testSlug === 'grip_strength' && e.metricKey === 'gripKg' && e.sex === sex && age >= e.ageMin && age <= e.ageMax)
        const dodds = [5, 10, 15].includes(age)
        expect(hits.map((e) => e.id!.split('-')[1]), `${sex} ${age}`).toEqual(dodds ? ['dodds'] : age >= 25 && age <= 79 ? ['intl'] : [])
        for (const e of hits) {
          expect(e.orientationOnly, e.id).toBe(true)
          expect(e.requires?.values, e.id).toEqual({ posture: 1 })
        }
      }
    }
    const dodds10 = BASIS_REFERENCES.find((e) => e.id === 'grip-dodds-male-10')!
    expect([dodds10.ageMin, dodds10.ageAnchor, dodds10.ageMax]).toEqual([10, 10, 10])
    expect(dodds10.percentileAnchors).toEqual([10, 25, 50, 75, 90])
    // Mit 5 Jahren druckt die Quelle 7, 8 und 9 kg für P25, P50 und P75: gerundet zu grob für Bereiche.
    for (const sex of ['male', 'female']) {
      const mitFuenf = BASIS_REFERENCES.find((e) => e.id === `grip-dodds-${sex}-5`)!
      expect(mitFuenf.method, sex).toBe('median')
      expect(mitFuenf.values, sex).toBeUndefined()
    }
  })

  test('die Namensnennung (CC BY) steht an jedem Basiseintrag', () => {
    // Eigene Auswertungen (opl-) sind gemeinfrei; siehe wettkampffeld.spec.ts.
    for (const e of BASIS_REFERENCES.filter((x) => !x.id!.startsWith('opl-'))) {
      // Eine Behördenveröffentlichung der USA ist gemeinfrei; die Quelle steht trotzdem am Vergleich.
      const gemeinfrei = e.id!.startsWith('klimmzugband-nnyfs-')
      expect(e.source.license, e.id).toBe(gemeinfrei ? 'public_domain' : 'cc_by')
      expect(e.source.study, e.id).toMatch(gemeinfrei ? /NCHS/ : /CC BY 4\.0$/)
    }
  })

  test('die Bindung hängt nicht an der Reihenfolge der Basis', () => {
    const before = JSON.stringify(referencesFromBase(REFERENZBASIS.eintraege))
    const shuffled = [...REFERENZBASIS.eintraege]
    let x = 7
    for (let i = shuffled.length - 1; i > 0; i--) {
      x = (x * 48271) % 2147483647
      const j = x % (i + 1)
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    expect(JSON.stringify(referencesFromBase(shuffled))).toBe(before)
  })
})

// --- Abgelehnte Einträge -----------------------------------------------------

test('die abgelehnten Einträge sind weg', () => {
  const studies = REFERENCES.map((e) => e.source.study).join('\n')
  for (const gone of ['FRIEND', 'Peterman', 'Cooper Institute', 'ACSM', 'NIH Toolbox', 'brianmac', 'Coggan', 'Meta-Analyse SJFT, 37 Studien', 'Sterkowicz-Przybycień & Franchini 2018', 'SWFT/SWPT-Normtabelle', 'PMC9465761']) {
    expect(studies, gone).not.toContain(gone)
  }
  expect(REFERENCES.filter((e) => e.testSlug === 'grip_strength' && e.method === 'anchor')).toHaveLength(0)
  expect(REFERENCES.some((e) => e.bands?.some((b) => b.label.de === 'Mittlerer Bereich'))).toBe(false)
})

// --- Rundung und Grenzen -----------------------------------------------------

test('Rundung auf das Raster der Quelle, ohne Gleitkommareste', () => {
  expect(roundTo(15.925, 0.01)).toBe(15.93)
  expect(roundTo(15.924, 0.01)).toBe(15.92)
  expect(roundTo(1.005, 0.01)).toBe(1.01)
  expect(roundTo(26.5, 1)).toBe(27)
  expect(roundTo(12.345, undefined)).toBe(12.345)
})

test('SJFT: Grenzwert und Nachbarwert je Stufe (Junioren und Senioren)', () => {
  const zurueck = mitSjftKlassen()
  const label = (metric: string, value: number, age: number) =>
    compareToReferences(SJFT, metric, value, directionOf(SJFT, metric), 'male', age, 'judo')[0]?.band?.label.en
  expect([11.04, 11.05, 12.23, 12.24, 14.73, 14.74, 15.92, 15.93].map((v) => label('sjft_index', v, 19))).toEqual([
    'Excellent', 'Good', 'Good', 'Regular', 'Regular', 'Poor', 'Poor', 'Very poor',
  ])
  expect([10.47, 10.48, 15.43, 15.44].map((v) => label('sjft_index', v, 30))).toEqual(['Excellent', 'Good', 'Poor', 'Very poor'])
  // Würfe: grösser ist besser, ganze Würfe.
  expect([20, 21, 28, 29].map((v) => label('totalThrows', v, 19))).toEqual(['Very poor', 'Poor', 'Good', 'Excellent'])
  expect([21, 22, 29, 30].map((v) => label('totalThrows', v, 30))).toEqual(['Very poor', 'Poor', 'Good', 'Excellent'])
  zurueck()
})

// --- Einordnung, Orientierung, Sperre ------------------------------------------

test('Kind: Dodds nur Orientierung — keine Stufe, kein Radar; der Stempel hält den gezeigten Vergleich fest; der Hinweis nennt das eine Alter', () => {
  const context = ctx([], { birthDate: '2016-01-10' })
  const r = result('grip_strength', { gripKg: 18.5, posture: 1 }, { ageYears: 10 })
  const rating = rateResult(r, context)
  expect(rating).toMatchObject({ level: null, gap: 'orientation_only' })
  expect(ruleIdOf(rating.comparison!.entry)).toBe('grip-dodds-male-10')
  expect(rating.comparison?.percentile).toBeNull()
  expect(rating.comparison?.orientationPercentile).toBeCloseTo(62.5, 5)
  expect(rating.comparison?.entry.protocolNote?.de).toContain('deutlich zu günstig')
  expect(lookupCandidate(r, context)).toBeNull()
  expect(referenceStampOf(r, context)).toEqual({ ruleId: 'grip-dodds-male-10', referenceVersion: REFERENCE_VERSION })
  expect(radarScores(r, context)).toEqual([])
  // Wie am Ergebnis: Vergleich mit seiner Art, mit dem belegten Bereich statt eines Rangs (VG-2).
  expect(csvOf([r])).toMatch(/,P50–P75,orientation modelled,[^\n]*,grip-dodds-male-10,/)
})

/**
 * Griffkraft mit 10 Jahren, für die Dauer des Falls mit Stufe: seit der Regel
 * der Gruppengrössen trägt im Bestand keine Gruppe mehr Stufe und Perzentil.
 */
const KIND = ctx([], { birthDate: '2016-01-10' })
const kindGriff = () => result('grip_strength', { gripKg: 17 }, { ageYears: 10, values: { posture: 1 } })

test('eine Gruppe mit Stufe: in Ergebnis, Radar, CSV und Stempel dieselbe Regel', () => {
  const zurueck = mitStufe('grip-dodds-male-10')
  const r = kindGriff()
  const rating = rateResult(r, KIND)
  expect(rating.level).toBe('good')
  expect(ruleIdOf(rating.comparison!.entry)).toBe('grip-dodds-male-10')
  expect(lookupCandidate(r, KIND)?.comparison.percentile).toBeCloseTo(50, 5)
  expect(referenceStampOf(r, KIND)).toEqual({ ruleId: 'grip-dodds-male-10', referenceVersion: REFERENCE_VERSION })
  expect(radarScores(r, KIND).some((x) => Math.abs(x - 50) < 0.001)).toBe(true)
  zurueck()
})

test('Bestand: seit der Regel der Gruppengrössen trägt keine Gruppe eine Stufe', () => {
  // Wer hier etwas ändert, braucht mindestens 200 belegte Personen, jede einmal, und eine fachliche Freigabe.
  expect(REFERENCES.filter((e) => !e.orientationOnly && !['mean', 'median'].includes(e.method)).map(ruleIdOf)).toEqual([])
})

test('Erwachsener: Tomkinson nur Orientierung — keine Stufe, kein Radar, aber ein Stempel', () => {
  const context = ctx([], { birthDate: '1980-01-01' })
  const r = result('grip_strength', { gripKg: 50, posture: 1 }, { ageYears: 46 })
  const rating = rateResult(r, context)
  expect(rating.level).toBeNull()
  expect(rating.gap).toBe('orientation_only')
  expect(rating.comparison?.entry.id).toBe('grip-intl-male-45-49')
  expect(rating.comparison?.percentile).toBeNull()
  expect(rating.comparison?.orientationPercentile).toBeGreaterThan(0)
  expect(lookupCandidate(r, context)).toBeNull()
  expect(referenceStampOf(r, context)).toEqual({ ruleId: 'grip-intl-male-45-49', referenceVersion: REFERENCE_VERSION })
  expect(radarScores(r, context)).toEqual([])
  expect(csvOf([r])).toMatch(/,P50–P70,orientation modelled,[^\n]*,grip-intl-male-45-49,/)
})

test('Griffkraft bis 17: stehend oder ohne Angabe gemessen gibt es keinen Vergleich mit Sitzend-Daten', () => {
  const context = ctx([], { birthDate: '2011-01-10' })
  const bei = (values: Record<string, number>) => rateResult(result('grip_strength', { gripKg: 30, ...values }, { ageYears: 15 }), context)
  expect(bei({ posture: 1 })).toMatchObject({ level: null, gap: 'orientation_only' })
  expect(bei({ posture: 1 }).comparison?.entry.protocolNote?.de).toContain('Mit 15 Jahren hat keine der Studien gemessen')
  expect(bei({ posture: 2 })).toMatchObject({ level: null, gap: 'other_variant' })
  expect(bei({})).toMatchObject({ level: null, gap: 'no_variant' })
})

test('Fechten: ohne Primärquelle kein Vergleich mehr, es bleibt die Orientierung an der Bevölkerung', () => {
  const rating = rateResult(result('grip_strength', { gripKg: 43, posture: 1 }, { ageYears: 28 }), ctx(['fencing'], { birthDate: '1998-01-01' }))
  expect(rating).toMatchObject({ level: null, gap: 'orientation_only' })
  expect(rating.comparison?.entry.cohort).toBe('population')
})

test('SJFT Junior: die Bandregel steht am Ergebnis und im Stempel; Radar und Bericht erfinden kein Perzentil', () => {
  const zurueck = mitSjftKlassen()
  const context = ctx(['judo'], { birthDate: '2007-01-10' })
  const r = result(SJFT, { sjft_index: 15.925, totalThrows: 24 }, { ageYears: 19 })
  const rating = rateResult(r, context)
  expect(ruleIdOf(rating.comparison!.entry)).toBe('sjft-meta-sjft_index-male-junior')
  expect(rating.comparison?.band?.label.en).toBe('Very poor')
  expect([rating.level, rating.basis, rating.gap]).toEqual([null, 'band', 'source_band'])
  expect(referenceStampOf(r, context)?.ruleId).toBe('sjft-meta-sjft_index-male-junior')
  // Bericht und CSV nennen dieselbe Bandregel wie das Ergebnis, ohne Perzentil (Abnahme M1).
  expect(lookupCandidate(r, context)).toMatchObject({ ruleId: 'sjft-meta-sjft_index-male-junior', comparison: { percentile: null } })
  expect(csvOf([r], 'judo')).toContain(',band,')
  expect(csvOf([r], 'judo')).toContain('sjft-meta-sjft_index-male-junior')
  zurueck()
})

test('gesperrt und offen: der Grund steht da statt «keine Referenz»', () => {
  const wrestler = selectReferences(SWFT, { swft_index: 11, totalThrows: 30 }, { sex: 'male', ageYears: 22, disciplineIds: ['wrestling'] })
  expect(wrestler.all).toEqual([])
  expect(wrestler.gap).toBe('comparison_locked')
  const cadet = selectReferences(SJFT, { sjft_index: 12 }, { sex: 'male', ageYears: 16, disciplineIds: ['judo'] })
  expect(cadet.gap).toBe('license_pending')
  // Ohne Judo als Sportart greift weder Tabelle noch Sperre.
  const other = selectReferences(SJFT, { sjft_index: 12 }, { sex: 'male', ageYears: 16, disciplineIds: ['karate'] })
  expect(other.gap).toBe('no_reference')
})

// --- Reihenfolge -------------------------------------------------------------

test('Auswahl ist von der Reihenfolge der Referenzen unabhängig (Basis, Orientierung, Sperre)', () => {
  const cases: [string, Record<string, number>, SubjectContext][] = [
    ['grip_strength', { gripKg: 18.5, posture: 1 }, { sex: 'male', ageYears: 10, disciplineIds: [] }],
    ['grip_strength', { gripKg: 30, posture: 1 }, { sex: 'female', ageYears: 15, disciplineIds: [] }],
    ['grip_strength', { gripKg: 50, posture: 1 }, { sex: 'male', ageYears: 28, disciplineIds: [] }],
    ['grip_strength', { gripKg: 43, posture: 1 }, { sex: 'male', ageYears: 28, disciplineIds: ['fencing', 'bjj'] }],
    [SJFT, { sjft_index: 15.43, totalThrows: 22 }, { sex: 'male', ageYears: 25, disciplineIds: ['judo'] }],
    [SJFT, { sjft_index: 15.93, totalThrows: 28 }, { sex: 'male', ageYears: 19, disciplineIds: ['judo'] }],
    [SJFT, { sjft_index: 12 }, { sex: 'female', ageYears: 16, disciplineIds: ['judo'] }],
    [SWFT, { swft_index: 11, totalThrows: 30 }, { sex: 'male', ageYears: 22, disciplineIds: ['wrestling'] }],
  ]
  const snapshot = () =>
    JSON.stringify(cases.map(([slug, values, subject]) => {
      const sel = selectReferences(slug, values, subject)
      return [sel.primary?.ruleId, sel.primary?.level, sel.percentile?.ruleId, sel.gap, sel.all.map((c) => [c.ruleId, c.level])]
    }))
  const before = snapshot()
  const original = [...REFERENCES]
  try {
    for (let seed = 1; seed <= 20; seed++) {
      let x = seed
      for (let i = REFERENCES.length - 1; i > 0; i--) {
        x = (x * 48271) % 2147483647
        const j = x % (i + 1)
        ;[REFERENCES[i], REFERENCES[j]] = [REFERENCES[j], REFERENCES[i]]
      }
      expect(snapshot(), `Mischung ${seed}`).toBe(before)
    }
  } finally {
    REFERENCES.splice(0, REFERENCES.length, ...original)
  }
})

// --- Gespeicherte Regelkennungen -----------------------------------------------

test('eine gespeicherte Regel, die es nicht mehr gibt, heisst «zurückgezogen» — kein Fehler', () => {
  const context = ctx(['judo'], { birthDate: '2009-03-01' })
  // Kennung der früheren Kadettentabelle (Agostinho, entfernt) und eine verstümmelte.
  const old = 'special_judo_fitness_test|sjft_index|athlete|judo|male|14-17|bands|Sterkowicz-Przybycień & Franchini 2018, J Exerc Rehabil (Kadetten/Junioren)|Judo — cadets (U18), published classification'
  for (const ruleId of [old, 'unbekannt', '']) {
    const r = result(SJFT, { sjft_index: 12 }, { ageYears: 17, reference: { ruleId, referenceVersion: '2026-12-22' } })
    expect(ruleById(ruleId)).toBeNull()
    expect(referenceStampStatus(r, context)).toBe('withdrawn')
    expect(() => rateResult(r, context)).not.toThrow()
    expect(() => lookupCandidate(r, context)).not.toThrow()
    expect(() => radarScores(r, context)).not.toThrow()
    expect(() => csvOf([r], 'judo')).not.toThrow()
  }
})

test('Stempel: gleich, neu berechnet oder ohne Nachweis', () => {
  const zurueck = mitStufe('grip-dodds-male-10')
  const context = KIND
  const r = kindGriff()
  const stamp = referenceStampOf(r, context)!
  expect(referenceStampStatus({ ...r, reference: stamp }, context)).toBe('current')
  expect(referenceStampStatus({ ...r, reference: { ...stamp, referenceVersion: '2026-12-22' } }, context)).toBe('recalculated')
  expect(referenceStampStatus({ ...r, reference: { ruleId: 'grip-dodds-male-15', referenceVersion: REFERENCE_VERSION } }, context)).toBe('recalculated')
  expect(referenceStampStatus({ ...r, reference: null }, context)).toBeNull()
  expect(ruleById(stamp.ruleId)?.id).toBe('grip-dodds-male-10')
  zurueck()
  // Der Referenzstand bleibt als Datum lesbar und passt ins Schemafeld (max. 20 Zeichen).
  expect(Number.isNaN(new Date(REFERENCE_VERSION).getTime())).toBe(false)
  expect(REFERENCE_VERSION.length).toBeLessThanOrEqual(20)
})

// --- Sprachen ----------------------------------------------------------------

test('die neuen Texte stehen in allen 8 Sprachen', () => {
  for (const lang of ['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl']) {
    const dict = JSON.parse(readFileSync(new URL(`../src/i18n/${lang}.json`, import.meta.url), 'utf-8'))
    for (const gap of ['orientation_only', 'comparison_locked', 'license_pending', 'reference_withdrawn', 'small_sample', 'field_only', 'sample_unproven']) {
      expect(dict.rating.gap[gap]?.length ?? 0, `${lang} ${gap}`).toBeGreaterThan(40)
    }
    expect(dict.rating.orientationRange, lang).toContain('{{range}}')
    expect(dict.rating.ruleWithdrawn?.length ?? 0, lang).toBeGreaterThan(5)
  }
})

// --- In der Oberfläche ---------------------------------------------------------

test('Ergebnis Griffkraft Erwachsener: Orientierung mit Protokollhinweis, keine Stufe', async ({ page }) => {
  const { openGuest } = await import('./helpers')
  await openGuest(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.athletes[0].profile.sex = 'male'
    store.athletes[0].profile.birthDate = '1980-01-01'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await page.goto('/tests/grip_strength', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('variant-posture').selectOption('1')
  await page.getByLabel(/^Griffkraft rechts/).fill('50')
  // Die Griffkraft verlangt das Messgerät.
  await page.getByRole('button', { name: /Bedingungen/ }).click()
  await page.getByLabel('Ausrüstung / Schuhe').fill('Handdynamometer')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')

  await expect(page.getByText(/· modellierte Referenz$/).first()).toBeVisible()
  await expect(page.getByTestId('orientation-note').first()).toContainText('sitzend, hydraulisches Dynamometer')
  await page.getByRole('radio', { name: 'Vergleich' }).click()
  await expect(page.getByText(/Vergleich steht deshalb nur zur Orientierung/).first()).toBeVisible()
})

// --- RS-1: Nachweis zu jedem gezeigten Vergleich ---------------------------------

test('RS-1: gestempelt wird genau der Vergleich, der am Bildschirm steht, für jede Vergleichsgruppe', () => {
  let gezeigt = 0
  for (const e of REFERENCES) {
    const slug = e.testSlug === '*' ? 'grip_strength' : e.testSlug
    const alter = e.ageMin ?? 30
    const wert = e.median ?? e.mean ?? e.values?.[Math.floor(e.values.length / 2)]
    if (wert == null) continue
    const sex = e.sex === 'female' ? 'female' : 'male'
    const r = result(slug, { [e.metricKey]: wert }, { ageYears: alter, sex, values: e.requires?.values ?? {} })
    const context = ctx([...(e.disciplineIds ?? [])], { sex })
    const lead = rateResult(r, context).comparison
    expect(referenceStampOf(r, context), ruleIdOf(e)).toEqual(lead ? { ruleId: ruleIdOf(lead.entry), referenceVersion: REFERENCE_VERSION } : null)
    if (lead) gezeigt++
  }
  expect(gezeigt).toBeGreaterThan(20)
})

test('RS-1: ein neuer Stand meldet sich nur, wenn sich die eigene Regel geändert hat', () => {
  const context = ctx([], { birthDate: '1980-01-01' })
  const r = result('grip_strength', { gripKg: 50, posture: 1 }, { ageYears: 46 })
  const stamp = referenceStampOf(r, context)!
  const bei = (referenceVersion: string) => referenceStampStatus({ ...r, reference: { ...stamp, referenceVersion } }, context)
  expect(REFERENCES_CHECKED_SINCE).toBe(REFERENZSTAENDE[0].version)
  // Dieselbe Fassung wie heute, nur unter einem früheren Stand gespeichert: nichts neu berechnet.
  const gleich = REFERENZSTAENDE.filter((s) => s.regeln[stamp.ruleId] === REFERENZSTAENDE.at(-1)!.regeln[stamp.ruleId])
  expect(gleich.length).toBeGreaterThan(1)
  for (const s of gleich) expect(bei(s.version), s.version).toBe('current')
  // Vor den geprüften Ständen oder aus einer neueren App: nicht belegbar, also ein Hinweis.
  for (const v of ['2025-01-01', '2026-12-22', '2099-01-01']) expect(bei(v), v).toBe('recalculated')
  // Eine geänderte Fassung meldet sich weiter.
  const alt = ARCHIVED_REFERENCES.find(({ entry }) => entry.testSlug === 'back_squat_1rm')!
  const heute = REFERENCES.find((e) => ruleIdOf(e) === ruleIdOf(alt.entry))
  const k = result('back_squat_1rm', {}, { reference: { ruleId: ruleIdOf(alt.entry), referenceVersion: alt.from } })
  expect(referenceStampStatus(k, context)).toBe(heute ? 'recalculated' : 'withdrawn')
})

test('RS-1: am Ergebnis steht, wenn kein früherer Referenzstand gespeichert ist; ein geänderter nennt den damaligen Vergleich', async ({ page }) => {
  const { resetState } = await import('./helpers')
  const over = { ageYears: 46, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null, values: { gripKg: 50, posture: 1 } } as Partial<StoredResult>
  const ohne = result('grip_strength', {}, { ...over, score: 50 })
  const stamp = referenceStampOf(ohne, ctx([], { birthDate: '1980-01-01' }))!
  const alles = [
    { ...ohne, id: 'ohne' },
    { ...ohne, id: 'heute', reference: stamp },
    // Damals mit 41 Jahren eingeordnet, etwa vor der Korrektur des Geburtsdatums.
    { ...ohne, id: 'damals', reference: { ruleId: 'grip-intl-male-40-44', referenceVersion: REFERENCE_VERSION } },
    { ...ohne, id: 'gleicherTag', reference: { ruleId: 'grip-intl-male-40-44', referenceVersion: '2026-12-23T18:00' } },
  ]
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1980-01-01' })
  data.athletes[0].results = alles.map((r) => ({ ...r, protocol: { version: revisedVersionOf('grip_strength'), method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] } })) as never
  await resetState(page)
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
    localStorage.setItem('kydon.locale', 'de')
  }, data)
  const fehlt = page.getByTestId('reference-state-missing')
  await page.goto('/ergebnis/ohne', { waitUntil: 'domcontentloaded' })
  await expect(fehlt).toContainText('kein früherer Referenzstand gespeichert')
  await expect(page.getByTestId('reclassified')).toHaveCount(0)
  await page.goto('/ergebnis/heute', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('result-standing').first()).toBeVisible()
  await expect(fehlt).toHaveCount(0)
  // Auch ein bearbeitetes altes Ergebnis trägt den heutigen Stand: Welcher gilt, steht immer da.
  await expect(page.getByTestId('reference-state')).toContainText('Einordnung nach Referenzstand vom 23. Dez')
  await expect(page.getByTestId('reclassified')).toHaveCount(0)
  await page.goto('/ergebnis/damals', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('reclassified')).toContainText('Damals verglichen mit')
  await expect(page.getByTestId('former-rating')).toContainText(/P\d+/)
  await expect(page.getByTestId('reference-state')).toHaveCount(0)
  // Zwei Stände vom selben Tag: Erst die Uhrzeit unterscheidet sie.
  await page.goto('/ergebnis/gleicherTag', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('reclassified')).toContainText('18:00')
  await expect(page.getByTestId('reclassified')).toContainText('19:00')
  // Ansehen trägt nichts nach.
  const danach = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results)
  expect(danach.find((r: { id: string }) => r.id === 'ohne').reference ?? null).toBeNull()
})

test('RS-1: Bericht, Einseiter und Analyse sagen es ebenfalls, wenn der Referenzstand fehlt; Bearbeiten nennt danach den heutigen', async ({ page }) => {
  const { resetState } = await import('./helpers')
  const ohne = result('grip_strength', {}, {
    id: 'ohne', score: 50, ageYears: 46, values: { gripKg: 50, posture: 1 }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null,
    protocol: { version: revisedVersionOf('grip_strength'), method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
  } as Partial<StoredResult>)
  // Ohne Vergleich gibt es auch keinen fehlenden Nachweis zu melden.
  const klettern = { ...ohne, id: 'seil', testSlug: 'rope_climb', values: { reps: 4, heightM: 5 }, score: 4 }
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1980-01-01' })
  data.athletes[0].results = [ohne, klettern] as never
  await resetState(page)
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
    localStorage.setItem('kydon.locale', 'de')
  }, data)
  const satz = 'Kein früherer Referenzstand gespeichert'
  for (const pfad of ['/bericht', '/einseiter', '/analyse', '/verlauf', '/verlauf/test/grip_strength', '/tests/grip_strength/details']) {
    await page.goto(pfad, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('rule-status-grip_strength').first(), pfad).toHaveText(satz)
    await expect(page.getByTestId('rule-status-rope_climb'), pfad).toHaveCount(0)
  }
  await page.goto('/ergebnis/ohne', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Wert korrigieren' }).click()
  await page.getByLabel(/^Griffkraft/).first().fill('51')
  await page.getByRole('button', { name: 'Korrektur speichern' }).click()
  await expect(page.getByTestId('reference-state')).toContainText('Einordnung nach Referenzstand vom')
  await expect(page.getByTestId('reference-state-missing')).toHaveCount(0)
})

test('RS-1: ohne archivierte Fassung wird vor den geprüften Ständen keine damalige Einordnung behauptet', () => {
  const r = result('grip_strength', { gripKg: 50, posture: 1 }, { ageYears: 46 })
  const bei = (ruleId: string, referenceVersion: string) => formerRatingOf({ ...r, reference: { ruleId, referenceVersion } })
  const regel = 'grip-intl-male-45-49'
  const frueheste = ARCHIVED_REFERENCES.filter((a) => ruleIdOf(a.entry) === regel).map((a) => a.from).sort()[0] ?? REFERENCES_CHECKED_SINCE
  expect(bei(regel, '2025-01-01')).toBeNull()
  expect(bei(regel, '2099-01-01')).toBeNull()
  expect(bei(regel, frueheste)).not.toBeNull()
  expect(bei(regel, REFERENCE_VERSION)).not.toBeNull()
})

test('RS-1: Bearbeiten behält den alten Nachweis, solange nichts Einordnendes ändert', async ({ page }) => {
  const { resetState } = await import('./helpers')
  const damals = { ruleId: 'grip-intl-male-40-44', referenceVersion: REFERENCE_VERSION }
  const basis = result('grip_strength', {}, {
    score: 50, ageYears: 46, bodyWeightKg: null, values: { gripKg: 50, posture: 1 }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null,
    protocol: { version: revisedVersionOf('grip_strength'), method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
  } as Partial<StoredResult>)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1980-01-01' })
  data.athletes[0].results = [{ ...basis, id: 'alt', reference: damals }, { ...basis, id: 'ohne' }] as never
  await resetState(page)
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
    localStorage.setItem('kydon.locale', 'de')
  }, data)
  const nachweis = (id: string) => page.evaluate((i) => {
    const r = JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results.find((x: { id: string }) => x.id === i)
    return { reference: r.reference ?? null, deriveVersion: r.deriveVersion ?? null, gripKg: r.values.gripKg }
  }, id)
  const speichern = async (id: string, wert?: string) => {
    await page.goto(`/ergebnis/${id}`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Wert korrigieren' }).click()
    if (wert) await page.getByLabel(/^Griffkraft/).first().fill(wert)
    await page.getByRole('button', { name: 'Korrektur speichern' }).click()
    // Der Vermerk der Rechenfassung zeigt, dass wirklich gespeichert wurde.
    await expect.poll(async () => (await nachweis(id)).deriveVersion).not.toBeNull()
  }
  await speichern('alt')
  expect((await nachweis('alt')).reference).toEqual(damals)
  await expect(page.getByTestId('reclassified')).toContainText('Damals verglichen mit')
  await speichern('ohne')
  expect((await nachweis('ohne')).reference).toBeNull()
  await speichern('alt', '51')
  await expect.poll(async () => (await nachweis('alt')).gripKg).toBe(51)
  expect((await nachweis('alt')).reference).toEqual({ ruleId: 'grip-intl-male-45-49', referenceVersion: REFERENCE_VERSION })
})

test('RS-1: jede Angabe, die in den Vergleich eingeht, erneuert den Nachweis; alles andere nicht', () => {
  const context = ctx([], { birthDate: '1980-01-01' })
  const alt = result('grip_strength', { gripKg: 50 }, { ageYears: 46, bodyWeightKg: 80, values: { gripKg: 50, posture: 1 }, reference: { ruleId: 'grip-intl-male-40-44', referenceVersion: REFERENCE_VERSION } })
  const nach = (over: Partial<StoredResult>) => referenceStampAfterEdit(alt, { ...alt, ...over }, context)
  const protokoll = (over: object) => ({ protocol: { ...alt.protocol, ...over } as StoredResult['protocol'] })
  const neu = { ruleId: 'grip-intl-male-45-49', referenceVersion: REFERENCE_VERSION }
  for (const gleich of [{}, { notes: 'müde' }, { deriveVersion: 'x' }, { values: { posture: 1, gripKg: 50 } }]) expect(nach(gleich), JSON.stringify(gleich)).toEqual(alt.reference)
  for (const anders of [
    { values: { gripKg: 51, posture: 1 }, metrics: { gripKg: 51 } }, { performedAt: '2026-05-02T09:00:00.000Z' }, { bodyWeightKg: 81 },
  ]) expect(nach(anders), JSON.stringify(anders)).toEqual(neu)
  for (const anders of [{ sex: 'female' as const }, { ageYears: 30 }, { values: { gripKg: 50, posture: 2 } }, protokoll({ method: 'x' }), protokoll({ version: 'alt' }), protokoll({ deviation: 'anders gesessen' }), protokoll({ abortReason: 'Schmerz' })]) {
    expect(nach(anders), JSON.stringify(anders)).not.toEqual(alt.reference)
  }
})
