import { existsSync, readdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { CUTOUT_WIDTHS, EXERCISE_CUTOUT_KEYS, EXERCISE_IMAGE_KEYS, exerciseCutoutUrl, exerciseImageUrl, pictureProps } from '../src/data/exerciseImages'
import { EXERCISES } from '../src/data/exercises'

/** Etappe 8b: Übungsbilder — Liste und Dateien im Gleichlauf, ohne Bild wie bisher. */

test('jeder Schlüssel der Liste ist eine Übung und hat seine Datei', () => {
  const keys = new Set(EXERCISES.map((e) => e.key))
  for (const k of EXERCISE_IMAGE_KEYS) {
    expect(keys.has(k), `${k} ist keine Übung`).toBe(true)
    expect(existsSync(new URL(`../public/testbilder/U_${k}.jpg`, import.meta.url)), `U_${k}.jpg fehlt`).toBe(true)
  }
})

test('jede gelieferte Datei U_<key>.jpg steht in der Liste', () => {
  const files = readdirSync(new URL('../public/testbilder/', import.meta.url)).filter((f) => /^U_.+\.jpg$/.test(f))
  for (const f of files) expect(EXERCISE_IMAGE_KEYS.has(f.slice(2, -4)), `${f} fehlt in exerciseImages.ts`).toBe(true)
})

test('ohne Bild: null, keine Anfrage', () => {
  expect(exerciseImageUrl('nicht_vorhanden')).toBeNull()
  expect(exerciseImageUrl('custom')).toBeNull()
})

test('alle 72 Übungen haben ein Bild', () => {
  expect(EXERCISE_IMAGE_KEYS.size).toBe(EXERCISES.filter((e) => e.key !== 'custom').length)
})

/* R7: freigestellte Vorschaubilder — jede Breite liegt vor, keine Datei ohne Listeneintrag. */
test('freigestellt: jeder Schlüssel hat alle Breiten als WebP', () => {
  const keys = new Set(EXERCISES.map((e) => e.key))
  for (const k of EXERCISE_CUTOUT_KEYS) {
    expect(keys.has(k), `${k} ist keine Übung`).toBe(true)
    for (const w of CUTOUT_WIDTHS) expect(existsSync(new URL(`../public/uebungen/${k}-${w}.webp`, import.meta.url)), `${k}-${w}.webp fehlt`).toBe(true)
  }
})

test('freigestellt: jede Datei in public/uebungen steht in der Liste', () => {
  const dir = new URL('../public/uebungen/', import.meta.url)
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.webp')) : []
  for (const f of files) expect(EXERCISE_CUTOUT_KEYS.has(f.replace(/-\d+\.webp$/, '')), `${f} fehlt in EXERCISE_CUTOUT_KEYS`).toBe(true)
})

test('Bildattribute: nur freigestellte Bilder bekommen Breitenreihe und data-cutout', () => {
  expect(exerciseCutoutUrl('nicht_vorhanden')).toBeNull()
  expect(pictureProps('/testbilder/U_back_squat.jpg', 92)).toEqual({ src: '/testbilder/U_back_squat.jpg' })
  const p = pictureProps('/uebungen/back_squat-184.webp', 92)
  expect(p['data-cutout']).toBe('')
  expect(p.sizes).toBe('92px')
  expect(p.srcSet).toBe(CUTOUT_WIDTHS.map((w) => `/uebungen/back_squat-${w}.webp ${w}w`).join(', '))
})
