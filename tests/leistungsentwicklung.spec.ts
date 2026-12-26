import { expect, test } from '@playwright/test'
import { emptyData } from '../src/lib/store/schema'
import { nextMeasurement, personalProgress, windowOf, type ProgressWindow } from '../src/domain/personalProgress'
import { testTrend } from '../src/domain/analytics'
import { dueTests } from '../src/domain/reminders'
import { formatFine } from '../src/lib/resultView'
import { NO_PERSON } from '../src/domain/performanceAssessment'
import { DEFAULT_RETEST_DAYS } from '../src/domain/nextTest'
import type { StoredResult } from '../src/lib/store/localStore'
import { openStore } from './trainerDemo'

/** Persönliche Leistungsentwicklung im Zeitraum (`domain/personalProgress.ts`). Erwartungswerte von Hand gerechnet. */

const HEUTE = '2026-12-26'
const ASOF = new Date(`${HEUTE}T15:00:00`)
const ALLES: ProgressWindow = { from: null, to: null }
const KEINE = { remindersEnabled: false, reminderIntervalDays: {} }
let nr = 0
const mess = (score: number, day: string, slug = 'cooper_12min', more: Partial<StoredResult> = {}): StoredResult =>
  ({
    id: `p${nr++}`, testSlug: slug, performedAt: new Date(`${day}T12:00:00`).toISOString(), values: {}, metrics: {}, score,
    bodyWeightKg: null, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, note: '', photo: null, createdAt: '2026-01-01T10:00:00.000Z', ...more,
  }) as StoredResult
const lauf = (results: StoredResult[], window: ProgressWindow = ALLES, slug = 'cooper_12min', settings = KEINE) =>
  personalProgress(results, slug, window, { context: NO_PERSON, settings, asOf: ASOF })

test.describe('Zeitraum', () => {
  test('n Kalendertage, heute eingeschlossen; Gesamt ist offen', () => {
    expect(windowOf('30', HEUTE)).toEqual({ from: '2026-11-27', to: HEUTE })
    expect(windowOf('90', HEUTE)).toEqual({ from: '2026-09-28', to: HEUTE })
    expect(windowOf('180', HEUTE)).toEqual({ from: '2026-06-30', to: HEUTE })
    expect(windowOf('365', HEUTE)).toEqual({ from: '2025-12-27', to: HEUTE })
    expect(windowOf('all', HEUTE)).toEqual(ALLES)
  })
  test('eine vordatierte Messung zählt in den festen Zeiträumen nicht, in «Gesamt» schon', () => {
    const r = [mess(2500, '2026-12-01'), mess(2600, HEUTE), mess(9000, '2026-12-27')]
    for (const range of ['30', '90', '180', '365'] as const) expect(lauf(r, windowOf(range, HEUTE)!).current?.score).toBe(2600)
    expect(lauf(r).current?.score).toBe(9000)
  })
  test('eigener Zeitraum: leer ist offen, Anfang nach Ende gilt nicht', () => {
    expect(windowOf('custom', HEUTE, { from: '2026-03-01', to: '' })).toEqual({ from: '2026-03-01', to: null })
    expect(windowOf('custom', HEUTE, { from: '2026-03-01', to: '2026-03-01' })).toEqual({ from: '2026-03-01', to: '2026-03-01' })
    expect(windowOf('custom', HEUTE, { from: '2026-03-02', to: '2026-03-01' })).toBeNull()
  })
  test('der erste Tag des Fensters zählt, der Tag davor nicht', () => {
    const p = lauf([mess(2500, '2026-11-26'), mess(2600, '2026-11-27'), mess(2700, HEUTE)], windowOf('30', HEUTE)!)
    expect(p.shown.map((r) => r.score)).toEqual([2600, 2700])
    expect(p.comparable).toHaveLength(3)
  })
})

