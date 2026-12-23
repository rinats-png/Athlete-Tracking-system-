import { frueherAngebunden } from './referencesBase.ts'
import { ruleIdOf, type ArchivedReference, type ReferenceEntry } from './referenceModel.ts'

const GRIFFKRAFT_VON = '2026-12-22T07:00'
/** Ab hier an die Körperhaltung gebunden. */
const GRIFFKRAFT_HALTUNG = '2026-12-22T20:00'
/** Ab hier nur noch im genannten Lebensjahr (Dodds) und nur sitzend (Tomkinson). */
const GRIFFKRAFT_BIS = '2026-12-22T23:30'

/**
 * Griffkraft, frühere Fassungen. Die Zahlen sind dieselben wie heute; geändert
 * haben sich nur Bedingung, Alter, Bindung und Hinweis. Ob das noch stimmt,
 * prüft der Fingerabdruck je Stand (`staende.generated.ts`) bei jedem Bau:
 * ändert sich ein Wert, müssen die alten Fassungen hier ausgeschrieben werden.
 */
const DODDS_LABEL = { de: 'Bevölkerung Grossbritannien, Stützstelle ±2,5 Jahre', en: 'UK population, reference age ±2.5 years' }
const DODDS_SITZEND = {
  de: 'Die Quelle hat unter 16 Jahren sitzend gemessen und zählt den besten Wert beider Hände; hier steht die rechte Hand.',
  en: 'Below age 16 the source measured seated and counts the best value of both hands; shown here is the right hand.',
}
const DODDS_GEMISCHT = {
  de: 'Die Quelle mischt in diesem Alter sitzend und stehend Gemessenes und verschiedene Geräte. Der Vergleich ist deshalb nur eine Orientierung.',
  en: 'At this age the source mixes seated and standing measurements and different devices. The comparison is therefore for orientation only.',
}

/** Die Stützstelle 20 (galt für 18 und 19 Jahre) ist weggefallen; ihre Zahlen stehen nur noch hier. */
const DODDS_20: ReferenceEntry[] = ([['female', [21, 24, 28, 32, 36], 463], ['male', [30, 35, 40, 46, 52], 354]] as const).map(([sex, values, n]) => ({
  id: `grip-dodds-${sex}-20`,
  testSlug: 'grip_strength',
  metricKey: 'gripKg',
  cohort: 'population',
  cohortLabel: DODDS_LABEL,
  categories: ['R3'],
  sex,
  ageMin: 18,
  ageMax: 19,
  ageAnchor: 20,
  method: 'percentiles',
  values: [...values],
  percentileAnchors: [10, 25, 50, 75, 90],
  direction: 'higher_is_better',
  source: { study: 'Dodds et al., Grip Strength across the Life Course (2014), https://doi.org/10.1371/journal.pone.0113637, CC BY 4.0', n, license: 'cc_by' },
  quality: 'A',
  protocolNote: DODDS_GEMISCHT,
  orientationOnly: true,
}))

/** Bis dahin galt eine Stützstelle ±2,5 Jahre, mit Stufe. */
function mitSpanne({ orientationOnly: _o, ...entry }: ReferenceEntry): ReferenceEntry {
  return { ...entry, cohortLabel: DODDS_LABEL, ageMin: entry.ageAnchor! - 2, ageMax: entry.ageAnchor! + 2, protocolNote: DODDS_SITZEND }
}
function ohneHaltung({ requires: _r, orientationOnly: _o, protocolNote: _n, ...entry }: ReferenceEntry): ArchivedReference {
  return { from: GRIFFKRAFT_VON, until: GRIFFKRAFT_HALTUNG, entry }
}
function tomkinson({ requires: _r, ...entry }: ReferenceEntry): ArchivedReference[] {
  return [
    {
      from: GRIFFKRAFT_VON,
      until: GRIFFKRAFT_HALTUNG,
      entry: {
        ...entry,
        protocolNote: {
          de: 'Gilt für das Bezugsprotokoll im Messverfahren (sitzend, hydraulisches Dynamometer). Die Anleitung der App misst stehend; Werte sind nur eingeschränkt vergleichbar.',
          en: 'Applies to the reference protocol of the source (seated, hydraulic dynamometer). The app’s instructions measure standing; values are only partly comparable.',
        },
      },
    },
    { from: GRIFFKRAFT_HALTUNG, until: GRIFFKRAFT_BIS, entry },
  ]
}
const DODDS_FRUEHER = [...frueherAngebunden(['gb_bevoelkerung']).map(mitSpanne), ...DODDS_20]

