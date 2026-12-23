import { expect, firefox, test, webkit, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { openColdStart, openDemo, openGuest, readDict, stubAuth, SKIP_ADVICE, ADVICE_OFF_REASON } from './helpers'
import { coachRecommendation, type CoachInput } from '../src/domain/coachRecommend'
import { planFit } from '../src/domain/library'
import { formatDate } from '../src/lib/format'
import { planMode } from '../src/domain/planMode'
import { coreSlugs, disciplineById } from '../src/data/sportProfiles'
import { getTest } from '../src/data/testCatalog'
import { APP_LOCALES } from '../src/i18n/locales'
import type { ProgramIndex } from '../src/domain/libraryTypes'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * W3-D: der reine Diagnostikpfad (Auftrag F5) — messen, Veränderung sehen,
 * Wiederholung planen, Bericht; ohne Training und ohne Abo.
 */

const MODE = planMode(process.env.VITE_TRAINING_PLAN)
const DE = readDict('de')
const index = JSON.parse(readFileSync(new URL('../src/data/library/programIndex.json', import.meta.url), 'utf8')) as ProgramIndex
const DAY = 86_400_000

/** Ortsdatum als JJJJ-MM-TT. */
const day = (offset: number) => {
  const d = new Date(Date.now() + offset * DAY)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const deDate = (iso: string) => formatDate(`${iso}T12:00:00`, 'de')

const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Bestand mit Sportart und Messungen (Tage vor heute) direkt in den Speicher. */
async function seed(page: Page, disciplineId: string, results: { testSlug: string; ago: number; score: number; metrics?: Record<string, number> }[]) {
  await openGuest(page)
  await page.evaluate(({ disciplineId, results }) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const athlete = data.athletes[0]
    athlete.profile.disciplineId = disciplineId
    athlete.profile.sex = 'male'
    athlete.profile.birthDate = '1996-04-12'
    athlete.results = results.map((r, i) => ({
      id: `w3d-${i}`, testSlug: r.testSlug, performedAt: new Date(Date.now() - r.ago * 86_400_000).toISOString(),
      values: {}, metrics: r.metrics ?? {}, score: r.score, bodyWeightKg: 82, ageYears: 30, sex: 'male',
      assessmentId: null, attempts: [], attemptSelection: null,
      context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
      createdAt: new Date().toISOString(),
    }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, { disciplineId, results })
}

/** Einen Cooper-Wert mit Messdatum eintragen (externer Wert oder heutiger). */
async function enterCooper(page: Page, meters: number, performedOn: string) {
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(DE.tests.performedOn, { exact: true }).fill(performedOn)
  await page.getByLabel(new RegExp(`^${DE.fields.distanceM}`)).fill(String(meters))
  // Bestätigung vor Ausbelastungstests (Paket W3-V), sobald sie im Stand ist.
  const gate = page.getByTestId('effort-gate')
  if (await gate.count()) await gate.getByRole('checkbox').check()
  await page.getByRole('button', { name: DE.tests.save, exact: true }).click()
  await page.waitForURL(/\/ergebnis\//)
}

test.describe(`Abnahme 1: neues Konto bis Bericht (Trainingsplan ${MODE})`, () => {
  test('externer Wert, zweiter Wert, Veränderung, Wiederholung in 6 Wochen, Bericht — ohne Training und Abo', async ({ page }, info) => {
    const visited: string[] = []
    page.on('framenavigated', (f) => { if (f === page.mainFrame()) visited.push(new URL(f.url()).pathname) })

    // Neues Konto «Ich möchte mich testen».
    await stubAuth(page)
    await openColdStart(page)
    await page.getByRole('tab', { name: 'Konto anlegen' }).click()
    await page.getByRole('button', { name: /Ich möchte mich testen/ }).click()
    await page.getByRole('button', { name: 'Später entscheiden' }).click()
    await page.getByLabel('E-Mail').fill('pruef@baseline.test')
    await page.getByLabel('Passwort').fill('einLangesPasswort')
    await page.getByRole('button', { name: 'Konto anlegen' }).click()
    await page.getByRole('button', { name: 'Zurück zur Anmeldung' }).click()
    await page.getByLabel('Passwort').fill('einLangesPasswort')
    await page.getByRole('button', { name: 'Anmelden' }).click()
    await page.getByRole('button', { name: /Eigenen Bestand anlegen/ }).click()

    // Einstieg: nur Person, dann «Einzeltest».
    await page.getByRole('button', { name: DE.onboarding.next }).click()
    await page.getByRole('radio', { name: DE.profile.male, exact: true }).click()
    await page.getByLabel(DE.profile.birthDate).fill('1996-04-12')
    await page.getByRole('button', { name: DE.onboarding.next }).click()
    await page.getByRole('button', { name: /^Einzeltest/ }).click()
    await page.waitForURL(/\/tests$/)

    // Externer Wert von vor 90 Tagen, dann der heutige.
    await enterCooper(page, 2400, day(-90))
    await enterCooper(page, 2600, day(0))

    // Veränderung sichtbar.
    await page.goto('/verlauf/test/cooper_12min', { waitUntil: 'domcontentloaded' })
    const trend = page.getByTestId('history-trend')
    await expect(trend).toContainText(deDate(day(-90)))
    await expect(trend).toContainText(deDate(day(0)))
    await expect(trend).toContainText('+8,3 %')

    // Wiederholung in 6 Wochen.
    await page.getByTestId('retest-weeks-6').click()
    await expect(page.getByTestId('retest-planned')).toContainText(deDate(day(42)))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('retest-weeks-6')).toHaveAttribute('aria-pressed', 'true')
    await page.getByTestId('retest-manage').click()
    await expect(page.getByTestId('retest-item-cooper_12min')).toContainText(deDate(day(42)))

    // Leistungsprofil verlinkt Verlauf, Werte und Bericht.
    await page.goto('/performance', { waitUntil: 'domcontentloaded' })
    const screen = page.getByTestId('performance-screen')
    for (const href of ['/verlauf', '/verlauf/werte', '/verlauf/erinnerungen', '/bericht']) {
      await expect(screen.locator(`a[href="${href}"]`).first()).toBeVisible()
    }
    await screen.locator('a[href="/bericht"]').click()

    // Bericht: ein gemessener Test (zwei Messungen), Gruppe je Wert, Wiederholung, Druck.
    await expect(page.locator('.report-cover')).toContainText(`${DE.report.testCount}1`)
    await expect(page.getByTestId('report-group-cooper_12min')).toHaveCount(2)
    for (const group of await page.getByTestId('report-group-cooper_12min').allInnerTexts()) expect(group.trim()).not.toBe('')
    await expect(page.getByTestId('report-retests')).toContainText(deDate(day(42)))
    await expect(page.locator('a[href="/preise"]')).toHaveCount(0)
    await page.evaluate(() => { const w = window as unknown as { printed: number }; w.printed = 0; window.print = () => { w.printed++ } })
    await page.getByRole('button', { name: DE.report.print }).click()
    expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1)
    await page.emulateMedia({ media: 'print' })
    const pdf = await page.pdf({ path: info.outputPath('bericht.pdf') })
    expect(pdf.length).toBeGreaterThan(10_000)

    // Nie Preise, nie Training; nichts Trainingsartiges im Bestand.
    expect(visited.filter((p) => p === '/preise' || p.startsWith('/plan') || p.startsWith('/training'))).toEqual([])
    const athlete = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0])
    expect(athlete.results).toHaveLength(2)
    expect(athlete.trainingBlocks ?? []).toHaveLength(0)
    expect(athlete.workouts ?? []).toHaveLength(0)
  })
})

test.describe('Abnahme 2: keine Kampfsportvorlage für Kraftdreikampf', () => {
  const powerlifting = disciplineById('powerlifting')!

  test('Kampfsportziele passen nur zu Kampfsportarten', () => {
    for (const goal of ['COMBAT_SPORT_GRAPPLING', 'COMBAT_SPORT_STRIKING']) expect(planFit(goal, powerlifting)).toBe('other')
    expect(planFit('POWERLIFTING', powerlifting)).toBe('match')
    expect(planFit('COMBAT_SPORT_GRAPPLING', disciplineById('judo'))).toBe('match')
  })

  test('der Coach nennt nie einen Kampfsportplan, auch nicht als Alternative — sonst «kein passender Plan»', () => {
    const results = coreSlugs(powerlifting).map((slug) => ({ id: slug, testSlug: slug, performedAt: new Date(Date.now() - 10 * DAY).toISOString(), score: 100, values: {}, metrics: {} }) as unknown as StoredResult)
    const input: CoachInput = {
      discipline: powerlifting,
      gate: { rows: [], requiredTotal: 2, requiredOk: 2, missing: [], overall: 'MODERATE', level: 'PRESCRIBE', open: true },
      gap: { disciplineId: 'powerlifting', ranked: [], unmeasured: [], unweighted: [], openCount: 0 },
      results, plans: index.plans, rules: index.methodRules, mode: 'preview', asOf: new Date(),
    }
    const full = coachRecommendation(input)
    for (const rec of [full.best, ...full.alternatives]) if (rec) expect(rec.plan.goal).not.toMatch(/^COMBAT/)
    const without = coachRecommendation({ ...input, plans: index.plans.filter((p) => p.goal.startsWith('COMBAT')) })
    expect(without.status).toBe('no_plan')
    expect(without.best).toBeNull()
  })

  test('Planseite: Alternativen mit Begründung, kein Kampfsportplan', async ({ page }) => {
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    await seed(page, 'powerlifting', coreSlugs(powerlifting).map((testSlug) => ({ testSlug, ago: 5, score: 150, metrics: { one_rm_kg: 150 } })))
    await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
    const box = page.getByTestId('plan-alternatives')
    await expect(box.locator('a[href="/plan/frei"]')).toContainText(DE.gate.alt.free.why)
    await expect(box.locator('a[href="/bericht"]')).toContainText(DE.gate.alt.external.why)
    await expect(box.locator('a[href="/plan/eigen"]')).toHaveCount(1)
    await expect(box.locator('a[href="/plan/programme"]')).toHaveCount(MODE === 'off' ? 0 : 1)
    await expect(page.locator('a[href*="PLN_COMBAT"]')).toHaveCount(0)
    if (MODE !== 'off') await expect(page.getByTestId('gate-no-compute')).toContainText('Kraftdreikampf')
    await page.setViewportSize({ width: 320, height: 800 })
    expect(await noOverflow(page)).toBeLessThanOrEqual(0)
  })

  test('Sportart ohne Plan: «kein passender Plan» statt Ersatzprogramm', async ({ page }) => {
    test.skip(MODE === 'off', 'ohne Planschalter gibt es keine Planaussage')
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    await seed(page, 'marathon', [])
    await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText(/noch keinen passenden berechneten Plan/)).toBeVisible()
    await expect(page.getByTestId('coach-rec')).toHaveCount(0)
    await expect(page.getByTestId('plan-alternatives')).toBeVisible()
  })
})

