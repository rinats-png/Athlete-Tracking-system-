import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { featuresForRule, fppaErrorText, FEATURE_BY_ID } from '../src/domain/biomech'
import { textKey } from '../src/domain/libraryI18n'

/**
 * Messfehlerangaben (docs/forschung/zweitlesung/reliabilitaet.md, Regel 6):
 * der FPPA-Messfehler gilt nur für die untersuchten Aufgaben, und
 * Bibliothekstests tragen keine Messfehlerzahl ohne Quelle.
 */

test('FPPA: Messfehler von Munro 2012 nur bei einbeiniger Kniebeuge und Landungen', () => {
  for (const rule of ['single_leg_squat', 'drop_jump', 'single_leg_landing']) expect(fppaErrorText(rule), rule).toContain('7,5–8,9°')
  const f = FEATURE_BY_ID.knee_fppa
  for (const rule of ['back_squat', 'front_squat', 'thruster', 'lunge']) {
    expect(featuresForRule(rule).some((x) => x.id === f.id), rule).toBe(true)
    expect(fppaErrorText(rule), rule).toBe('Kein belegter Messfehler für diese Übung.')
  }
  // Jede Übung, die die Kennzahl führt, ist eine ohne belegten Messfehler.
  for (const rule of f.rules) expect(fppaErrorText(rule), rule).not.toMatch(/\d,\d/)
  expect(f.limits).toContain('Kein belegter Messfehler für diese Übung.')
  expect(f.limits).not.toMatch(/7,5|8,9|2,7/)
})

interface LibraryTest {
  test_id: string
  measurement_error_note: string
  typical_error?: { source_ref?: { doi?: string } } | null
}

const read = (path: string) => JSON.parse(readFileSync(new URL(`../src/data/library/${path}`, import.meta.url), 'utf8'))
/** Zahl mit Einheit, «~» oder «±»: so sieht eine Messfehlerangabe aus. */
const ERROR_NUMBER = /[~±≈]|\d\s*(%|kg\b|s\b|cm\b|Wdh|Schläge|reps?\b)/

test('Wächter: keine Messfehlerzahl in der Notiz, Messfehlerwerte nur mit Quelle', () => {
  const tests = (read('programIndex.json') as { tests: LibraryTest[] }).tests
  expect(tests.length).toBeGreaterThan(0)
  for (const t of tests) {
    expect(t.measurement_error_note, t.test_id).not.toMatch(ERROR_NUMBER)
    if (t.typical_error) expect(t.typical_error.source_ref?.doi, t.test_id).toMatch(/^10\./)
  }
  for (const lang of ['en', 'fr', 'es', 'nl', 'da', 'sv', 'nb']) {
    const table = read(`i18n/${lang}/index.json`) as Record<string, string>
    for (const t of tests) {
      const text = table[textKey(t.measurement_error_note)]
      expect(text, `${lang} ${t.test_id}`).toBeTruthy()
      expect(text, `${lang} ${t.test_id}`).not.toMatch(ERROR_NUMBER)
    }
  }
})