/** Regel der Gruppengrössen (`domain/groupSize.ts`): seither ohne Vergleich oder mit eigener Personenzahl. */
const GRUPPENGROESSE = '2026-12-22T23:30'
const NACH_GROESSE: ArchivedReference[] = (
  [
    ['2026-12-22T13:00', frueherAngebunden(['kdk_kniebeuge', 'kdk_bankdruecken', 'kdk_kreuzheben'], 'stufe')],
    ['2026-12-22T15:00', frueherAngebunden(['vo2_fahrrad'])],
    [
      '2026-12-22T16:00',
      frueherAngebunden(
        ['fussball_top', 'fussball_elite', 'fussball_national', 'fussball_regional', 'fussball_frauen', 'basketball_maenner', 'basketball_frauen', 'handball_maenner'].map((g) => `yyir1_${g}`),
        'mittelwert',
      ),
    ],
    ['2026-12-22T17:00', frueherAngebunden(['cmj_optisch']).filter((e) => ['male-13', 'female-12'].some((x) => e.id!.endsWith(x)))],
    ['2026-12-22T18:00', frueherAngebunden(['sprung_momo'])],
    ['2026-12-22T19:00', frueherAngebunden(['judo_meta_maenner'])],
  ] as const
).flatMap(([from, entries]) => entries.map((entry) => ({ from, until: GRUPPENGROESSE, entry })))

/** Cooper, Finnland: Der Hinweis nannte den Ausschluss ab BMI 35 nicht. */
const COOPER_BMI: ArchivedReference[] = frueherAngebunden(['cooper_finnland']).map((entry) => ({
  from: '2026-12-23T15:30',
  until: '2026-12-23T16:30',
  entry: {
    ...entry,
    protocolNote: {
      de: entry.protocolNote!.de.replace(' oder einen BMI ab 35 hatte', ''),
      en: entry.protocolNote!.en.replace(' or with a BMI of 35 or more', ''),
    },
  },
}))

/** Seither ohne Fremdvergleich, weil der Ablauf der Quelle abweicht (`BINDUNG`: 'gesperrt'). */
const ABLAUF: ArchivedReference[] = [
  ...frueherAngebunden(['plank_kanada', 'bank10rm_studenten'], 'orientierung'),
  ...frueherAngebunden(['sprung105_freizeit', 'carry_feuerwehr'], 'mittelwert'),
].map((entry) => ({ from: '2026-12-22T23:30', until: '2026-12-23T07:45', entry }))

/** Klimmzug (Aandstad 2021): bis dahin nannte der Name die Auswahl vor dem Test nicht. Die Werte sind dieselben. */
const KLIMMZUG_NAME: ArchivedReference[] = frueherAngebunden(['klimmzug_norwegen']).map((entry) => ({
  from: '2026-12-22T23:30',
  until: '2026-12-23T15:30',
  entry: { ...entry, cohortLabel: { de: 'Musterung in Norwegen, 17 bis 21 Jahre', en: 'Conscription testing in Norway, 17 to 21 years' } },
}))

/** Seither nur mit bestätigter Halle (`lineRule` 3) oder ganz ohne Vergleich, weil die Quelle anders zählt. */
const BEDINGUNG: ArchivedReference[] = [
  ...frueherAngebunden(['shuttle55_quebec'], 'mittelwert').map((entry) => ({ ...entry, requires: { ...entry.requires, values: { lineRule: 1 } } })),
  ...frueherAngebunden(['bjj_judogi'], 'mittelwert'),
].map((entry) => ({ from: '2026-12-22T23:30', until: '2026-12-23T13:30', entry }))

