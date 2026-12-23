import { expect, test, type Browser, type Page } from '@playwright/test'
import { grantConsent } from '../src/domain/health'
import { withoutPrivate } from '../src/lib/store/foreignStore'
import type { StoredData } from '../src/lib/store/localStore'
import { AT, FakeServer, TRAINER, USER, device, filledStore, syncRun } from './syncServer'

/**
 * Vor dem Bestand eines anderen Kontos: Gesundheitsangaben und Gesundheitsnahes
 * sieht nur das Konto, dem er gehört. Der Bestand selbst bleibt vollständig.
 */

test.beforeEach(() => { test.setTimeout(120_000) })

const lab = { id: 'l1', day: '2026-12-01', marker: 'ferritin', value: 4817, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT }
function sick(): StoredData {
  const store = filledStore()
  const a = store.athletes[0]
  a.name = 'Ada'
  a.profile = { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT }
  a.health = { ...grantConsent(a.health, 'lab', AT), labs: [lab] }
  a.trainingBlocks = [{ completions: [{ pain: true, avgHr: 150, maxHr: 180, rpe: 7 }] }] as unknown as typeof a.trainingBlocks
  return store
}

async function changeAccount(browser: Browser, store: StoredData) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { page, context } = await device(browser, server, store)
  await syncRun(page)
  const as = async (user: string) => {
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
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
  await expect(page.getByTestId('foreign-store')).toContainText('nur dem Konto, dem er gehört')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].health.labs.length), 'der Bestand bleibt').toBe(1)
  await as(USER)
  expect(await labs(page)).toBeGreaterThan(0)
})

test('auch Schmerz, Puls und Körperbilder gehören dazu', () => {
  const store = sick()
  const shown = withoutPrivate(store).athletes[0]
  expect(shown.trainingBlocks[0].completions[0]).toMatchObject({ pain: false, avgHr: null, maxHr: null, rpe: 7 })
  expect(shown.health.labs).toEqual([])
  expect(shown.health.consents).toEqual([])
  expect(shown.peakWeeks).toEqual([])
  expect(shown.results).toEqual(store.athletes[0].results)
  expect(store.athletes[0].health.labs.length, 'nichts am Bestand geändert').toBe(1)
})
