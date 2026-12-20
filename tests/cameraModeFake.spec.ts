import { expect, test, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { openDemo } from './helpers'

/**
 * R12.5 Kameramodus mit Chromiums künstlicher Kamera (Testbild ohne Person),
 * hier mit ZWEI künstlichen Kameras: Wechsel vorn/hinten, Spiegelung nur
 * vorn, Aufnahme-Hinweise, Querformat, Leistungstest und Ruhemessung im
 * Prüfmodus. Eigene Datei, weil die Startoptionen des Browsers für die ganze
 * Datei gelten.
 *
 * Was hier NICHT geprüft werden kann: echte Personen (Qualitätsvergleich der
 * Modelle, Rauschen, Glättung) — dafür ist der Prüfmodus auf dem Telefon da.
 */
const preinstalled = '/opt/pw-browsers/chromium'
test.use({
  permissions: ['camera'],
  acceptDownloads: true,
  launchOptions: {
    ...(existsSync(preinstalled) ? { executablePath: preinstalled } : {}),
    args: ['--use-fake-device-for-media-stream=device-count=2', '--use-fake-ui-for-media-stream'],
  },
})

async function openCounter(page: Page) {
  await page.goto('/plan/kamera', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('camera-search').fill('Hampel')
  await page.getByTestId('camera-ex-CAM_jumping_jack').click()
  await expect(page.getByTestId('camera-counter')).toBeVisible()
  await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 60_000 })
}

test('Kamerawechsel: zweite Kamera, Spiegelung nur vorn, Wahl bleibt; Aufnahme-Hinweis wartet auf die Person', async ({ page }) => {
  test.setTimeout(120_000)
  await openDemo(page)
  await openCounter(page)
  const video = page.getByTestId('camera-counter').locator('video')
  await expect(video).toHaveAttribute('data-mirrored', 'true')
  // Ohne Person: die Aufnahmezeile wartet, statt «passt» zu sagen.
  await expect(page.getByTestId('camera-quality')).toContainText('Aufnahme')
  await expect(page.getByTestId('camera-quality')).toContainText('…')
  // Telemetrie-Anzeige nur im Prüfmodus.
  await expect(page.getByTestId('camera-stats')).toHaveCount(0)
  const firstDevice = await page.evaluate(() => ((document.querySelector('[data-testid="camera-counter"] video') as HTMLVideoElement).srcObject as MediaStream).getVideoTracks()[0].getSettings().deviceId)

  await page.getByTestId('camera-flip').click()
  await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 60_000 })
  await expect(video).toHaveAttribute('data-mirrored', 'false')
  const secondDevice = await page.evaluate(() => ((document.querySelector('[data-testid="camera-counter"] video') as HTMLVideoElement).srcObject as MediaStream).getVideoTracks()[0].getSettings().deviceId)
  expect(secondDevice).not.toBe(firstDevice)
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('kydon.camera.v1'))) ?? '{}').facing).toBe('environment')

  // Beim nächsten Öffnen bleibt die Rückkamera (nicht gespiegelt).
  await page.getByRole('button', { name: 'Kamera schließen' }).click()
  await openCounter(page)
  await expect(page.getByTestId('camera-counter').locator('video')).toHaveAttribute('data-mirrored', 'false')
})

test('Quer und flach: Aufstellhilfe rechts neben dem Bild, ganz sichtbar oder scrollbar', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 844, height: 390 })
  await openDemo(page)
  await openCounter(page)
  const box = (await page.getByTestId('camera-setup').boundingBox())!
  expect(box.x).toBeGreaterThan(844 * 0.3)
  expect(box.y + box.height).toBeLessThanOrEqual(390 + 1)
  // Der Knopf «Ohne Haken zählen» ist erreichbar.
  await page.getByTestId('camera-start-anyway').scrollIntoViewIfNeeded()
  await expect(page.getByTestId('camera-start-anyway')).toBeInViewport()
  await page.getByTestId('camera-start-anyway').click()
  const count = (await page.getByTestId('camera-count').boundingBox())!
  // Zahl links, Tafel rechts: sie überdecken sich nicht.
  expect(count.x).toBeLessThan(844 * 0.4)
})

