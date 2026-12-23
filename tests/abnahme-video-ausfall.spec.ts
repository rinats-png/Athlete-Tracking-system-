import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'
import { syntheticJump } from './jumpSynthetic'

/**
 * Unabhängige Nachprüfung zu VA-2: Die Erkennung fällt mitten in einem Sprung aus, danach wird in
 * derselben Sitzung ein zweites Video ausgewertet. Die Körperpunkte stammen aus dem künstlichen
 * Sprung (Wahrheit bekannt); das Video liefert nur echte Bilder und Zeitstempel (×4: 120 Bilder je
 * echter Sekunde). `laden` zählt, wie oft eine Erkennung angelegt wird.
 */
const SPRUNG = syntheticJump({ test: 'cmj', realFps: 120, slowFactor: 4, phase: 0, noisePx: 1 })
const PUNKTE = SPRUNG.frames.map((f) => f && f.map((p) => ({ x: p.x / SPRUNG.width, y: p.y / SPRUNG.height, visibility: p.v })))
const [AB, AUF] = SPRUNG.truth.events.map((e) => Math.round(e.t * 120))

function video(): Buffer {
  const dir = 'test-results/abnahme-videos'
  mkdirSync(dir, { recursive: true })
  const ziel = `${dir}/ausfall-${process.pid}.webm`
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=180x320:rate=30', '-frames:v', String(PUNKTE.length), '-c:v', 'libvpx', '-b:v', '500k', ziel])
  return readFileSync(ziel)
}

type Fenster = { ausfallAb: number; laden: number; rufe: number; danach: number }
async function vorbereiten(page: Page, ausfallAb: number) {
  await page.addInitScript(({ punkte, ausfallAb }) => {
    const w = window as unknown as Fenster
    Object.assign(w, { ausfallAb, laden: 0, rufe: 0, danach: 0 })
    Object.defineProperty(globalThis, '__KYDON_POSE_REPLAY__', {
      get() {
        w.laden++
        let start: number | null = null
        let kaputt = false
        return (ms: number) => {
          start ??= ms
          w.rufe++
          if (kaputt) w.danach++
          const k = Math.round(((ms - start) / 1000) * 30)
          // Wie der echte Graph: einmal gescheitert, scheitert er immer.
          if (kaputt || k >= w.ausfallAb) {
            kaputt = true
            throw new Error('Erkennung im Prüffall gescheitert')
          }
          return punkte[Math.min(k, punkte.length - 1)]
        }
      },
    })
  }, { punkte: PUNKTE, ausfallAb })
  await openDemo(page)
}
const stand = (page: Page) => page.evaluate(() => ({ laden: (window as unknown as Fenster).laden, rufe: (window as unknown as Fenster).rufe, danach: (window as unknown as Fenster).danach }))
const wieder = (page: Page) => page.evaluate(() => { (window as unknown as Fenster).ausfallAb = 1e9 })

async function sprung(page: Page, datei: Buffer) {
  await page.getByTestId('jump-choose-input').setInputFiles({ name: 'sprung.webm', mimeType: 'video/webm', buffer: datei })
  await page.getByRole('radio', { name: '×4' }).click({ timeout: 30_000 })
  const beginn = Date.now()
  await page.getByTestId('jump-analyze').click()
  // Rund 450 Bilder nacheinander: Firefox und WebKit brauchen dafür auf den Läufern Minuten.
  await expect(page.getByTestId('jump-done').or(page.getByTestId('jump-error'))).toBeVisible({ timeout: 400_000 })
  console.log(`[${test.info().project.name}] gelesen in ${Math.round((Date.now() - beginn) / 1000)} s`)
}