test.describe('Abnahme 3: Erinnerungen ohne Hänger in WebKit und Firefox', () => {
  for (const [name, type] of [['webkit', webkit], ['firefox', firefox]] as const) {
    for (const flag of ['aus', 'ein']) {
      test(`${name}, Push ${flag}`, async ({ baseURL }, info) => {
        test.setTimeout(90_000)
        test.skip(!existsSync(type.executablePath()), `${name} ist nicht installiert`)
        const browser = await type.launch()
        try {
          const page = await browser.newPage({ baseURL, locale: 'de-DE', viewport: { width: 412, height: 915 } })
          const step = (s: string) => console.log(`[${name} ${flag}] ${s}`)
          step('Start')
          await openDemo(page)
          step('Demo offen')
          if (flag === 'ein') await page.evaluate(() => localStorage.setItem('kydon.push.v1', 'on'))
          await page.goto('/verlauf/erinnerungen', { waitUntil: 'domcontentloaded' })
          const panel = page.getByTestId('push-panel')
          step('Seite geladen')
          await expect(panel).toBeVisible()
          step('Push-Feld sichtbar')
          // Länger als das Zeitlimit der Abfrage (4 s): ein Zustand steht da, und die Seite antwortet.
          await page.waitForTimeout(5000)
          const enable = panel.getByRole('button', { name: DE.push.enable })
          if (await enable.count()) await enable.click()
          const box = page.getByRole('checkbox', { name: DE.reminders.enable })
          const before = await box.isChecked()
          await box.click({ timeout: 5000 })
          await expect(box).toBeChecked({ checked: !before, timeout: 5000 })
          await page.locator('[data-testid^="retest-weeks-"]').last().click({ timeout: 5000 }).catch(async () => {
            await expect(page.getByTestId('plan-retest')).toBeVisible()
          })
          info.annotations.push({ type: 'push-panel', description: (await panel.innerText()).replace(/\s+/g, ' ').slice(-160) })
          console.log(`[${name} ${flag}]`, (await panel.innerText()).replace(/\s+/g, ' ').slice(-120))
        } finally {
          await browser.close()
        }
      })
    }
  }
})

