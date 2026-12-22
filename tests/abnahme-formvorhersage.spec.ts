import { expect, test, type Page } from '@playwright/test'
import { projectForm, projectableTests } from '../src/domain/formProjection'
import type { StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'

/**
 * Unabhängige Abnahme A09 (docs/sprint/ABNAHME-PAKETE.md). Massstab: Nachsteuerung 16:00, Ziffer 4 —
 * breites Band beibehalten, Unsicherheit verständlich zeigen, keine Scheingenauigkeit, keine Garantie.
 * Quantil, Gerade und Band sind hier eigenständig gerechnet, nicht aus der App übernommen.
 */

const TAG = 86_400_000
const START = Date.UTC(2026, 0, 1, 12)
const am = (tag: number) => new Date(START + tag * TAG)
const iso = (tag: number) => am(tag).toISOString()
const result = (slug: string, tag: number, score: number, metric?: string): StoredResult =>
  ({
    id: `${slug}-${tag}`, testSlug: slug, performedAt: iso(tag), values: metric ? { [metric]: score } : {}, metrics: metric ? { [metric]: score } : {}, score,
    bodyWeightKg: null, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null, createdAt: iso(tag),
  }) as StoredResult

/** 97,5-%-Quantil der t-Verteilung aus der Dichte integriert (Simpson) und halbiert. */
function t975(df: number): number {
  let logC = -0.5 * Math.log(df * Math.PI)
  // ln Γ((df+1)/2) − ln Γ(df/2) über Stirling mit Verschiebung
  const lg = (x: number): number => { let s = 0; while (x < 12) { s -= Math.log(x); x++ } return s + (x - 0.5) * Math.log(x) - x + 0.5 * Math.log(2 * Math.PI) + 1 / (12 * x) - 1 / (360 * x ** 3) }
  logC += lg((df + 1) / 2) - lg(df / 2)
  const f = (t: number) => Math.exp(logC - ((df + 1) / 2) * Math.log(1 + (t * t) / df))
  const flaeche = (bis: number) => { const n = 4000, h = bis / n; let s = f(0) + f(bis); for (let i = 1; i < n; i++) s += f(i * h) * (i % 2 ? 4 : 2); return (s * h) / 3 }
  let lo = 0, hi = 20
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (flaeche(m) < 0.475) lo = m; else hi = m }
  return (lo + hi) / 2
}

/** Fester Zufall, damit der Lauf wiederholbar bleibt. */
function zufall(seed: number) {
  let a = seed
  const u = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  return () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u())
}

test.describe('A09 Rechnung', () => {
  test('Band stimmt mit eigener Rechnung über 400 zufällige Reihen überein', () => {
    const z = zufall(11)
    let geprueft = 0
    for (let lauf = 0; lauf < 400; lauf++) {
      const n = 4 + (lauf % 9)
      const xs = Array.from({ length: n }, (_, i) => i * 14 + (lauf % 5) * (i % 2))
      const ys = xs.map((x) => 50 + (lauf % 7) * 0.02 * x + z() * 1.5)
      const ziel = xs[n - 1] + 7 * (1 + (lauf % 4))
      const p = projectForm(xs.map((x, i) => result('countermovement_jump', x, ys[i])), 'countermovement_jump', iso(ziel).slice(0, 10), null, am(xs[n - 1]))
      if (p.verdict !== 'projected') continue
      const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n
      const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0)
      const b = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / sxx
      const s2 = ys.reduce((s, y, i) => s + (y - my - b * (xs[i] - mx)) ** 2, 0) / (n - 2)
      const halb = t975(n - 2) * Math.sqrt(s2 * (1 + 1 / n + (ziel - mx) ** 2 / sxx))
      const mitte = my + b * (ziel - mx)
      expect(Math.abs(p.projected! - mitte)).toBeLessThan(0.011)
      expect(Math.abs(p.band![1] - (mitte + halb)), `n=${n}`).toBeLessThan(0.011 + halb * 0.0005)
      expect(Math.abs(p.band![0] - Math.max(0, mitte - halb)), `n=${n}`).toBeLessThan(0.011 + halb * 0.0005)
      geprueft++
    }
    expect(geprueft).toBeGreaterThan(300)
  })

  test('ein einzelner Test: 95 % der späteren Messungen liegen im Band', () => {
    const z = zufall(5)
    for (const n of [4, 6, 10]) {
      let drin = 0
      const laeufe = 4000
      for (let k = 0; k < laeufe; k++) {
        const reihe = Array.from({ length: n }, (_, i) => result('countermovement_jump', i * 14, 50 + z() * 1.5))
        const p = projectForm(reihe, 'countermovement_jump', iso((n - 1) * 14 + 28).slice(0, 10), null, am((n - 1) * 14))
        const spaeter = 50 + z() * 1.5
        if (spaeter >= p.band![0] && spaeter <= p.band![1]) drin++
      }
      expect(drin / laeufe, `n=${n}`).toBeGreaterThan(0.935)
      expect(drin / laeufe, `n=${n}`).toBeLessThan(0.965)
    }
  })

  test('auch was die App auswählt und zeigt (drei beste Geraden), hält 95 %', () => {
    test.fail(true, 'Mangel A09-1: die Auswahl nach Bestimmtheitsmass verengt die gezeigten Bänder')
    const slugs = ['countermovement_jump', 'squat_jump', 'grip_strength', 'cooper_12min', 'sprint_10m', 'standing_long_jump', 'back_squat_1rm', 'bench_press_1rm', 'deadlift_1rm', 'pull_up_max_reps']
    const z = zufall(3)
    let drin = 0, gesamt = 0
    for (let k = 0; k < 1500; k++) {
      const reihen = slugs.flatMap((s) => [0, 14, 28, 42].map((x) => result(s, x, 50 + z() * 1.5)))
      for (const p of projectableTests(reihen, iso(70).slice(0, 10), {}, am(42)).slice(0, 3)) {
        const spaeter = 50 + z() * 1.5
        gesamt++
        if (spaeter >= p.band![0] && spaeter <= p.band![1]) drin++
      }
    }
    console.log(`A09 Auswahl: ${gesamt} Bänder, Abdeckung ${((100 * drin) / gesamt).toFixed(1)} %`)
    expect(gesamt).toBeGreaterThan(3000)
    expect(drin / gesamt).toBeGreaterThan(0.935)
  })

  test('keine Zahl ohne Unsicherheit: drei Messungen', () => {
    test.fail(true, 'Mangel A09-2: Wert ohne Band bei drei Messungen')
    const reihe = [40, 43, 41].map((v, i) => result('countermovement_jump', i * 28, v))
    const p = projectForm(reihe, 'countermovement_jump', iso(84).slice(0, 10), null, am(56))
    expect(p.projected == null || p.band != null).toBe(true)
  })

  test('keine Scheingenauigkeit: gleiche ganze Zahlen ergeben kein Band der Breite null und kein sicheres Ziel', () => {
    test.fail(true, 'Mangel A09-3: Band der Breite null')
    for (const werte of [[10, 10, 10, 10], [10, 11, 12, 13]]) {
      const reihe = werte.map((v, i) => result('pull_up_max_reps', i * 28, v))
      const p = projectForm(reihe, 'pull_up_max_reps', iso(112).slice(0, 10), werte[3], am(84))
      expect(p.verdict).toBe('projected')
      expect(p.band == null || p.band[1] - p.band[0] >= 1, `${werte}: ${JSON.stringify(p.band)}`).toBe(true)
      expect(p.goalOutlook, `${werte}`).not.toBe('reaches')
    }
  })
})

