import { BASIS_REFERENCES } from './referencesBase.ts'
import { ruleIdOf, type ArchivedReference, type ReferenceEntry } from './referenceModel.ts'

const GRIFFKRAFT_VON = '2026-12-22T07:00'
const GRIFFKRAFT_BIS = '2026-12-22T20:00'

/**
 * Griffkraft vor der Bindung an die Körperhaltung. Die Zahlen sind dieselben
 * wie heute; geändert haben sich nur Bedingung, Bindung und Hinweis. Ob das
 * noch stimmt, prüft der Fingerabdruck je Stand (`staende.generated.ts`) bei
 * jedem Bau: ändert sich ein Wert, müssen die alten Fassungen hier ausgeschrieben werden.
 */
function ohneHaltung({ requires: _r, orientationOnly: _o, protocolNote: _n, ...entry }: ReferenceEntry): ArchivedReference {
  return { from: GRIFFKRAFT_VON, until: GRIFFKRAFT_BIS, entry }
}
function mitAltemHinweis(entry: ReferenceEntry): ArchivedReference {
  return {
    from: GRIFFKRAFT_VON,
    until: GRIFFKRAFT_BIS,
    entry: {
      ...entry,
      protocolNote: {
        de: 'Gilt für das Bezugsprotokoll im Messverfahren (sitzend, hydraulisches Dynamometer). Die Anleitung der App misst stehend; Werte sind nur eingeschränkt vergleichbar.',
        en: 'Applies to the reference protocol of the source (seated, hydraulic dynamometer). The app’s instructions measure standing; values are only partly comparable.',
      },
    },
  }
}

/**
 * Frühere Fassungen von Referenzregeln, damit eine gespeicherte Einordnung mit
 * dem Stand nachrechenbar bleibt, nach dem sie entstanden ist.
 *
 * WANN HIER ETWAS DAZUKOMMT: sobald sich an einer Regel etwas ändert, das am
 * Ergebnis steht (Werte, Grenzen, Gruppe, Bindung), oder sie wegfällt. Dann
 *   1. die bisherige Fassung unverändert hierher, `until` = neuer Stand,
 *   2. `REFERENCE_VERSION` hochsetzen,
 *   3. `npm run check:refbase -- --stand` hält den neuen Stand fest.
 * `npm run check:refbase` bricht ab, wenn einer der Schritte fehlt.
 *
 * NICHT HIERHER gehören Werte, deren Nutzung nicht erlaubt ist. Die 31
 * zurückgezogenen Altvergleiche (`referencesWithdrawn.ts`) stehen deshalb
 * bewusst ohne Zahlen da und sind nicht nachrechenbar.
 */