test.describe('Abnahme 4: Nenner und «nicht gemessen»', () => {
  test('ein gemessener von drei Kerntests: Nenner 1, die fehlenden heißen «nicht gemessen»', async ({ page }) => {
    await seed(page, 'powerlifting', [
      { testSlug: 'back_squat_1rm', ago: 100, score: 160, metrics: { one_rm_kg: 160 } },
      { testSlug: 'back_squat_1rm', ago: 3, score: 165, metrics: { one_rm_kg: 165 } },
    ])
    await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.report-cover')).toContainText(`${DE.report.testCount}1`)
    const missing = page.getByTestId('report-not-measured')
    await expect(missing).toContainText('Nicht gemessen')
    for (const slug of ['bench_press_1rm', 'deadlift_1rm']) await expect(missing).toContainText(getTest(slug)!.name.de!)
    await expect(missing).not.toContainText(getTest('back_squat_1rm')!.name.de!)
    await expect(missing).not.toContainText(/schwach/i)

    await page.goto('/einseiter', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('onepager-group-back_squat_1rm')).not.toBeEmpty()
  })

  test('die neuen Texte stehen in allen acht Sprachen', () => {
    for (const lang of APP_LOCALES) {
      const d = readDict(lang)
      for (const text of [d.retest?.title, d.retest?.listTitle, d.report?.notMeasured, d.report?.testCount, d.gate?.alt?.noPlan, d.performance?.links?.values]) expect(text, lang).toBeTruthy()
    }
  })
})