test.describe('Werte und Veränderung', () => {
  test('Ausgangswert, jüngster Wert, Bestwert, Differenz, Prozent, n und Tage', () => {
    const p = lauf([mess(2500, '2026-10-01'), mess(2800, '2026-10-20'), mess(2650, '2026-11-10'), mess(2700, '2026-11-10')])
    expect([p.baseline?.score, p.current?.score, p.best?.score]).toEqual([2500, 2700, 2800])
    expect(p.change).toMatchObject({ difference: 200, changePercent: 8 })
    expect([p.shown.length, p.days]).toEqual([4, 3])
    expect(p.bestEver).toBeNull()
  })
  test('weniger ist besser: Differenz wie gemessen, Prozent in Testrichtung, Bestwert ist der kleinste', () => {
    const p = lauf([mess(5, '2026-10-01', 'sprint_30m'), mess(4.4, '2026-10-20', 'sprint_30m'), mess(4.5, '2026-11-10', 'sprint_30m')], ALLES, 'sprint_30m')
    expect(p.change?.difference).toBeCloseTo(-0.5, 9)
    expect(p.change?.changePercent).toBe(10)
    expect(p.best?.score).toBe(4.4)
  })
  test('ein besserer Wert ausserhalb des Zeitraums steht getrennt; bei Gleichstand gilt der erste', () => {
    const frueher = [mess(2900, '2026-01-10'), mess(2900, '2026-02-10')]
    const p = lauf([...frueher, mess(2500, '2026-12-01'), mess(2600, '2026-12-20')], windowOf('30', HEUTE)!)
    expect(p.best?.score).toBe(2600)
    expect(p.bestEver?.id).toBe(frueher[0].id)
  })
  test('eine Messung: keine Veränderung, kein Tempo; keine Messung: alles leer', () => {
    const eine = lauf([mess(2500, '2026-12-01')])
    expect(eine).toMatchObject({ change: null, rate: null, days: 1 })
    const keine = lauf([mess(2500, '2026-01-01')], windowOf('30', HEUTE)!)
    expect(keine).toMatchObject({ shown: [], baseline: null, current: null, best: null, change: null, rate: null, rating: null })
    expect(keine.next).not.toBeNull()
  })
  test('unter fünf Messungen kein Urteil, auch bei grossem Sprung', () => {
    expect(lauf([mess(2000, '2026-10-01'), mess(2010, '2026-10-20'), mess(3000, '2026-11-10')]).change).toMatchObject({ verdict: 'unknown_error', reason: 'too_few', detectable: null })
  })
  test('das Urteil kommt aus der Schwankung ALLER früheren Messungen, nicht nur aus denen im Zeitraum', () => {
    const vor = [2500, 2510, 2495, 2505].map((v, i) => mess(v, `2026-0${i + 5}-10`))
    const neu = [mess(2500, '2026-12-01'), mess(2700, '2026-12-20')]
    const p = lauf([...vor, ...neu], windowOf('30', HEUTE)!)
    expect(p.shown).toHaveLength(2)
    // Folgedifferenzen 10, −15, 10, −5: s = √(450/8) = 7,5; df = 2·16/11; Grenze = t·7,5·√2.
    expect(p.change).toMatchObject({ verdict: 'better', basis: 'own' })
    expect(p.change!.detectable!).toBeGreaterThan(7.5 * Math.SQRT2 * 3.18)
    expect(p.change!.detectable!).toBeLessThan(7.5 * Math.SQRT2 * 4.3)
    // Innerhalb der Schwankung: kein «besser».
    expect(lauf([...vor, neu[0], mess(2515, '2026-12-20')], windowOf('30', HEUTE)!).change?.verdict).toBe('within_noise')
  })
  test('anderes Verfahren und abgebrochene Versuche zählen nicht mit', () => {
    const p0 = mess(0, HEUTE).protocol
    const p = lauf([
      mess(2500, '2026-10-01'), mess(9000, '2026-10-05', 'cooper_12min', { protocol: { ...p0, method: 'gps_watch' as never } }),
      mess(2600, '2026-11-01'), mess(1000, '2026-12-01', 'cooper_12min', { protocol: { ...p0, abortReason: 'Schmerz' } }),
    ])
    expect(p.shown.map((r) => r.score)).toEqual([2500, 2600])
    expect(p.best?.score).toBe(2600)
  })
})

