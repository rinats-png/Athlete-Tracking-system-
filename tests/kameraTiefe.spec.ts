import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { IPF_SQUAT_DEPTH } from '../src/data/cameraExercises'
import { techniqueSpec } from '../src/domain/feedback/catalog'

/**
 * Kniebeugentiefe der Kamera: eine Näherung über Gelenkpunkte, kein
 * Regelurteil. Darum kein «Wettkampf» und kein «IPF» in dem, was man sieht
 * oder hört — die Ansage trägt keine Kennzeichnung und muss selbst neutral sein.
 */

const LOCALES = ['de', 'en', 'es', 'fr', 'nl', 'sv', 'da', 'nb']
const VERBOTEN = /IPF|wettkampf|competi|compéti|wedstrijd|tävling|konkurr/i

for (const locale of LOCALES) {
  test(`Tiefenkriterium ohne Wettkampf-Etikett, mit Hinweis (${locale})`, () => {
    const camera = JSON.parse(readFileSync(new URL(`../src/i18n/${locale}.extra.json`, import.meta.url), 'utf8')).workout.camera
    expect(camera.criterion.ipf_squat_depth).not.toMatch(VERBOTEN)
    expect(camera.say.criterion.ipf_squat_depth).not.toMatch(VERBOTEN)
    expect(camera.say.criterion.ipf_squat_depth).toContain('{{count}}')
    expect(camera.criterionNote).toMatch(/^(KYDON-|KYDON |Regla de KYDON|Règle KYDON)/)
  })
}

test('Datensatz und Begründung nennen die Näherung als von KYDON', () => {
  expect(techniqueSpec(IPF_SQUAT_DEPTH).why).not.toContain('die Grenze stammt aus der Quelle')
  expect(techniqueSpec(IPF_SQUAT_DEPTH).why).toContain('Näherung über Gelenkpunkte von KYDON')
  expect(IPF_SQUAT_DEPTH.limitations.join(' ')).not.toContain('das PDF selbst ist nicht gelesen')
  expect(IPF_SQUAT_DEPTH.review.state).toBe('unreviewed')
})
