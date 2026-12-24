import { expect, test } from '@playwright/test'
import { TEST_CATALOG, getTest } from '../src/data/testCatalog'
import { GEAR_FILTERS, matchesQuick, underTenMinutes, type QuickFilter } from '../src/domain/testFilter'

const leer = { sportSlugs: new Set<string>(), doneSlugs: new Set<string>(), dueSlugs: new Set<string>() }
const passt = (slug: string, key: QuickFilter, context = leer) => matchesQuick(getTest(slug)!, key, context)

test('Ohne Geräte: Lauf ja, Langhantel, Partner und Labor nein', () => {
  expect(passt('cooper_12min', 'noGear')).toBe(true)
  expect(passt('back_squat_1rm', 'noGear')).toBe(false)
  expect(passt('special_judo_fitness_test', 'noGear')).toBe(false)
  for (const entry of TEST_CATALOG.filter((t) => t.setting === 'lab')) expect(matchesQuick(entry, 'noGear', leer)).toBe(false)
})

test('Gerätefilter: jeder findet etwas, und zwar das Richtige', () => {
  for (const key of GEAR_FILTERS) expect(TEST_CATALOG.some((t) => matchesQuick(t, key, leer)), key).toBe(true)
  expect(passt('back_squat_1rm', 'weights')).toBe(true)
  expect(passt('row_2000m', 'erg')).toBe(true)
  expect(passt('cooper_12min', 'track')).toBe(true)
  expect(passt('cooper_12min', 'erg')).toBe(false)
  expect(passt('special_judo_fitness_test', 'partner')).toBe(true)
})

test('Unter zehn Minuten nur mit vollständig genannter Zeit', () => {
  expect(underTenMinutes('reaction_simple_tap')).toBe(true)
  // 27 Minuten samt Aufwärmen.
  expect(underTenMinutes('cooper_12min')).toBe(false)
  // Eigene Zeit über die Strecke und Aufwärmen ohne Dauer: unbekannt, also nein.
  expect(underTenMinutes('run_5k')).toBe(false)
  expect(underTenMinutes('countermovement_jump')).toBe(false)
})

test('Sportart, gemacht und fällig kommen aus dem eigenen Bestand', () => {
  const context = { sportSlugs: new Set(['cooper_12min']), doneSlugs: new Set(['sprint_10m']), dueSlugs: new Set<string>() }
  expect(passt('cooper_12min', 'sport', context)).toBe(true)
  expect(passt('sprint_10m', 'done', context)).toBe(true)
  expect(passt('sprint_10m', 'due', context)).toBe(false)
})
