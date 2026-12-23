import { expect, test, type Page } from '@playwright/test'
import { grantConsent, withdrawConsent } from '../src/domain/health'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { openGuest, readDict } from './helpers'

/**
 * Einwilligung «Symptome» und Steigerung: mit dem Widerruf gehen gemerkte
 * Beschwerden (`lib/pendingReports.ts`) samt ihrer Sperre, und das steht vorher
 * da. Ohne Einwilligung sagt jede Steigerung, dass KYDON nichts weiss; von
 * selbst ändert sich der Plan nie.
 */
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const STORE = 'kydon.data.v1'
const REPORTS = 'kydon.workout.reports.v1'
const USER = '00000000-0000-4000-8000-000000000001'
const AT = '2026-12-01T08:00:00.000Z'
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)

function block(pain = false): StoredTrainingBlock {
  const now = `${day(-20)}T08:00:00.000Z`
  const r = addOwnSession(createOwnBlock({ id: 'b-eigen', name: 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: day(-14), now }), { id: 's-heute', day: 1, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  const easy = (n: number, hurts: boolean) => ({ sessionId: 's-heute', day: day(n), durationMin: 45, rpe: 5, diarySessionId: null, avgHr: null, maxHr: null, feedback: 1, pain: hurts, planDay: null, sets: [], swaps: [] })
  return { ...r.block, completions: [easy(-6, pain), easy(-3, false)], sessions: [{ ...r.block.sessions[0], blocks: [{ type: 'exercise' as const, exerciseKey: null, name: 'Kreuzheben', sets: 3, reps: 5, load: '100 kg' }] }] } as StoredTrainingBlock
}
const read = (page: Page, key: string): Promise<Any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key)

async function seed(page: Page, opts: { consent: 'granted' | 'withdrawn' | 'missing'; reports?: boolean; savedPain?: boolean }) {
  await openGuest(page)
  const s = await read(page, STORE)
  const a = s.athletes.find((x: Any) => x.id === s.activeAthleteId)
  a.trainingBlocks = [block(opts.savedPain)]
  if (opts.consent !== 'missing') a.health = grantConsent(a.health, 'symptoms', AT)
  if (opts.consent === 'withdrawn') a.health = withdrawConsent(a.health, 'symptoms', AT)
  const report = { id: 'r1', athleteId: a.id, owner: USER, sessionId: 's-heute', blockId: 'b-eigen', slot: day(0), day: day(0), at: new Date(Date.now() - 60_000).toISOString(), title: 'Krafttag', pain: true, feedback: null, minutes: 20, sets: [], swaps: [], workoutId: null, ask: true }
  await page.evaluate(([k, v, r, w]) => {
    localStorage.setItem(k, v)
    if (w) localStorage.setItem(r, w)
  }, [STORE, JSON.stringify(s), REPORTS, opts.reports ? JSON.stringify([report]) : ''] as const)
}
const openWithdrawal = async (page: Page) => {
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('consent-symptoms').getByRole('button', { name: 'Widerrufen' }).click()
  await expect(page.getByTestId('consent-symptoms').getByRole('alert')).toBeVisible()
}
const plus10 = async (page: Page) => {
  await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('own-adjust-10').click()
  await expect(page.getByTestId('own-adjust-preview')).toBeVisible()
}

test.describe('Widerruf «Symptome»', () => {
  test('sagt vorher, dass die Pause endet; danach sind die gemerkten Beschwerden samt Sperre weg', async ({ page }) => {
    await seed(page, { consent: 'granted', reports: true })
    await plus10(page)
    await expect(page.getByTestId('own-adjust-blocked')).toBeVisible()
    await openWithdrawal(page)
    await expect(page.getByTestId('consent-ends-pause')).toHaveText('Damit endet auch eine Pause der Steigerung wegen Beschwerden.')
    await page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
    await expect.poll(() => read(page, REPORTS)).toBeNull()
    await plus10(page)
    await expect(page.getByTestId('own-adjust-blocked')).toHaveCount(0)
    await expect(page.getByTestId('pain-no-consent')).toBeVisible()
  })

  test('ohne Pause steht der Satz nicht da', async ({ page }) => {
    await seed(page, { consent: 'granted' })
    await openWithdrawal(page)
    await expect(page.getByTestId('consent-ends-pause')).toHaveCount(0)
  })

  test('hält eine im Plan gespeicherte Meldung die Pause, verspricht er ihr Ende nicht', async ({ page }) => {
    await seed(page, { consent: 'granted', reports: true, savedPain: true })
    await openWithdrawal(page)
    await expect(page.getByTestId('consent-ends-pause')).toHaveCount(0)
  })
})

test.describe('Steigerung ohne Einwilligung «Symptome»', () => {
  for (const consent of ['missing', 'withdrawn'] as const) {
    test(`${consent}: nie von selbst, nur nach «Übernehmen», mit dem Satz`, async ({ page }) => {
      await seed(page, { consent })
      await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('own-adjust-panel').getByTestId('pain-no-consent')).toHaveText('KYDON weiss nichts über Beschwerden. Steigere nur, wenn du beschwerdefrei bist.')
      await expect(page.getByTestId('own-adjust-suggested')).toHaveCount(0)
      await page.getByTestId('own-adjust-10').click()
      await expect(page.getByTestId('own-adjust-accept')).toBeVisible()
      const reps = async () => (await read(page, STORE)).athletes[0].trainingBlocks[0].sessions[0].blocks[0].reps
      expect(await reps()).toBe(5)
      await page.getByTestId('own-adjust-accept').click()
      await expect.poll(reps).toBe(6)
    })
  }

  test('mit Einwilligung steht der Satz nicht da', async ({ page }) => {
    await seed(page, { consent: 'granted' })
    await plus10(page)
    await expect(page.getByTestId('pain-no-consent')).toHaveCount(0)
  })

  test('beide Sätze in allen acht Sprachen', () => {
    for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da']) {
      expect(readDict(lang).adapt.painNoConsent, lang).toBeTruthy()
      expect(readDict(lang).health.consent.endsPause, lang).toBeTruthy()
    }
  })
})
