import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { directionOf } from '../src/data/metricDirection'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { LIBRARY_PROCEDURES } from '../src/data/testProcedureLibrary'

/**
 * Am Original berichtigte Durchführungsangaben.
 *
 * SJFT: Partner 6 m auseinander (PMC5931161, PMC6723689). SWFT: 20 s Pause
 * (PMC9465761). Anzuggriff: Ellenbogen gebeugt, Kinn über den Händen
 * (Protokoll Franchini, beschrieben in PMC5931161).
 */

const slugTest = (slug: string) => TEST_CATALOG.find((t) => t.slug === slug)!

test('Geschwindigkeit und Technikwert beim Schwimmen: grösser ist besser', () => {
  expect(directionOf('swim_css_test', 'css_speed_m_s')).toBe('higher_is_better')
  expect(directionOf('swim_css_test', 'css_pace_s_100m')).toBe('lower_is_better')
  expect(directionOf('swim_incremental', 'swim_technique_score')).toBe('higher_is_better')
  expect(directionOf('swim_incremental', 'thresholdPaceS100')).toBe('lower_is_better')
})

test('SJFT, SWFT und Anzuggriff beschreiben die belegte Durchführung', () => {
  const sjft = LIBRARY_PROCEDURES.special_judo_fitness_test
  expect(sjft.distanceSpec?.de).toContain('3 m B–A und 3 m B–C')
  expect(sjft.setup?.en).toContain('6 m apart')
  expect(slugTest('special_wrestling_fitness_test').instructions.de).toContain('20 s Pause')
  expect(slugTest('gi_grip_hang').instructions.de).toContain('Ellenbogen gebeugt')
  expect(slugTest('gi_grip_hang').instructions.de).not.toContain('Arme gestreckt')
})

test('die berichtigten Texte sind in allen Sprachen vorhanden', () => {
  const texts = [
    LIBRARY_PROCEDURES.special_judo_fitness_test.setup!.en,
    LIBRARY_PROCEDURES.special_judo_fitness_test.distanceSpec!.en,
    slugTest('special_wrestling_fitness_test').instructions.en,
    slugTest('gi_grip_hang').instructions.en,
    slugTest('gi_grip_hang').summary.en,
  ]
  for (const lang of ['da', 'es', 'fr', 'nb', 'nl', 'sv']) {
    const table = JSON.parse(readFileSync(`src/i18n/content/${lang}.json`, 'utf8')) as Record<string, string>
    for (const en of texts) expect(table[en], `${lang}: ${en.slice(0, 40)}`).toBeTruthy()
  }
})
