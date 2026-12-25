import { selectReferences } from '../src/domain/referenceSelection'
import { expect, test } from '@playwright/test'
import { REFERENCES, compareToReferences } from '../src/data/references'
import { REFERENCE_GAPS } from '../src/data/referenceGaps'
import { getTest, TEST_CATALOG } from '../src/data/testCatalog'
import { LIBRARY_PROCEDURES } from '../src/data/testProcedureLibrary'
import { mitSjftKlassen } from './referenceFixture'
import { rateResult } from '../src/domain/rating'
import type { StoredResult } from '../src/lib/store/localStore'
import { revisedVersionOf } from '../src/domain/protocolRevision'

/**
 * Referenzen nach Altersklasse, eigene Stützstellen und die Tests dazu.
 *
 * Geprüft wird nicht, dass die Zahlen dastehen — das sagt die Datei selbst.
 * Geprüft wird, was aus ihnen FOLGT: dass eine Sechzehnjährige an ihrer
 * Altersklasse gemessen wird und nicht an einer Erwachsenentabelle, dass
 * eine bei P50 beginnende Perzentiltabelle unterdurchschnittliche Werte
 * nicht zum Median erklärt, und dass die neuen Tests rechnen, was ihre
 * Quelle vorschreibt.
 */

const result = (
  testSlug: string,
  values: Record<string, number>,
  metrics: Record<string, number> = {},
  overrides: Partial<StoredResult> = {},
): StoredResult =>
  ({
    id: `${testSlug}-1`,
    testSlug,
    performedAt: '2026-05-01T09:00:00.000Z',
    values,
    metrics,
    score: Object.values(values)[0] ?? null,
    protocol: { version: revisedVersionOf(testSlug), invalidAttempts: [] },
    bodyWeightKg: 80,
    ageYears: 25,
    sex: 'male',
    attempts: [],
    attemptSelection: null,
    photo: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    assessmentId: null,
    createdAt: '2026-05-01T09:00:00.000Z',
    ...overrides,
  }) as StoredResult

const context = (disciplineIds: string[]) => ({
  sex: 'male' as const,
  birthDate: null,
  disciplineIds,
})

test.describe('SJFT nach Altersklasse', () => {
  // Kadetten und Juniorinnen (Agostinho et al. 2018) stehen unter CC BY-NC und
  // sind nur gesperrte Norm; männliche Junioren 18–20 und Senioren 21+ messen
  // an der Metaanalyse (Sterkowicz-Przybycień et al. 2019).
  test('ein Kadett wird weder an der Erwachsenentabelle noch an einer nicht nutzbaren gemessen', () => {
    const cadet = rateResult(
      result('special_judo_fitness_test', {}, { sjft_index: 12.5, totalThrows: 27 }, { ageYears: 16 }),
      context(['judo']),
    )
    expect(cadet.comparison).toBeNull()
    expect(cadet.level).toBeNull()
    expect(cadet.gap).toBe('license_pending')

    // Junioren und Senioren: die Quelle belegt zu wenige verschiedene Personen, auch das steht als Grund da.
    for (const ageYears of [19, 25]) {
      const r = rateResult(result('special_judo_fitness_test', {}, { sjft_index: 12.5, totalThrows: 27 }, { ageYears }), context(['judo']))
      expect([r.comparison, r.level, r.gap], String(ageYears)).toEqual([null, null, 'sample_unproven'])
    }

    const zurueck = mitSjftKlassen()
    const junior = rateResult(
      result('special_judo_fitness_test', {}, { sjft_index: 12.5, totalThrows: 27 }, { ageYears: 19 }),
      context(['judo']),
    )
    expect(junior.comparison?.entry.cohortLabel.de).toContain('Junioren')

    const senior = rateResult(
      result('special_judo_fitness_test', {}, { sjft_index: 12.5, totalThrows: 27 }, { ageYears: 25 }),
      context(['judo']),
    )
    expect(senior.comparison?.entry.cohortLabel.de).toContain('Senioren')
    zurueck()
  })

  test('die Metaanalyse nennt alle fünf Stufen, kein «Mittlerer Bereich» mehr', () => {
    const zurueck = mitSjftKlassen()
    const sjft = REFERENCES.filter((e) => e.testSlug === 'special_judo_fitness_test')
    zurueck()
    expect(sjft).toHaveLength(4)
    for (const e of sjft) {
      expect(e.bands, e.id).toHaveLength(5)
      expect(e.bands!.some((b) => b.label.de === 'Mittlerer Bereich'), e.id).toBe(false)
    }
  })

  test('eine Sechzehnjährige bekommt keine Judo-Tabelle, aber den Grund', () => {
    const rating = rateResult(
      result('special_judo_fitness_test', {}, { sjft_index: 12.5 }, { ageYears: 16, sex: 'female' }),
      { sex: 'female', birthDate: null, disciplineIds: ['judo'] },
    )
    const judoIndexTables = [rating.comparison, ...rating.alternatives].filter(
      (c) => c?.entry.metricKey === 'sjft_index',
    )
    expect(judoIndexTables).toHaveLength(0)
    expect(rating.gap).toBe('license_pending')
  })
})