/** Griffkraft mit 5 Jahren: seither nur der Median. Wingate: Der Hinweis nannte einen fliegenden Start, den die App nicht vorgibt. */
const HINWEISE: ArchivedReference[] = [
  // Mit 5 Jahren zählt die Quelle bis zu zwei Messungen je Kind; sicher ist die Hälfte (`referencesBase.ts`).
  ...frueherAngebunden(['gb_bevoelkerung']).filter((entry) => entry.ageMin === 5).map((entry) => ({ ...entry, persons: Math.floor(entry.source.n! / 2) })),
  ...frueherAngebunden(['wingate_fussball_jung', 'wingate_fussball_erw']).map((entry) => ({
    ...entry,
    protocolNote: {
      de: entry.protocolNote!.de.replace('legt den Start nicht fest', 'startet fliegend'),
      en: entry.protocolNote!.en.replace('does not specify the start', 'uses a flying start'),
    },
  })),
].map((entry) => ({ from: '2026-12-22T23:30', until: '2026-12-23T16:00', entry }))

/** Squat Jump: bis T16:30 ab 16 Jahren und ohne den Vermerk, dass die Spanne für alle Sportarten gilt. */
function squatJumpVorher(entry: ReferenceEntry): ReferenceEntry {
  return {
    ...entry,
    ageMin: 16,
    cohortLabel: { de: entry.cohortLabel.de.replace(' (Alter: Spanne aller Sportarten)', ''), en: entry.cohortLabel.en.replace(' (age: range across all sports)', '') },
    protocolNote: {
      de: entry.protocolNote!.de.replace('Kleine Gruppe. Das Alter (16 bis 34 Jahre) nennt die Quelle nur für alle Sportarten zusammen, verglichen wird ab 18;', 'Kleine Gruppe, Alter nur als Spanne von 16 bis 34 Jahren;'),
      en: entry.protocolNote!.en.replace('the source gives the age (16 to 34 years) only for all sports together, compared from 18;', 'age given only as a range of 16 to 34 years;'),
    },
  }
}

/** Seither ohne Fremdvergleich, weil die Quelle eine Altersgrenze nicht nennt (`alterAngenommen`). */
const ALTER_OFFEN: ArchivedReference[] = [
  ...frueherAngebunden(['wingate_fussball_erw']).map((entry) => ({ from: '2026-12-23T16:00', entry })),
  ...frueherAngebunden(['lauf24_singapur', 'sprung105_drei_durchgaenge']).map((entry) => ({ from: '2026-12-23T15:30', entry })),
  ...[
    ...frueherAngebunden(['fv_ergometer_marathon', 'fv_ergometer_fussball', 'laktat_dmax_kader', 'laktat4_fussball', 'klimmzug1rm_polizei', 'bronco_super_rugby']),
    ...frueherAngebunden(['sj2_fussball', 'sj2_handball'], 'mittelwert').map(squatJumpVorher),
    ...frueherAngebunden(['rudern_regatta'], 'mittelwert').filter((entry) => entry.ageMin === 19),
  ].map((entry) => ({ from: '2026-12-22T23:30', entry })),
].map((x) => ({ ...x, until: '2026-12-23T16:30' }))

/** Der Name nannte bis T18:00 die Spanne statt des Mittels, der Hinweis nicht, wie wenige an den Rändern lagen. */
function volleyballVorher(entry: ReferenceEntry): ReferenceEntry {
  return {
    ...entry,
    cohortLabel: { de: 'Volleyballerinnen eines Vereins, 12 bis 20 Jahre', en: 'Female volleyball players of one club, 12 to 20 years' },
    protocolNote: {
      de: entry.protocolNote!.de.replace('Die Spielerinnen waren 12 bis 20 Jahre alt, im Mittel 15. Nur einzelne waren unter 13 oder volljährig.', 'Im Mittel waren die Spielerinnen 15 Jahre alt.'),
      en: entry.protocolNote!.en.replace('The players were 12 to 20 years old, 15 on average. Only a few were under 13 or adults.', 'The players were 15 years old on average.'),
    },
  }
}

