import { expect, test, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { openDemo } from './helpers'
import { PROTOCOL_CSV_COLUMNS } from '../src/lib/camera/deviceCheck'

/**
 * R12.19d Geführter Testablauf im Prüfmodus mit Chromiums künstlicher Kamera
 * (Testbild, keine Person): Schritt wählen, Durchgang aus dem Schritt heraus,
 * Zahl des Prüfers gegen die Erkennung, Urteil und Notiz, Akku und Wärme ohne
 * Schnittstellen («nicht verfügbar»), Export als JSON und CSV, Bestand nach
 * dem Neuladen — und Schritt 12: 20 Zyklen Öffnen und Schließen.
 *
 * Die künstliche Kamera zählt nichts; geprüft werden Ablauf und Messkette,
 * nicht die Zählgenauigkeit (die prüft nur das Pixel, Anleitung
 * docs/r12/pixel-test-anleitung.md).
 */
const preinstalled = '/opt/pw-browsers/chromium'
test.use({
  permissions: ['camera'],
  acceptDownloads: true,
  launchOptions: {
    ...(existsSync(preinstalled) ? { executablePath: preinstalled } : {}),
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
})

async function openCheck(page: Page) {
  await openDemo(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('profile-devicecheck').click()
  await expect(page.getByTestId('guided')).toBeVisible()
}

test('Geführter Ablauf: Schritt mit Durchgang, Referenzzahl, Urteil, Akku ohne Schnittstellen, Export', async ({ page }) => {
  test.setTimeout(600_000)
  // Wie Safari/Firefox: weder Akku noch CPU-Druck — der Ablauf darf nichts erfinden.
  await page.addInitScript(() => {
    delete (Navigator.prototype as unknown as { getBattery?: unknown }).getBattery
    delete (globalThis as unknown as { PressureObserver?: unknown }).PressureObserver
  })
  const foreign: string[] = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (['127.0.0.1', 'localhost'].includes(u.hostname)) return
    if (!u.hostname.includes('fonts.g') && !u.hostname.endsWith('.supabase.co')) foreign.push(r.url())
  })
  await openCheck(page)
  await expect(page.getByTestId('guided-progress')).toContainText('0 von 14 bearbeitet')
  await expect(page.getByTestId('guided-steps').locator('li')).toHaveCount(14)
  await expect(page.getByTestId('guided-detail')).toHaveAttribute('data-step', 'camera_basic')

  // Schritt 4 Kniebeugen: Durchgang aus dem Schritt, Vorgabe 10 ist vorbelegt.
  await page.getByTestId('guided-step-squat').click()
  await expect(page.getByTestId('guided-title')).toHaveText('Kniebeugen')
  await expect(page.getByTestId('guided-how')).toContainText('tatsächlich gemachte Zahl')
  await expect(page.getByTestId('guided-auto')).toContainText('Noch nichts erfasst')
  await page.getByTestId('guided-action').click()
  await expect(page.getByTestId('devicecheck-prepare-guided')).toContainText('Schritt 4')
  await expect(page.getByTestId('devicecheck-prepare').getByLabel('Vorgegebene Wiederholungen')).toHaveValue('10')
  await page.getByTestId('devicecheck-go').click()
  // Erstes Öffnen lädt Laufzeit und Modell; auf einem ausgelasteten Prüfrechner dauert das.
  await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 180_000 })
  await expect(page.getByTestId('camera-check-body')).toContainText('Nicht im Bild', { timeout: 30_000 })
  await page.getByTestId('camera-start-anyway').click()
  // «Satz fertig» geht erst ab einer Wiederholung; die künstliche Kamera zählt keine, also +1 (Erkennung bleibt 0).
  await page.getByRole('button', { name: '+1' }).click()
  await page.getByTestId('camera-done').click()
  await page.getByTestId('feedback-summary-done').click()
  // Der Prüfer nennt die tatsächliche Zahl: 8.
  const actual = page.getByTestId('devicecheck-confirm').getByLabel('Tatsächlich gemacht')
  await expect(actual).toHaveValue('10')
  await actual.fill('8')
  await expect(page.getByTestId('devicecheck-confirm-error')).toContainText('−8')
  await page.getByTestId('devicecheck-save').click()
  await expect(page.getByTestId('guided-detail')).toHaveAttribute('data-step', 'squat')
  await expect(page.getByTestId('guided-runs')).toContainText('1')
  await expect(page.getByTestId('guided-reps')).toContainText('erkannt 0 · tatsächlich 8')
  await expect(page.getByTestId('guided-overunder')).toContainText('+0 / −8')
  await page.getByTestId('guided-detail').getByRole('radio', { name: 'Mangel' }).click()
  await page.getByTestId('guided-note').fill('Testbild ohne Person, Zählung nicht prüfbar')
  await page.getByTestId('guided-next').click()
  await expect(page.getByTestId('guided-detail')).toHaveAttribute('data-step', 'push_up')
  await expect(page.getByTestId('guided-step-squat')).toHaveAttribute('data-verdict', 'defect')

  // Schritt 1: Kamera öffnen und ohne «Satz fertig» schließen → abgebrochener Durchgang, verknüpft.
  await page.getByTestId('guided-step-camera_basic').click()
  await page.getByTestId('guided-action').click()
  await page.getByTestId('devicecheck-go').click()
  await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 180_000 })
  await page.getByRole('button', { name: 'Kamera schließen' }).click()
  await expect(page.getByTestId('guided-runs')).toContainText('1')
  await expect(page.getByTestId('guided-auto')).toContainText('abgebrochen')
  await page.getByTestId('guided-detail').getByRole('radio', { name: 'Bestanden' }).click()

  // Schritt 14: Angebot des Browsers — ohne Schnittstellen «nicht verfügbar», Temperatur nie.
  await page.getByTestId('guided-step-energy').click()
  await page.getByTestId('guided-energy-check').click()
  await expect(page.getByTestId('guided-energy-battery')).toContainText('nicht verfügbar')
  await expect(page.getByTestId('guided-energy-pressure')).toContainText('nicht verfügbar')
  await expect(page.getByTestId('guided-energy-temperature')).toContainText('nicht verfügbar')
  // Die Durchgänge schrieben «Akku und Wärme» mit (Vorgabe an): der jüngste wird übernommen — ohne Akku-Werte.
  await expect(page.getByTestId('guided-energy-nosource')).toHaveCount(0)
  await expect(page.getByTestId('guided-energy-level')).toContainText('nicht verfügbar')
  await page.getByTestId('guided-detail').getByRole('radio', { name: 'Nicht geprüft' }).click()

  // Schritt 13 ohne Messung: noch nichts erfasst (der Leistungstest selbst: cameraModeFake.spec.ts).
  await page.getByTestId('guided-step-model_compare').click()
  await expect(page.getByTestId('guided-auto')).toContainText('Noch nichts erfasst')
  await expect(page.getByTestId('guided-how')).toContainText('heavy')

  await expect(page.getByTestId('guided-progress')).toContainText('3 von 14 bearbeitet · 1 bestanden · 1 Mangel')

  // Export JSON (Gesamtexport mit Ablauf)
  const [jsonDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('guided-export-json').click()])
  expect(jsonDl.suggestedFilename()).toMatch(/^kydon-pruefablauf-.*\.json$/)
  const json = JSON.parse(readFileSync((await jsonDl.path())!, 'utf-8'))
  expect(json.format).toBe('kydon.devicecheck')
  expect(json.runs).toHaveLength(2)
  const p = json.protocol
  expect(p.format).toBe('kydon.deviceprotocol')
  expect(p.device).toBe('Google Pixel 10 Pro XL')
  expect(p.steps.squat).toMatchObject({ verdict: 'defect', note: 'Testbild ohne Person, Zählung nicht prüfbar' })
  expect(p.steps.squat.runs[0]).toMatchObject({ ruleId: 'back_squat', status: 'completed', autoReps: 0, referenceReps: 8, countError: -8, model: 'lite' })
  expect(p.steps.camera_basic.verdict).toBe('passed')
  expect(p.steps.camera_basic.runs[0].status).toBe('aborted')
  expect(p.steps.energy.energy).toMatchObject({ battery: 'unavailable', pressure: 'unavailable', source: { kind: 'run', id: p.steps.camera_basic.runs[0].runId }, batteryStartPct: null, batteryEndPct: null, pressureStates: null })
  expect(p.steps.model_compare.bench).toBeNull()

  // Export CSV (eine Zeile je Schritt)
  const [csvDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('guided-export-csv').click()])
  expect(csvDl.suggestedFilename()).toMatch(/^kydon-pruefablauf-.*\.csv$/)
  const lines = readFileSync((await csvDl.path())!, 'utf-8').split('\r\n')
  expect(lines[0]).toBe(PROTOCOL_CSV_COLUMNS.join(','))
  expect(lines).toHaveLength(15)
  expect(lines[4]).toMatch(/^ablauf-[^,]+,Google Pixel 10 Pro XL,4,squat,defect,/)
  expect(lines[14]).toContain(',unavailable,unavailable,')

  // Bestand bleibt nach dem Neuladen (eigener Schlüssel, nicht im Datenbestand).
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('guided-progress')).toContainText('3 von 14 bearbeitet · 1 bestanden · 1 Mangel')
  const stored = await page.evaluate(() => localStorage.getItem('kydon.pruefmodus.ablauf.v1') ?? '')
  expect(stored).toContain('"verdict":"defect"')
  expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1') ?? '')).not.toContain('deviceprotocol')

  // Neu beginnen löscht den Ablauf, die Durchgänge bleiben.
  await page.getByTestId('guided-reset').click()
  await page.getByTestId('guided-reset-yes').click()
  await expect(page.getByTestId('guided-progress')).toContainText('0 von 14 bearbeitet')
  await expect(page.getByTestId('devicecheck-runs')).toContainText('2 Durchgänge')
  expect(foreign).toEqual([])
})

