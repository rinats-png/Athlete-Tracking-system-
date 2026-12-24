import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { assessmentCoverage, athleteToday, basisSummary, dimensionRows, recentChanges } from '../src/domain/performanceView'
import { emptyData } from '../src/lib/store/schema'
import { NAV_ITEMS, navKeyForPath } from '../src/features/dashboard/BottomNav'
import { disciplineById, coreSlugs } from '../src/data/sportProfiles'
import type { StoredResult } from '../src/lib/store/localStore'

/** Etappe 2 des Umbaus: Athlet — Heute, Performance, Navigation. */

const asOf = new Date('2026-10-07T12:00:00.000Z')

const result = (slug: string, day: string, score: number): StoredResult =>
  ({
    id: `${slug}-${day}`,
    testSlug: slug,
    performedAt: `${day}T09:00:00.000Z`,
    values: {},
    metrics: {},
    score,
    bodyWeightKg: 80,
    ageYears: 28,
    sex: 'male',
    assessmentId: null,
    attempts: [],
    attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    photo: null,
    createdAt: `${day}T09:00:00.000Z`,
  }) as StoredResult

test.describe('Fachlogik', () => {
  test('Datenlage: zählbare Angaben über die Kerntests, keine Stufe', () => {
    const person = { sex: null, birthDate: null, disciplineIds: [] }
    expect(basisSummary('judo', [], person, asOf)).toMatchObject({ sport: true, measured: 0, thinGap: 'unmeasured' })
    const one = basisSummary(null, [result('grip_strength', '2026-10-01', 60)], person, asOf)
    expect(one).toMatchObject({ sport: false, measured: 1, total: 1, thinGap: 'noRepeat' })
    expect(one.counts.noRepeat).toBe(1)
    expect(one).not.toHaveProperty('level')
    expect(one).not.toHaveProperty('score')
  })

  test('Datenlage: eine heute erfasste Messung (12:00 Uhr) zählt schon am Vormittag, eine von morgen nicht', () => {
    const person = { sex: null, birthDate: null, disciplineIds: [] }
    const noon = { ...result('grip_strength', '2026-10-07', 60), performedAt: new Date('2026-10-07T12:00:00').toISOString() }
    expect(basisSummary(null, [noon], person, new Date('2026-10-07T03:00:00')).measured).toBe(1)
    expect(basisSummary(null, [noon], person, new Date('2026-10-06T23:00:00')).measured).toBe(0)
  })

  test('Assessment Coverage ist eine Anzahl der Kerntests, keine Prozentzahl', () => {
    const discipline = disciplineById('judo')!
    const core = coreSlugs(discipline)
    expect(core.length).toBeGreaterThan(1)
    const cov = assessmentCoverage('judo', [result(core[0], '2026-10-01', 70), result(core[1], '2026-03-01', 70)], asOf)!
    expect(cov.total).toBe(core.length)
    expect(cov.measured).toBe(2)
    expect(cov.missing).toHaveLength(core.length - 2)
    expect(cov.stale).toEqual([core[1]])
    expect(assessmentCoverage(null, [], asOf)).toBeNull()
    expect(assessmentCoverage('judo', [result(core[0], '2020-01-01', 70)], asOf)!.measured).toBe(0)
  })

  test('Veränderungen: Erstmessungen erscheinen nicht, Höchstzahl wird eingehalten', () => {
    const rs = [result('grip_strength', '2026-09-01', 50), result('grip_strength', '2026-10-01', 70), result('plank_hold', '2026-10-02', 60)]
    const ch = recentChanges(rs, 3)
    expect(ch.map((c) => c.slug)).toEqual(['grip_strength'])
    expect(recentChanges(rs, 0)).toEqual([])
  })

  test('Heute ohne Daten rechnet nichts: kein Wettkampf, keine Lücke, keine Behauptung', () => {
    const base = emptyData().athletes[0]
    const t = athleteToday({ profile: base.profile, results: [], workouts: [] }, asOf)
    expect(t.hasData).toBe(false)
    expect(t.gap).toBeNull()
    expect(t.event).toBeNull()
    expect(t.basis.measured).toBe(0)
  })

  test('Dimensionen: gemessen ohne Referenz ist etwas anderes als nicht gemessen', () => {
    const rows = dimensionRows(
      [
        { axisId: 'a', dimension: null, score: 70, testCount: 2, latestPerformedAt: '2026-10-01T09:00:00.000Z', hasData: true },
        { axisId: 'b', dimension: null, score: null, testCount: 1, latestPerformedAt: '2026-09-01T09:00:00.000Z', hasData: true },
        { axisId: 'c', dimension: null, score: null, testCount: 0, latestPerformedAt: null, hasData: false },
      ],
      [],
      asOf,
    )
    expect(rows.map((r) => r.status)).toEqual(['referenced', 'noReference', 'unmeasured'])
    expect(rows[0].ageDays).toBe(6)
    expect(rows[2].ageDays).toBeNull()
  })
})

