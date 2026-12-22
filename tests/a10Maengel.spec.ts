import { expect, test, type Page } from '@playwright/test'
import { fieldsForDose, setFieldsFor } from '../src/domain/library'
import { correctedSets, workoutFromSets } from '../src/domain/setLog'
import { customSession } from '../src/domain/freeSession'
import { createOwnBlock, mondayOf } from '../src/domain/trainingBlock'
import { exportPlan } from '../src/domain/planFile'
import { blocksFor } from '../src/domain/trainingPlan'
import { TRAINING_RULES } from '../src/data/trainingRules'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { openDemo, PLAN_ON, PLAN_OFF_REASON } from './helpers'

/** Mängel A10 der unabhängigen Abnahme; die Fälle in der Oberfläche stehen in `abnahme-training.spec.ts`. */
test('A10-2: eine Zeit- oder Streckenvorgabe bekommt ihr Feld', () => {
  const plank = setFieldsFor(['sets', 'reps_or_time', 'rpe', 'rir_optional', 'rest_s', 'added_load_optional'])
  expect(fieldsForDose(plank, '30 s')).toContain('durationS')
  expect(fieldsForDose(plank, '30 s')).not.toContain('reps')
  expect(fieldsForDose(plank, '8–10')).toEqual(plank)
  expect(fieldsForDose(['weightKg', 'reps', 'rpe'], '20 m')).toEqual(['weightKg', 'distanceM', 'rpe'])
  expect(fieldsForDose(['durationS', 'rpe'], '30 s')).toEqual(['durationS', 'rpe'])
})

const AID = '11111111-1111-4111-8111-111111111111'
const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' }
const NOW = '2026-10-27T10:00:00.000Z'
const today = () => new Date().toISOString().slice(0, 10)

async function signedIn(page: Page, handlers: { offers?: unknown[]; links?: unknown[] }) {
  const calls: string[] = []
  await page.addInitScript((u) => {
    localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'stub', user: u }))
  }, USER)
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url()
    const json = (body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    calls.push(url)
    if (url.includes('/auth/v1/user')) return json(USER)
    if (url.includes('/rpc/respond_plan_assignment') || url.includes('/rpc/set_plan_assignment_share')) return json(true)
    if (url.includes('/rpc/offer_plan_assignment')) return json(AID)
    if (url.includes('/rest/v1/coach_athlete_links')) return json(handlers.links ?? [])
    if (url.includes('/rest/v1/plan_assignments')) return json(url.includes('status=in.') ? (handlers.offers ?? []) : [])
    return json([])
  })
  return calls
}

const ruleSession = (ruleId: string, id: string, day: number) => {
  const r = TRAINING_RULES.find((x) => x.id === ruleId)!
  return { ...customSession(id, '', []), day, kind: 'rule' as const, ruleId: r.id, ruleVersion: r.version, primaryIntent: r.intent, evidenceStrength: r.evidence.strength, blocks: blocksFor(r) as never, retestMetric: r.retestMetric }
}
function ruleBlock(): StoredTrainingBlock {
  const b = createOwnBlock({ id: 'b-rule', name: 'Regelplan', family: 'hybrid', disciplineId: 'hyrox', phase: 'BUILD', weeks: 4, startDay: mondayOf(today()), now: NOW })
  b.sessions = [ruleSession('vo2_4x4', 'r1', 1), ruleSession('max_strength_80', 'r2', 3), ruleSession('rst_30m', 'r3', 5)]
  return b
}

test('A10-8: Korrektur im Log gilt für die Sätze der Erledigung, gelöschte fallen weg', () => {
  const sets = [1, 2].map((set) => ({ part: 0, exerciseId: 'x', name: 'x', set, reps: 5, weightKg: 100, rir: 8, rpe: null, durationS: null, distanceM: null }))
  const before = workoutFromSets(sets, { id: 'w', day: '2026-10-27', title: '', diarySessionId: 'd', now: NOW, newId: (() => { let n = 0; return () => `i${n++}` })(), legacyOf: () => undefined })!
  const after = { ...before, exercises: [{ ...before.exercises[0], sets: [{ ...before.exercises[0].sets[0], weightKg: 110 }] }] }
  // Der im Log auf 5 begrenzte RIR bleibt in der Erledigung, wie er erfasst wurde.
  expect(correctedSets(sets, before, after)).toEqual([{ ...sets[0], weightKg: 110 }])
})

test.describe('A10-4: Angebot mit Regeln, die nicht gelten', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  test('wird nicht als leerer Plan angenommen, sondern erklärt', async ({ page }) => {
    const payload = JSON.parse(exportPlan(ruleBlock()))
    await signedIn(page, { offers: [{ id: AID, athlete_id: 'ath-1', name: 'Vom Trainer', status: 'offered', share_done: false, share_results: false, share_hr: false, created_at: NOW, payload }] })
    await openDemo(page)
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].profile.disciplineId = null
      d.athletes[0].trainingBlocks = []
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    })
    await page.goto('/plan', { waitUntil: 'domcontentloaded' })
    await page.getByTestId(`offer-open-${AID}`).click()
    await expect(page.getByTestId('offer-empty')).toBeVisible()
    await expect(page.getByTestId(`offer-accept-${AID}`)).toBeDisabled()
    await expect(page.getByTestId(`offer-decline-${AID}`)).toBeEnabled()
  })
})
