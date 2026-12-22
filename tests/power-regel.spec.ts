import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { blocksFor } from '../src/domain/trainingPlan'

/** «repetitions ⋅ sets ≤24»: die 24 ist eine Grenze über alle Sätze, nicht je Satz. */
const ueberAlle = { de: 'über alle Sätze', en: 'across all sets', da: 'i alle sæt', es: 'entre todas las series', fr: 'toutes séries confondues', nb: 'i alle sett', nl: 'over alle sets', sv: 'över alla set' }

test('Power 30–70 %: 24 Wiederholungen über alle Sätze, in allen Sprachen', () => {
  const rule = TRAINING_RULES.find((r) => r.id === 'power_30_70')!
  expect(rule.prescription.repsPerSet).toBeUndefined()
  expect(rule.prescription.totalReps).toEqual([1, 24])
  expect(rule.version).not.toBe('1.0.0')
  expect(blocksFor(rule)[0]).toMatchObject({ maxRepsPerSet: 24 })
  for (const [lang, words] of Object.entries(ueberAlle)) {
    const d = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8'))
    expect(d.plan.block.strengthMax, lang).toContain(words)
    expect(JSON.stringify(d.plan).match(/"power_30_70":\{[^}]*\}/)?.[0], lang).toContain(words)
  }
})
