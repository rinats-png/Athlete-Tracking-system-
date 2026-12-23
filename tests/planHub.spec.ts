import { expect, test } from '@playwright/test'
import { openDemo, profileEntry, PLAN_ON, PLAN_OFF_REASON, PLAN_LIVE, ADVICE_ON } from './helpers'
import { navItemsFor, navKeyForPath, NAV_ITEMS } from '../src/features/dashboard/BottomNav'

/** Neuer Trainingsbereich, Etappe 1: Navigation mit sechs Tabs, Hub, Weg zum Plan. */

test.describe('Navigation: Fachlogik', () => {
  test('mit Trainingsbereich fünf Bereiche, Entwickeln vor Mehr; Pfade führen auf den richtigen Tab', () => {
    expect(NAV_ITEMS.map((i) => i.key)).toEqual(['athleteToday', 'athleteTest', 'athletePerformance', 'athletePlan', 'athleteMore'])
    expect(navKeyForPath('/plan', 'solo', NAV_ITEMS)).toBe('athletePlan')
    expect(navKeyForPath('/plan/block', 'solo', NAV_ITEMS)).toBe('athletePlan')
    expect(navKeyForPath('/plan/heute', 'solo', NAV_ITEMS)).toBe('athletePlan')
    expect(navKeyForPath('/training', 'solo', NAV_ITEMS)).toBe('athletePlan')
    expect(navKeyForPath('/performance', 'solo', NAV_ITEMS)).toBe('athletePerformance')
    expect(navKeyForPath('/diagnostik', 'solo', NAV_ITEMS)).toBe('athleteTest')
  })
  test('auch ohne Bau-Schalter (hier: kein Vite-Umfeld) steht «Entwickeln»', () => {
    expect(navItemsFor('solo').map((i) => i.key)).toEqual(['athleteToday', 'athleteTest', 'athletePerformance', 'athletePlan', 'athleteMore'])
    expect(navItemsFor('coach')).toHaveLength(6)
  })
})

const seed = (page: import('@playwright/test').Page, withSession: boolean) =>
  page.evaluate((withS) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    data.athletes[0].profile.competition = { name: 'HYROX Frankfurt', on: new Date(Date.now() + 47 * 86_400_000).toISOString().slice(0, 10) }
    const today = new Date()
    const wd = ((today.getUTCDay() + 6) % 7) + 1
    const monday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (wd - 1) - 14)).toISOString().slice(0, 10)
    const now = new Date().toISOString()
    const session = { id: 's1', day: wd, ruleId: 'vo2_4x4', ruleVersion: '1.0.0', primaryIntent: 'VO2MAX', evidenceStrength: 'HIGH', evidenceSpecificity: 'EXTRAPOLATED', plannedDurationMin: 25, highIntensity: true, blocks: [{ type: 'interval', modality: 'mixed', repetitions: 4, workSeconds: 240, recoverySeconds: 180, intensity: { type: 'hr_percent_max', min: 90, max: 95 } }], retestMetric: 'countermovement_jump', coachModified: false, coachModificationReason: null, removed: false }
    data.athletes[0].trainingBlocks = withS ? [{ id: 'b1', family: 'combat_grappling', disciplineId: 'judo', phase: 'BUILD', startDay: monday, weeks: 6, retestMetrics: ['countermovement_jump'], sessions: [session], completions: [], status: 'active', createdAt: now, updatedAt: now }] : []
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, withSession)

test.describe('Bildschirm', () => {
  test('Training ist über Profil → Mehr erreichbar, Antippen öffnet den Hub', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    test.skip((page.viewportSize()?.width ?? 0) >= 1024, 'der Weg Profil → Mehr gehört zur Leiste; ab lg steht Training direkt in der Kopfzeile')
    await openDemo(page)
    await profileEntry(page).click()
    await page.getByTestId('profile-more').getByRole('link').click()
    await expect(page.locator('main a[href="/plan"]')).toHaveText('Training')
    await page.locator('main a[href="/plan"]').click()
    await expect(page).toHaveURL(/\/plan$/)
    await expect(page.getByTestId('plan-hub')).toBeVisible()
  })

  test('ohne Block: ruhiger Anfang mit einem Weg nach vorn, Weg-Seite verlinkt nur, was es gibt', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    await openDemo(page)
    await seed(page, false)
    await page.goto('/plan', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('hub-empty')).toBeVisible()
    await expect(page.getByTestId('hub-ready')).toHaveAttribute('href', '/plan/programme')
    await expect(page.getByTestId('hub-choose')).toHaveText(ADVICE_ON ? /berechnet/ : /^Plan wählen$/)
    await page.getByTestId('hub-choose').click()
    await expect(page.getByTestId('plan-way')).toBeVisible()
    await expect(page.getByTestId('way-library')).toHaveAttribute('href', '/plan/programme')
    await expect(page.getByTestId('way-template')).toHaveCount(0)
    await expect(page.getByTestId('way-own')).toHaveAttribute('href', '/plan/eigen')
    if (!ADVICE_ON) {
      await expect(page.getByTestId('way-computed')).toHaveCount(0)
      return
    }
    await page.getByTestId('way-computed').click()
    await expect(page).toHaveURL(/\/plan\/pruefung/)
    if (PLAN_LIVE) {
      // Im Betrieb gibt es am geschlossenen Tor keine Vorschau: der Weg führt zu den Tests.
      await expect(page.getByTestId('gate-closed')).toBeVisible()
      await expect(page.getByTestId('gate-plan-tests')).toBeVisible()
      await expect(page.getByTestId('gate-preview')).toHaveCount(0)
      return
    }
    await page.getByTestId('gate-compute').or(page.getByTestId('gate-preview')).click()
    await expect(page).toHaveURL(/\/plan\/neu/)
    await expect(page.getByTestId('plan-preview')).toBeVisible()
  })

  test('mit Block: Woche, vier Karten, Begründung mit Evidenz und Prüfstatus, Wettkampf-Zähler, Start führt in den Player', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    await openDemo(page)
    await seed(page, true)
    await page.goto('/plan', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('hub-block')).toBeVisible()
    await expect(page.getByTestId('hub-week')).toContainText('Woche 3 von 6')
    for (const id of ['hub-today', 'hub-weekcount', 'hub-goal', 'hub-retest', 'hub-why']) await expect(page.getByTestId(id)).toBeVisible()
    await expect(page.getByTestId('hub-why')).toContainText('Fachlich noch nicht geprüft')
    await expect(page.getByTestId('hub-block')).toContainText('Wettkampf in 47 Tagen')
    const text = await page.getByTestId('plan-hub').innerText()
    expect(text).not.toMatch(/planHub\.|plan\.[a-z]+\.|\{\{/)
    await page.getByTestId('hub-start').click()
    await expect(page.getByTestId('session-player')).toBeVisible()
  })

  test('kein seitliches Überlaufen, hell und dunkel, schmal', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await openDemo(page)
    await seed(page, true)
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
      await page.goto('/plan', { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('plan-hub')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    }
  })
})