test.describe('Tempo', () => {
  const linie = (tage: number[], wert: (t: number) => number) => tage.map((t) => mess(wert(t), new Date(Date.UTC(2026, 5, 1 + t)).toISOString().slice(0, 10)))
  test('exakte Gerade: 2 m je Tag sind 60 m in 30 Tagen', () => {
    const p = lauf(linie([0, 20, 40, 60, 80], (t) => 2500 + 2 * t))
    expect(p.rate).toMatchObject({ perDays: 30, direction: 'better', points: 5 })
    expect(p.rate!.amount).toBeCloseTo(60, 6)
  })
  test('unter 30 Tagen je Woche statt hochgerechnet; unter einer Woche oder unter drei Tagen keines', () => {
    const p = lauf(linie([0, 7, 14, 21, 29], (t) => 2500 + 2 * t))
    expect(p.rate!.perDays).toBe(7)
    expect(p.rate!.amount).toBeCloseTo(14, 6)
    expect(lauf(linie([0, 15, 30], (t) => 2500 + 2 * t)).rate!.perDays).toBe(30)
    expect(lauf(linie([0, 2, 4, 5, 6], (t) => 2500 + 2 * t)).rate).toBeNull()
    expect(lauf(linie([0, 30], (t) => 2500 + 2 * t)).rate).toBeNull()
  })
  test('mit drei und vier Messungen vorläufig und ohne Grenze', () => {
    expect(lauf(linie([0, 20, 40], (t) => 2500 + 2 * t)).rate).toMatchObject({ direction: 'provisional', limit: null })
  })
  test('Grenze: t(0,975; 3) · s/√Sxx je Tag, von Hand nachgerechnet', () => {
    // x = 0, 10, 20, 30, 40; y = 2500, 2600, 2500, 2600, 2500. Mittel 2540, Steigung 0,
    // Quadratsumme 12000, s = √(12000/3) = 63,2456; Sxx = 1000; s/√Sxx = 2; t = 3,18245.
    const p = lauf(linie([0, 10, 20, 30, 40], (t) => (t % 20 === 0 ? 2500 : 2600)))
    expect(p.rate!.amount).toBeCloseTo(0, 6)
    expect(p.rate!.limit!).toBeCloseTo(3.18245 * 2 * 30, 1)
    expect(p.rate!.direction).toBe('unclear')
  })
  test('weniger ist besser: fallende Zeit ist «besser», die Zahl bleibt negativ', () => {
    const p = lauf([0, 20, 40, 60, 80].map((t, i) => mess(5 - 0.1 * i, new Date(Date.UTC(2026, 5, 1 + t)).toISOString().slice(0, 10), 'sprint_30m')), ALLES, 'sprint_30m')
    expect(p.rate!.direction).toBe('better')
    expect(p.rate!.amount).toBeCloseTo(-0.15, 6)
  })
  test('Richtung und Grenze widersprechen sich nie (Zufallsreihen)', () => {
    let s = 7
    const u = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 300; i++) {
      const p = lauf(linie([0, 9, 23, 31, 48, 60], (t) => Math.round(2500 + 4 * t * (u() - 0.4) + 150 * u())))
      const { amount, limit, direction } = p.rate!
      if (direction === 'unclear') expect(Math.abs(amount)).toBeLessThanOrEqual(limit! * (1 + 1e-6))
      else expect(Math.abs(amount)).toBeGreaterThan(limit!)
      expect(direction).not.toBe('provisional')
    }
  })
  test('Tempo und bestehender Trend sind dieselbe Gerade', () => {
    const r = linie([0, 13, 29, 44, 61], (t) => 2500 + (t % 7) * 10)
    const trend = testTrend(r, 'cooper_12min')
    expect(lauf(r).rate!.amount).toBeCloseTo((trend.changeOverSpan! * 30) / 61, 0)
  })
})

test.describe('Kleine Beträge', () => {
  const fein = (slug: string, v: number, near: number) => formatFine(slug, v, 'de', { near, signed: false })?.replace(/\u00a0/g, ' ') ?? null
  test('Stellen nach Größenordnung, nie «0,0»; unter drei Nachkommastellen null', () => {
    expect(fein('sprint_30m', 0.004, 4.5)).toBe('0,004 s')
    expect(fein('sprint_30m', 0.153, 4.5)).toBe('0,15 s')
    expect(fein('cooper_12min', 0.42, 2500)).toBe('0,42 m')
    expect(fein('cooper_12min', 60, 2500)).toBe('60 m')
    expect(fein('sprint_30m', 0.0001, 4.5)).toBeNull()
  })
})

