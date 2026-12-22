import { expect, test } from '@playwright/test'
import { compareToReferences, REFERENCES } from '../src/data/references'
import { getTest } from '../src/data/testCatalog'
import { ratingFromBand } from '../src/domain/rating'

/**
 * Umbau Welle 1: die neun Diagnostik-Proben aus dem Auftrag (02-Diagnostik-Proben.ts)
 * und die 22 Bandtabellen je Grenze unterhalb, exakt und oberhalb.
 * Reine Fachlogik (KYDON_NO_SERVER=1 reicht). Die neun Proben sind auf der
 * Basis d785cd0a rot; die Bandtabellen halten den Ist-Stand fest.
 */

const levels = ['weak', 'average', 'good', 'very_good', 'elite']

for (const [sport, slug] of [['judo', 'special_judo_fitness_test'], ['wrestling', 'special_wrestling_fitness_test']] as const) {
  for (const sex of ['male', 'female'] as const) {
    for (const age of [16, 19]) {
      test(`${sport} ${sex} ${age}: 36 Würfe sind nie schlechter als 18`, () => {
        const band = (n: number) => compareToReferences(slug, 'totalThrows', n, 'higher_is_better', sex, age, sport).find((c) => c.band != null)
        const a = band(18)
        const b = band(36)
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
  ['special_judo_fitness_test', 'sjft_index', 'male', 21, 120, 'judo', [11.73, 14.84], 0.01],
  ['*', 'vo2max_ml_kg_min', 'male', 16, 120, 'judo', [44, 60], 0.1],
  ['*', 'vo2max_ml_kg_min', 'male', 16, 120, 'bjj', [42, 52], 0.1],
  ['pull_up_max_reps', 'reps', 'male', 16, 120, 'mma', [8, 11.2], 0.1],
  ['special_judo_fitness_test', 'sjft_index', 'male', 14, 17, 'judo', [11.15, 15.93], 0.01],
  ['special_judo_fitness_test', 'totalThrows', 'male', 14, 17, 'judo', [22, 29], 1],
  ['special_judo_fitness_test', 'sjft_index', 'male', 18, 20, 'judo', [10.4, 11.29, 13.52, 14.18], 0.01],
  ['special_judo_fitness_test', 'totalThrows', 'male', 18, 20, 'judo', [22, 25, 29, 30], 1],
  ['special_judo_fitness_test', 'sjft_index', 'female', 14, 17, 'judo', [11.53, 18.01], 0.01],
  ['special_judo_fitness_test', 'totalThrows', 'female', 14, 17, 'judo', [20, 27], 1],
  ['special_judo_fitness_test', 'sjft_index', 'female', 18, 20, 'judo', [11.48, 17.46], 0.01],
  ['special_judo_fitness_test', 'totalThrows', 'female', 18, 20, 'judo', [21, 29], 1],
  ['special_wrestling_fitness_test', 'totalThrows', 'all', 15, 120, 'wrestling', [19, 22, 24, 29, 32, 34], 1],
  ['cooper_12min', 'distanceM', 'male', 20, 29, null, [1599, 2199, 2399, 2800], 1],
  ['cooper_12min', 'distanceM', 'male', 30, 39, null, [1499, 1999, 2299, 2700], 1],
  ['cooper_12min', 'distanceM', 'male', 40, 49, null, [1399, 1699, 2099, 2500], 1],
  ['cooper_12min', 'distanceM', 'male', 50, 120, null, [1299, 1599, 1999, 2400], 1],
  ['sprint_30m', 'durationSeconds', 'male', 16, 19, null, [4, 4.6], 0.01],
  ['sprint_30m', 'durationSeconds', 'female', 16, 19, null, [4.5, 5], 0.01],
  ['ftp_20min', 'ftp_watt_per_kg', 'all', 16, 120, null, [2.625, 3.36, 4.2], 0.001],
  ['swim_css_test', 'css_pace_s_100m', 'all', 14, 120, 'freestyle', [85, 100, 120, 150], 0.1],
  ['special_wrestling_fitness_test', 'swft_index', 'all', 15, 120, 'wrestling', [9.6, 10.8, 12, 14.5, 15.8, 17], 0.01],
]

test('Es gibt genau diese 22 Bandtabellen', () => {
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
