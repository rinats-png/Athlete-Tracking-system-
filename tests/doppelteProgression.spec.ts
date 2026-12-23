import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { DOUBLE_PROGRESSION, PROGRESSION_RULES, PROGRESSION_SOURCES, YOUTH_TECHNIQUE_FIRST } from '../src/data/progressionRules'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { doubleProgression, loadHint, rangeOf } from '../src/domain/progression'
import { reviewFeedback } from '../src/domain/adaptation'
import { occurrences } from '../src/domain/trainingBlock'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { openDemo } from './helpers'

/** Nr. 2 Doppelte Progression mit Reserve und Nr. 14 Nachwuchs, Technik vor Last (docs/training/METHODENSTAND.md). */
const SQUAT = 'EX_STR_BAR_001_KNIEBEUGE'
const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
type S = { reps: number | null; kg?: number | null; rir?: number | null; kind?: 'warmup' | 'drop' }
const done = (ago: number, sets: S[], sessionId = 'frueher') => ({ sessionId, day: day(ago), durationMin: 50, rpe: 7, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay: null, swaps: [], sets: sets.map((s, i) => ({ part: 0, exerciseId: SQUAT, name: 'Kniebeuge', set: i + 1, reps: s.reps, weightKg: s.kg === undefined ? 80 : s.kg, rir: s.rir === undefined ? 2 : s.rir, rpe: null, durationS: null, distanceM: null, ...(s.kind ? { kind: s.kind } : {}) })) })
const three = (...reps: number[]) => reps.map((n) => ({ reps: n }))
const before = (id = 'frueher', reps = '6–8', note = '') => ({ id, note, removed: true, weekFrom: 1, weekTo: null, blocks: [{ type: 'library_exercise', exerciseId: SQUAT, reps, sets: 3 }] })
const block = (completions: unknown[], sessions: unknown[] = [before()], over: object = {}) => [{ id: 'b', status: 'active', startDay: day(10), weeks: 4, sessions, completions, adjustments: [], ...over }] as never
const planned = { reps: '6–8', sets: 3 }
const stateOf = (sets: S[]) => doubleProgression(DOUBLE_PROGRESSION, SQUAT, block([done(3, sets)]), planned)?.state ?? null

test('Nr. 2 Regel: erst jeder Satz am oberen Ende mit Reserve, dann mehr Last', () => {
  expect(stateOf(three(8, 8, 8))).toBe('raise')
  expect(stateOf(three(8, 8, 6))).toBe('hold')
  // Zwei von drei geplanten Sätzen genügen nicht.
  expect(stateOf(three(8, 8))).toBe('hold')
  expect(stateOf([{ reps: 8 }, { reps: 8 }, { reps: 8, rir: 1 }])).toBe('close')
  expect(stateOf([{ reps: 8 }, { reps: 8 }, { reps: 8, rir: null }])).toBe('reserve')
  // Aufwärmen zählt nicht; gemischte Last, Reduktionssätze und Übungen ohne Last sagen nichts.
  expect(stateOf([{ reps: 12, kg: 40, kind: 'warmup' }, ...three(8, 8, 8)])).toBe('raise')
  expect(stateOf([{ reps: 8 }, { reps: 8 }, { reps: 8, kg: 60 }])).toBeNull()
  expect(stateOf([...three(8, 8, 8), { reps: 8, kind: 'drop' }])).toBeNull()
  expect(stateOf([{ reps: 8, kg: null }])).toBeNull()
  // Nur eine Spanne ist eine doppelte Progression.
  expect([rangeOf('6–8'), rangeOf('10-12 pro Seite'), rangeOf('8'), rangeOf('30–40 s'), rangeOf(null)]).toEqual([[6, 8], [10, 12], null, null, null])
  // Unter der Spanne war die Last zu schwer: kein «bleib dabei».
  expect(stateOf(three(8, 8, 5))).toBeNull()
  // Damals galt eine andere Vorgabe, oder die Übung war nur ein Ersatz.
  expect(doubleProgression(DOUBLE_PROGRESSION, SQUAT, block([done(3, three(12, 12, 12))], [before('frueher', '10–12')]), planned)).toBeNull()
  expect(doubleProgression(DOUBLE_PROGRESSION, SQUAT, block([done(3, three(8, 8, 8))], []), planned)).toBeNull()
})

