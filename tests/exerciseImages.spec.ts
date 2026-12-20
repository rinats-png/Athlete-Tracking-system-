import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { CUTOUT_SMALL_KEYS, CUTOUT_VERSION, CUTOUT_WIDTHS, EXERCISE_CUTOUT_KEYS, SMALL_WIDTHS, EXERCISE_IMAGE_KEYS, cutoutUrlIn, exerciseCutoutUrl, exerciseImageKey, exerciseImageUrl, exerciseThumbUrl, pictureProps, NEUTRAL_IMAGE } from '../src/data/exerciseImages'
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
  for (const f of files) {
    const small = /-k-\d+\.webp$/.test(f)
    const key = f.replace(/-(k-)?\d+\.webp$/, '')
    expect(EXERCISE_CUTOUT_KEYS.has(key), `${f} fehlt in EXERCISE_CUTOUT_KEYS`).toBe(true)
    if (small) expect(CUTOUT_SMALL_KEYS.has(key), `${f} fehlt in CUTOUT_SMALL_KEYS`).toBe(true)
    // R9: jede ausgelieferte Datei ist ein WebP mit Alphakanal (transparenter Grund).
    const buf = readFileSync(new URL(f, dir))
    expect(buf.subarray(0, 4).toString() + buf.subarray(8, 12).toString()).toBe('RIFFWEBP')
    expect(buf.subarray(12, 16).toString(), `${f}: kein erweitertes WebP`).toBe('VP8X')
    expect(buf[20] & 0x10, `${f} ohne Alphakanal`).toBe(0x10)
  }
})

/* R9: enger Ausschnitt für 40 px (Klimmzug), sonst die ganze Reihe; Versionskennung für den Cache. */
test('Bildattribute: kleiner Ausschnitt nur am 40-px-Platz, Adressen mit Version', () => {
  for (const k of CUTOUT_SMALL_KEYS) {
    expect(EXERCISE_CUTOUT_KEYS.has(k)).toBe(true)
    for (const w of SMALL_WIDTHS) expect(existsSync(new URL(`../public/uebungen/${k}-k-${w}.webp`, import.meta.url)), `${k}-k-${w}.webp fehlt`).toBe(true)
  }
  const url = exerciseCutoutUrl('pull_up')!
  expect(url).toBe(`/uebungen/pull_up-184.webp?v=${CUTOUT_VERSION}`)
  const klein = pictureProps(url, 40)
  expect(klein.src).toBe(`/uebungen/pull_up-k-80.webp?v=${CUTOUT_VERSION}`)
  expect(klein.srcSet).toBe(SMALL_WIDTHS.map((w) => `/uebungen/pull_up-k-${w}.webp?v=${CUTOUT_VERSION} ${w}w`).join(', '))
  expect(pictureProps(url, 64).srcSet).toContain(`/uebungen/pull_up-128.webp?v=${CUTOUT_VERSION} 128w`)
  // Kniebeuge hat keinen engen Ausschnitt: auch bei 40 px die ganze Reihe.
  expect(pictureProps(exerciseCutoutUrl('back_squat')!, 40).srcSet).toContain('back_squat-80.webp')
})

test('Bildattribute: nur freigestellte Bilder bekommen Breitenreihe und data-cutout', () => {
  expect(exerciseCutoutUrl('nicht_vorhanden')).toBeNull()
  expect(pictureProps('/testbilder/U_back_squat.jpg', 92)).toEqual({ src: '/testbilder/U_back_squat.jpg' })
  const p = pictureProps('/uebungen/back_squat-184.webp', 92)
  expect(p['data-cutout']).toBe('')
  expect(p.sizes).toBe('92px')
  expect(p.srcSet).toBe(CUTOUT_WIDTHS.map((w) => `/uebungen/back_squat-${w}.webp?v=${CUTOUT_VERSION} ${w}w`).join(', '))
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
  expect(url).toBe(`/uebungen/${id}-184.webp?v=${CUTOUT_VERSION}`)
  for (const px of [40, 64, 92]) {
    const p = pictureProps(url!, px)
    expect(p['data-cutout']).toBe('')
    expect(p.sizes).toBe(`${px}px`)
    for (const entry of p.srcSet!.split(', ')) {
      const file = entry.split(' ')[0].replace('/uebungen/', '').split('?')[0]
      const buf = readFileSync(new URL(`fixtures/uebungen/${file}`, import.meta.url))
      // WebP mit Alphakanal: RIFF…WEBP, erweitertes Format VP8X mit gesetztem Alpha-Bit.
      expect(buf.subarray(0, 4).toString()).toBe('RIFF')
      expect(buf.subarray(12, 16).toString()).toBe('VP8X')
      expect(buf[20] & 0x10, `${file} ohne Alphakanal`).toBe(0x10)
    }
  }
  // Dieselbe Übung unter ihrem alten Schlüssel und ihrer ID → dieselbe Datei.
  expect(cutoutUrlIn(new Set(['romanian_deadlift']), 'EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN')).toBe(`/uebungen/romanian_deadlift-184.webp?v=${CUTOUT_VERSION}`)
})