export const ARCHIVED_REFERENCES: ArchivedReference[] = [
  ...BASIS_REFERENCES.filter((e) => e.id!.startsWith('grip-dodds-')).map(ohneHaltung),
  ...BASIS_REFERENCES.filter((e) => e.id!.startsWith('grip-intl-')).map(mitAltemHinweis),
  // SJFT, Senioren: galt bis dahin schon ab 21; die Quelle zählt 21-Jährige zu den Junioren (EINBAU.md).
  { from: '2026-12-22T07:00', until: '2026-12-22T14:00', entry: {"id":"sjft-meta-sjft_index-male-senior","testSlug":"special_judo_fitness_test","metricKey":"sjft_index","cohort":"athlete","cohortLabel":{"de":"Judo, männliche Senioren — Metaanalyse, Index","en":"Judo, male seniors — meta-analysis, index"},"categories":["R4"],"disciplineIds":["judo"],"sex":"male","ageMin":21,"ageMax":120,"method":"bands","bands":[{"upTo":10.47,"label":{"de":"Excellent","en":"Excellent"}},{"upTo":11.68,"label":{"de":"Good","en":"Good"}},{"upTo":14.22,"label":{"de":"Regular","en":"Regular"}},{"upTo":15.43,"label":{"de":"Poor","en":"Poor"}},{"upTo":null,"label":{"de":"Very poor","en":"Very poor"}}],"bandRounding":0.01,"direction":"lower_is_better","source":{"study":"Sterkowicz-Przybycień, Fukuda, Franchini: Meta-Analysis Normative Values SJFT, Sports 7(8):194 (2019), https://doi.org/10.3390/sports7080194, CC BY 4.0","n":515,"license":"cc_by"},"quality":"A"} },
  { from: '2026-12-22T07:00', until: '2026-12-22T14:00', entry: {"id":"sjft-meta-totalThrows-male-senior","testSlug":"special_judo_fitness_test","metricKey":"totalThrows","cohort":"athlete","cohortLabel":{"de":"Judo, männliche Senioren — Metaanalyse, Würfe","en":"Judo, male seniors — meta-analysis, throws"},"categories":["R4"],"disciplineIds":["judo"],"sex":"male","ageMin":21,"ageMax":120,"method":"bands","bands":[{"upTo":21,"label":{"de":"Very poor","en":"Very poor"}},{"upTo":23,"label":{"de":"Poor","en":"Poor"}},{"upTo":27,"label":{"de":"Regular","en":"Regular"}},{"upTo":29,"label":{"de":"Good","en":"Good"}},{"upTo":null,"label":{"de":"Excellent","en":"Excellent"}}],"bandRounding":1,"direction":"higher_is_better","source":{"study":"Sterkowicz-Przybycień, Fukuda, Franchini: Meta-Analysis Normative Values SJFT, Sports 7(8):194 (2019), https://doi.org/10.3390/sports7080194, CC BY 4.0","n":515,"license":"cc_by"},"quality":"A"} },
  // SJFT, beide Altersgruppen: Entscheid des Betreibers, Junioren bis einschliesslich 21 und Senioren darüber, wie die Quelle (EINBAU.md).
  { from: '2026-12-22T07:00', until: '2026-12-22T19:00', entry: {"id":"sjft-meta-sjft_index-male-junior","testSlug":"special_judo_fitness_test","metricKey":"sjft_index","cohort":"athlete","cohortLabel":{"de":"Judo, männliche Junioren (U21) — Metaanalyse, Index","en":"Judo, male juniors (U21) — meta-analysis, index"},"categories":["R4"],"disciplineIds":["judo"],"sex":"male","ageMin":18,"ageMax":20,"method":"bands","bands":[{"upTo":11.04,"label":{"de":"Excellent","en":"Excellent"}},{"upTo":12.23,"label":{"de":"Good","en":"Good"}},{"upTo":14.73,"label":{"de":"Regular","en":"Regular"}},{"upTo":15.92,"label":{"de":"Poor","en":"Poor"}},{"upTo":null,"label":{"de":"Very poor","en":"Very poor"}}],"bandRounding":0.01,"direction":"lower_is_better","source":{"study":"Sterkowicz-Przybycień, Fukuda, Franchini: Meta-Analysis Normative Values SJFT, Sports 7(8):194 (2019), https://doi.org/10.3390/sports7080194, CC BY 4.0","n":209,"license":"cc_by"},"quality":"A"} as ReferenceEntry },
  { from: '2026-12-22T14:00', until: '2026-12-22T19:00', entry: {"id":"sjft-meta-sjft_index-male-senior","testSlug":"special_judo_fitness_test","metricKey":"sjft_index","cohort":"athlete","cohortLabel":{"de":"Judo, männliche Senioren — Metaanalyse, Index","en":"Judo, male seniors — meta-analysis, index"},"categories":["R4"],"disciplineIds":["judo"],"sex":"male","ageMin":22,"ageMax":120,"method":"bands","bands":[{"upTo":10.47,"label":{"de":"Excellent","en":"Excellent"}},{"upTo":11.68,"label":{"de":"Good","en":"Good"}},{"upTo":14.22,"label":{"de":"Regular","en":"Regular"}},{"upTo":15.43,"label":{"de":"Poor","en":"Poor"}},{"upTo":null,"label":{"de":"Very poor","en":"Very poor"}}],"bandRounding":0.01,"direction":"lower_is_better","source":{"study":"Sterkowicz-Przybycień, Fukuda, Franchini: Meta-Analysis Normative Values SJFT, Sports 7(8):194 (2019), https://doi.org/10.3390/sports7080194, CC BY 4.0","n":515,"license":"cc_by"},"quality":"A"} as ReferenceEntry },
  { from: '2026-12-22T07:00', until: '2026-12-22T19:00', entry: {"id":"sjft-meta-totalThrows-male-junior","testSlug":"special_judo_fitness_test","metricKey":"totalThrows","cohort":"athlete","cohortLabel":{"de":"Judo, männliche Junioren (U21) — Metaanalyse, Würfe","en":"Judo, male juniors (U21) — meta-analysis, throws"},"categories":["R4"],"disciplineIds":["judo"],"sex":"male","ageMin":18,"ageMax":20,"method":"bands","bands":[{"upTo":20,"label":{"de":"Very poor","en":"Very poor"}},{"upTo":22,"label":{"de":"Poor","en":"Poor"}},{"upTo":26,"label":{"de":"Regular","en":"Regular"}},{"upTo":28,"label":{"de":"Good","en":"Good"}},{"upTo":null,"label":{"de":"Excellent","en":"Excellent"}}],"bandRounding":1,"direction":"higher_is_better","source":{"study":"Sterkowicz-Przybycień, Fukuda, Franchini: Meta-Analysis Normative Values SJFT, Sports 7(8):194 (2019), https://doi.org/10.3390/sports7080194, CC BY 4.0","n":209,"license":"cc_by"},"quality":"A"} as ReferenceEntry },
  { from: '2026-12-22T14:00', until: '2026-12-22T19:00', entry: {"id":"sjft-meta-totalThrows-male-senior","testSlug":"special_judo_fitness_test","metricKey":"totalThrows","cohort":"athlete","cohortLabel":{"de":"Judo, männliche Senioren — Metaanalyse, Würfe","en":"Judo, male seniors — meta-analysis, throws"},"categories":["R4"],"disciplineIds":["judo"],"sex":"male","ageMin":22,"ageMax":120,"method":"bands","bands":[{"upTo":21,"label":{"de":"Very poor","en":"Very poor"}},{"upTo":23,"label":{"de":"Poor","en":"Poor"}},{"upTo":27,"label":{"de":"Regular","en":"Regular"}},{"upTo":29,"label":{"de":"Good","en":"Good"}},{"upTo":null,"label":{"de":"Excellent","en":"Excellent"}}],"bandRounding":1,"direction":"higher_is_better","source":{"study":"Sterkowicz-Przybycień, Fukuda, Franchini: Meta-Analysis Normative Values SJFT, Sports 7(8):194 (2019), https://doi.org/10.3390/sports7080194, CC BY 4.0","n":515,"license":"cc_by"},"quality":"A"} as ReferenceEntry },
]

/** Die Fassung einer Regel zum Referenzstand `version`; null, wenn es sie nicht (mehr) mit Werten gibt. */
export function referenceAt(
  ruleId: string,
  version: string,
  active: readonly ReferenceEntry[],
  archive: readonly ArchivedReference[] = ARCHIVED_REFERENCES,
): ReferenceEntry | null {
  const former = archive.find((a) => ruleIdOf(a.entry) === ruleId && a.from <= version && version < a.until)
  return former?.entry ?? active.find((entry) => ruleIdOf(entry) === ruleId) ?? null
}