test('Genau ein Hinweis: Sperren, Altersschutz und Schalter gehen vor', () => {
  const ctx = (over: object = {}) => ({ mode: 'preview' as const, rules: { twoForTwo: PROGRESSION_RULES[0], double: DOUBLE_PROGRESSION, youth: YOUTH_TECHNIQUE_FIRST }, minor: false, exerciseId: SQUAT, planned, hasReserve: true, lastDay: day(3), today: day(0), session: { id: 's', note: null } as never, blocks: block([done(3, three(8, 8, 8))]), ...over })
  expect(loadHint(ctx())).toMatchObject({ kind: 'double', state: 'raise', top: 8, weightKg: 80 })
  // Unter 18 nie ein Hinweis aus Zahlen, auch nicht aus der 2-für-2-Regel.
  const strong = block([done(3, three(10, 10, 10)), done(6, three(10, 10, 10))])
  expect(loadHint(ctx({ blocks: strong, hasReserve: false }))).toMatchObject({ kind: 'two_for_two' })
  expect(loadHint(ctx({ blocks: strong, minor: true }))).toEqual({ kind: 'youth' })
  // Die 2-für-2-Regel vergleicht nur Gleiches: andere Vorgabe damals, leichter letzter Satz, Reduktionssatz.
  const twice = (sets: S[], session = before()) => block([done(3, sets), done(6, sets)], [session])
  expect(loadHint(ctx({ hasReserve: false, blocks: twice(three(12, 12, 12), before('frueher', '12–15')) }))).toBeNull()
  expect(loadHint(ctx({ hasReserve: false, blocks: twice([{ reps: 5 }, { reps: 5 }, { reps: 10, kg: 50 }]) }))).toBeNull()
  expect(loadHint(ctx({ hasReserve: false, blocks: twice([{ reps: 6 }, { reps: 6 }, { reps: 12, kg: 45, kind: 'drop' }]) }))).toBeNull()
  // Damals nur Ersatz (die Einheit plante etwas anderes) oder ohne eingetragene Last: Stille.
  const other = { ...before(), blocks: [{ type: 'library_exercise', exerciseId: 'EX_X', reps: '12–15', sets: 3 }] }
  expect(loadHint(ctx({ hasReserve: false, blocks: twice(three(12, 12, 12), other as never) }))).toBeNull()
  expect(loadHint(ctx({ hasReserve: false, blocks: twice([{ reps: 12, kg: null }, { reps: 12, kg: null }]) }))).toBeNull()
  expect(loadHint(ctx({ mode: 'live', minor: true }))).toBeNull()
  // Entlastungswoche, Schmerz, lange Pause und ein Bau ohne Vorschau: Stille, auch kein «bleib bei der Last».
  expect(loadHint(ctx({ session: { id: 's', note: 'reduced' } }))).toBeNull()
  expect(loadHint(ctx({ blocks: block([{ ...done(3, three(8, 8, 6)), pain: true }]) }))).toBeNull()
  expect(loadHint(ctx({ blocks: block([done(20, three(8, 8, 8))]) }))).toBeNull()
  expect(loadHint(ctx({ mode: 'live' }))).toBeNull()
  // Danach frei mit anderer Last trainiert: «bleib bei 80 kg» passte nicht mehr zum Vorschlag im Feld.
  expect(loadHint(ctx({ lastDay: day(1) }))).toBeNull()
  expect(loadHint(ctx({ blocks: strong, lastDay: day(1) }))).toBeNull()
  // Oberes Ende weit überschritten, aber ohne Reserve: «bleib dabei» geht der 2-für-2-Regel vor.
  const spent = [1, 2, 3].map(() => ({ reps: 10, rir: 0 }))
  expect(loadHint(ctx({ blocks: block([done(3, spent), done(6, spent)]) }))).toMatchObject({ kind: 'double', state: 'close' })
  // Freie Einheit (in keinem Block): «zu schwer» und die Entlastungswoche des aktiven Blocks gelten auch dort.
  const hard = [{ ...done(3, three(8, 8, 8)), feedback: 5 }, { ...done(6, three(8, 8, 8)), feedback: 5 }]
  expect(loadHint(ctx({ session: { id: 'frei', note: '' }, blocks: block(hard) }))).toBeNull()
  expect(loadHint(ctx({ session: { id: 'frei', note: '' }, blocks: block([done(3, three(8, 8, 8))], [before(), { ...before('x', '6–8', 'reduced'), removed: false }]) }))).toBeNull()
  // Die letzte Einheit war eine Entlastung: ihre leichte Last sagt nichts.
  expect(loadHint(ctx({ blocks: block([done(3, three(8, 8, 8), 'd')], [before('d', '6–8', 'reduced')]) }))).toBeNull()
  for (const rule of [DOUBLE_PROGRESSION, YOUTH_TECHNIQUE_FIRST]) {
    expect(rule.review.state).toBe('unreviewed')
    expect(rule.evidence.limitations.length).toBeGreaterThan(0)
    expect(rule.evidence.sourceIds.every((id) => PROGRESSION_SOURCES[id])).toBe(true)
  }
})

