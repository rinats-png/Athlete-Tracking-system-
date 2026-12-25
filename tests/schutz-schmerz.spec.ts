import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { proposeAdjustment, reviewFeedback } from '../src/domain/adaptation'
import { proposeOwnAdjustment } from '../src/domain/ownAdaptation'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { openDemo, PLAN_ON, PLAN_OFF_REASON, PLAN_LIVE, readDict, SKIP_ADVICE, ADVICE_OFF_REASON } from './helpers'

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
    expect(reviewFeedback(b, '2026-10-09', true)).toMatchObject({ reason: 'too_easy', suggestedPct: null })
    expect(reviewFeedback(b, '2026-10-09', false)).toMatchObject({ reason: 'too_easy_held', suggestedPct: null })
  })

  test('Entlasten und eigene Meldung bleiben unberührt', () => {
    expect(reviewFeedback(block(done('2026-10-06', 5), done('2026-10-08', 4)), '2026-10-09', false)).toMatchObject({ reason: 'too_hard', suggestedPct: -10 })
    expect(reviewFeedback(block(done('2026-10-06', 1, true)), '2026-10-09', false)).toMatchObject({ reason: 'pain', suggestedPct: -10 })
  })

  test('Schmerz aus einem früheren Block sperrt auch den neuen', () => {
    const old = { ...block(done('2026-10-05', 3, true)), id: 'a' }
    const now = { ...block(done('2026-10-07', 1), done('2026-10-08', 1)), id: 'b', startDay: '2026-10-06', sessions: [], weeks: 4 }
    expect(reviewFeedback(now, '2026-10-09', true, [old, now])).toMatchObject({ reason: 'pain', suggestedPct: -10 })
    expect(proposeAdjustment(now, 10, [], '2026-10-09', [old, now])).toMatchObject({ blocked: true, changes: [] })
    expect(proposeOwnAdjustment(now, 10, { today: '2026-10-09', bounds: {}, rules: [], blocks: [old, now] })).toMatchObject({ blocked: true })
    // Älter als 14 Tage sperrt nicht mehr.
    expect(proposeAdjustment(now, 10, [], '2026-10-25', [old, now]).blocked).toBe(false)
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
      // Die Einwilligung gehört dem Konto, das sie gegeben hat (`consentKey`).
      const key = `kydon.sensitive.consent.v1:${JSON.parse(localStorage.getItem('kydon.auth')!).user.id}`
      if (granted) localStorage.setItem(key, JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' }))
      else localStorage.removeItem(key)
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

  test('im Startblatt steht der Hinweis neben dem 2-für-2-Hinweis', async ({ page }) => {
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    const { materializePlan } = await import('../src/domain/library')
    const { moveOccurrence, occurrences } = await import('../src/domain/trainingBlock')
    const dir = new URL('../src/data/library/', import.meta.url)
    const read = (f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
    const exercises = read('exerciseRegistry.json')
    const index = read('programIndex.json')
    const p = index.plans.find((x: { plan_id: string }) => x.plan_id === 'PLN_STR_BASE_8W')
    const today = new Date().toISOString().slice(0, 10)
    const past = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10)
    const wd = (new Date().getUTCDay() + 6) % 7
    let b = materializePlan(p, read(`plans/${p.plan_id}.json`), index, exercises, { id: 'b-lib', startDay: past(wd), now: new Date().toISOString(), disciplineId: null })
    const o = occurrences(b).find((x) => x.week === 1 && (x.session.blocks[0] as { exerciseId?: string }).exerciseId === 'EX_STR_BAR_001_KNIEBEUGE')!
    if (o.date !== today) {
      const r = moveOccurrence(b, o.session.id, o.planned, today, today, new Date().toISOString())
      if (!r.ok) throw new Error(r.error)
      b = r.block
    }
    // Beide Tage vor dem Block: Fällt einer auf den Plantermin (freitags war es so), gilt die Einheit als erledigt.
    const reps = Math.max(...((o.session.blocks[0] as { reps: string }).reps.match(/\d+/g) ?? []).map(Number)) + 2
    const full = (day: string) => ({ ...done(day, 3), sessionId: o.session.id, feedback: null, sets: [{ part: 0, exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', set: 1, reps, weightKg: 100, rir: null, rpe: null, durationS: null, distanceM: null }] })
    await openDemo(page)
    await page.evaluate((block) => {
      localStorage.removeItem('kydon.sensitive.consent.v1')
      localStorage.removeItem('kydon.workout.active.v1')
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = [block]
      // Ein späteres freies Training mit der Übung liesse den Hinweis schweigen.
      d.athletes[0].workouts = []
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, { ...b, completions: [full(past(wd + 7)), full(past(wd + 3))] })
    await page.goto(`/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}&auto=1`, { waitUntil: 'domcontentloaded' })
    const sheet = page.getByTestId('start-sheet')
    await expect(sheet.locator('[data-testid^="start-sheet-progression"]').first()).toBeVisible()
    await expect(sheet.getByTestId('pain-unknown').first()).toBeVisible()
    const hint = sheet.locator('[data-testid^="start-sheet-progression"]').first()
    await expect(hint).toContainText('Keine Empfehlung')
    await expect(hint).toContainText('sauberer Technik')
  })
})
