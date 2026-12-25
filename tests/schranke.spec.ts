import { expect, test, type Browser, type Page } from '@playwright/test'
import { grantConsent } from '../src/domain/health'
import type { StoredData } from '../src/lib/store/localStore'
import { stubSession } from './helpers'
import { Geraet, KernServer } from './syncKern'
import { AT, FakeServer, TRAINER, USER, device, filledStore, leaveAnyway, syncRun, versperren } from './syncServer'

/**
 * Der Bestand eines anderen Kontos, der sich nicht beiseitelegen liess: Zu
 * sehen bekommt ihn nur das Konto, dem er gehört. Er selbst bleibt vollständig.
 */

test.beforeEach(() => { test.setTimeout(120_000) })

const lab = { id: 'l1', day: '2026-12-01', marker: 'ferritin', value: 4817, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT }
function sick(): StoredData {
  const store = filledStore()
  const a = store.athletes[0]
  a.name = 'Ada'
  a.profile = { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT }
  a.health = { ...grantConsent(a.health, 'lab', AT), labs: [lab] }
  const session = { id: 's1', day: 1, weekFrom: 1, weekTo: 2, kind: 'own', title: 'Einheit', blocks: [], note: '', ruleId: null, ruleVersion: null, primaryIntent: 'AEROBIC_BASE', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: 45, highIntensity: false, retestMetric: '', coachModified: false, coachModificationReason: null }
  a.trainingBlocks = [{ id: 'bf', name: 'Plan', family: 'hybrid', disciplineId: null, phase: 'BUILD', startDay: '2026-12-07', weeks: 2, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, sessions: [session], completions: [{ sessionId: 's1', day: '2026-12-07', durationMin: 45, rpe: 7, diarySessionId: null, avgHr: 150, maxHr: 180, feedback: null, pain: true, planDay: null, sets: [], swaps: [] }], libraryPlanId: null, libraryVersion: null, planVersion: 1, adjustments: [], moves: [], status: 'active', createdAt: AT, updatedAt: AT }] as unknown as typeof a.trainingBlocks
  return store
}

async function changeAccount(browser: Browser, store: StoredData) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { page, context } = await device(browser, server, store)
  await syncRun(page)
  await versperren(page)
  const as = async (user: string) => {
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
    await leaveAnyway(page)
    await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
    await context.unroute('**/*.supabase.co/**')
    await server.attach(context, user)
    await page.getByLabel('E-Mail').fill('pruef@baseline.test')
    await page.getByLabel('Passwort').fill('einLangesPasswort')
    await page.getByRole('button', { name: 'Anmelden' }).click()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth') != null), { timeout: 20_000 }).toBe(true)
    await page.waitForTimeout(500)
  }
  return { page, as }
}
const labs = async (page: Page) => {
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1_000)
  return page.getByText('4817').or(page.getByText('4.817')).or(page.getByText('4’817')).count()
}

test('Laborwerte von A: B sieht sie nicht, A sieht sie nach der Rückkehr wieder', async ({ browser }) => {
  const store = sick()
  store.athletes[0].trainingBlocks = []
  const { page, as } = await changeAccount(browser, store)
  expect(await labs(page)).toBeGreaterThan(0)
  await as(TRAINER)
  expect(await labs(page)).toBe(0)
  await expect(page.getByTestId('foreign-store')).toContainText('Bestand eines anderen Kontos')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].health.labs.length), 'der Bestand bleibt').toBe(1)
  await as(USER)
  expect(await labs(page)).toBeGreaterThan(0)
})

test('auch Schmerz, Puls und Körperbilder gehören dazu: gelesen wird davon nichts', async () => {
  const store = sick()
  const g = await Geraet.neu(new KernServer(), store, USER)
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  expect(g.k.loadData().data.athletes.map((a) => [a.name, a.health.labs.length, a.trainingBlocks.length]), 'Gegenprobe: das eigene Konto liest alles').toEqual([['Ada', 1, 1]])
  g.speicher.setItem('kydon.auth', JSON.stringify(stubSession(undefined, TRAINER)))
  expect(JSON.stringify(g.k.loadData())).not.toMatch(/Ada|4817|"pain":true|"avgHr":150/)
  expect(g.speicher.getItem('kydon.data.v1'), 'nichts am Bestand geändert').toContain('4817')
})