test.describe('Klassifikationen für vorhandene Tests', () => {
  test('die Cooper-Stufen sind zurückgezogen — neue Gruppen geben nur Mittel oder Orientierung, keine Stufe', () => {
    for (const age of [25, 45]) {
      const gruppen = compareToReferences('cooper_12min', 'distanceM', 2200, 'higher_is_better', 'male', age, null)
      expect(gruppen.map((g) => g.entry.id)).toEqual(['cooper-korea-male'])
      expect(gruppen[0].band).toBeNull()
    }
    expect(compareToReferences('cooper_12min', 'distanceM', 2200, 'higher_is_better', 'male', 60, null)).toEqual([])
    const rating = rateResult(result('cooper_12min', { distanceM: 2200 }), context([]))
    expect(rating.level).toBeNull()
    expect(rating.gap).toBe('mean_only')
  })

  test('der SWFT hat keinen Fremdvergleich — die Quelle wirft auf eine Puppe', () => {
    expect(REFERENCES.filter((e) => e.testSlug === 'special_wrestling_fitness_test')).toHaveLength(0)
    const rating = rateResult(
      result('special_wrestling_fitness_test', {}, { totalThrows: 36, swft_index: 11 }, { ageYears: 25 }),
      context(['wrestling']),
    )
    expect(rating.level).toBeNull()
    expect(rating.gap).toBe('comparison_locked')
  })
})

test.describe('Perzentiltabellen mit eigenen Stützstellen', () => {
  test('unterhalb der belegten Reihe gibt es kein Perzentil statt eines geklemmten', () => {
    // Dodds et al. 2014, Jungen 10 Jahre: P10 12 · P25 15 · P50 17 · P75 20 · P90 22 kg.
    const at = (kg: number) =>
      selectReferences('grip_strength', { gripKg: kg, posture: 1 }, { sex: 'male', ageYears: 10, disciplineIds: [] }).all.find(
        (c) => c.ruleId === 'grip-dodds-male-10',
      )?.comparison
    expect(at(11)?.orientationPercentile ?? null, 'unter P10 darf die Tabelle nichts sagen').toBeNull()
    expect(at(23)?.orientationPercentile ?? null, 'über P90 ebenso wenig').toBeNull()
    expect(at(15)?.orientationPercentile).toBeCloseTo(25, 5)
    // Innerhalb der Reihe linear: 18,5 kg liegt in der Mitte zwischen P50 und P75.
    expect(at(18.5)?.orientationPercentile).toBeCloseTo(62.5, 5)
  })

  test('die Standardreihe klemmt weiterhin an den Rändern', () => {
    const standard = REFERENCES.find((e) => e.method === 'percentiles' && !e.percentileAnchors)
    if (!standard) return
    const far = compareToReferences(
      standard.testSlug,
      standard.metricKey,
      standard.values![0] - 1000,
      'higher_is_better',
      standard.sex === 'all' ? 'male' : standard.sex,
      30,
      standard.disciplineIds?.[0] ?? null,
    ).find((c) => c.entry === standard)
    expect(far?.percentile).not.toBeNull()
  })
})

