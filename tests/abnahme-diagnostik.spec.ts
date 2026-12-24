import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { REFERENCES } from '../src/data/references'
import { kindOfEntry } from '../src/domain/evaluation'
import { groupHeatmap, patternKnown } from '../src/domain/groupHeatmap'
import { requirementGap } from '../src/domain/requirementGap'
import { staerkenProfil } from '../src/domain/staerken'
import { radarProfile } from '../src/lib/scoring'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'
import { VO2_POPULATION, withReference } from './referenceFixture'

/**
 * Fremdprüfung der Offen-Regel (docs/design/FREMDPRUEFUNG-DIAGNOSTIK.md).
 * `test.fail` = heute offener Befund; wird er behoben, die Markierung entfernen.
 */

const asOf = new Date('2026-06-01T12:00:00.000Z')
const cooper = (performedAt: string, vo2 = 41, abortReason = ''): StoredResult =>
  ({
    id: `c-${performedAt}-${vo2}`, testSlug: 'cooper_12min', performedAt, values: { distanceM: 2800 }, metrics: { vo2max_ml_kg_min: vo2 }, score: vo2,
    bodyWeightKg: 78, ageYears: 28, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason, invalidAttempts: [] },
    photo: null, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, createdAt: performedAt,
  }) as StoredResult

const profile = { sex: 'male', birthDate: '1998-01-01', disciplineId: 'run_10k_discipline', additionalDisciplineIds: [] } as unknown as StoredAthlete['profile']

const NORM = { testSlug: 'cooper_12min', metricKey: 'vo2max_ml_kg_min', method: 'percentiles', values: [40, 44, 50, 60], percentileAnchors: [10, 25, 50, 90], disciplineIds: ['run_10k_discipline'], normative: true } as const

function gapAndProfile(results: StoredResult[]) {
  const axes = radarProfile(results, 'population', asOf, 'run_10k_discipline', { sex: 'male', birthDate: '1998-01-01', disciplineIds: ['run_10k_discipline'] })
  return {
    row: requirementGap(axes, 'run_10k_discipline').ranked.find((r) => r.axisId === 'endurance'),
    moeglich: staerkenProfil({ profile, results }, asOf).moeglichkeiten.filter((a) => a.grundlage === 'vergleich'),
  }
}

test('Bestand: ohne geprüfte Norm kann heute keine Achse offen sein', () => {
  // Fällt dieser Fall, gibt es erstmals eine Norm: Bericht B1 neu bewerten.
  expect(REFERENCES.filter((e) => kindOfEntry(e) === 'norm')).toEqual([])
})

test('Grenze: auf der Marke P25 ist wegen der Stichprobenbreite nichts offen', () => {
  withReference({ ...NORM }, () => expect(gapAndProfile([cooper('2026-05-01T10:00:00.000Z', 44)]).row!.open).toBe(false))
})

test('frische Norm im unteren Viertel: Lücke und Stärkenprofil stimmen überein', () => {
  withReference({ ...NORM }, () => {
    const { row, moeglich } = gapAndProfile([cooper('2026-05-01T10:00:00.000Z')])
    expect(row!.open).toBe(true)
    expect(moeglich).toHaveLength(1)
  })
})

test('B4: eine zu alte Messung ist nicht «offen» (staerken.ts lässt sie ruhen)', () => {
  test.fail()
  withReference({ ...NORM }, () => {
    const { row, moeglich } = gapAndProfile([cooper('2025-02-01T10:00:00.000Z')])
    expect(moeglich).toHaveLength(0)
    expect(row!.open).toBe(false)
  })
})

test('Abbruch: aus einem Abbruch entsteht keine offene Achse', () => {
  withReference({ ...NORM }, () => {
    const { row, moeglich } = gapAndProfile([cooper('2026-05-01T10:00:00.000Z', 41, 'Krampf')])
    expect(moeglich).toHaveLength(0)
    expect(row?.open ?? false).toBe(false)
  })
})

test('B3: ohne Norm meldet die Heatmap nicht «kein Muster»', () => {
  test.fail()
  const athletes = Array.from({ length: 4 }, (_, i) => ({ id: `a${i}`, profile: { ...profile, firstName: `A${i}`, lastName: '' }, results: [cooper('2026-05-01T10:00:00.000Z', 30)], archivedAt: null }) as unknown as StoredAthlete)
  const [group] = withReference(VO2_POPULATION, () => groupHeatmap(athletes, asOf))
  expect(group.columns.some((c) => c.covered === 4), 'alle vier eingeordnet, nur ohne Norm').toBe(true)
  expect(patternKnown(group)).toBe(false)
})

const text = (lang: string, key: string): string => {
  const get = (file: string) => key.split('.').reduce<any>((o, p) => o?.[p], JSON.parse(readFileSync(`src/i18n/${file}.json`, 'utf8')))
  return get(`${lang}.extra`) ?? get(lang)
}
const MITTE = /Referenzmitte|reference midpoint|mitad de la referencia|milieu de la référence|midden van de referentie|referensens mitt|referencens midte|referansens midtpunkt/
const GROESSTE = /Größt|Grösst|Largest|Biggest|Best |Mayor|Plus gr|Grootste|Störst|Størst/

for (const lang of ['de', 'en', 'es', 'fr', 'nl', 'sv', 'da', 'nb']) {
  test(`B2 ${lang}: «keine Achse offen» nennt nicht mehr die Referenzmitte`, () => {
    test.fail()
    for (const key of ['performance.cards.gapNone', 'performance.dimensions.open']) expect(text(lang, key), key).not.toMatch(MITTE)
  })
}

test('B6: Wochenrückblick und Coach-Nachweis behaupten keine «grösste» Veränderung über Tests hinweg', () => {
  test.fail()
  for (const key of ['week.win.title', 'week.drop.title', 'coachDash.proof.bestGain']) expect(text('de', key), key).not.toMatch(GROESSTE)
})
