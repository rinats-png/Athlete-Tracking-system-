import { expect, test } from '@playwright/test'
import { compareToEntry, compareToReferences, REFERENCES } from '../src/data/references'
import { ARCHIVED_REFERENCES } from '../src/data/referencesArchive'
import { selectReferences, type RatingGap } from '../src/domain/referenceSelection'

/**
 * Umbau Welle 1: die neun Diagnostik-Proben aus dem Auftrag (02-Diagnostik-Proben.ts)
 * und die 12 Bandtabellen je Grenze unterhalb, exakt und oberhalb (Stand nach
 * Anbindung der zweitgelesenen Referenzbasis).
 * Reine Fachlogik (KYDON_NO_SERVER=1 reicht). Die neun Proben sind auf der
 * Basis d785cd0a rot; die Bandtabellen halten den Ist-Stand fest.
 */

/**
 * Welche Gruppe nach der Zweitlesung eine Tabelle hat — und warum die übrigen
 * keine haben: Agostinho (Kadetten, Juniorinnen) steht unter CC BY-NC, der
 * SWFT wirft in der Quelle auf eine Puppe (18–29, Männer), darunter und für
 * Frauen gibt es keine Norm. Seit der Grössenregel hat auch der SJFT der Männer
 * keine Stufe mehr: die Personenzahl je Studie ist nicht belegt.
 */
const THROWS: Record<string, RatingGap> = {
  'judo male 16': 'license_pending',
  'judo male 19': 'sample_unproven',
  'judo female 16': 'license_pending',
  'judo female 19': 'license_pending',
  'wrestling male 16': 'no_reference',
  'wrestling male 19': 'comparison_locked',
  'wrestling female 16': 'no_reference',
  'wrestling female 19': 'comparison_locked',
}

for (const [sport, slug] of [['judo', 'special_judo_fitness_test'], ['wrestling', 'special_wrestling_fitness_test']] as const) {
  for (const sex of ['male', 'female'] as const) {
    for (const age of [16, 19]) {
      test(`${sport} ${sex} ${age}: keine Stufe, und der Grund steht da`, () => {
        const band = (n: number) => compareToReferences(slug, 'totalThrows', n, 'higher_is_better', sex, age, sport).find((c) => c.band != null)
        const a = band(18)
        const b = band(36)
        expect(a ?? b ?? null).toBeNull()
        expect(selectReferences(slug, { totalThrows: 18 }, { sex, ageYears: age, disciplineIds: [sport] }).gap).toBe(THROWS[`${sport} ${sex} ${age}`])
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
  ['special_judo_fitness_test', 'sjft_index', 'male', 18, 21, 'judo', [11.04, 12.23, 14.73, 15.92], 0.01],
  ['special_judo_fitness_test', 'totalThrows', 'male', 18, 21, 'judo', [20, 22, 26, 28], 1],
  ['special_judo_fitness_test', 'sjft_index', 'male', 22, 120, 'judo', [10.47, 11.68, 14.22, 15.43], 0.01],
  ['special_judo_fitness_test', 'totalThrows', 'male', 22, 120, 'judo', [21, 23, 27, 29], 1],
]

// Die Tabellen gelten nicht mehr, frühere Ergebnisse zeigen sie aber weiter: letzte Fassung aus dem Archiv.
const BANDTABELLEN = ARCHIVED_REFERENCES.filter((a) => a.from === '2026-12-22T19:00' && a.entry.method === 'bands').map((a) => a.entry)

test('Im Bestand steht keine Bandtabelle, im Archiv stehen genau diese 4', () => {
  expect(REFERENCES.filter((e) => e.method === 'bands')).toEqual([])
  expect(BANDTABELLEN.length).toBe(TABLES.length)
})

for (const [slug, metric, sex, ageMin, ageMax, sport, bounds, step] of TABLES) {
  test(`Bandgrenzen ${slug} ${metric} ${sex} ${ageMin}–${ageMax} ${sport ?? ''}`, () => {
    const entry = BANDTABELLEN.find((e) => e.testSlug === slug && e.metricKey === metric && e.sex === sex && e.ageMin === ageMin && e.ageMax === ageMax && (e.disciplineIds?.[0] ?? null) === sport)
    expect(entry).toBeTruthy()
    expect(entry!.bands!.map((b) => b.upTo)).toEqual([...bounds, null])
    // Unter 400 belegten Personen zeigt die App auch aus dem Archiv keine Stufe; hier geht es um die Grenzen selbst.
    const gross = { ...entry!, persons: 400 }
    const indexOf = (value: number) => entry!.bands!.indexOf(compareToEntry(gross, value, entry!.direction!).band!)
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