test.describe('Neue Tests', () => {
  test('alle fünf sind im Katalog und vollständig eingeordnet', () => {
    for (const slug of [
      'swim_css_test',
      'gi_grip_hang',
      'hand_release_push_up',
      'sprint_drag_carry',
      'run_2_mile',
    ]) {
      const test_ = getTest(slug)
      expect(test_, slug).toBeTruthy()
      expect(test_!.dimensionMetrics, slug).not.toEqual({})
    }
  })

  test('die kritische Schwimmgeschwindigkeit rechnet nach der Formel der Quelle', () => {
    const css = getTest('swim_css_test')!
    const out: Record<string, number> = {}
    css.derive!(
      { time400S: 360, time200S: 170 },
      { bodyWeightKg: 80, ageYears: 30, sex: 'male' },
      (k, v) => {
        if (v != null) out[k] = v
      },
      css,
    )
    // (360 − 170) / 2 = 95 s pro 100 m.
    expect(out.css_pace_s_100m).toBeCloseTo(95, 5)
    expect(out.css_speed_m_s).toBeCloseTo(100 / 95, 5)
  })

  test('eine 400er-Zeit unter dem Doppelten der 200er ergibt keinen Wert statt eines unsinnigen', () => {
    const css = getTest('swim_css_test')!
    const out: Record<string, number> = {}
    css.derive!(
      { time400S: 300, time200S: 320 },
      { bodyWeightKg: 80, ageYears: 30, sex: 'male' },
      (k, v) => {
        if (v != null) out[k] = v
      },
      css,
    )
    expect(out.css_pace_s_100m).toBeUndefined()
  })

  test('der 2-Meilen-Lauf rechnet die Pace auf den Kilometer', () => {
    const run = getTest('run_2_mile')!
    const out: Record<string, number> = {}
    run.derive!(
      { durationSeconds: 805 },
      { bodyWeightKg: 80, ageYears: 30, sex: 'male' },
      (k, v) => {
        if (v != null) out[k] = v
      },
      run,
    )
    expect(out.avg_pace_s_per_km).toBeCloseTo(805 / 3.21869, 2)
  })

  test('die Griffausdauer am Anzug ist ein eigener Test, nicht eine Variante des Hangs', () => {
    expect(getTest('gi_grip_hang')).toBeTruthy()
    expect(getTest('grip_hang_time')).toBeTruthy()
    // Beide messen Sekunden, aber am Anzug und an der Stange. Bis es für den
    // Griff eine geprüfte Referenz gibt, vergleicht keiner von beiden — und
    // keiner leiht sich die des anderen.
    for (const slug of ['gi_grip_hang', 'grip_hang_time']) {
      expect(compareToReferences(slug, 'durationSeconds', 45, 'higher_is_better', 'male', 25, 'bjj'), slug).toEqual([])
    }
  })

  test('jeder neue Test steht bei mindestens einer Sportart', async () => {
    const { DISCIPLINES } = await import('../src/data/sportProfiles')
    for (const slug of [
      'swim_css_test',
      'gi_grip_hang',
      'hand_release_push_up',
      'sprint_drag_carry',
      'run_2_mile',
    ]) {
      const used = DISCIPLINES.some((d) => d.tests.some((t) => t.slug === slug))
      expect(used, `${slug} steht bei keiner Sportart`).toBe(true)
    }
  })
})

test.describe('Was bewusst draussen blieb', () => {
  test('jede weggelassene Zeile nennt ihren Grund', () => {
    for (const subject of [
      'Schlagkraft',
      // «SWPT-Index» stand hier, solange die Indexspalte der
      // Sieben-Stufen-Tabelle unbelegt war. Das Referenzhandbuch nennt sie
      // jetzt neben der Wurfspalte derselben Tabelle — die Lücke ist
      // geschlossen und der Eintrag deshalb kein Lückeneintrag mehr.
      'Kreuzheben',
      'KSAT',
      'HYROX',
    ]) {
      const gap = REFERENCE_GAPS.find((g) => g.subject.includes(subject))
      expect(gap, subject).toBeTruthy()
      expect(gap!.reason.length, subject).toBeGreaterThan(80)
    }
  })

  test('der Katalog führt keinen Test ohne beschreibbares Protokoll', () => {
    // Die früheren Kennungen bleiben aus dem Katalog.
    for (const slug of ['karate_specific_aerobic_test', 'punch_force']) {
      expect(TEST_CATALOG.some((t) => t.slug === slug), slug).toBe(false)
    }
    // KSAT, TAAA, TAIKT, FET und die Schlagkraft standen hier, solange keine
    // Quelle ihr Protokoll beschrieb. Die Testbibliothek (Protokoll 1.0)
    // beschreibt sie jetzt Schritt für Schritt; sie stehen deshalb im Katalog
    // — und der Fall verlangt, dass jeder von ihnen diese Beschreibung auch
    // wirklich trägt, statt nur im Katalog zu stehen.
    for (const slug of ['ksat_karate', 'taaa_test', 'taikt_kick_test', 'fencing_endurance_test', 'peak_punch_force']) {
      expect(TEST_CATALOG.some((t) => t.slug === slug), slug).toBe(true)
      const p = LIBRARY_PROCEDURES[slug]
      expect(p?.steps?.length ?? 0, `${slug}: Schritte`).toBeGreaterThanOrEqual(4)
      expect(p?.standardise?.length ?? 0, `${slug}: was gleich bleiben muss`).toBeGreaterThan(0)
    }
  })
})
