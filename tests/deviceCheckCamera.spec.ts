import { expect, test, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { openDemo } from './helpers'

/**
 * R12.17 Echtgeräte-Prüfmodus mit Chromiums künstlicher Kamera (Testbild,
 * keine Person). Geprüft wird der ganze Ablauf bis zur Datei: Einstieg im
 * Profil, Gerätedaten, Anleitung je System, Durchgang mit Telemetrie,
 * Bestätigen der echten Zahl, abgebrochener Durchgang, Rohdaten nur auf
 * Wunsch und nur im Arbeitsspeicher, Export als JSON und CSV — und dass
 * dabei nichts an fremde Server geht.
 *
 * Mit dem Testbild erkennt die Erkennung keine Person: gezählt wird nichts,
 * die Zahl kommt über +1. Das prüft den Ablauf und die Messkette, nicht die
 * Zählgenauigkeit (die prüft nur das Echtgerät).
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
  await expect(page.getByTestId('devicecheck')).toBeVisible()
}

async function startRun(page: Page, opts: { raw?: boolean; target?: string } = {}) {
  await page.getByTestId('devicecheck-start').click()
  await page.getByTestId('camera-search').fill('Hampel')
  await page.getByTestId('camera-ex-CAM_jumping_jack').click()
  await expect(page.getByTestId('devicecheck-prepare')).toBeVisible()
  if (opts.target) {
    const field = page.getByTestId('devicecheck-prepare').getByLabel('Vorgegebene Wiederholungen')
    await field.fill(opts.target)
  }
  if (opts.raw) await page.getByTestId('devicecheck-raw').check()
  await page.getByTestId('devicecheck-go').click()
  await expect(page.getByTestId('camera-counter')).toBeVisible()
  await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 60_000 })
}

test('Prüfmodus: Durchgang mit Telemetrie, Bestätigung, Abbruch, Export JSON und CSV', async ({ page }) => {
  test.setTimeout(150_000)
  // Nichts aus dem Prüfmodus verlässt das Gerät: kein fremder Server, und keine
  // Anfrage (auch nicht an das eigene Backend) trägt Prüf- oder Körperdaten.
  // Die Kontoprüfung der App selbst (Supabase, im Prüflauf abgefangen) bleibt.
  const foreign: string[] = []
  const leaked: string[] = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (['127.0.0.1', 'localhost'].includes(u.hostname)) return
    if (!u.hostname.includes('fonts.g') && !u.hostname.endsWith('.supabase.co')) foreign.push(r.url())
    const body = r.postData() ?? ''
    if (/devicecheck|pruefmodus|pose\.raw|telemetry|landmark/i.test(body + r.url())) leaked.push(r.url())
  })
  await openCheck(page)
  await expect(page.getByTestId('devicecheck-privacy')).toContainText('nichts von selbst verschickt')
  // Gerätedaten (Chromium liefert userAgentData) und Anleitung je System.
  await expect(page.getByTestId('devicecheck-system')).not.toHaveText('')
  await expect(page.getByTestId('devicecheck-browser')).toContainText('Chrome')
  await expect(page.getByTestId('devicecheck-steps')).toContainText('Chrome')
  await page.getByTestId('devicecheck-guide').getByRole('radio', { name: 'iOS' }).click()
  await expect(page.getByTestId('devicecheck-steps')).toContainText('Website-Einstellungen')
  await expect(page.getByTestId('devicecheck-runs')).toContainText('Noch keine Durchgänge')

  // 1. Durchgang: ohne Haken zählen, +1, Satz fertig, echte Zahl 5 eintragen.
  await startRun(page, { target: '5' })
  // Bis zur ersten Erkennung steht «Körper sichtbar …»; unter Last kann das länger als 5 s dauern.
  await expect(page.getByTestId('camera-check-body')).toContainText('Nicht im Bild', { timeout: 30_000 })
  await page.getByTestId('camera-start-anyway').click()
  await expect(page.getByTestId('camera-count')).toHaveText('0')
  await page.getByRole('button', { name: '+1' }).click()
  await page.getByTestId('camera-done').click()
  // Satzzusammenfassung der Technik-Rückmeldung (R12.8, Vorgabe an) kommt vor der Bestätigung.
  await expect(page.getByTestId('feedback-summary-done')).toContainText('1')
  await page.getByTestId('feedback-summary-done').click()
  await expect(page.getByTestId('devicecheck-confirm')).toBeVisible()
  await expect(page.getByTestId('devicecheck-detected')).toContainText('0 gezählt')
  await expect(page.getByTestId('devicecheck-confirm-error')).toContainText('−5')
  await page.getByTestId('devicecheck-save').click()
  await expect(page.getByTestId('devicecheck-runs')).toContainText('1 Durchgänge · 0 von 1 exakt gezählt · 0 abgebrochen')

  // Technische Messdaten des Durchgangs: Modell, Bilder, Verarbeitung je Bild.
  const first = page.getByTestId('devicecheck-runs').locator('[data-testid^="devicecheck-run-run-"]').first()
  await first.locator('[data-testid$="-toggle"]').click()
  await expect(first.getByTestId('devicecheck-model-delegate')).toContainText('lite')
  await expect(first.getByTestId('devicecheck-proc')).toContainText('ms')
  await expect(first.getByTestId('devicecheck-count-error')).toHaveText(/−5/)

  // 2. Durchgang mit Rohdaten, in der Aufstellhilfe geschlossen: abgebrochen.
  await startRun(page, { raw: true })
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Kamera schließen' }).click()
  await expect(page.getByTestId('devicecheck-runs')).toContainText('2 Durchgänge · 0 von 1 exakt gezählt · 1 abgebrochen')
  await expect(page.getByTestId('devicecheck-export')).toContainText('Rohdaten liegen nur im Arbeitsspeicher')
  // Rohdaten nie im Gerätespeicher.
  const stored = await page.evaluate(() => localStorage.getItem('kydon.pruefmodus.v1') ?? '')
  expect(stored).toContain('"status":"aborted"')
  expect(stored).not.toContain('kydon.pose.raw')

  // Export JSON
  const [jsonDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('devicecheck-export-json').click()])
  expect(jsonDl.suggestedFilename()).toMatch(/^kydon-pruefmodus-.*\.json$/)
  const json = JSON.parse(readFileSync((await jsonDl.path())!, 'utf-8'))
  expect(json.format).toBe('kydon.devicecheck')
  expect(json.version).toBe(1)
  expect(json.device.browser).toBe('chrome')
  expect(json.runs).toHaveLength(2)
  const [done, aborted] = json.runs
  expect(done.origin).toBe('real')
  expect(done.reference).toEqual({ method: 'manual', reps: 5 })
  expect(done.result).toMatchObject({ status: 'completed', autoReps: 0, shownReps: 1, countError: -5 })
  expect(done.telemetry.frames).toBeGreaterThan(5)
  expect(done.telemetry.procMs.median).toBeGreaterThan(0)
  expect(done.telemetry.inferenceFps).toBeGreaterThan(0)
  expect(done.telemetry.startedAnyway).toBe(true)
  expect(done.telemetry.adjust).toBe(1)
  expect(done.telemetry.poseShare).toBe(0)
  expect(done.pipeline.pose.model).toBe('lite')
  expect(['GPU', 'CPU']).toContain(done.pipeline.pose.delegate)
  expect(done.pipeline.loop).toBe('videoFrameCallback')
  expect(done.camera.width).toBeGreaterThan(0)
  expect(done.camera.facingMode === null || typeof done.camera.facingMode === 'string').toBe(true)
  expect(done.raw ?? null).toBeNull()
  expect(aborted.result).toMatchObject({ status: 'aborted', abortStage: 'setup', autoReps: null })
  expect(aborted.reference.reps).toBeNull()
  expect(aborted.raw.format).toBe('kydon.pose.raw')
  expect(aborted.raw.frames.length).toBeGreaterThan(0)
  // Keine Person im Testbild: Rohdaten ohne Punkte, nur Zeit.
  expect(aborted.raw.frames[0].image).toBeNull()

  // Export CSV
  const [csvDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('devicecheck-export-csv').click()])
  const csv = readFileSync((await csvDl.path())!, 'utf-8').split('\r\n')
  expect(csv).toHaveLength(3)
  expect(csv[0]).toMatch(/^run_id,started_at,origin,status,abort_stage,rule_id,/)
  expect(csv[1]).toContain(',real,completed,,jumping_jack,CAM_jumping_jack,')
  expect(csv[1]).toContain(',manual,5,0,1,1,-5,')
  expect(csv[2]).toContain(',aborted,setup,')

  // Löschen
  await page.getByTestId('devicecheck-clear').click()
  await page.getByTestId('devicecheck-clear-yes').click()
  await expect(page.getByTestId('devicecheck-runs')).toContainText('Noch keine Durchgänge')
  expect(await page.evaluate(() => localStorage.getItem('kydon.pruefmodus.v1'))).toBeNull()

  expect(foreign).toEqual([])
  expect(leaked).toEqual([])
})