test('Nr. 14 Rückmeldung «zu leicht» unter 18: kein Vorschlag zur Steigerung, «zu schwer» bleibt', () => {
  const rated = (feedback: number) => (block([1, 2].map((d) => ({ ...done(d, three(8, 8, 8)), feedback }))) as StoredTrainingBlock[])[0]
  expect(reviewFeedback(rated(1), day(0))).toMatchObject({ reason: 'too_easy', suggestedPct: null })
  expect(reviewFeedback(rated(1), day(0), true, undefined, true)).toMatchObject({ reason: 'easy_minor', suggestedPct: null })
  // Schmerz geht auch unter 18 vor.
  const hurt = rated(1) as unknown as { completions: object[] }
  expect(reviewFeedback({ ...hurt, completions: hurt.completions.map((c) => ({ ...c, pain: true })) } as never, day(0), true, undefined, true)).toMatchObject({ reason: 'pain', suggestedPct: -10 })
  // Schutz unter 18 gilt auch, wenn Schmerzangaben anderer Geräte fehlen.
  expect(reviewFeedback(rated(1), day(0), false, undefined, true)).toMatchObject({ reason: 'easy_minor', suggestedPct: null })
  expect(reviewFeedback(rated(5), day(0), true, undefined, true)).toMatchObject({ reason: 'too_hard', suggestedPct: -10 })
})

const dir = new URL('../src/data/library/', import.meta.url)
const read = <T,>(f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as T

/** Heutige Einheit mit der Kniebeuge, 3 × 6–8, dazu frühere Einheiten. */
async function openSession(page: Page, completions: unknown[], birthDate?: string) {
  const index = read<ProgramIndex>('programIndex.json')
  const plan = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
  const b = materializePlan(plan, read<PlanWeek[]>(`plans/${plan.plan_id}.json`), index, read<LibraryExercise[]>('exerciseRegistry.json'), { id: 'b-lib', startDay: day(((new Date().getUTCDay() + 6) % 7)), now: new Date().toISOString(), disciplineId: null })
  const session = b.sessions.find((s) => (s.blocks[0] as { exerciseId?: string }).exerciseId === SQUAT)!
  Object.assign(session.blocks[0], { reps: '6–8', sets: 3 })
  Object.assign(session, { note: '' })
  b.sessions.push({ ...structuredClone(session), id: 'frueher', removed: true })
  await openDemo(page)
  await page.evaluate(([bl, birth]) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = [bl]
    d.athletes[0].workouts = []
    if (birth) d.athletes[0].profile.birthDate = birth
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, [{ ...b, completions }, birthDate ?? null] as const)
  const planned = occurrences(b).find((o) => o.session.id === session.id)!.planned
  await page.goto(`/plan/heute?s=${encodeURIComponent(session.id)}&d=${planned}`, { waitUntil: 'domcontentloaded' })
}

test('Nr. 2 Bildschirm: 8 · 8 · 6 hält die Last, 8 · 8 · 8 mit Reserve nennt den Schritt ohne Betrag', async ({ page }) => {
  test.skip(process.env.VITE_TRAINING_PLAN !== 'preview' || process.env.VITE_PLAN_ADVICE !== 'preview', 'nur im Vorschaubau sichtbar')
  await openSession(page, [done(3, three(8, 8, 6))])
  const card = page.getByTestId('setlog-double')
  await expect(card).toHaveAttribute('data-state', 'hold')
  await expect(card).toContainText('8 · 8 · 6 mit 80 kg')
  await expect(card).toContainText('ungeprüft')
  await openSession(page, [done(3, three(8, 8, 8))])
  await expect(card).toHaveAttribute('data-state', 'raise')
  await expect(card).toContainText('entscheidest du')
  // Die Last bleibt, wie sie war: nichts wird für den Athleten erhöht.
  await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('80')
  await expect(page.getByTestId('setlog-progression')).toHaveCount(0)
})

test('Nr. 2 Bildschirm ohne Vorschlagsschalter: kein Hinweis zur Last, die letzte Last bleibt stehen', async ({ page }) => {
  test.skip(process.env.VITE_TRAINING_PLAN !== 'preview' || process.env.VITE_PLAN_ADVICE === 'preview', 'nur im Bau wie die Auslieferung')
  await openSession(page, [done(3, three(10, 10, 10)), done(6, three(10, 10, 10))])
  await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('80')
  await expect(page.getByTestId('setlog-double')).toHaveCount(0)
  await expect(page.getByTestId('setlog-progression')).toHaveCount(0)
})

test('Nr. 14 Bildschirm: unter 18 steht «Technik vor Last» statt einer Steigerung', async ({ page }) => {
  test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'nur im Vorschaubau sichtbar')
  await openSession(page, [done(3, three(10, 10, 10)), done(6, three(10, 10, 10))], day(15 * 365))
  await expect(page.getByTestId('setlog-youth')).toContainText('unter Aufsicht')
  await expect(page.getByTestId('setlog-double')).toHaveCount(0)
  await expect(page.getByTestId('setlog-progression')).toHaveCount(0)
})
