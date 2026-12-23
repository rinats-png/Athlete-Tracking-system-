import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { TEST_BY_SLUG } from '../src/data/testCatalog'
import { FORMULA_REGISTRY } from '../src/domain/formulaRegistry'
import { deriveMetrics } from '../src/lib/metrics/derive'

/** Prüffälle zum Formelregister, Paket 1 (Nr. 1–5, 7–9, 13, 15; Zählung ab 0). */

const ctx = { bodyWeightKg: 80, ageYears: 25, sex: 'male' as const }

test('Nr. 2: Wattschätzung nur, wo der Test sie führt — nicht beim Anlaufsprung', () => {
  const anlauf = deriveMetrics(TEST_BY_SLUG.get('approach_vertical_jump')!, { jumpHeightCm: 60 }, ctx)
  expect(anlauf.peak_power_w).toBeUndefined()
  expect(anlauf.peak_power_w_per_kg).toBeUndefined()
  const cmj = deriveMetrics(TEST_BY_SLUG.get('countermovement_jump')!, { jumpHeightCm: 40 }, ctx)
  expect(cmj.peak_power_w).toBe(3997)
})

/** Registernummern des Pakets. */
const PAKET = ['vo2max_ml_kg_min', 'peak_power_w', 'sjft_index', 'ftp_watt', 'grip_score', 'run_economy_score', 'bike_threshold_score', 'swim_technique_score', 'fuel_carbs_g_per_kg', 'run_vdot']

test('Paket 1: Register und Deutsch gleich, alle Sprachen haben Formel und Einschränkung', () => {
  for (const key of PAKET) {
    const eintrag = FORMULA_REGISTRY.find((f) => f.metricKey === key)!
    for (const lang of ['de', 'en', 'da', 'es', 'fr', 'nb', 'nl', 'sv']) {
      const t = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8')).formulaText[key]
      expect(t?.formula, `${lang} ${key}`).toBeTruthy()
      expect(t?.note, `${lang} ${key}`).toBeTruthy()
      if (lang === 'de') {
        expect(t.formula, key).toBe(eintrag.formula)
        expect(t.note, key).toBe(eintrag.note)
      }
    }
  }
})

test('Paket 1: die belegten Ergänzungen stehen im Register', () => {
  const text = (key: string) => {
    const f = FORMULA_REGISTRY.find((e) => e.metricKey === key)!
    return `${f.formula} ${f.reference ?? ''} ${f.note}`
  }
  expect(text('vo2max_ml_kg_min')).toContain('115 Männern')
  expect(text('peak_power_w')).toContain('keinen Anlauf')
  expect(text('sjft_index')).toContain('Sterkowicz-Przybycień')
  expect(text('ftp_watt')).toContain('5-Minuten')
  expect(text('swim_technique_score')).toContain('Stroke Index')
  expect(text('swim_technique_score')).not.toContain('Wirkungsgrad')
  expect(text('fuel_carbs_g_per_kg')).toContain('1,2–2,0')
  expect(text('run_vdot')).toContain('Drake')
  expect(FORMULA_REGISTRY.map((f) => f.metricKey)).toContain('swft_index')
})