/** 10RM: Der Hinweis nannte bis T18:00 die Kniebeuge nicht und sprach von «frischer», was mit ihr nie zutrifft. */
function zehnRmVorher(entry: ReferenceEntry, uebung: { de: string; en: string }): ReferenceEntry {
  return {
    ...entry,
    protocolNote: {
      de: entry.protocolNote!.de.replace('Reihenfolge, ohne Kniebeuge; die App misst zusätzlich eine Kniebeuge und fragt die Reihenfolge nicht ab.', `Reihenfolge; wer nur ${uebung.de} testet, ist frischer.`),
      en: entry.protocolNote!.en.replace('order, without a squat; the app also measures a squat and does not ask about the order.', `order; anyone testing only ${uebung.en} is fresher.`),
    },
  }
}

/** Handball: seither ohne Fremdvergleich, die Quelle nennt keinen Stichtag der Altersklassen. Sonst nur Name und Hinweis. */
const VARIANTEN_PRUEFUNG: ArchivedReference[] = [
  ...frueherAngebunden(['sprung_handball']).map((entry) => ({ from: '2026-12-22T18:00', entry })),
  ...frueherAngebunden(['vo2_laufband_70']).map((entry) => ({
    from: '2026-12-22T15:00',
    entry: {
      ...entry,
      protocolNote: {
        de: entry.protocolNote!.de.replace(' Wie sich das Alter oberhalb von 70 Jahren verteilt, nennt die Quelle nicht.', ''),
        en: entry.protocolNote!.en.replace(' The source does not state how ages above 70 are distributed.', ''),
      },
    },
  })),
  ...frueherAngebunden(['bank10rm_gefuehrt']).map((entry) => ({ from: '2026-12-23T15:30', entry: zehnRmVorher(entry, { de: 'Bankdrücken', en: 'the bench press' }) })),
  ...frueherAngebunden(['front10rm_gefuehrt']).map((entry) => ({ from: '2026-12-23T15:30', entry: zehnRmVorher(entry, { de: 'diese Übung', en: 'this exercise' }) })),
  ...frueherAngebunden(['shuttle5105_volleyball']).map((entry) => ({ from: '2026-12-23T17:30', entry: volleyballVorher(entry) })),
].map((x) => ({ ...x, until: '2026-12-23T18:00' }))

/** Seither ausdrücklich nur zur Orientierung, weil KYDON den Ablauf oder das Leistungsniveau gesetzt hat; vorher als Abstand zum Mittel. */
const GESETZT: ArchivedReference[] = [
  ...frueherAngebunden(['reichhoehe_norwegen', 'rudern_ungarn', 'bjj_sprung', 'bjj_bank', 'klimmzugband_usa'], 'mittelwert').map((entry) => ({ from: '2026-12-22T23:30', entry })),
  ...frueherAngebunden(['rudern_regatta'], 'mittelwert').filter((entry) => entry.ageMin !== 19).map((entry) => ({ from: '2026-12-22T23:30', entry })),
  ...frueherAngebunden(['shuttle55_quebec'], 'mittelwert').map((entry) => ({ from: '2026-12-23T13:30', entry })),
  ...frueherAngebunden(['shuttle5105_volleyball'], 'mittelwert').map((entry) => ({ from: '2026-12-23T15:30', entry: volleyballVorher(entry) })),
  ...frueherAngebunden(['taaa_taekwondo'], 'mittelwert').map((entry) => ({ from: '2026-12-23T15:30', entry })),
].map((x) => ({ ...x, until: '2026-12-23T17:30' }))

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
  ...NACH_GROESSE,
  ...ABLAUF,
  ...KLIMMZUG_NAME,
  ...BEDINGUNG,
  ...HINWEISE,
  ...ALTER_OFFEN,
  ...COOPER_BMI,
  ...GESETZT, ...VARIANTEN_PRUEFUNG,
  ...DODDS_FRUEHER.map(ohneHaltung),
  ...DODDS_FRUEHER.map((entry): ArchivedReference => ({ from: GRIFFKRAFT_HALTUNG, until: GRIFFKRAFT_BIS, entry })),
  ...frueherAngebunden(['international_bevoelkerung']).flatMap(tomkinson),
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
