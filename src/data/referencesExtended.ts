import type { WithheldReference } from './referenceModel'

/**
 * SJFT nach Agostinho et al. 2018 (PMC5931161): die Tabellen stehen unter
 * CC BY-NC und damit nicht im Produkt. Geführt wird nur, FÜR WEN es eine
 * Norm gäbe — damit die Auswahl «Lizenz offen» sagt statt «keine Referenz».
 * Männliche Junioren 18–21 fehlen hier, weil für sie die Metaanalyse gilt.
 */
const agostinho = (sex: WithheldReference['sex'], ageMin: number, ageMax: number): WithheldReference => ({
  testSlug: 'special_judo_fitness_test',
  metricKeys: ['sjft_index', 'totalThrows'],
  disciplineIds: ['judo'],
  sex,
  ageMin,
  ageMax,
  reason: 'license',
  basisId: 'pmc5931161',
})

/**
 * Schwimmen, 25-m-Bahn (Born et al. 2022): Der Artikel ist CC BY, die Rechte an
 * der Ergebnisdatenbank dahinter sind offen. Die Werte stehen deshalb nicht im
 * Paket, nur für wen es sie gäbe.
 */
const born = ([testSlug, ageMin]: readonly [string, number]): WithheldReference => ({
  testSlug,
  metricKeys: ['durationSeconds'],
  disciplineIds: ['freestyle', 'backstroke', 'breaststroke', 'butterfly'],
  sex: 'all',
  ageMin,
  ageMax: 26,
  reason: 'license',
  basisId: 'born_2022_kurzbahn',
})
const BORN_TESTS = [
  ['swim_50m', 10],
  ['swim_100m', 11],
  ['swim_400m', 12],
  ['swim_100m_backstroke', 11],
  ['swim_100m_breaststroke', 11],
  ['swim_100m_butterfly', 11],
] as const

export const EXTENDED_WITHHELD: WithheldReference[] = [
  ...BORN_TESTS.map(born),
  agostinho('male', 14, 17),
  agostinho('female', 14, 17),
  agostinho('female', 18, 20),
]
