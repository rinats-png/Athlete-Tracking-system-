import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { REFERENCES } from '../src/data/references'
import { directionOf } from '../src/data/metricDirection'
import { getTest } from '../src/data/testCatalog'
import { buildDiagnosticProfile } from '../src/domain/diagnosticProfile'
import { selectReferences, subjectOf } from '../src/domain/referenceSelection'
import { referencesForTest } from '../src/domain/testModel'
import type { StoredResult } from '../src/lib/store/localStore'

/** Prüffälle zur Integration der wissenschaftlichen Masterdatei 2.2 (docs/forschung/INTEGRATION-22.md). Nur Node. */

const person = { disciplineIds: [] as string[] }

test('C15: «Divers» ist eine Angabe, kein fehlendes Geschlecht', () => {
  const values = { gripKg: 45 }
  const gap = (sex: 'other' | null) => selectReferences('grip_strength', values, { ...person, sex, ageYears: 30 }).gap
  expect(gap(null)).toBe('no_sex')
  expect(gap('other')).toBe('sex_other')
})

test('Fehlendes Alter zählt im Startvorschlag keine altersgebundene Referenz', () => {
  // Ein Test, dessen Referenzen für Männer alle eine Altersgrenze tragen.
  const slug = 'grip_strength'
  const male = referencesForTest(getTest(slug)!).filter((e) => e.sex !== 'female')
  expect(male.length).toBeGreaterThan(0)
  expect(male.every((e) => e.ageMin > 0 || e.ageMax < 120)).toBe(true)
  const reasons = (birthDate: string | null) =>
    buildDiagnosticProfile({ disciplineId: 'judo', sex: 'male', birthDate, results: [] }).ranked.find((t) => t.slug === slug)?.reasons ?? []
  expect(reasons('1996-01-01')).toContain('reference')
  expect(reasons(null)).not.toContain('reference')
})

// --- Schon behoben: gegen Rückfall gesichert ----------------------------------

test('C01: ohne Alter kein Ersatzalter', () => {
  for (const sex of ['male', 'female'] as const) {
    const s = selectReferences('grip_strength', { gripKg: 45 }, { ...person, sex, ageYears: null })
    expect(s.all).toEqual([])
    expect(s.gap).toBe('no_age')
  }
})

test('C02/C03: verglichen wird mit dem Alter am Messtag', () => {
  const result = { testSlug: 'grip_strength', performedAt: '2020-03-01T12:00:00.000Z', values: {}, metrics: {} } as unknown as StoredResult
  expect(subjectOf(result, { sex: 'male', birthDate: '1990-03-02', disciplineIds: [] }).ageYears).toBe(29)
})

test('C04: mehr Würfe sind besser, der Index kleiner', () => {
  for (const slug of ['special_judo_fitness_test', 'special_wrestling_fitness_test']) {
    expect(directionOf(slug, 'totalThrows')).toBe('higher_is_better')
  }
  expect(directionOf('special_judo_fitness_test', 'sjft_index')).toBe('lower_is_better')
  expect(directionOf('special_wrestling_fitness_test', 'swft_index')).toBe('lower_is_better')
})

test('C11: die Puppenstudie vergleicht kein Partnerprotokoll (SWFT)', () => {
  expect(REFERENCES.filter((e) => e.testSlug === 'special_wrestling_fitness_test')).toEqual([])
})

test('C07/RW: VO2max-Vergleich nur bei genanntem Messverfahren, nie für Feldschätzungen', () => {
  for (const e of REFERENCES.filter((e) => e.metricKey === 'vo2max_ml_kg_min')) {
    expect(e.requires?.methods?.length ?? 0).toBeGreaterThan(0)
  }
})

test('P1-01: die Blöcke jedes Plans decken die Wochen lückenlos ab', () => {
  // Zwei Kampfsportpläne nennen nur Anfang und Ende ([5, 7]); angezeigt wird genau diese Spanne.
  const index = JSON.parse(readFileSync('src/data/library/programIndex.json', 'utf8')) as { plans: Record<string, { blocks?: { weeks: number[] }[] }> }
  expect(Object.keys(index.plans).length).toBeGreaterThan(0)
  for (const plan of Object.values(index.plans)) {
    let next = 1
    for (const block of plan.blocks ?? []) {
      expect(block.weeks[0]).toBe(next)
      next = block.weeks[block.weeks.length - 1] + 1
    }
  }
})