for (const [name, bild] of [['im Flug', Math.round((AB + AUF) / 2)], ['kurz nach der Landung', AUF + 4]] as const)
  test(`Sprung, Erkennung fällt ${name} aus: kein halber Sprung, von Hand weiter, zweites Video wieder erkannt`, async ({ page }) => {
    test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'Bereich nur im Vorschaubau sichtbar (VITE_TRAINING_PLAN=preview)')
    test.fail(true, 'Mangel VA-2: behoben auf cloud/umbau-videostart 3920dc94, noch nicht in cloud/integration')
    test.setTimeout(1_300_000)
    const datei = video()
    await vorbereiten(page, bild)
    await page.goto('/plan/sprung', { waitUntil: 'domcontentloaded' })

    await sprung(page, datei)
    await expect(page.getByTestId('jump-done')).toBeVisible()
    await expect(page.getByTestId('jump-model-failed')).toBeVisible()
    // Alle Bilder gelesen, keine Punkte, also kein Sprung und nichts zu speichern.
    await expect(page.getByTestId('jump-early')).toHaveCount(0)
    await expect(page.getByTestId('jump-no-events')).toBeVisible()
    await expect(page.getByTestId('jump-save-block')).toHaveCount(0)
    const erst = await stand(page)
    expect(erst.laden).toBe(1)
    // Gezählt statt aus der Bildzahl geschlossen: WebKit liest beim Springen ein Bild doppelt.
    expect(erst.danach, 'nach dem Ausfall nicht weiter gerufen').toBe(0)
    expect(erst.rufe).toBeGreaterThan(bild / 2)
    await page.getByTestId('jump-manual').click()
    await expect(page.getByTestId('jump-analysis')).toBeVisible()

    await page.getByTestId('jump-again').click()
    await wieder(page)
    await sprung(page, datei)
    await expect(page.getByTestId('jump-done')).toBeVisible()
    await expect(page.getByTestId('jump-model-failed')).toHaveCount(0)
    await expect(page.getByTestId('jump-no-events')).toHaveCount(0)
    expect((await stand(page)).laden, 'Erkennung neu geladen').toBe(2)
    const text = (await page.getByTestId('jump-analysis').innerText()).replace(/\s+/g, ' ')
    console.log(`[${test.info().project.name}] Wahrheit ${Math.round(SPRUNG.truth.flights[0] * 1000)} ms: ${text.slice(0, 260)}`)
    const ms = Number(/(\d{3}) ms/.exec(text)?.[1])
    expect(Math.abs(ms - SPRUNG.truth.flights[0] * 1000)).toBeLessThan(25)

    // Gegenprobe: Ohne Ausfall bleibt die geladene Erkennung.
    await page.getByTestId('jump-again').click()
    await sprung(page, datei)
    await expect(page.getByTestId('jump-model-failed')).toHaveCount(0)
    expect((await stand(page)).laden).toBe(2)
  })

test('Laufanalyse: nach einem Ausfall lädt der zweite Versuch die Erkennung neu', async ({ page }) => {
  test.fail(true, 'Mangel VA-2: behoben auf cloud/umbau-videostart 3920dc94, noch nicht in cloud/integration')
  test.setTimeout(180_000)
  const datei = video()
  await vorbereiten(page, 10)
  await page.goto('/training/laufanalyse', { waitUntil: 'domcontentloaded' })
  const waehle = () => page.getByTestId('gait-file').setInputFiles({ name: 'lauf.webm', mimeType: 'video/webm', buffer: datei })
  await waehle()
  await expect(page.getByTestId('gait-error')).toContainText('Die Erkennung ist ausgefallen', { timeout: 90_000 })
  await wieder(page)
  const vorher = await stand(page)
  await page.getByTestId('gait-retry').click()
  await waehle()
  await expect.poll(async () => (await stand(page)).rufe, { timeout: 90_000 }).toBeGreaterThan(vorher.rufe + 100)
  expect((await stand(page)).laden).toBe(vorher.laden + 1)
  await expect(page.getByTestId('gait-error').filter({ hasText: 'Erkennung ist ausgefallen' })).toHaveCount(0)
})
