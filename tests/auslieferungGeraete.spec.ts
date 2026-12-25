import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { beobachte, erwarteSauber, oeffne, swAktiv, waehleVideo } from './auslieferungHelfer'

/**
 * R12.19h: Geräte, Videos, Erkennung und Dateien unter Auslieferungsbedingungen
 * (CSP und Permissions-Policy aus `_headers`, Service Worker aktiv).
 *
 * Künstliche Kamera und künstliches Mikrofon kommen aus der Konfiguration
 * (`--use-fake-device-for-media-stream`); die Berechtigung erteilt der
 * Prüflauf. Ob die App das Gerät bekommt, entscheidet trotzdem die
 * Permissions-Policy der Seite — genau das wird hier geprüft.
 *
 * Prüfvideos: ffmpeg-Testbild ohne Person (auslieferungHelfer.ts). Geprüft
 * wird, dass das Video aufgeht und die Erkennung läuft — nicht, was sie zählt.
 */

const erlaubtFremd = [/^\w+ https:\/\/bsbionvnsvqghaqijmpl\.supabase\.co\//]
const vorschau = process.env.VITE_TRAINING_PLAN === 'preview'
/**
 * Bis zur ersten Erkennung der Kamera. Im Prüfbrowser rechnet die «GPU» in Software
 * (SwiftShader); auf 4 Kernen unter Last dauerte das Anlegen bis zur ersten Erkennung
 * gemessen gut 2,5 min. Kein Maß für das Telefon.
 */
const KAMERA_MS = Number(process.env.KYDON_KAMERA_MS ?? 300_000)

test.use({ permissions: ['camera', 'microphone', 'geolocation'] })

test('Kamerazähler startet: Kamera, WebAssembly und Modell unter der Inhaltsrichtlinie, Erkennung läuft', async ({ page, context }) => {
  // Ohne Vorschau ist der Trainingsbereich (/plan/…) gesperrt; Kamera und Modell prüft dann der Prüfmodus-Fall.
  test.skip(!vorschau, 'Kamerazähler im Training nur im Vorschaubau (VITE_TRAINING_PLAN=preview)')
  test.setTimeout(KAMERA_MS + 60_000)
  const p = await beobachte(context, page)
  const modelle: string[] = []
  page.on('response', (r) => {
    if (/\/models\/|\/mediapipe\//.test(r.url())) modelle.push(`${r.status()} ${new URL(r.url()).pathname}`)
  })
  await oeffne(page, { demo: true })
  await page.goto('/plan/kamera', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('camera-search').fill('Hampel')
  await page.getByTestId('camera-ex-CAM_jumping_jack').click()
  await expect(page.getByTestId('camera-counter')).toBeVisible()
  // «Nicht im Bild» steht erst nach einer Erkennung am Testbild: Modell geladen, WebAssembly übersetzt, Bild gelesen.
  await expect(page.getByTestId('camera-check-body')).toContainText('Nicht im Bild', { timeout: KAMERA_MS })
  expect(modelle).toEqual(expect.arrayContaining([expect.stringMatching(/^200 \/models\/pose_landmarker_lite\.task$/), expect.stringMatching(/^200 \/mediapipe\/vision_wasm_internal\.wasm$/)]))
  const spur = await page.evaluate(() => {
    const v = document.querySelector('[data-testid="camera-counter"] video') as HTMLVideoElement | null
    const s = v?.srcObject as MediaStream | null
    return s?.getVideoTracks()[0]?.readyState ?? null
  })
  expect(spur).toBe('live')
  await page.getByRole('button', { name: 'Kamera schließen' }).click()
  await erwarteSauber(page, p, erlaubtFremd)
})

test('Modellnachladung: erst beim ersten Öffnen, danach aus dem Zwischenspeicher — auch ohne Netz', async ({ page, context }) => {
  // Ohne Vorschau ist der Trainingsbereich (/plan/…) gesperrt; Kamera und Modell prüft dann der Prüfmodus-Fall.
  test.skip(!vorschau, 'Kamerazähler im Training nur im Vorschaubau (VITE_TRAINING_PLAN=preview)')
  test.setTimeout(2 * KAMERA_MS + 120_000)
  const p = await beobachte(context, page)
  await oeffne(page, { demo: true })
  await swAktiv(page)
  // Vor dem ersten Öffnen: nichts von der Erkennung im Zwischenspeicher (nicht im Vorab-Paket, 19 MB).
  const vorher = await page.evaluate(async () => (await caches.has('pose')) ? (await (await caches.open('pose')).keys()).map((r) => new URL(r.url).pathname) : [])
  expect(vorher).toEqual([])
  const oeffneZaehler = async () => {
    await page.goto('/plan/kamera', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('camera-search').fill('Hampel')
    await page.getByTestId('camera-ex-CAM_jumping_jack').click()
    await expect(page.getByTestId('camera-check-body')).toContainText('Nicht im Bild', { timeout: KAMERA_MS })
    await page.getByRole('button', { name: 'Kamera schließen' }).click()
  }
  await oeffneZaehler()
  const nachher = await page.evaluate(async () => (await (await caches.open('pose')).keys()).map((r) => new URL(r.url).pathname).sort())
  expect(nachher).toEqual(expect.arrayContaining(['/mediapipe/vision_wasm_internal.js', '/mediapipe/vision_wasm_internal.wasm', '/models/pose_landmarker_lite.task']))
  // Ohne Netz, neu geladen: Zähler und Erkennung kommen aus dem Zwischenspeicher.
  await context.setOffline(true)
  try {
    await page.reload({ waitUntil: 'domcontentloaded' })
    await oeffneZaehler()
  } finally {
    await context.setOffline(false)
  }
  await erwarteSauber(page, p, erlaubtFremd)
})

test('Mikrofon: der Schlagzähler bekommt das Mikrofon (Permissions-Policy microphone=(self))', async ({ page, context }) => {
  test.skip(!vorschau, 'Schlagzähler nur im Vorschaubau (VITE_TRAINING_PLAN=preview)')
  const p = await beobachte(context, page)
  await oeffne(page, { demo: true })
  await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('clock-preset-tabata').click()
  await page.getByTestId('punch-option').check()
  await page.getByTestId('clock-start').click()
  await page.getByTestId('clock-skip').click()
  await expect(page.getByTestId('punch-counter')).toContainText('Probe', { timeout: 15_000 })
  await expect(page.getByTestId('punch-counter')).not.toContainText('Kein Zugriff auf das Mikrofon')
  await erwarteSauber(page, p, erlaubtFremd)
})

test('Standort: der Lauf bekommt GPS (Permissions-Policy geolocation=(self))', async ({ page, context }) => {
  const p = await beobachte(context, page)
  await context.setGeolocation({ latitude: 48.1, longitude: 11.5, accuracy: 5 })
  await oeffne(page, { demo: true })
  await page.goto('/plan/lauf', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('run-start').click()
  await expect(page.getByTestId('run-active')).toBeVisible()
  await expect(page.getByTestId('run-gps')).toContainText(/gut|good/i, { timeout: 15_000 })
  await erwarteSauber(page, p, erlaubtFremd)
})

test.describe('Lokale Videodatei öffnen (blob:, media-src)', () => {
  test('Laufanalyse: Video geht auf, Modell lädt, Bilder werden gelesen («keine Person», nicht «ließ sich nicht lesen»)', async ({ page, context }) => {
    test.setTimeout(240_000)
    const p = await beobachte(context, page)
    await oeffne(page, { demo: true })
    await page.goto('/training/laufanalyse', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('run-analysis')).toBeVisible()
    await waehleVideo(page, 'gait-file', 'webm')
    await expect(page.getByTestId('gait-error')).toBeVisible({ timeout: 200_000 })
    await expect(page.getByTestId('gait-error')).toContainText('Im Video wurde keine Person erkannt.')
    await erwarteSauber(page, p, erlaubtFremd)
  })

  test('Hantelweg: Video geht auf, erstes Bild wird gezeigt', async ({ page, context }) => {
    test.skip(!vorschau, 'Hantelweg liegt im Trainingsbereich, nur im Vorschaubau (VITE_TRAINING_PLAN=preview)')
    test.setTimeout(120_000)
    const p = await beobachte(context, page)
    await oeffne(page, { demo: true })
    await page.goto('/plan/hantelweg', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('bar-path-setup')).toBeVisible()
    await waehleVideo(page, 'bar-path-choose-input', 'webm')
    await expect(page.getByTestId('bar-path-frame')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('bar-path-error')).toHaveCount(0)
    await erwarteSauber(page, p, erlaubtFremd)
  })

  test('Sprung: Video geht auf, «Auswerten» erscheint', async ({ page, context }) => {
    // Die Auswertung selbst (Modell, Bild für Bild) prüfen Laufanalyse und Kamerazähler unter
    // denselben Bedingungen; hier geht es um das Öffnen — genau das scheiterte im Betrieb (T2-3).
    test.skip(!vorschau, 'Sprung nur im Vorschaubau (VITE_TRAINING_PLAN=preview)')
    test.setTimeout(120_000)
    const p = await beobachte(context, page)
    await oeffne(page, { demo: true })
    await page.goto('/plan/sprung', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('jump-setup')).toBeVisible()
    await waehleVideo(page, 'jump-choose-input', 'webm')
    await expect(page.getByTestId('jump-analyze')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('jump-error')).toHaveCount(0)
    await erwarteSauber(page, p, erlaubtFremd)
  })

  test('MP4 (H.264), wie Telefone aufnehmen: geht auf, wo der Browser den Codec hat', async ({ page, context }) => {
    test.setTimeout(120_000)
    const p = await beobachte(context, page)
    await oeffne(page, { demo: true })
    const kann = await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"'))
    test.skip(kann === '', 'Dieser Prüfbrowser hat kein H.264 (Chromium ohne lizenzpflichtige Codecs)')
    if (vorschau) {
      await page.goto('/plan/hantelweg', { waitUntil: 'domcontentloaded' })
      await waehleVideo(page, 'bar-path-choose-input', 'mp4')
      await expect(page.getByTestId('bar-path-frame')).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('bar-path-error')).toHaveCount(0)
    } else {
      // Ohne Vorschau ist der Trainingsbereich gesperrt; die Laufanalyse bleibt offen.
      test.setTimeout(KAMERA_MS)
      await page.goto('/training/laufanalyse', { waitUntil: 'domcontentloaded' })
      await waehleVideo(page, 'gait-file', 'mp4')
      await expect(page.getByTestId('gait-error')).toContainText('Im Video wurde keine Person erkannt.', { timeout: KAMERA_MS - 30_000 })
    }
    await erwarteSauber(page, p, erlaubtFremd)
  })
})

test.describe('Dateien: Export und Import', () => {
  test('Sicherung: JSON-Export herunterladen und wieder einlesen', async ({ page, context }) => {
    const p = await beobachte(context, page)
    await oeffne(page)
    await page.goto('/tests/standing_broad_jump', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/Sprungweite|Weite|Distanz/).first().fill('2.44')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportieren' }).first().click()])
    expect(dl.suggestedFilename()).toMatch(/^kydon-export-.*\.json$/)
    const datei = readFileSync((await dl.path())!, 'utf8')
    expect(datei).toContain('2.44')
    await page.getByLabel('Importieren').setInputFiles({ name: 'sicherung.json', mimeType: 'application/json', buffer: Buffer.from(datei) })
    // Derselbe Stand: die Vorschau sagt, dass es nichts zu tun gibt.
    await expect(page.getByTestId('restore-apply')).toBeDisabled()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await erwarteSauber(page, p, erlaubtFremd)
  })

  test('Prüfmodus: Durchgang mit der Kamera, Export als JSON und CSV', async ({ page, context }) => {
    test.setTimeout(KAMERA_MS + 120_000)
    const p = await beobachte(context, page)
    await oeffne(page, { demo: true })
    await page.goto('/profil/pruefmodus', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('devicecheck')).toBeVisible()
    await page.getByTestId('devicecheck-start').click()
    await page.getByTestId('camera-search').fill('Hampel')
    await page.getByTestId('camera-ex-CAM_jumping_jack').click()
    await page.getByTestId('devicecheck-prepare').getByLabel('Vorgegebene Wiederholungen').fill('5')
    await page.getByTestId('devicecheck-go').click()
    await expect(page.getByTestId('camera-check-body')).toContainText('Nicht im Bild', { timeout: KAMERA_MS })
    await page.getByTestId('camera-start-anyway').click()
    await page.getByRole('button', { name: '+1' }).click()
    await page.getByTestId('camera-done').click()
    const zusammenfassung = page.getByTestId('feedback-summary-done')
    if (await zusammenfassung.isVisible({ timeout: 5_000 }).catch(() => false)) await zusammenfassung.click()
    await expect(page.getByTestId('devicecheck-confirm')).toBeVisible()
    await page.getByTestId('devicecheck-save').click()
    const [json] = await Promise.all([page.waitForEvent('download'), page.getByTestId('devicecheck-export-json').click()])
    expect(JSON.parse(readFileSync((await json.path())!, 'utf8')).format).toBe('kydon.devicecheck')
    const [csv] = await Promise.all([page.waitForEvent('download'), page.getByTestId('devicecheck-export-csv').click()])
    expect(csv.suggestedFilename()).toMatch(/\.csv$/)
    expect(readFileSync((await csv.path())!, 'utf8').split('\n').length).toBeGreaterThan(1)
    await erwarteSauber(page, p, erlaubtFremd)
  })

  test('Trainingsplan: Import aus Datei und Export als Datei', async ({ page, context }) => {
    test.skip(!vorschau, 'Pläne nur im Vorschaubau (VITE_TRAINING_PLAN=preview)')
    const p = await beobachte(context, page)
    await oeffne(page, { demo: true })
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      data.athletes[0].profile.disciplineId = 'judo'
      data.athletes[0].trainingBlocks = []
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    })
    await page.goto('/plan/eigen', { waitUntil: 'domcontentloaded' })
    const plan = { format: 'kydon-plan', version: 1, name: 'Fremd', weeks: 6, phase: 'BUILD', sessions: [{ day: 1, intent: 'MAX_STRENGTH', ruleId: 'max_strength_80' }] }
    await page.getByTestId('plan-import-input').setInputFiles({ name: 'plan.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(plan)) })
    await expect(page.getByTestId('plan-import-report')).toContainText('1 Einheiten aus Regeln')
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('plan-export').click()])
    expect(dl.suggestedFilename()).toMatch(/^kydon-plan-.*\.json$/)
    expect(JSON.parse(readFileSync((await dl.path())!, 'utf8')).format).toBe('kydon-plan')
    await erwarteSauber(page, p, erlaubtFremd)
  })
})
