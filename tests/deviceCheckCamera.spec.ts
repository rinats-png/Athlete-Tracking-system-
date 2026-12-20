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
  // Kamera und Erkennung laden: unter Rechnerlast deutlich über 60 s möglich.
  await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 180_000 })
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
  await expect(page.getByTestId('camera-check-body')).toContainText('Nicht im Bild', { timeout: 120_000 })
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

/** Router-Navigation ohne Neuladen (die freie Messung lebt im Arbeitsspeicher der Seite). */
async function nav(page: Page, path: string) {
  await page.evaluate((path) => {
    history.pushState({ idx: (history.state?.idx ?? 0) + 1, key: Math.random().toString(36).slice(2, 10), usr: null }, '', path)
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
  }, path)
}

test('Akku und Wärme: ohne Schnittstellen steht «nicht verfügbar» — in der Anzeige, im JSON und in der CSV; die Bildrate je 10 s ist gemessen', async ({ page }) => {
  test.setTimeout(400_000)
  // Wie Safari oder Firefox: weder Akku- noch Druckschnittstelle.
  await page.addInitScript(() => {
    delete (Navigator.prototype as unknown as Record<string, unknown>).getBattery
    delete (window as unknown as Record<string, unknown>).PressureObserver
  })
  await openCheck(page)
  await startRun(page, { target: '3' })
  await expect(page.getByTestId('camera-check-body')).toContainText('Nicht im Bild', { timeout: 120_000 })
  await page.getByTestId('camera-start-anyway').click()
  // An das Ereignis gekoppelt statt an eine Zeit: die Telemetrie des Prüfmodus
  // zeigt eine gemessene Rechenzeit, also liefen Erkennungen — dieselben, die
  // der Mitschnitt zählt (`observePoseTiming`).
  await expect(page.getByTestId('camera-stats')).toContainText(/\d+ ms/, { timeout: 120_000 })
  // «Satz fertig» braucht mindestens eine Wiederholung (wie im ersten Prüffall).
  await page.getByRole('button', { name: '+1' }).click()
  await page.getByTestId('camera-done').click()
  await page.getByTestId('feedback-summary-done').click()
  await page.getByTestId('devicecheck-save').click()
  const first = page.getByTestId('devicecheck-runs').locator('[data-testid^="devicecheck-run-run-"]').first()
  await first.locator('[data-testid$="-toggle"]').click()
  await expect(first.getByTestId('devicecheck-energy-battery')).toContainText('nicht verfügbar')
  await expect(first.getByTestId('devicecheck-energy-pressure')).toContainText('nicht verfügbar')
  await expect(first.getByTestId('devicecheck-energy-fps')).toContainText(/\d/)

  const [jsonDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('devicecheck-export-json').click()])
  const json = JSON.parse(readFileSync((await jsonDl.path())!, 'utf-8'))
  const energy = json.runs[0].energy
  expect(energy.battery).toEqual({ status: 'unavailable', start: null, end: null })
  expect(energy.pressure.status).toBe('unavailable')
  expect(energy.timeline.binS).toBe(10)
  // Gemessen ist die Bildrate je Fenster. In welchem 10-s-Fenster die erste
  // Erkennung liegt, hängt an der Ladezeit (unter Last > 10 s) — nicht Fenster 0
  // verlangen, sondern ein Fenster mit Erkennungen und Rate.
  const bins = energy.timeline.bins as { frames: number; fps: number | null }[]
  expect(bins.some((b) => b.frames > 0 && (b.fps ?? 0) > 0)).toBe(true)
  expect(json.energy).toEqual([])

  const [csvDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('devicecheck-export-csv').click()])
  const [head, row] = readFileSync((await csvDl.path())!, 'utf-8').split('\r\n')
  // Danach die Spalten der Auswertungsverfahren (R12.19a, angehängt; echtgeraete-pruefmodus.md).
  expect(head.endsWith(',battery_status,battery_start_pct,battery_end_pct,charging_start,charging_end,pressure_status,pressure_states,energy_bin_s,fps_timeline,proc_ms_timeline,eval_method,reps_2d,reps_raeumlich,reps_adaptiv,view_changes,perspective_stage')).toBe(true)
  expect(row).toContain(',unavailable,,,,,unavailable,,10,')
})