test('Navigation des Athleten: fünf Bereiche, alte Adressen führen auf den richtigen', () => {
  expect(NAV_ITEMS.map((i) => i.key)).toEqual(['athleteToday', 'athleteTest', 'athletePerformance', 'athletePlan', 'athleteMore'])
  expect(navKeyForPath('/')).toBe('athleteToday')
  expect(navKeyForPath('/verlauf')).toBe('athletePerformance')
  expect(navKeyForPath('/analyse/laeufe')).toBe('athletePerformance')
  expect(navKeyForPath('/tests/grip_strength')).toBe('athleteTest')
  expect(navKeyForPath('/diagnostik')).toBe('athleteTest')
  expect(navKeyForPath('/profil')).toBe('athleteMore')
  expect(navKeyForPath('/preise')).toBe('athleteMore')
})

test('Bildschirm: Heute zeigt Veränderung, Lücke und nächsten Test; ohne Rohschlüssel', async ({ page }) => {
  await openDemo(page)
  await expect(page.getByTestId('athlete-today')).toBeVisible()
  await expect(page.getByTestId('today-changes')).toBeVisible()
  await expect(page.getByTestId('today-gap')).toBeVisible()
  await expect(page.getByTestId('today-confidence')).toContainText('Datenlage')
  const text = await page.getByTestId('athlete-today').innerText()
  expect(text).not.toMatch(/athleteToday\.|performance\.|overview\.reasons/)
  expect(text).not.toMatch(/\b(bereit|Risiko|Streak)\b/i)
  expect(text).not.toMatch(/\d\s?% bereit/)
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  // Telefon und Tablet: die Leiste nach Vorlage 17B, ab lg die Kopfzeile.
  // Die Schnellaktionen stehen auf jeder Breite in der Kopfzeile.
  const wide = (page.viewportSize()?.width ?? 0) >= 1024
  const labels = ['Übersicht', 'Messen', 'Leistungsprofil', 'Entwickeln', ...(wide ? ['Mehr'] : [])]
  for (const label of labels) await expect(nav.getByRole('button', { name: label, exact: true })).toBeVisible()
  await expect(page.getByRole('banner').getByRole('button', { name: 'Schnellaktionen öffnen' })).toBeVisible()
})

test('Bildschirm: Leistung zeigt Datenbasis, Dimensionen und die vier Karten, ohne Gesamtwert', async ({ page }) => {
  await openDemo(page)
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: 'Leistungsprofil' }).click()
  await expect(page).toHaveURL(/\/performance$/)
  await expect(page.getByTestId('perf-basis')).toBeVisible()
  await expect(page.getByTestId('perf-confidence')).toContainText('Datenlage')
  await expect(page.getByTestId('perf-coverage')).toContainText(/\d+ von \d+ Kerntests/)
  for (const id of ['perf-change', 'perf-next']) await expect(page.getByTestId(id)).toBeVisible()
  await expect(page.getByTestId('perf-change')).toContainText('Neueste belegte Veränderung')
  const entwicklung = await page.getByTestId('performance-screen').innerText()
  await page.getByRole('radio', { name: 'Vergleich' }).click()
  await expect(page.getByTestId('perf-dimensions').locator('li').first()).toBeVisible()
  for (const id of ['perf-strongest', 'perf-gap']) await expect(page.getByTestId(id)).toBeVisible()
  const text = `${entwicklung}\n${await page.getByTestId('performance-screen').innerText()}`
  expect(text).not.toMatch(/performance\.|athleteToday\.|radar\.[a-z]/i)
  expect(text).not.toMatch(/\d+\s?%\s*(Abdeckung|Coverage)/i)
})

test('Bildschirm: kein seitliches Überlaufen, hell und dunkel', async ({ page }) => {
  await openDemo(page)
  for (const theme of ['light', 'dark']) {
    for (const path of ['/', '/performance', '/mehr']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
      await page.getByRole('heading', { level: 1 }).first().waitFor()
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(over, `${theme} ${path}`).toBeLessThanOrEqual(0)
    }
  }
})

test('der klassische Einstieg bleibt: ohne Messung zeigt Heute den geführten Einstieg', async ({ page }) => {
  const { openGuest } = await import('./helpers')
  await openGuest(page)
  await expect(page.getByTestId('athlete-today')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
})