test('Prüfmodus: Leistungstest schlägt lite vor (ohne Person kein Qualitätsvergleich), Ruhemessung, Export', async ({ page }) => {
  test.setTimeout(240_000)
  const foreign: string[] = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (!['127.0.0.1', 'localhost'].includes(u.hostname) && !u.hostname.includes('fonts.g') && !u.hostname.endsWith('.supabase.co')) foreign.push(r.url())
  })
  await openDemo(page)
  await page.goto('/profil/pruefmodus', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('devicecheck-bench-current')).toContainText('Standard')

  await page.getByTestId('devicecheck-bench-run').click()
  await expect(page.getByTestId('devicecheck-bench-running')).toBeVisible()
  await expect(page.getByTestId('devicecheck-bench-result')).toBeVisible({ timeout: 180_000 })
  await expect(page.getByTestId('devicecheck-bench-result')).toContainText('Vorschlag: lite')
  await expect(page.getByTestId('devicecheck-bench-result')).toContainText('Keine Person im Bild')
  // Vier Kandidaten plus die höhere Auflösung der Wahl.
  await expect(page.getByTestId('devicecheck-bench-result').getByTestId(/^devicecheck-bench-(lite|full)-/)).toHaveCount(5)
  await page.getByTestId('devicecheck-bench-apply').click()
  await expect(page.getByTestId('devicecheck-bench-current')).toContainText('Eingestellt: lite')
  const settings = JSON.parse((await page.evaluate(() => localStorage.getItem('kydon.camera.v1')))!)
  expect(settings.tuning.model).toBe('lite')
  expect(settings.tuning.results).toHaveLength(5)

  // Ruhemessung: ohne Person kein Rauschen, aber eine gespeicherte Messung.
  await page.getByTestId('devicecheck-still-run').click()
  await expect(page.getByTestId('devicecheck-still-running')).toBeVisible()
  await expect(page.getByTestId('devicecheck-still-result')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('devicecheck-still-smoothing')).toContainText('nicht bestimmbar')
  const stored = JSON.parse((await page.evaluate(() => localStorage.getItem('kydon.pruefmodus.ruhe.v1')))!)
  expect(stored.stills).toHaveLength(1)
  expect(JSON.stringify(stored)).not.toContain('kydon.pose.raw')

  // Ein Durchgang zeigt im Prüfmodus die Messanzeige.
  await page.getByTestId('devicecheck-start').click()
  await page.getByTestId('camera-search').fill('Hampel')
  await page.getByTestId('camera-ex-CAM_jumping_jack').click()
  await page.getByTestId('devicecheck-go').click()
  await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('camera-stats')).toContainText('ms')
  await page.getByRole('button', { name: 'Kamera schließen' }).click()

  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('devicecheck-export-json').click()])
  const json = JSON.parse(readFileSync((await dl.path())!, 'utf-8'))
  expect(json.camera.tuning.model).toBe('lite')
  expect(json.stills).toHaveLength(1)
  expect(json.stills[0].origin).toBe('real')
  expect(json.stills[0].summary.points).toHaveLength(33)
  expect(json.stills[0].raw.format).toBe('kydon.pose.raw')
  expect(json.stills[0].raw.version).toBe(2)
  expect(json.stills[0].raw.frames.length).toBeGreaterThan(50)
  expect(json.stills[0].video.model).toBe('lite')
  // Das Nutzungsprotokoll der Erkennungsbibliothek ist stillgelegt (sonst Anfragen an Google, s. lib/pose.ts).
  expect(json.stills[0].video.usageLog).toBe('off')
  // Einzelbildmodus geladen (Vergleich auf Glättung).
  expect(json.stills[0].image?.model).toBe('lite')
  expect(json.runs[0].telemetry.quality.samples).toBeGreaterThan(0)

  await page.getByTestId('devicecheck-clear').click()
  await page.getByTestId('devicecheck-clear-yes').click()
  expect(await page.evaluate(() => localStorage.getItem('kydon.pruefmodus.ruhe.v1'))).toBeNull()
  expect(foreign).toEqual([])
})