test('R9 Übersichten: nur Freisteller oder neutrales Ersatzbild, Klimmzug nie mit Chin-up vermischt', async () => {
  const { testThumbImage, testExerciseKey } = await import('../src/data/testImages')
  const v = await import('../src/data/visuals')
  const { NEUTRAL_IMAGE, isCutoutUrl } = await import('../src/data/exerciseImages')
  const ok = (src: string | null) => src === NEUTRAL_IMAGE || isCutoutUrl(src)
  // Woche «Klimmzüge maximal»: das Klimmzug-Foto (Obergriff).
  expect(testThumbImage('pull_up_max_reps')).toContain('/uebungen/pull_up-')
  // Untergriff und Judogi-Varianten bekommen NIE das Klimmzug-Foto.
  for (const slug of ['chin_up_max_reps', 'judogi_chin_up_reps', 'judogi_chin_up_hold', 'weighted_pull_up_1rm']) {
    expect(testThumbImage(slug), slug).toBe(NEUTRAL_IMAGE)
  }
  // Trap-Bar-Kreuzheben (AFT) ist nicht das klassische Kreuzheben.
  expect(testThumbImage('deadlift_3rm_aft')).toBe(NEUTRAL_IMAGE)
  // Jede Test-Zuordnung zeigt auf einen vorhandenen Freisteller.
  for (const slug of ['pull_up_max_reps', 'plank_hold', 'side_plank_endurance', 'wall_balls_75', 'burpee_test_3min', 'shuttle_5_10_5']) {
    expect(testExerciseKey(slug), slug).toBeTruthy()
    expect(isCutoutUrl(testThumbImage(slug)), slug).toBe(true)
  }
  // Keine Übersichtsquelle liefert noch ein Bild der alten Partikel-Bildwelt.
  const all = [
    ...Object.values(v.HUB_IMAGES), ...Object.values(v.AREA_IMAGES), ...Object.values(v.DIAG_AREA_IMAGES),
    ...['MAX_STRENGTH', 'POWER', 'VO2MAX', 'MOBILITY', 'RELATIVE_STRENGTH', 'unbekannt'].map(v.intentImage),
    ...['HYROX', 'RUN_5K', 'POWERLIFTING', null].map(v.goalImage),
    v.exerciseThumbImage('EX_MOB_106_AKTIVE_BEINSCHWINGEN'), v.exerciseStageImage(null),
    v.sessionImage({ primaryIntent: 'AEROBIC_BASE', blocks: [] }),
  ]
  for (const src of all) {
    expect(src, String(src)).not.toMatch(/testbilder/)
    expect(ok(src), String(src)).toBe(true)
  }
  expect(v.clockImage('boxing')).toBeNull()
  expect(v.RUN_IMAGE).toBeNull()
  expect(existsSync(new URL('../public/bilder/kydon-neutral.svg', import.meta.url))).toBe(true)
  // Kleine Plätze: transparente Wellen-Fassung auf der Kachelfläche; große bleiben beim Graphitbild.
  const { pictureProps } = await import('../src/data/exerciseImages')
  expect(pictureProps(NEUTRAL_IMAGE, 48)).toEqual({ src: '/bilder/kydon-neutral-klein.svg', 'data-neutral': '' })
  expect(pictureProps(NEUTRAL_IMAGE, 220)).toEqual({ src: NEUTRAL_IMAGE })
  expect(existsSync(new URL('../public/bilder/kydon-neutral-klein.svg', import.meta.url))).toBe(true)
})

/** R10.5: alle 128 Datenbankübungen einzeln geprüft. Drei Motive sind
 *  fachlich zurückgestellt (design/redesign/r10/kostenprotokoll.md) und
 *  zeigen bewusst das neutrale Ersatzbild statt eines irreführenden Fotos. */
const R10_ZURUECKGESTELLT = ['EX_STR_BAR_013_PENDLAY_RUDERN', 'EX_CORE_112_COPENHAGEN_ADDUKTION', 'EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE']

test('R10.5 Bildzuordnung: 125 Freisteller mit allen Dateien, 3 zurückgestellt neutral', () => {
  expect(REGISTRY.length).toBe(128)
  const ohne: string[] = []
  for (const id of REGISTRY) {
    const url = exerciseCutoutUrl(id)
    if (!url) { ohne.push(id); continue }
    const key = /\/uebungen\/(.+?)-\d+\.webp/.exec(url)?.[1]
    expect(key, id).toBeTruthy()
    for (const w of CUTOUT_WIDTHS) expect(existsSync(new URL(`../public/uebungen/${key}-${w}.webp`, import.meta.url)), `${id} ${w}`).toBe(true)
    expect(exerciseThumbUrl(id), id).toBe(url)
  }
  expect(ohne.sort()).toEqual([...R10_ZURUECKGESTELLT].sort())
  for (const id of R10_ZURUECKGESTELLT) {
    expect(EXERCISE_CUTOUT_KEYS.has(id)).toBe(false)
    expect(exerciseThumbUrl(id)).toBe(NEUTRAL_IMAGE)
  }
})
