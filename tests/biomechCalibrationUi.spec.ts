import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import { openDemo } from './helpers'

/**
 * R12.7: Kalibrierung in der Oberfläche — erreichbar aus dem Kamera-
 * Schnellstart, überspringbar, mit Chromiums künstlicher Kamera (Testbild,
 * keine Person): die Qualitätsprüfung nennt das Problem, es entsteht kein
 * Datensatz, Abbrechen führt zurück. Eigene Datei, weil die Startoptionen
 * des Browsers nur für die ganze Datei gesetzt werden können.
 */
const preinstalled = '/opt/pw-browsers/chromium'
test.use({
  permissions: ['camera'],
  launchOptions: {
    ...(existsSync(preinstalled) ? { executablePath: preinstalled } : {}),
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
})

test('Kalibrierung: aus dem Schnellstart erreichbar und überspringbar', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/kamera', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('calib-link')).toContainText('Kamera kalibrieren (freiwillig)')
  await page.getByTestId('calib-link').click()
  await expect(page.getByTestId('calib-screen')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kalibrieren')
  await expect(page.getByTestId('calib-saved')).toContainText('Noch keine Kalibrierung.')
  await expect(page.getByRole('radio', { name: 'Seitlich' })).toBeChecked()
  await page.getByTestId('calib-skip').click()
  await expect(page).toHaveURL(/\/plan\/kamera$/)
  await expect(page.getByTestId('camera-start')).toBeVisible()
})

test('Kalibrierung ohne Person im Bild: Hinweis statt Datensatz, Abbrechen führt zurück', async ({ page }) => {
  test.setTimeout(90_000)
  await openDemo(page)
  await page.goto('/plan/kamera/kalibrierung', { waitUntil: 'domcontentloaded' })
  await page.getByRole('radio', { name: 'Von vorn' }).click()
  await page.getByTestId('calib-start').click()
  await expect(page.getByTestId('calib-camera')).toBeVisible()
  await expect(page.getByTestId('calib-stand')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('calib-stand')).toContainText('Gesicht zur Kamera')
  await expect(page.getByTestId('calib-issue')).toHaveText('Noch kein Körper im Bild.')
  await page.waitForTimeout(3500)
  await expect(page.getByTestId('calib-done')).toHaveCount(0)
  await page.getByTestId('calib-close').click()
  await expect(page.getByTestId('calib-screen')).toBeVisible()
  await expect(page.getByTestId('calib-saved')).toContainText('Noch keine Kalibrierung.')
  // Kamera ist wieder frei: kein Videoelement mehr mit laufender Spur.
  await expect(page.locator('video')).toHaveCount(0)
})

test('Kalibrierung bleibt nach dem Neuladen (Ablage aus R12.9); Löschen je Ansicht wirkt auch im Gerätespeicher', async ({ page }) => {
  await openDemo(page)
  // Zwei Seitenaufnahmen (die jüngere gilt) und eine von vorn, wie sie der Bildschirm speichert.
  // Fassung wie der Bildschirm sie heute schreibt (`CALIBRATION_ALGO`, R12.19f); eine ältere gilt als veraltet.
  const rec = (id: string, view: 'side' | 'front', createdAt: string, quality: number, algo = 'kydon-biomech-cal-2') => ({ v: 1, id, createdAt, algo, view, distance: null, segments: { thigh: 1 }, neutral: {}, rom: {}, sideDiff: {}, tempo: {}, quality })
  await page.evaluate((list) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const a = data.athletes.find((x: { id: string }) => x.id === data.activeAthleteId)
    a.calibrations = list
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, [rec('cal-side-2', 'side', '2026-12-02T09:00:00.000Z', 0.9), rec('cal-side-1', 'side', '2026-12-01T09:00:00.000Z', 0.5), rec('cal-front-1', 'front', '2026-12-01T09:05:00.000Z', 0.8), rec('cal-side-alt', 'side', '2026-12-03T09:00:00.000Z', 0.7, 'kydon-biomech-cal-1')])
  await page.goto('/plan/kamera', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('calib-link')).toContainText('Kalibriert: seitlich, von vorn')
  await page.getByTestId('calib-link').click()
  const saved = page.getByTestId('calib-saved')
  await expect(saved).toContainText('Gespeichert: seitlich · Qualität 90 %')
  await expect(saved).toContainText('Qualität 80 %')
  await expect(saved).not.toContainText('Qualität 50 %')
  // Die jüngere, aber veraltete Seitenaufnahme (frühere Fassung) wird nicht angewandt und nicht gezeigt.
  await expect(saved).not.toContainText('Qualität 70 %')
  await expect(saved).toContainText('geht mit dem Kontoabgleich mit')
  // Seitlich löschen: beide Seitenaufnahmen weg, von vorn bleibt — auch nach dem Neuladen.
  await page.getByTestId('calib-clear-side').click()
  await expect(saved).not.toContainText('Qualität 90 %')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('calib-saved')).toContainText('Qualität 80 %')
  await expect(page.getByTestId('calib-clear-side')).toHaveCount(0)
  const stored = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    return data.athletes.find((x: { id: string }) => x.id === data.activeAthleteId).calibrations.map((c: { id: string }) => c.id)
  })
  expect(stored).toEqual(['cal-front-1'])
})

test('Kalibrierung liest Kamerabilder über den Bild-Rückruf und meldet ihn beim Verlassen ab (R12.R)', async ({ page }) => {
  test.setTimeout(90_000)
  // Zählt angemeldete und abgemeldete Bild-Rückrufe des Videos.
  await page.addInitScript(() => {
    const proto = HTMLVideoElement.prototype
    const req = proto.requestVideoFrameCallback
    const cancel = proto.cancelVideoFrameCallback
    if (!req || !cancel) return
    const w = window as unknown as { __vfc: { requested: number; fired: number; cancelled: number } }
    w.__vfc = { requested: 0, fired: 0, cancelled: 0 }
    proto.requestVideoFrameCallback = function (cb) {
      w.__vfc.requested++
      return req.call(this, (now, meta) => {
        w.__vfc.fired++
        cb(now, meta)
      })
    }
    proto.cancelVideoFrameCallback = function (h) {
      w.__vfc.cancelled++
      return cancel.call(this, h)
    }
  })
  await openDemo(page)
  await page.goto('/plan/kamera/kalibrierung', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('calib-start').click()
  await expect(page.getByTestId('calib-stand')).toBeVisible({ timeout: 60_000 })
  // Chromium kennt den Bild-Rückruf; ohne ihn liefe der Bildschirm über requestAnimationFrame.
  expect(await page.evaluate(() => 'requestVideoFrameCallback' in HTMLVideoElement.prototype)).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as { __vfc: { fired: number } }).__vfc.fired), { timeout: 10_000 }).toBeGreaterThan(5)
  await page.getByTestId('calib-close').click()
  await expect(page.locator('video')).toHaveCount(0)
  const c = await page.evaluate(() => (window as unknown as { __vfc: { requested: number; fired: number; cancelled: number } }).__vfc)
  // Jeder angemeldete Rückruf ist entweder eingetroffen oder abgemeldet; danach läuft keiner mehr.
  expect(c.requested - c.fired - c.cancelled).toBeLessThanOrEqual(0)
  await page.waitForTimeout(500)
  const after = await page.evaluate(() => (window as unknown as { __vfc: { requested: number } }).__vfc.requested)
  expect(after).toBe(c.requested)
})
