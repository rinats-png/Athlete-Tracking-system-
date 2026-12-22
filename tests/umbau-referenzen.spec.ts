import { expect, test } from '@playwright/test'
import { compareToReferences, REFERENCES } from '../src/data/references'
import { getTest } from '../src/data/testCatalog'
import { ratingFromBand } from '../src/domain/rating'
import { selectReferences, type RatingGap } from '../src/domain/referenceSelection'

/**
 * Umbau Welle 1: die neun Diagnostik-Proben aus dem Auftrag (02-Diagnostik-Proben.ts)
 * und die 12 Bandtabellen je Grenze unterhalb, exakt und oberhalb (Stand nach
 * Anbindung der zweitgelesenen Referenzbasis).
 * Reine Fachlogik (KYDON_NO_SERVER=1 reicht). Die neun Proben sind auf der
 * Basis d785cd0a rot; die Bandtabellen halten den Ist-Stand fest.
 */

const levels = ['weak', 'average', 'good', 'very_good', 'elite']

/**
 * Welche Gruppe nach der Zweitlesung eine Tabelle hat — und warum die übrigen
 * keine haben: Agostinho (Kadetten, Juniorinnen) steht unter CC BY-NC, der
 * SWFT wirft in der Quelle auf eine Puppe (18–29, Männer), darunter und für
 * Frauen gibt es keine Norm.
 */
const THROWS: Record<string, 'bands' | RatingGap> = {
  'judo male 16': 'license_pending',
  'judo male 19': 'bands',
  'judo female 16': 'license_pending',
  'judo female 19': 'license_pending',
  'wrestling male 16': 'no_reference',
  'wrestling male 19': 'comparison_locked',
  'wrestling female 16': 'no_reference',
  'wrestling female 19': 'no_reference',
}

for (const [sport, slug] of [['judo', 'special_judo_fitness_test'], ['wrestling', 'special_wrestling_fitness_test']] as const) {
  for (const sex of ['male', 'female'] as const) {
    for (const age of [16, 19]) {
      test(`${sport} ${sex} ${age}: 36 Würfe sind nie schlechter als 18`, () => {
        const band = (n: number) => compareToReferences(slug, 'totalThrows', n, 'higher_is_better', sex, age, sport).find((c) => c.band != null)
        const a = band(18)
        const b = band(36)
        const expected = THROWS[`${sport} ${sex} ${age}`]
        if (expected !== 'bands') {
          expect(a ?? b ?? null).toBeNull()
          expect(selectReferences(slug, { totalThrows: 18 }, { sex, ageYears: age, disciplineIds: [sport] }).gap).toBe(expected)
          return
        }
        expect(a && b, 'fehlende Vergleichsgruppe, Quelle prüfen').toBeTruthy()
        expect(levels.indexOf(ratingFromBand(b!) ?? ''), `${ratingFromBand(a!)} vs ${ratingFromBand(b!)}`).toBeGreaterThan(levels.indexOf(ratingFromBand(a!) ?? ''))
      })
    }
  }
}

test('Ohne Alter keine Altersklasse 30–39', () => {
  const unknown = compareToReferences('cooper_12min', 'distanceM', 2600, 'higher_is_better', 'male', null, null)
  expect(unknown.filter((x) => x.entry.ageMin === 30 && x.entry.ageMax === 39)).toEqual([])
})

/** [Test, Kennzahl, Geschlecht, Alter von, bis, Sport, Obergrenzen, Messauflösung] */
const TABLES: [string, string, 'male' | 'female' | 'all', number, number, string | null, number[], number][] = [
  // SJFT-Metaanalyse (Sterkowicz-Przybycień, Fukuda & Franchini 2019), Grenzen laut Zweitlesung.
  ['special_judo_fitness_test', 'sjft_index', 'male', 18, 20, 'judo', [11.04, 12.23, 14.73, 15.92], 0.01],
  ['special_judo_fitness_test', 'totalThrows', 'male', 18, 20, 'judo', [20, 22, 26, 28], 1],
  ['special_judo_fitness_test', 'sjft_index', 'male', 21, 120, 'judo', [10.47, 11.68, 14.22, 15.43], 0.01],
  ['special_judo_fitness_test', 'totalThrows', 'male', 21, 120, 'judo', [21, 23, 27, 29], 1],
  ['*', 'vo2max_ml_kg_min', 'male', 16, 120, 'judo', [44, 60], 0.1],
  ['*', 'vo2max_ml_kg_min', 'male', 16, 120, 'bjj', [42, 52], 0.1],
  ['pull_up_max_reps', 'reps', 'male', 16, 120, 'mma', [8, 11.2], 0.1],
  ['cooper_12min', 'distanceM', 'male', 20, 29, null, [1599, 2199, 2399, 2800], 1],
  ['cooper_12min', 'distanceM', 'male', 30, 39, null, [1499, 1999, 2299, 2700], 1],
  ['cooper_12min', 'distanceM', 'male', 40, 49, null, [1399, 1699, 2099, 2500], 1],
  ['cooper_12min', 'distanceM', 'male', 50, 120, null, [1299, 1599, 1999, 2400], 1],
  ['swim_css_test', 'css_pace_s_100m', 'all', 14, 120, 'freestyle', [85, 100, 120, 150], 0.1],
]

test('Es gibt genau diese 12 Bandtabellen', () => {
  expect(REFERENCES.filter((e) => e.method === 'bands').length).toBe(TABLES.length)
})

for (const [slug, metric, sex, ageMin, ageMax, sport, bounds, step] of TABLES) {
  test(`Bandgrenzen ${slug} ${metric} ${sex} ${ageMin}–${ageMax} ${sport ?? ''}`, () => {
    const entry = REFERENCES.find((e) => e.method === 'bands' && e.testSlug === slug && e.metricKey === metric && e.sex === sex && e.ageMin === ageMin && e.ageMax === ageMax && (e.disciplineIds?.[0] ?? null) === sport)
    expect(entry).toBeTruthy()
    expect(entry!.bands!.map((b) => b.upTo)).toEqual([...bounds, null])
    const testSlug = slug === '*' ? 'cooper_12min' : slug
    const indexOf = (value: number) => {
      const hit = compareToReferences(testSlug, metric, value, getTest(testSlug)!.direction, sex === 'all' ? 'male' : sex, ageMin, sport).find((c) => c.entry === entry)
      return entry!.bands!.indexOf(hit!.band!)
    }
    // Ist-Stand: Obergrenze inklusiv, also Band = Zahl der Obergrenzen unter dem Wert.
    // Strittige Grenzen (Soll) stehen in umbau-repro.spec.ts.
    for (const bound of bounds) {
      for (const [lage, value] of [['darunter', bound - step], ['exakt', bound], ['darüber', bound + step]] as const) {
        const v = Number(value.toFixed(3))
        expect(indexOf(v), `${bound} ${lage}`).toBe(bounds.filter((b) => b < v).length)
      }
    }
  })
}