test.describe('Nächste Messung', () => {
  const drei = [mess(2500, '2026-08-01'), mess(2500, '2026-10-01'), mess(2500, '2026-11-30')]
  const naechste = (r: StoredResult[], own: Record<string, number> = {}) => nextMeasurement(r, 'cooper_12min', { remindersEnabled: false, reminderIntervalDays: own }, ASOF)
  test('derselbe Termin wie die Erinnerungen; der eigene Rhythmus ist nur ein Vorschlag', () => {
    expect(naechste(drei, { cooper_12min: 28 })).toEqual({ dueOn: '2026-12-28', intervalDays: 28, overdueDays: -2, basis: 'own', suggestion: 61 })
    // Abstände 61 und 60 Tage: Median 60,5, gerundet 61. Der Termin bleibt die Vorgabe.
    expect(naechste(drei)).toMatchObject({ intervalDays: DEFAULT_RETEST_DAYS, basis: 'preset', suggestion: 61 })
    expect(naechste(drei)!.dueOn).toBe(dueTests(drei, KEINE, ASOF)[0].dueOn)
    expect(naechste(drei.slice(2))).toMatchObject({ basis: 'preset', suggestion: null })
    expect(naechste(drei, { cooper_12min: 61 })!.suggestion).toBeNull()
    expect(naechste([])).toBeNull()
  })
  test('mehrere Messungen an einem Tag sind kein kurzer Abstand', () => {
    expect(naechste([mess(2400, '2026-08-01'), mess(2450, '2026-08-01'), ...drei])!.suggestion).toBe(61)
  })
  test('hängt nicht am Zeitraum', () => {
    const p = (w: ProgressWindow) => lauf(drei, w).next
    expect(p(windowOf('30', HEUTE)!)).toEqual(p(ALLES))
  })
})

test('ohne belegte Referenz keine Stufe, sondern der Grund', () => {
  const { rating } = lauf([mess(2500, '2026-12-01')])
  expect(rating?.level).toBeNull()
  expect(rating?.gap).not.toBeNull()
})

// --- Bildschirm ---------------------------------------------------------------

