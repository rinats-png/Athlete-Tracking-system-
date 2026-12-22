import type { WithheldReference } from './referenceModel'

/**
 * SJFT nach Agostinho et al. 2018 (PMC5931161): die Tabellen stehen unter
 * CC BY-NC und damit nicht im Produkt. Geführt wird nur, FÜR WEN es eine
 * Norm gäbe — damit die Auswahl «Lizenz offen» sagt statt «keine Referenz».
 * Männliche Junioren 18–20 fehlen hier, weil für sie die Metaanalyse gilt.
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

export const EXTENDED_WITHHELD: WithheldReference[] = [
  agostinho('male', 14, 17),
  agostinho('female', 14, 17),
  agostinho('female', 18, 20),
  // Männer mit 21: Die Quelle zählt sie zu den Junioren (≤ 21), die Basis zu den Senioren — offen, also kein Vergleich.
  {
    testSlug: 'special_judo_fitness_test',
    metricKeys: ['sjft_index', 'totalThrows'],
    disciplineIds: ['judo'],
    sex: 'male',
    ageMin: 21,
    ageMax: 21,
    reason: 'age',
    basisId: 'sjft-meta-2019',
  },
]
