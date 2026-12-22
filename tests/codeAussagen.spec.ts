import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { BIOMECH_FEATURES } from '../src/domain/biomech/catalog'
import { BIOMECH_SOURCES } from '../src/domain/biomech/sources'

/** Vorschläge 124, 232, 234, 244: keine fremden oder unbelegten Aussagen in Katalog, Code und Kommentaren. */

const lies = (pfad: string) => readFileSync(new URL(`../${pfad}`, import.meta.url), 'utf-8')

test('neben den Merkmalen stehen keine Gradzahlen fremder Posenmodelle', () => {
  const fehler = BIOMECH_FEATURES.flatMap((f) => f.errors)
  expect(fehler.filter((e) => /Washabaugh|3,7°|5,1°/.test(e))).toEqual([])
  expect(fehler).toContain('systematische Abweichung der Gelenkmitten der Posenerkennung; für das Modell der App nicht bekannt — nicht in u enthalten')
  expect(BIOMECH_SOURCES.washabaugh2022.supports).not.toContain('Größenordnung des Messfehlers')
  expect(lies('docs/r12/biomechanik.md')).not.toMatch(/Hüfte 3,7°, Knie 5,1° im Gang|Größenordnung des Messfehlers/)
})

test('keine Leistungsstufen am Kampfindex, kein falscher Verfahrensname, kein zweites Zonensystem', () => {
  expect(lies('src/domain/sportScores.ts')).not.toMatch(/Weltklasse|sehr gut/)
  expect(lies('src/domain/targetValue.ts')).not.toMatch(/Beasley|4·10⁻⁴/)
  expect(lies('src/lib/metrics/endurance.ts')).not.toMatch(/TRAINING_ZONES|trainingZonesFromThresholdHr/)
})