const bestand = (results: StoredResult[]) => {
  const d = emptyData()
  Object.assign(d.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1996-05-02', disciplineId: 'judo' })
  d.athletes[0].results = results as never
  return d
}
const REIHE = () => [mess(2500, '2026-05-10'), mess(2510, '2026-06-20'), mess(2495, '2026-08-01'), mess(2505, '2026-09-12'), mess(2500, '2026-10-20'), mess(2700, '2026-12-01')]

test.describe('Bildschirm', () => {
  test('alle Angaben, Zeitraum wechseln, eigener Zeitraum mit Fehler', async ({ page }) => {
    await page.clock.setFixedTime(ASOF)
    const stand = bestand(REIHE())
    stand.athletes[0].profile.reminderIntervalDays = { cooper_12min: 28 }
    await openStore(page, stand)
    await page.goto('/verlauf/test/cooper_12min', { waitUntil: 'domcontentloaded' })
    const karte = page.getByTestId('progress-panel')
    await expect(karte.getByRole('heading', { name: 'Leistungsentwicklung' })).toBeVisible()
    await expect(karte.getByTestId('progress-count')).toContainText('an 6 Tagen')
    await expect(karte.getByTestId('progress-change')).toContainText('+8,0')
    await expect(karte.getByTestId('history-verdict')).toHaveAttribute('data-verdict', 'improved')
    await expect(karte.getByTestId('progress-rate')).toContainText('in 30 Tagen')
    await expect(karte.getByTestId('progress-next')).toHaveAttribute('data-basis', 'own')
    await expect(karte.getByTestId('progress-suggestion')).toContainText('Vorschlag aus deinem Verlauf')
    await expect(karte.getByTestId('progress-rate')).not.toContainText('Klar')
    await expect(karte).toContainText('Aus einem einzelnen Wert folgt keine höhere Trainingslast')

    await page.getByRole('radio', { name: '30 Tage', exact: true }).click()
    await expect(karte.getByTestId('progress-count')).toContainText('an 1 Tag')
    await expect(karte.getByTestId('history-verdict')).toHaveAttribute('data-verdict', 'insufficient')
    await expect(karte.getByTestId('progress-rate')).toHaveAttribute('data-direction', 'none')

    await page.getByRole('radio', { name: 'Eigener' }).click()
    await page.getByLabel('Von').fill('2026-05-01')
    await page.getByLabel('Bis').fill('2026-10-31')
    await expect(karte.getByTestId('progress-current')).toContainText('Letzte im Zeitraum')
    await expect(karte.getByTestId('progress-best-ever')).toBeVisible()
    await expect(karte.getByTestId('history-verdict')).toHaveAttribute('data-verdict', 'withinNoise')
    await page.getByLabel('Bis').fill('2026-04-01')
    await expect(page.getByRole('alert')).toContainText('Der Anfang liegt nach dem Ende')
    await expect(karte).toHaveCount(0)
    await page.getByLabel('Von').fill('2026-03-01')
    await expect(page.getByText('In diesem Zeitraum liegt keine Messung.')).toBeVisible()
    await expect(page.getByTestId('progress-last-overall')).toBeVisible()
  })

  test('klares Tempo heisst «steigt/fällt», nicht «besser/schlechter»', async ({ page }) => {
    await page.clock.setFixedTime(ASOF)
    const sprint = [4.9, 4.8, 4.7, 4.6, 4.5].map((v, i) => mess(v, `2026-0${i + 1}-10`, 'sprint_30m'))
    await openStore(page, bestand(sprint))
    await page.goto('/verlauf/test/sprint_30m', { waitUntil: 'domcontentloaded' })
    const tempo = page.getByTestId('progress-panel').getByTestId('progress-rate')
    await expect(tempo).toContainText('Fällt deutlicher als die Schwankung')
    await expect(tempo).not.toContainText('Klar')
  })

  test('winziges Tempo steht über die gemessene Spanne, nicht als null', async ({ page }) => {
    await page.clock.setFixedTime(ASOF)
    const sprint = [4.51, 4.5, 4.5, 4.5, 4.5, 4.5].map((v, i) => mess(v, `${2024 + Math.floor(i / 2)}-0${i % 2 ? 7 : 1}-10`, 'sprint_30m'))
    await openStore(page, bestand(sprint))
    await page.goto('/verlauf/test/sprint_30m', { waitUntil: 'domcontentloaded' })
    const tempo = page.getByTestId('progress-panel').getByTestId('progress-rate')
    await expect(tempo).toContainText('in 912 Tagen')
    await expect(tempo).not.toContainText(/(^|\s)0(,0+)?\s?s\b/)
  })

  for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da'])
    test(`${lang}: keine rohen Schlüssel, kein Überlauf bei 360 px`, async ({ page }) => {
      await page.clock.setFixedTime(ASOF)
      await page.setViewportSize({ width: 360, height: 800 })
      await openStore(page, bestand(REIHE()))
      await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
      await page.goto('/verlauf/test/cooper_12min', { waitUntil: 'domcontentloaded' })
      const karte = page.getByTestId('progress-panel')
      await expect(karte).toBeVisible()
      await page.getByRole('radiogroup').first().getByRole('radio').last().click()
      await expect(page.getByTestId('progress-custom')).toBeVisible()
      expect(await page.locator('main').innerText()).not.toMatch(/(progress|historyHome|development|rating|retest)\.[a-z]|\{\{/)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
      if (process.env.KYDON_BILDER) await page.screenshot({ path: `${process.env.KYDON_BILDER}/${lang}.png`, fullPage: true })
    })
})

for (const [lang, width] of [['de', 390], ['fr', 320]] as const)
  test(`Bildschirm: Schrift auf 200 %, eigener Zeitraum, kein Überlauf (${lang}, ${width} px)`, async ({ page }) => {
    await page.clock.setFixedTime(ASOF)
    await page.setViewportSize({ width, height: 800 })
    await openStore(page, bestand(REIHE()))
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
    await page.goto('/verlauf/test/cooper_12min', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('progress-panel')).toBeVisible()
    await page.getByRole('radiogroup').first().getByRole('radio').last().click()
    await page.evaluate(() => {
      const sizes = [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => e.style).map((e) => [e, parseFloat(getComputedStyle(e).fontSize)] as const)
      for (const [e, s] of sizes) e.style.setProperty('font-size', `${s * 2}px`, 'important')
    })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    if (process.env.KYDON_BILDER) await page.screenshot({ path: `${process.env.KYDON_BILDER}/gross-${lang}.png`, fullPage: true })
  })
