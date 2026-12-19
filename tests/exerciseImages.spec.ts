import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { CUTOUT_WIDTHS, EXERCISE_CUTOUT_KEYS, EXERCISE_IMAGE_KEYS, cutoutUrlIn, exerciseCutoutUrl, exerciseImageKey, exerciseImageUrl, exerciseThumbUrl, pictureProps } from '../src/data/exerciseImages'
import { EXERCISES } from '../src/data/exercises'
import { LEGACY_TO_REGISTRY, REGISTRY_TO_LEGACY } from '../src/data/library/legacyExerciseMap'

const REGISTRY = (JSON.parse(readFileSync(new URL('../src/data/library/exerciseRegistry.json', import.meta.url), 'utf8')) as { id: string }[]).map((e) => e.id)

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
  // Erlaubt: alter Schlüssel ODER Datenbank-ID ohne alte Zuordnung. Eine ID MIT
  // Zuordnung wäre dieselbe Übung ein zweites Mal (doppelte Datei).
  const keys = new Set([...EXERCISES.map((e) => e.key), ...REGISTRY.filter((id) => !REGISTRY_TO_LEGACY[id])])
  for (const k of EXERCISE_CUTOUT_KEYS) {
    expect(keys.has(k), `${k} ist kein kanonischer Bildschlüssel`).toBe(true)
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

/* R8: eine Bildauflösung für alle 128 Datenbankübungen und die 72 alten Schlüssel. */
test('jede Datenbankübung hat genau einen kanonischen Bildschlüssel, ohne Doppel', () => {
  expect(REGISTRY.length).toBe(128)
  const seen = new Map<string, string>()
  for (const id of REGISTRY) {
    const key = exerciseImageKey(id)
    expect(seen.has(key), `${id} und ${seen.get(key)} teilten sich ${key}`).toBe(false)
    seen.set(key, id)
    // Mit alter Zuordnung: der alte Schlüssel und seine Sequenz; ohne: die ID selbst.
    if (REGISTRY_TO_LEGACY[id]) {
      expect(key).toBe(REGISTRY_TO_LEGACY[id])
      expect(exerciseImageUrl(id)).toBe(`/testbilder/U_${key}.jpg`)
    } else expect(key).toBe(id)
  }
  // Alte Schlüssel bleiben, wie sie sind (Logs, Import, Suche).
  for (const k of EXERCISE_IMAGE_KEYS) {
    expect(exerciseImageKey(k)).toBe(k)
    expect(exerciseImageUrl(k)).toBe(`/testbilder/U_${k}.jpg`)
  }
  for (const [legacy, id] of Object.entries(LEGACY_TO_REGISTRY)) expect(exerciseThumbUrl(id)).toBe(exerciseThumbUrl(legacy))
})

test('Datenbank-ID ohne alte Zuordnung (Goblet Squat): Freisteller aus lokaler Testgrafik', () => {
  const id = 'EX_STR_ACC_021_GOBLET_SQUAT'
  expect(REGISTRY_TO_LEGACY[id]).toBeUndefined()
  expect(exerciseImageUrl(id)).toBeNull()
  // tests/fixtures/uebungen: aus tests/fixtures/goblet-testgrafik.png mit
  // design/redesign/r7/freisteller.py erzeugt — dieselbe Kette wie für echte Fotos.
  const url = cutoutUrlIn(new Set([id]), id)
  expect(url).toBe(`/uebungen/${id}-184.webp`)
  for (const px of [40, 64, 92]) {
    const p = pictureProps(url!, px)
    expect(p['data-cutout']).toBe('')
    expect(p.sizes).toBe(`${px}px`)
    for (const entry of p.srcSet!.split(', ')) {
      const file = entry.split(' ')[0].replace('/uebungen/', '')
      const buf = readFileSync(new URL(`fixtures/uebungen/${file}`, import.meta.url))
      // WebP mit Alphakanal: RIFF…WEBP, erweitertes Format VP8X mit gesetztem Alpha-Bit.
      expect(buf.subarray(0, 4).toString()).toBe('RIFF')
      expect(buf.subarray(12, 16).toString()).toBe('VP8X')
      expect(buf[20] & 0x10, `${file} ohne Alphakanal`).toBe(0x10)
    }
  }
  // Dieselbe Übung unter ihrem alten Schlüssel und ihrer ID → dieselbe Datei.
  expect(cutoutUrlIn(new Set(['romanian_deadlift']), 'EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN')).toBe('/uebungen/romanian_deadlift-184.webp')
})
