import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import {
  ANTICIPATION_MS,
  deviceLabel,
  parseAgent,
  planStimuli,
  REACTION_PROTOCOL,
  refreshHz,
  summarizeTrials,
  TIMEOUT_MS,
  type Trial,
} from '../src/domain/reactionTime'
import { sameDevice } from '../src/domain/sameDevice'
import { changeReport } from '../src/domain/change'
import { getTest } from '../src/data/testCatalog'
import { procedureFor } from '../src/data/testProcedure'
import type { StoredResult } from '../src/lib/store/localStore'

/** Reaktionszeit als eigener Test: Ablauf, Auswertung, Gerätebindung, keine Normen. */

const ok = (rtMs: number): Trial => ({ rtMs, falseStart: false, correct: true })

test.describe('Reaktionszeit: Fachlogik', () => {
  test('Protokoll nach Deary-Liewald: 8 Übung, 20 einfach / 40 Wahl, 4 Felder, Abstand 1–3 s', () => {
    expect(REACTION_PROTOCOL.simple).toEqual({ practice: 8, trials: 20, choices: 1, isiMs: [1000, 3000] })
    expect(REACTION_PROTOCOL.choice).toEqual({ practice: 8, trials: 40, choices: 4, isiMs: [1000, 3000] })
    const s = planStimuli('choice', 42)
    expect(s).toHaveLength(48)
    expect(s.filter((x) => x.practice)).toHaveLength(8)
    const scored = s.filter((x) => !x.practice)
    for (const box of [0, 1, 2, 3]) expect(scored.filter((x) => x.target === box)).toHaveLength(10)
    for (const x of s) expect(x.isiMs).toBeGreaterThanOrEqual(1000)
    for (const x of s) expect(x.isiMs).toBeLessThanOrEqual(3000)
    expect(planStimuli('choice', 42)).toEqual(s) // deterministisch je Saat
    expect(planStimuli('simple', 1).every((x) => x.target === 0)).toBe(true)
  })

  test('Fehlstarts, Vorwegnahmen, Auslassungen und Fehler zählen nicht; Ausreißer fallen; Median und Streuung', () => {
    const trials: Trial[] = [
      ...[240, 250, 260, 255, 245, 250, 248, 252, 251, 249, 900].map(ok),
      { rtMs: null, falseStart: true, correct: false },
      ok(ANTICIPATION_MS - 1),
      { rtMs: null, falseStart: false, correct: false },
      ok(TIMEOUT_MS + 1),
      { rtMs: 300, falseStart: false, correct: false },
    ]
    const s = summarizeTrials(trials, 20)
    expect(s).toMatchObject({ falseStarts: 1, anticipations: 1, timeouts: 2, errors: 1, outliers: 1, valid: 10, ok: true, medianMs: 250 })
    expect(s.sdMs).toBeGreaterThan(0)
    expect(s.sdMs).toBeLessThan(10)
    // Zu wenige gültige: kein Ergebnis.
    expect(summarizeTrials([ok(250), ok(260)], 20)).toMatchObject({ ok: false, medianMs: null })
  })

  test('Geräteangabe: Plattform, Browser, Bildschirm, gemessene Bildwiederholrate, Eingabe; gleich heißt gleich', () => {
    expect(refreshHz(Array(30).fill(8.33))).toBe(120)
    expect(refreshHz(Array(30).fill(16.9))).toBe(60)
    expect(refreshHz([16])).toBeNull()
    expect(parseAgent('Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36')).toEqual({ platform: 'Android', browser: 'Chrome' })
    expect(parseAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1')).toEqual({ platform: 'iOS', browser: 'Safari' })
    const a = deviceLabel({ platform: 'Android', browser: 'Chrome', screen: [915, 412], hz: 120, pointer: 'touch' })
    expect(a).toBe('Android · Chrome · 412×915 · 120 Hz · touch')
    expect(a.length).toBeLessThanOrEqual(80)
    expect(sameDevice(a, ` ${a.toUpperCase()} `)).toBe(true)
    expect(sameDevice(a, deviceLabel({ platform: 'Android', browser: 'Chrome', screen: [412, 915], hz: 60, pointer: 'touch' }))).toBe(false)
    expect(sameDevice('', '')).toBe(false)
  })

  test('Katalog: gerätegebunden, ohne Achse und ohne Normen, mit Ablauf und Quelle', () => {
    for (const slug of ['reaction_simple_tap', 'reaction_choice_tap']) {
      const t = getTest(slug)!
      expect(t, slug).toBeTruthy()
      expect(t.deviceBound).toBe('critical')
      expect(t.dimensionMetrics).toEqual({})
      expect(t.direction).toBe('lower_is_better')
      expect(t.primaryMetric).toBe('rtMedianMs')
      const { procedure, source } = procedureFor(t)
      expect(source).toBe('specific')
      expect(procedure.origin).toContain('10.3758/s13428-010-0024-1')
      expect(procedure.steps?.length).toBeGreaterThan(0)
    }
  })

  test('Veränderung nur gegen Messungen auf demselben Gerät', () => {
    const dev = (id: string, day: number, score: number, equipment: string): StoredResult =>
      ({ id, testSlug: 'reaction_simple_tap', performedAt: `2026-10-${String(day).padStart(2, '0')}T12:00:00.000Z`, score, values: { rtMedianMs: score }, metrics: {}, context: { equipment } }) as unknown as StoredResult
    const A = 'Android · Chrome · 412×915 · 120 Hz · touch'
    const B = 'iOS · Safari · 390×844 · 60 Hz · touch'
    const results = [dev('a1', 1, 250, A), dev('b1', 2, 330, B), dev('a2', 3, 252, A), dev('b2', 4, 335, B), dev('a3', 5, 249, A)]
    const r = changeReport(results, results[4])
    expect(r.previous?.id).toBe('a2')
    expect(r.points).toBe(3)
    const first = changeReport(results, results[1])
    expect(first.verdict).toBe('first') // B hat vorher keine Messung auf demselben Gerät
  })
})

test.describe('Reaktionszeit: Bildschirm', () => {
  test('Einfachreaktion: Fehlstart wird erkannt, Ablauf füllt Werte und Gerät, Speichern legt ein Ergebnis an', async ({ page }) => {
    test.setTimeout(120_000)
    await page.clock.install()
    await openDemo(page)
    await page.goto('/tests/reaction_simple_tap', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('reaction-runner')).toBeVisible()
    await expect(page.getByTestId('reaction-runner')).toContainText('keine Bewertung gegen Normen')
    await page.getByTestId('reaction-start').click()
    await page.clock.runFor(1500) // Bildwiederholrate messen
    const box = page.getByTestId('reaction-box-0')
    // Fehlstart: vor dem Reiz getippt.
    await expect(box).toHaveAttribute('data-lit', 'false')
    await box.dispatchEvent('pointerdown')
    await expect(page.getByTestId('reaction-note')).toContainText('Fehlstart')
    for (let trial = 0; trial < 28; trial++) {
      let lit = false
      for (let k = 0; k < 40 && !lit; k++) {
        await page.clock.runFor(100)
        lit = (await box.getAttribute('data-lit')) === 'true'
      }
      expect(lit, `Durchgang ${trial}`).toBe(true)
      await page.clock.runFor(250)
      await box.dispatchEvent('pointerdown')
    }
    const summary = page.getByTestId('reaction-summary')
    await expect(summary).toHaveAttribute('data-ok', 'true')
    await expect(summary).toContainText('ms')
    await page.getByRole('button', { name: /speichern/i }).last().click()
    await page.clock.runFor(1000)
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].results.find((r: { testSlug: string }) => r.testSlug === 'reaction_simple_tap'))
    expect(stored).toBeTruthy()
    // Der Reiz erscheint irgendwo in einem 100-ms-Schritt der Testuhr, getippt wird 250 ms danach: 250–360 ms.
    expect(stored.values.rtMedianMs).toBeGreaterThanOrEqual(240)
    expect(stored.values.rtMedianMs).toBeLessThanOrEqual(360)
    expect(stored.values.rtFalseStarts).toBe(0) // der Fehlstart lag in der Übung
    expect(stored.context.equipment).toMatch(/ · \d+×\d+ · /)
  })
})