async function bestand(page: Page, opts: { locale?: string; theme?: string; werte?: Record<string, number[]>; ziel?: Record<string, number> }) {
  await resetState(page)
  const data = emptyData()
  const a = data.athletes[0]
  a.profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  const heute = Date.now()
  const tag = (d: number) => new Date(heute + d * TAG).toISOString()
  a.profile.competition = { ...(a.profile.competition ?? {}), name: 'Pruefwettkampf', on: tag(28).slice(0, 10) } as never
  if (opts.ziel) a.profile.testGoals = opts.ziel
  for (const [slug, werte] of Object.entries(opts.werte ?? {}))
    werte.forEach((v, i) => { const r = result(slug, 0, v, slug === 'countermovement_jump' ? 'jump_height_cm' : 'reps'); const t = tag((i - werte.length) * 14); a.results.push({ ...r, id: `${slug}-${i}`, performedAt: t, createdAt: t }) })
  await page.evaluate(([d, l, t]) => { localStorage.setItem('kydon.data.v1', d); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', l); localStorage.setItem('kydon.theme', t) }, [JSON.stringify(data), opts.locale ?? 'de', opts.theme ?? 'dark'])
}

const BILDER = process.env.ABNAHME_BILDER

test.describe('A09 Oberfläche', () => {
  for (const locale of ['de', 'en', 'fr', 'es', 'nl', 'da', 'sv', 'nb'])
    test(`${locale}: Band, Einheit und Annahme stehen da, 320 px ohne Überlauf`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 720 })
      const theme = ['de', 'fr', 'nl', 'sv'].includes(locale) ? 'light' : 'dark'
      await bestand(page, { locale, theme, werte: { countermovement_jump: [40, 43, 41, 44, 42] }, ziel: { countermovement_jump: 45 } })
      await page.goto('/uebersicht')
      const feld = page.getByTestId('competition-panel')
      await feld.scrollIntoViewIfNeeded()
      const zeile = feld.getByTestId('projection-row')
      await expect(zeile).toHaveCount(1)
      await expect(zeile).toContainText(/\d[^()]*cm\s*\(\d[\d.,]*–\d[\d.,]*\)/)
      await expect(feld).not.toContainText(/competition\.|\{\{/)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
      const abgeschnitten = await feld.evaluate((el) => [...el.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > 320.5 }).length)
      expect(abgeschnitten).toBe(0)
      if (BILDER) await feld.screenshot({ path: `${BILDER}/form-${locale}-${theme}.png` })
    })

  test('die Unsicherheit ist gezeichnet, nicht nur als Zahlenpaar in Klammern', async ({ page }) => {
    test.fail(true, 'Mangel A09-4: Band steht nur als Zahlenpaar da')
    await bestand(page, { werte: { countermovement_jump: [40, 43, 41, 44, 42] } })
    await page.goto('/uebersicht')
    const zeile = page.getByTestId('competition-panel').getByTestId('projection-row')
    await expect(zeile).toHaveCount(1)
    await expect(zeile.locator('svg, [role="img"], [role="meter"], canvas')).not.toHaveCount(0, { timeout: 2000 })
  })
})