test('Akku und Wärme: freie Messung über Bildschirme hinweg (Kamera dazwischen), Akku Beginn → Ende, CPU-Druck als Verlauf, im Export', async ({ page }) => {
  test.setTimeout(400_000)
  // Eingespielte Schnittstellen: Akku sinkt von 80 auf 79 %, der CPU-Druck steigt auf «fair».
  // Der Akku sinkt GESTEUERT (`__akkuSinkt`), erst nachdem die Messung ihn
  // gelesen hat — nicht nach einer Zeit ab Seitenaufbau (unter Last war er
  // sonst schon vor Messbeginn gefallen).
  await page.addInitScript(() => {
    const battery = { level: 0.8, charging: false }
    const w = window as unknown as Record<string, unknown>
    w.__akkuAbrufe = 0
    w.__akkuSinkt = () => (battery.level = 0.79)
    Object.defineProperty(Navigator.prototype, 'getBattery', {
      value: async () => {
        w.__akkuAbrufe = (w.__akkuAbrufe as number) + 1
        return battery
      },
      configurable: true,
    })
    ;(window as unknown as Record<string, unknown>).PressureObserver = class {
      cb: (r: { state: string; time: number }[]) => void
      constructor(cb: (r: { state: string; time: number }[]) => void) {
        this.cb = cb
      }
      async observe() {
        setTimeout(() => this.cb([{ state: 'nominal', time: performance.now() }]), 100)
        setTimeout(() => this.cb([{ state: 'fair', time: performance.now() }]), 1200)
      }
      disconnect() {}
    }
  })
  await openCheck(page)
  const abrufe = () => page.evaluate(() => (window as unknown as { __akkuAbrufe: number }).__akkuAbrufe)
  const vorStart = await abrufe()
  await page.getByTestId('devicecheck-energy-start').click()
  await expect(page.getByTestId('devicecheck-energy-running')).toBeVisible()
  // Messbeginn: die Messung hat den Akku abgefragt (der Wert liegt danach nach einer Mikroaufgabe vor).
  await expect.poll(abrufe, { timeout: 30_000 }).toBeGreaterThan(vorStart)
  // Kamera im Training öffnen und wieder schließen — die Messung läuft weiter.
  await nav(page, '/plan/kamera')
  await page.getByTestId('camera-search').fill('Hampel')
  await page.getByTestId('camera-ex-CAM_jumping_jack').click()
  await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 180_000 })
  // Erkennungen liefen: die Prüfliste nennt fehlende Körperteile erst aus einem Erkennungsergebnis.
  await expect(page.getByTestId('camera-check-body')).toContainText('Nicht im Bild', { timeout: 120_000 })
  await page.evaluate(() => (window as unknown as { __akkuSinkt: () => void }).__akkuSinkt())
  await page.getByRole('button', { name: 'Kamera schließen' }).click()
  await nav(page, '/profil/pruefmodus')
  await expect(page.getByTestId('devicecheck-energy-running')).toBeVisible()
  await page.getByTestId('devicecheck-energy-stop').click()
  await expect(page.getByTestId('devicecheck-energy-start')).toBeVisible()
  const session = page.getByTestId('devicecheck-energy-sessions').locator('[data-testid^="devicecheck-energysession-"]').first()
  await session.locator('[data-testid$="-toggle"]').click()
  await expect(session.getByTestId('devicecheck-energy-battery')).toContainText('80 % → 79 % · lädt nicht')
  await expect(session.getByTestId('devicecheck-energy-pressure')).toContainText('normal')
  await expect(session.getByTestId('devicecheck-energy-pressure')).toContainText('mäßig')
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('kydon.pruefmodus.energie.v1')))!).sessions).toHaveLength(1)

  const [jsonDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('devicecheck-export-json').click()])
  const json = JSON.parse(readFileSync((await jsonDl.path())!, 'utf-8'))
  expect(json.energy).toHaveLength(1)
  const rec = json.energy[0].record
  expect(rec.battery).toMatchObject({ status: 'ok', start: { level: 0.8, charging: false }, end: { level: 0.79, charging: false } })
  expect(rec.pressure.states.map((s: { state: string }) => s.state)).toEqual(['nominal', 'fair'])
  // Die Kamera lief in der Messung: Erkennungen im ersten Fenster.
  expect(rec.timeline.bins.reduce((n: number, b: { frames: number }) => n + b.frames, 0)).toBeGreaterThan(0)

  // Löschen nimmt auch die freien Messungen mit.
  await page.getByTestId('devicecheck-clear').click()
  await page.getByTestId('devicecheck-clear-yes').click()
  expect(await page.evaluate(() => localStorage.getItem('kydon.pruefmodus.energie.v1'))).toBeNull()
})