test('Schritt 12: 20 Zyklen Kamera öffnen und schließen', async ({ page }) => {
  // Unter Last (geteilter Prüfrechner) braucht jedes Öffnen bis zu einer Minute und mehr.
  test.setTimeout(1_800_000)
  await openCheck(page)
  await page.getByTestId('guided-step-open_close').click()
  await expect(page.getByTestId('guided-title')).toHaveText('Wiederholtes Öffnen und Schließen')
  for (let i = 1; i <= 20; i++) {
    await expect(page.getByTestId('guided-cycle')).toHaveText(`Kamera öffnen (Zyklus ${i})`)
    await page.getByTestId('guided-cycle').click()
    await expect(page.getByTestId('camera-counter')).toBeVisible()
    // Bild steht: die Aufstellhilfe erscheint erst mit laufender Kamera und geladener Erkennung.
    await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 180_000 })
    await page.getByRole('button', { name: 'Kamera schließen' }).click()
    await expect(page.getByTestId('guided-detail')).toHaveAttribute('data-step', 'open_close')
  }
  await expect(page.getByTestId('guided-cycles-count')).toContainText('20 von mindestens 20')
  await expect(page.getByTestId('guided-cycles-live')).toContainText('20 von 20')
  await expect(page.getByTestId('guided-cycles-reached')).toBeVisible()
  // Chromium nennt den JS-Speicher (grob): als Zahl, nie geschätzt.
  await expect(page.getByTestId('guided-cycles-heap')).toContainText(/MB|nicht verfügbar/)
  const stored = JSON.parse(await page.evaluate(() => localStorage.getItem('kydon.pruefmodus.ablauf.v1') ?? '{}'))
  const cycles = stored.steps.open_close.cycles
  expect(cycles).toHaveLength(20)
  expect(cycles.map((c: { n: number }) => c.n)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
  expect(cycles.every((c: { cameraLive: boolean; modelLoaded: boolean; error: string | null }) => c.cameraLive && c.modelLoaded && c.error == null)).toBe(true)
  // Zyklen sind keine Durchgänge: die Liste der Durchgänge bleibt leer.
  await expect(page.getByTestId('devicecheck-runs')).toContainText('Noch keine Durchgänge')
})
