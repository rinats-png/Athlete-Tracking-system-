import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import { openDemo } from './helpers'
import { SIDE } from './motionModelsSynth'
import { frames, type Cycle } from './repSynth'

/**
 * R12.19c: Referenzwiederholungen im echten Ablauf der App —
 * Kalibrierung → Satz → Anzeige. Die künstliche Kamera von Chromium liefert
 * das Bild, die Körperpunkte liefert eine bekannte künstliche Bewegung
 * (`tests/repSynth.ts`) über `__KYDON_POSE_REPLAY__` statt des Modells
 * (`src/lib/pose.ts`). Alles danach ist der Weg der App: Zähler,
 * Kalibrierung, Referenz, Ablage, Live-Zeile und Zusammenfassung.
 *
 * Synthetisch: belegt Einbindung und Rechenweg, nicht die Erkennung echter
 * Menschen. Eigene Datei, weil die Startoptionen des Browsers nur für die
 * ganze Datei gesetzt werden können.
 */
const preinstalled = '/opt/pw-browsers/chromium'
test.use({
  permissions: ['camera'],
  launchOptions: {
    ...(existsSync(preinstalled) ? { executablePath: preinstalled } : {}),
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
})

/** Kamera wie die künstliche von Chromium (640 × 480). */
const CAM = { ...SIDE, aspect: 4 / 3 }
const FPS = 30
const r4 = (v: number) => Math.round(v * 1e4) / 1e4
const segment = (cycles: Cycle[], seed: number) => frames('back_squat', cycles, { fps: FPS, noise: 0.002, seed }, CAM).map((f) => (f.lm ? f.lm.map((p) => [r4(p.x), r4(p.y), r4(p.z ?? 0), r4(p.visibility ?? 0.9)]) : null))
const same = (n: number, c: Cycle): Cycle[] => Array.from({ length: n }, () => ({ ...c }))

const SEGMENTS = {
  // Stehen: der erste Zyklus beginnt erst nach 0,7 s, danach bleibt das letzte Bild stehen.
  stand: segment([], 1),
  // Ruhiges Tempo: auch bei wenigen Bildern je Sekunde (Prüfrechner unter Last) genug Bilder je Weg.
  ref: segment(same(5, { t1: 2.4, t2: 1.6 }), 2),
  // Im Satz flacher (80 % des Wegs): kleinerer Umfang als die Referenz.
  flat: segment(same(5, { t1: 2.4, t2: 1.6, depth: 0.8 }), 3),
}

test('Referenzwiederholungen: Kalibrierung → Satz → Anzeige gegen die eigene Referenz', async ({ page }) => {
  test.setTimeout(8 * 60_000)
  await page.addInitScript(
    ({ segments, fps }) => {
      const w = window as unknown as Record<string, unknown>
      const play = { name: 'stand', t0: null as number | null }
      w.__KYDON_POSE_PLAY__ = (name: string) => {
        play.name = name
        play.t0 = null
      }
      w.__KYDON_POSE_REPLAY__ = (timeMs: number) => {
        const seg = (segments as Record<string, (number[][] | null)[]>)[play.name]
        play.t0 ??= timeMs
        const i = Math.min(seg.length - 1, Math.max(0, Math.floor(((timeMs - play.t0) / 1000) * fps)))
        const lm = seg[i]
        return lm ? lm.map(([x, y, z, visibility]) => ({ x, y, z, visibility })) : null
      }
    },
    { segments: SEGMENTS, fps: FPS },
  )
  const play = (name: keyof typeof SEGMENTS) => page.evaluate((n) => (window as unknown as { __KYDON_POSE_PLAY__: (n: string) => void }).__KYDON_POSE_PLAY__(n), name)

  // 1. Kalibrierung mit Referenzwiederholungen der Kniebeuge.
  await openDemo(page)
  await page.goto('/plan/kamera/kalibrierung', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('calib-ref')).toContainText('nicht als korrekte Idealausführung', { timeout: 30_000 })
  await page.getByTestId('calib-ref-pick').click()
  await page.getByTestId('camera-search').fill('Kniebeuge')
  await page.getByTestId('camera-ex-EX_STR_BAR_001_KNIEBEUGE').click()
  await expect(page.getByTestId('calib-ref-chosen')).toContainText('seitlich')
  await play('stand')
  await page.getByTestId('calib-start').click()
  await expect(page.getByTestId('calib-reps')).toBeVisible({ timeout: 90_000 })
  // Fünf brauchbare schließen die Aufnahme von selbst ab. Unter Last liefert der Browser Bilder mit Lücken:
  // dann verwirft die App Versuche mit Grund («Lücke in der Erkennung»); mit drei brauchbaren schließt
  // «Auswerten» ab, mit weniger nimmt «Wiederholen» neu auf (höchstens vier Durchgänge).
  for (let round = 0; round < 4; round++) {
    await play('ref')
    // Die Bewegung dauert rund 24 s; danach steht die Figur still.
    await expect(page.getByTestId('calib-ref-result')).toBeVisible({ timeout: 35_000 }).catch(() => {})
    if (await page.getByTestId('calib-ref-result').isVisible()) break
    if (await page.getByTestId('calib-reps-finish').isEnabled()) {
      await page.getByTestId('calib-reps-finish').click()
      break
    }
    await page.getByTestId('calib-reps-retry').click()
    await expect(page.locator('[data-testid^="calib-attempt-"]')).toHaveCount(0)
  }
  await expect(page.getByTestId('calib-ref-result')).toBeVisible()
  await expect(page.getByTestId('calib-ref-rom')).toContainText('Eigener Bewegungsumfang')
  await expect(page.getByTestId('calib-ref-basis')).toContainText('keine korrekte Idealausführung')
  const attempts = await page.locator('[data-testid^="calib-attempt-"]').allTextContents()
  // Die Figur macht fünf Zyklen; unter starker Last kann der Zähler einen ganz verpassen.
  expect(attempts.length).toBeGreaterThanOrEqual(3)
  expect(attempts.length).toBeLessThanOrEqual(5)
  for (const [i, a] of attempts.entries()) expect(a).toMatch(new RegExp(`^Versuch ${i + 1}: (verwendet|verworfen – .+)$`))
  const used = attempts.filter((a) => a.endsWith('verwendet')).length
  expect(used).toBeGreaterThanOrEqual(3)
  await page.getByTestId('calib-save').click()
  await expect(page).toHaveURL(/\/plan\/kamera$/)

  // Abgelegt: getrennt nach Übung, Ansicht, Modell; der Umfang füllt auch die Kalibrierung.
  const stored = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const a = data.athletes.find((x: { id: string }) => x.id === data.activeAthleteId)
    return { refs: a.referenceReps, cals: a.calibrations }
  })
  expect(stored.refs).toHaveLength(1)
  const ref = stored.refs[0]
  expect([ref.rule, ref.view, ref.model, ref.n]).toEqual(['back_squat', 'side', 'pose_landmarker_lite/59929e1d', used])
  expect(stored.cals).toHaveLength(1)
  expect(Object.keys(stored.cals[0].rom).some((k: string) => k.startsWith('back_squat:'))).toBe(true)

  // 2. Satz Kniebeuge, flacher als die Referenz.
  await play('stand')
  await page.getByTestId('camera-search').fill('Kniebeuge')
  await page.getByTestId('camera-ex-EX_STR_BAR_001_KNIEBEUGE').click()
  await expect(page.getByTestId('camera-counter')).toBeVisible()
  // Steht die Figur gut, beginnt der Satz von selbst; sonst «trotzdem starten».
  await expect(page.getByTestId('camera-setup').or(page.getByTestId('camera-count'))).toBeVisible({ timeout: 60_000 })
  // Beginnt der Satz während des Klicks von selbst, verschwindet der Knopf: dann ist nichts zu tun.
  if (await page.getByTestId('camera-start-anyway').isVisible()) await page.getByTestId('camera-start-anyway').click({ timeout: 5_000 }).catch(() => {})
  await expect(page.getByTestId('camera-count')).toBeVisible()
  await play('flat')

  // 3. Anzeige: live gegen die Referenz, Zahl mit Minus; nach dem Satz in der Zusammenfassung.
  const live = page.getByTestId('camera-reference')
  await expect(live).toContainText(/Umfang gegenüber deiner Referenz: [−-]\d/, { timeout: 90_000 })
  // Die fünf Zyklen dauern rund 24 s.
  await page.waitForTimeout(15_000)
  const deg = (s: string) => Number(s.replace('−', '-').replace(',', '.'))
  const liveDelta = deg((await live.textContent())!.match(/([−+-]?\d+,\d)°/)![1])
  expect(liveDelta).toBeLessThan(0)
  await page.getByTestId('camera-done').click()
  await expect(page.getByTestId('feedback-summary')).toBeVisible()
  const rom = page.getByTestId('feedback-reference-rom')
  await expect(rom).toContainText(/Umfang gegenüber deiner Referenz: [−-]\d/)
  // Die Referenz im Text ist die abgelegte (deutsch, eine Nachkommastelle).
  await expect(rom).toContainText(`gegenüber ${ref.rom.mean.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}°`)
  await expect(page.getByTestId('feedback-summary-reference')).toContainText('Vergleichsbasis, keine Vorgabe')

  // 4. Zurücksetzen: die Referenz verschwindet aus Übersicht und Gerätespeicher.
  await page.goto('/plan/kamera/kalibrierung', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('calib-ref-saved-back_squat-side')).toContainText('Referenz Kniebeuge', { timeout: 30_000 })
  await page.getByTestId('calib-ref-reset-back_squat-side').click()
  await expect(page.getByTestId('calib-ref-saved-back_squat-side')).toHaveCount(0)
  const left = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    return data.athletes.find((x: { id: string }) => x.id === data.activeAthleteId).referenceReps
  })
  expect(left).toEqual([])
})
