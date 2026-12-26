import { writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { analyzeGait, cadenceFromContacts, gaitReport, MP, strikeClass, type GaitErrorBand, type GaitPoint, type Side } from '../src/domain/gait'
import { checkChain, errorBandForVideo, rng, syntheticRunner } from '../src/domain/gaitSynthetic'
import { fillGaps, hampel, localPolynomial, mainFrequency } from '../src/domain/gaitSignals'

/**
 * Laufanalyse (docs/laufanalyse-app.md): die Messkette am künstlichen Läufer
 * mit bekannter Wahrheit, wie `bewegungsanalyse/bewegung/pruefung.py`.
 * Rein, ohne Browser – bis auf den letzten Block (Bildschirm).
 */

const analyze = (fps: number, extra: Parameters<typeof syntheticRunner>[0] = {}) => {
  const d = syntheticRunner({ frameRate: fps, noisePx: 3, seed: 7, ...extra })
  const e = analyzeGait(d.t, d.frames)
  if (!e.ok) throw new Error(`Analyse scheiterte: ${e.reason}`)
  return { d, e }
}

/** Ein Fehlerband, das nichts verdeckt – für Prüfungen der Messung selbst. */
const tightBand = (fps: number): GaitErrorBand => ({ frameRate: fps, noisePx: 3, runs: 0, found: 0, expected: 0, cadence95: 0.5, strikeStep95: 7, strikeMean95: 2, contactMean95Ms: 15 })

test.describe('Laufanalyse: Signale über echte Zeitpunkte', () => {
  test('Glättung ohne Phasenverschiebung, auch bei ungleichmäßigen Zeitpunkten', () => {
    const r = rng(1)
    const t = Array.from({ length: 300 }, (_, i) => i / 60 + r.uniform(-0.004, 0.004)).sort((a, b) => a - b)
    const y = t.map((x) => Math.sin(2 * Math.PI * 1.4 * x))
    const s = localPolynomial(t, y, 0.06)
    for (let i = 20; i < 280; i += 17) expect(Math.abs(s[i] - y[i])).toBeLessThan(0.03)
  })

  test('Hampel nimmt einen Ausreißer heraus, Lücken unter der Grenze werden gefüllt', () => {
    const t = Array.from({ length: 120 }, (_, i) => i / 60)
    const y = t.map((x) => Math.sin(2 * Math.PI * x))
    y[50] += 5
    const h = hampel(t, y, 0.1)
    expect(Number.isNaN(h[50])).toBe(true)
    const f = fillGaps(t, h, 0.05)
    expect(Math.abs(f[50] - Math.sin(2 * Math.PI * t[50]))).toBeLessThan(0.05)
  })

  test('Hauptfrequenz trifft auf 0,01 Hz', () => {
    const t = Array.from({ length: 480 }, (_, i) => i / 60)
    expect(Math.abs(mainFrequency(t, t.map((x) => Math.sin(2 * Math.PI * 1.43 * x + 0.3))) - 1.43)).toBeLessThan(0.01)
  })
})

test.describe('Laufanalyse: künstlicher Läufer', () => {
  for (const fps of [30, 60, 120, 240]) {
    test(`Schrittfrequenz bei ${fps} Bildern/s auf ±1,5/min, Aufsätze zu 90 % gefunden (zufällige Läufer)`, async () => {
      // Wie pruefung.py: Tempo, Frequenz, Aufsatz, Anflug, Kamera und Phase zufällig in breiten Bereichen
      const r = await checkChain(fps, 3, 6, fps)
      expect(r.cadence).toHaveLength(6)
      for (const err of r.cadence) expect(Math.abs(err)).toBeLessThan(1.5)
      expect(r.found).toBeGreaterThanOrEqual(0.9 * r.expected)
      const { e } = analyze(fps)
      expect(Math.abs(e.frameRate - fps)).toBeLessThan(0.5)
    })
  }

  test('Schrittfrequenz aus groben Aufsätzen: Gerade je Bein, Lücken bekommen ihre Nummer', () => {
    const T = 60 / 172
    const c: { t: number; side: Side }[] = [
      ...[0, 1, 2, 4, 5].map((k) => ({ t: 0.1 + 2 * k * T, side: 'L' as const })),
      ...[0, 1, 2, 3].map((k) => ({ t: 0.1 + T + 2 * k * T, side: 'R' as const })),
    ]
    expect(cadenceFromContacts(c).value).toBeCloseTo(172, 6)
    expect(Number.isNaN(cadenceFromContacts(c.slice(0, 2)).value)).toBe(true)
  })

  for (const fps of [120, 240]) {
    test(`Kontaktzeit bei ${fps} Bildern/s: Mittel auf ±30 ms`, () => {
      const { d, e } = analyze(fps, { seed: 4 })
      const r = gaitReport(e, tightBand(fps))
      expect(r.contactTime.shown).toBe(true)
      if (r.contactTime.shown) expect(Math.abs(r.contactTime.valueMs - 1000 * d.truth.contactTime)).toBeLessThan(30)
    })
  }

  test('Fußaufsatz: Ferse, Mittelfuß und Vorfuß mit dem richtigen Vorzeichen, in beiden Laufrichtungen', () => {
    for (const direction of [1, -1] as const) {
      const got = [15, 3, -10].map((a) => {
        const { e } = analyze(120, { strikeAngle: a, noisePx: 0.5, seed: 5, direction })
        const r = gaitReport(e, tightBand(120))
        if (!r.footStrike.shown) throw new Error('Fußaufsatz fehlt')
        expect(Math.abs(r.footStrike.angle - a)).toBeLessThan(2.5)
        return r.footStrike.cls
      })
      expect(got).toEqual(['rearfoot', 'midfoot', 'forefoot'])
      expect(analyze(120, { direction, seed: 5 }).e.direction).toBe(direction)
    }
  })

  test('Spiegelprobe: gespiegeltes Video gibt dieselben Werte, Richtung gedreht', () => {
    const d = syntheticRunner({ frameRate: 120, noisePx: 3, seed: 13 })
    const W = 1920
    const mirrored = d.frames.map((f) => f.map((p) => ({ ...p, x: W - p.x })))
    const a = analyzeGait(d.t, d.frames)
    const b = analyzeGait(d.t, mirrored)
    if (!a.ok || !b.ok) throw new Error('Analyse scheiterte')
    expect(b.direction).toBe(-a.direction)
    expect(Math.abs(a.cadence.value - b.cadence.value)).toBeLessThan(1e-6)
    a.steps.forEach((s, i) => expect(Math.abs(s.strikeAngle - b.steps[i].strikeAngle)).toBeLessThan(1e-6))
  })

  test('Fußpunkt-Reparatur: 30 % vertauschte Bilder ändern die Schrittfrequenz kaum', () => {
    const d = syntheticRunner({ frameRate: 60, noisePx: 3, seed: 21 })
    const r = rng(2)
    const pairs = [[MP.ankle.L, MP.ankle.R], [MP.heel.L, MP.heel.R], [MP.toe.L, MP.toe.R]]
    const swapped: GaitPoint[][] = d.frames.map((f) => {
      if (r.uniform() >= 0.3) return f
      const g = [...f]
      for (const [a, b] of pairs) [g[a], g[b]] = [g[b], g[a]]
      return g
    })
    const e = analyzeGait(d.t, swapped)
    if (!e.ok) throw new Error('Analyse scheiterte')
    expect(e.swappedFrames).toBeGreaterThan(0.2 * d.t.length)
    expect(Math.abs(e.cadence.value - d.truth.stepsPerMin)).toBeLessThan(1.5)
  })
})

test.describe('Laufanalyse: was gezeigt wird', () => {
  test('30 und 60 Bilder/s: Kontaktzeit und Fußaufsatz begründet ausgelassen, Schrittfrequenz gezeigt', () => {
    for (const fps of [30, 60]) {
      const { e } = analyze(fps)
      const r = gaitReport(e, tightBand(fps))
      expect(r.cadence.shown).toBe(true)
      expect(r.contactTime).toEqual({ shown: false, reason: 'frame_rate' })
      expect(r.footStrike).toEqual({ shown: false, reason: 'frame_rate' })
    }
  })

  test('Zeitpunkte aus Suchschritten: keine Kontaktzeit, kein Fußaufsatz, Hinweis', () => {
    const { e } = analyze(240)
    const r = gaitReport(e, tightBand(240), { seekTiming: true })
    expect(r.contactTime).toEqual({ shown: false, reason: 'seek_timing' })
    expect(r.footStrike).toEqual({ shown: false, reason: 'seek_timing' })
    expect(r.warnings).toContain('seek_timing')
  })

  test('schräge Kamera: kein Fußaufsatzwinkel und keine Klasse, Hinweis bleibt (R11.9)', () => {
    const { e } = analyze(240, { strikeAngle: 12, noisePx: 0.5 })
    expect(gaitReport(e, tightBand(240)).footStrike.shown).toBe(true)
    const r = gaitReport({ ...e, obliqueRatio: 0.3 }, tightBand(240))
    expect(r.footStrike).toEqual({ shown: false, reason: 'oblique' })
    expect(r.warnings).toContain('oblique')
    // Schrittfrequenz und Kontaktzeit hängen nicht am Winkel und bleiben.
    expect(r.cadence.shown).toBe(true)
    expect(r.contactTime.shown).toBe(true)
  })

  test('Schrittlänge nur mit Geschwindigkeit; Fehler aus der Schrittfrequenz', () => {
    const { d, e } = analyze(60, { speed: 3.4 })
    expect(gaitReport(e, tightBand(60)).stepLength).toEqual({ shown: false, reason: 'no_speed' })
    const r = gaitReport(e, tightBand(60), { speedMs: 3.4 })
    if (!r.stepLength.shown) throw new Error('Schrittlänge fehlt')
    expect(Math.abs(r.stepLength.value - 3.4 / (d.truth.stepsPerMin / 60))).toBeLessThan(0.02)
    expect(r.stepLength.band).toBeGreaterThan(0)
  })

  test('Klasse nur, wenn das ganze Band in einer Klasse liegt (Altman & Davis 2012)', () => {
    expect([strikeClass(-1.7), strikeClass(-1.6), strikeClass(8), strikeClass(8.1)]).toEqual(['forefoot', 'midfoot', 'midfoot', 'rearfoot'])
    const { e } = analyze(240, { strikeAngle: 8, noisePx: 0.5 })
    const r = gaitReport(e, { ...tightBand(240), strikeMean95: 4 })
    if (!r.footStrike.shown) throw new Error('Fußaufsatz fehlt')
    expect(r.footStrike.cls).toBeNull()
    expect(r.footStrike.between).toEqual(['midfoot', 'rearfoot'])
  })

  test('Fehlerband je Bildrate aus der künstlichen Prüfung', async () => {
    test.setTimeout(120_000)
    const bands: Record<number, GaitErrorBand> = {}
    for (const fps of [30, 60, 120, 240]) {
      const { e } = analyze(fps, { seed: 31 })
      bands[fps] = await errorBandForVideo(e.frameRate, e.noiseFootPx / e.legLengthPx, { runs: 6 })
      const b = bands[fps]
      expect(b.found).toBeGreaterThanOrEqual(0.85 * b.expected)
      expect(b.cadence95).toBeGreaterThan(0)
      expect(b.cadence95).toBeLessThan(2)
      expect(b.strikeStep95).toBeGreaterThan(0)
      expect(b.contactMean95Ms).toBeGreaterThan(0)
    }
    // Je Schritt ist der Fußaufsatz bei 240 Bildern/s genauer als bei 30
    expect(bands[240].strikeStep95).toBeLessThan(bands[30].strikeStep95)
    expect(bands[240].contactMean95Ms).toBeLessThan(bands[30].contactMean95Ms)
    // Der Fehler je Schritt bei 30 Bildern/s übersteigt den Abstand der Klassengrenzen (9,6°)
    expect(bands[30].strikeStep95).toBeGreaterThan(9.6)
  })

  test('Ohne Laufbewegung kein Ergebnis', () => {
    const t = Array.from({ length: 120 }, (_, i) => i / 30)
    const still: GaitPoint[] = Array.from({ length: 33 }, (_, j) => ({ x: 500 + j, y: 400 + 10 * j, v: 0.9 }))
    expect(analyzeGait(t, t.map(() => still)).ok).toBe(false)
    expect(analyzeGait(t.slice(0, 10), t.slice(0, 10).map(() => still))).toEqual({ ok: false, reason: 'too_few_frames' })
  })
})

test.describe('Laufanalyse: Prüfstand', () => {
  // Nur auf Wunsch: schreibt einen künstlichen Lauf samt Ergebnis der App, den
  // bewegungsanalyse/bewegung/app_abgleich.py mit lauf.py nachrechnet.
  test('Prüfstand: Export für den Abgleich mit lauf.py', () => {
    const file = process.env.GAIT_EXPORT
    test.skip(!file, 'GAIT_EXPORT nicht gesetzt')
    const d = syntheticRunner({ frameRate: 60, noisePx: 3, seed: 9, stepsPerMin: 182.5 })
    const e = analyzeGait(d.t, d.frames)
    if (!e.ok) throw new Error('Analyse scheiterte')
    writeFileSync(file as string, JSON.stringify({ t: d.t, frames: d.frames, truth: d.truth, app: { cadence: e.cadence.value, steps: e.steps } }))
  })
})

test.describe('Laufanalyse: Bildschirm', () => {
  test('Einstieg im Trainingslog, Aufnahmehinweise, Datenschutz, kein Modell beim Öffnen', async ({ page }) => {
    const models: string[] = []
    page.on('request', (r) => {
      if (r.url().includes('/models/')) models.push(r.url())
    })
    await openDemo(page)
    await page.goto('/training', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('training-gait-link').getByRole('link', { name: /Laufanalyse/ }).click()
    await expect(page.getByTestId('run-analysis')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Laufanalyse')
    await expect(page.getByTestId('gait-hints')).toContainText('Hüfthöhe')
    await expect(page.getByTestId('gait-hints')).toContainText('240')
    await expect(page.getByTestId('gait-privacy')).toContainText('bleibt auf dem Gerät')
    await expect(page.getByTestId('gait-record').locator('input')).toHaveAttribute('capture', 'environment')
    // Das Modell wird erst mit einem Video geladen
    expect(models).toEqual([])
  })

  test('Einstieg auch bei den Läufen', async ({ page }) => {
    await openDemo(page)
    await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('runs-gait-link').getByRole('link')).toHaveAttribute('href', '/training/laufanalyse')
  })
})
