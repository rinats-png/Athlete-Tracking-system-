import { expect, test, type Page } from '@playwright/test'
import { reviewFeedback } from '../src/domain/adaptation'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { openDemo, PLAN_ON, PLAN_OFF_REASON, PLAN_LIVE, readDict } from './helpers'

/**
 * Schmerzmeldung auf dem zweiten Gerät (docs/forschung/schwellen/vorschlaege.md,
 * L19): ohne Einwilligung bleibt die Marke auf dem meldenden Gerät. «Kein
 * Schmerz» heisst dann «unbekannt». KYDON-Regel, nicht wissenschaftlich geprüft.
 */

const done = (day: string, feedback: number, pain = false) => ({ sessionId: day, day, durationMin: 45, rpe: 7, diarySessionId: null, avgHr: null, maxHr: null, feedback, pain, planDay: null, sets: [], swaps: [] })
const block = (...completions: ReturnType<typeof done>[]) => ({ startDay: '2026-10-01', completions }) as unknown as StoredTrainingBlock

test.describe('Regel', () => {
  test('ohne sichtbare Schmerzangaben kein Vorschlag zum Steigern', () => {
    const b = block(done('2026-10-06', 1), done('2026-10-08', 2))
    expect(reviewFeedback(b, '2026-10-09', true)).toMatchObject({ reason: 'too_easy', suggestedPct: 10 })
    expect(reviewFeedback(b, '2026-10-09', false)).toMatchObject({ reason: 'too_easy_held', suggestedPct: null })
  })

  test('Entlasten und eigene Meldung bleiben unberührt', () => {
    expect(reviewFeedback(block(done('2026-10-06', 5), done('2026-10-08', 4)), '2026-10-09', false)).toMatchObject({ reason: 'too_hard', suggestedPct: -10 })
    expect(reviewFeedback(block(done('2026-10-06', 1, true)), '2026-10-09', false)).toMatchObject({ reason: 'pain', suggestedPct: -10 })
  })

  for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da']) {
    test(`${lang}: die Texte stehen im Wörterbuch`, () => {
      expect(readDict(lang).adapt.painUnknown).toBeTruthy()
      expect(readDict(lang).adapt.review.too_easy_held).toContain('{{n}}')
    })
  }
})

test.describe('Bildschirm', () => {
  test.skip(!PLAN_ON || PLAN_LIVE, PLAN_OFF_REASON)
  const startOwnBlock = async (page: Page, consent: boolean) => {
    await openDemo(page)
    await page.evaluate((granted) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      Object.assign(data.athletes[0].profile, { disciplineId: 'judo', trainingAgeYears: 6, maxHr: 195 })
      data.athletes[0].trainingBlocks = []
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
      if (granted) localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' }))
      else localStorage.removeItem('kydon.sensitive.consent.v1')
    }, consent)
    await page.goto('/plan/vorlagen/grappling_gpp/anpassen', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('fit-adopt').click()
    await expect(page.getByTestId('own-adjust-panel')).toBeVisible()
  }

  test('ohne Einwilligung steht der Hinweis über Vorschlag und Wunsch', async ({ page }) => {
    await startOwnBlock(page, false)
    await expect(page.getByTestId('own-adjust-panel').getByTestId('pain-unknown')).toContainText('in den letzten 14 Tagen Schmerzen')
  })

  test('mit Einwilligung steht er nicht da', async ({ page }) => {
    await startOwnBlock(page, true)
    await expect(page.getByTestId('pain-unknown')).toHaveCount(0)
  })

  test('auch am Bibliotheksplan', async ({ page }) => {
    await openDemo(page)
    await page.goto('/plan/programme/PLN_STR_BASE_8W', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /Plan starten/ }).click()
    await expect(page.getByTestId('adjust-panel').getByTestId('pain-unknown')).toBeVisible()
  })
})
