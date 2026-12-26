import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openDemo, querBlickDannHochkant } from './helpers'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { occurrences } from '../src/domain/trainingBlock'
import { cyclicSportOf, startPlanOf, strengthSheet } from '../src/domain/trainingStart'
import { clampTarget, distanceFromPlan, formatMinSec, paceFromKnownDistance, paceFromTest, parseClockInput, parseRunTarget, parseTarget, restKindFromPlan, segmentTargetS, targetFromPlan, timeTrialOf } from '../src/domain/targetPace'
import { PACE_RULES } from '../src/data/paceRules'
import { FORGOTTEN_HOURS, forgottenElapsedS, isForgotten, parseActiveWorkout, pauseWorkout, startWorkout, touchWorkout } from '../src/domain/activeWorkout'
import { forgottenWorkout } from '../src/domain/forgottenWorkout'
import { carryForward, lastSetsAnywhere } from '../src/domain/setLog'
import { finishSegmentByHand, normalizeIntervals, startRun } from '../src/domain/runTrack'
import { exerciseStageImage, NEUTRAL_SPORT_IMAGE } from '../src/data/visuals'

/** «Training starten» (docs/training-starten.md): Arten, Blatt, Zielwerte, 3-h-Regel, Bilder und Werte im Vollbild. */

const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]
const H = 3_600_000
const THRUSTER = 'EX_OLY_076_FRONT_SQUAT_THRUSTER'
const BENCH_DB = 'EX_STR_ACC_018_KURZHANTEL_BANKDRUCKEN'

const libEx = (exerciseId: string, name: string, sets: number, reps: string) => ({ type: 'library_exercise' as const, exerciseId, name, sets, reps, rpe: 7, restS: 120, intensity: null, intent: 'LOWER_BODY_SQUAT', role: 'primary' as const, ruleId: null, note: '' })
const cond = (modality: string, description: string, durationMin: number | null = null) => ({ type: 'library_conditioning' as const, modality, description, durationMin, distance: null, zone: null, note: '' })

test.describe('Training starten: Fachlogik', () => {
  test('Art, Blatt und Ziel je Einheit (Tabelle «Arten und Einstellungen»)', () => {
    expect(startPlanOf({ blocks: [libEx(THRUSTER, 'Thruster', 5, '6')] }, true)).toMatchObject({ kind: 'strength', sheet: true, target: 'sets' })
    expect(startPlanOf({ blocks: [libEx('EX_BW_034_LIEGESTUTZ', 'Liegestütz', 3, '10')] }, false)).toMatchObject({ kind: 'bodyweight', sheet: false, target: 'sets' })
    expect(startPlanOf({ blocks: [cond('LAUFEN', '6 × 800 m, Pause 400 m Trab')] }, false)).toMatchObject({ kind: 'run_intervals', sheet: true, target: 'run' })
    expect(startPlanOf({ blocks: [cond('LAUFEN', 'GA1-Lauf', 40)] }, false)).toMatchObject({ kind: 'run_steady', sheet: true, target: 'run' })
    expect(startPlanOf({ blocks: [cond('ASSAULT_BIKE', '6 × 30 s zügig / 90 s locker')] }, false)).toMatchObject({ kind: 'clock', sheet: false, target: 'clock' })
    expect(startPlanOf({ blocks: [libEx(THRUSTER, 'Thruster', 5, '6'), cond('LAUFEN', '4 × 400 m, Pause 90 s')] }, true)).toMatchObject({ kind: 'mixed', sheet: true, target: 'sets' })
    expect(startPlanOf({ blocks: [cond('MOBILITAET', 'TS27: EX_MOB_097 je 2×30 s', 10)] }, false)).toMatchObject({ kind: 'easy', sheet: false, target: 'time' })
    expect(startPlanOf({ blocks: [cond('BIKE', 'Aerobe Basis, niedrig dosiert (K5)', 40)] }, false)).toMatchObject({ kind: 'cyclic', sheet: true, target: 'time', sport: 'bike' })
    expect(startPlanOf({ blocks: [cond('RUDERERGOMETER', 'Technik-Finisher locker', 10)] }, false)).toMatchObject({ kind: 'cyclic', sport: 'row' })
    expect(startPlanOf({ blocks: [{ type: 'interval', modality: 'run', repetitions: 4, workSeconds: 240, recoverySeconds: 180, intensity: { type: 'hr_percent_max', min: 90, max: 95 } }] }, false)).toMatchObject({ kind: 'steps', sheet: false, target: 'steps' })
    expect(cyclicSportOf('SCHWIMMEN')).toBe('swim')
    expect(cyclicSportOf('LAUFEN')).toBeNull()
  })

  test('jede Einheit der Bibliothek hat einen Startweg; Kraft und Lauf mit Blatt', () => {
    let n = 0
    for (const p of index.plans) {
      const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b', startDay: '2026-10-26', now: '2026-10-27T10:00:00Z', disciplineId: null })
      for (const s of block.sessions) {
        const plan = startPlanOf(s, true)
        n++
        if (s.blocks.some((b) => b.type === 'library_exercise')) expect(plan.target, s.id).toBe('sets')
        if (plan.target === 'run' || plan.kind === 'strength' || plan.kind === 'cyclic') expect(plan.sheet).toBe(true)
        if (plan.kind === 'clock' || plan.kind === 'easy') expect(plan.sheet).toBe(false)
      }
    }
    expect(n).toBeGreaterThan(100)
  })

  test('Kraftblatt: Wdh. und Sätze aus dem Plan, Gewicht vom letzten Mal; gemischt nur der erste Kraftblock', () => {
    const session = { blocks: [libEx(THRUSTER, 'Thruster', 5, '6'), libEx(BENCH_DB, 'KH-Bank', 4, '8–10'), cond('LAUFEN', '4 × 400 m'), libEx('EX_BW_044_BURPEE', 'Burpee', 3, '12')] }
    const parts = strengthSheet(session, (i) => ({ name: `p${i}`, load: i !== 3, last: i === 0 ? { weightKg: 40, reps: 5, sets: 4 } : null }), true)
    expect(parts.map((p) => p.part)).toEqual([0, 1])
    expect(parts[0]).toMatchObject({ weightKg: 40, reps: 6, sets: 5, load: true })
    expect(parts[1]).toMatchObject({ weightKg: null, reps: 8, sets: 4 })
    const all = strengthSheet(session, (i) => ({ name: `p${i}`, load: i !== 3, last: null }), false)
    expect(all.map((p) => p.part)).toEqual([0, 1, 3])
    expect(all[2]).toMatchObject({ load: false, weightKg: null })
  })

  test('Zielwerte: Eingabe, Plan, Abschnittszeit, Pace aus bekannter Strecke', () => {
    expect(parseClockInput('4:30')).toBe(270)
    expect(parseClockInput('4.05')).toBe(245)
    expect(parseClockInput('4:75')).toBeNull()
    expect(parseClockInput('abc')).toBeNull()
    expect(parseTarget('watt', '210')).toBe(210)
    expect(parseTarget('watt', '5')).toBeNull()
    expect(parseTarget('split_500', '2:05')).toBe(125)
    expect(parseTarget('split_100', '1:50')).toBe(110)
    expect(clampTarget('pace_km', 60)).toBeNull()
    expect(formatMinSec(216)).toBe('3:36')
    expect(targetFromPlan('pace_km', '5 × 1000 m @ 4:10 min/km, Pause 2 min')).toBe(250)
    expect(targetFromPlan('pace_km', '6 × 800 m, Pause 400 m Trab')).toBeNull()
    expect(targetFromPlan('watt', 'Aerobe Basis 180 W')).toBe(180)
    expect(targetFromPlan('split_500', '3 × 6 min @ 2:05/500 m')).toBe(125)
    expect(segmentTargetS(270, 800)).toBe(216)
    expect(segmentTargetS(null, 800)).toBeNull()
    expect(paceFromKnownDistance(800, 200)).toBe(250)
    expect(paceFromKnownDistance(null, 200)).toBeNull()
    expect(parseRunTarget('dist', '10')).toBe(10000)
    expect(parseRunTarget('dur', '45')).toBe(45)
    expect(parseRunTarget('seg', '3:36')).toBe(216)
    expect(parseRunTarget('pace', '4:30')).toBe(270)
    expect(distanceFromPlan('Tempodauerlauf 8 km')).toBe(8000)
    expect(restKindFromPlan('6 × 800 m, Pause 400 m Trab')).toBe('jog')
    expect(restKindFromPlan('Pause 2 min')).toBeNull()
  })

  test('Zielpace aus Test nur nach Riegel, nur in der Vorschau, nur 1,5–42,2 km, nur mit jungem Test', () => {
    const rule = PACE_RULES[0]
    expect(rule.review.state).toBe('unreviewed')
    expect(rule.evidence.sourceIds.length).toBeGreaterThan(0)
    const t5k = timeTrialOf({ testSlug: 'run_5k', performedAt: '2026-09-01T08:00:00Z', values: { durationSeconds: 1200 } })!
    expect(t5k).toMatchObject({ distanceM: 5000, seconds: 1200, day: '2026-09-01' })
    const cooper = timeTrialOf({ testSlug: 'cooper_12min', performedAt: '2026-08-01T08:00:00Z', values: { distanceM: 3000 } })!
    expect(cooper).toMatchObject({ distanceM: 3000, seconds: 720 })
    expect(timeTrialOf({ testSlug: 'cmj', performedAt: '2026-08-01T08:00:00Z', values: { heightCm: 40 } })).toBeNull()
    // 5 km in 20:00 → 10 km nach Riegel: 1200 · 2^1,06 = 2501 s → 250 s/km.
    const ten = paceFromTest([t5k, cooper], 10000, rule, 'preview', '2026-10-28')!
    expect(ten.trial.testSlug).toBe('run_5k')
    expect(ten.paceSPerKm).toBe(250)
    // Im Bau ohne Vorschau: keine ungeprüfte Ableitung.
    expect(paceFromTest([t5k], 10000, rule, 'live', '2026-10-28')).toBeNull()
    expect(paceFromTest([t5k], 10000, rule, 'off', '2026-10-28')).toBeNull()
    // 800-m-Abschnitte liegen ausserhalb der Quelldaten.
    expect(paceFromTest([t5k], 800, rule, 'preview', '2026-10-28')).toBeNull()
    // Zu alt.
    expect(paceFromTest([t5k], 10000, rule, 'preview', '2027-10-28')).toBeNull()
  })

  test('3-h-Regel: Aktivität vermerkt, vergessen nach drei Stunden, Zeit bis zur letzten Aktivität', () => {
    expect(FORGOTTEN_HOURS).toBe(3)
    let w = startWorkout({ kind: 'free', title: 'Kraft', path: '/plan/frei', now: 0 })
    w = touchWorkout(w, 40 * 60_000)
    expect(touchWorkout(w, 10).lastActiveAt).toBe(40 * 60_000)
    expect(isForgotten(w, 40 * 60_000 + 3 * H - 1)).toBe(false)
    expect(isForgotten(w, 40 * 60_000 + 3 * H)).toBe(true)
    expect(forgottenElapsedS(w)).toBe(2400)
    // Pause vor der letzten Aktivität: die Pause zählt nicht.
    expect(forgottenElapsedS(pauseWorkout(w, 30 * 60_000))).toBe(1800)
    // Alter Zwischenstand ohne Feld: der Start gilt.
    const old = parseActiveWorkout({ v: 1, kind: 'clock', title: 'Uhr', path: '/plan/uhr', startedAt: 0, pausedMs: 0, pausedAt: null, restEnd: null, data: null })!
    expect(old.lastActiveAt).toBeUndefined()
    expect(isForgotten(old, 3 * H)).toBe(true)
    expect(forgottenElapsedS(old)).toBe(0)
  })

  test('vergessene Einheit: Dauer und Sätze ins Trainingslog, keine erfundene Anstrengung; ohne Inhalt nichts', () => {
    let n = 0
    const ctx = { id: 'w1', now: '2026-10-28T12:00:00.000Z', newId: () => `id${n++}`, legacyOf: () => undefined, note: 'auto' }
    const sets = [{ part: 0, exerciseId: THRUSTER, name: 'Thruster', set: 1, reps: 6, weightKg: 40, rir: null, rpe: null, durationS: null, distanceM: null }]
    const w = touchWorkout(startWorkout({ kind: 'plan', title: 'Hybrid-Kraft', path: '/plan/heute?s=a', now: Date.parse('2026-10-28T08:00:00Z'), data: { sets } }), Date.parse('2026-10-28T08:42:00Z'))
    const entry = forgottenWorkout(w, ctx)!
    expect(entry).toMatchObject({ day: '2026-10-28', durationMin: 42, rpe: null, diarySessionId: null, note: 'auto', title: 'Hybrid-Kraft' })
    expect(entry.exercises[0].sets[0]).toMatchObject({ reps: 6, weightKg: 40 })
    expect(forgottenWorkout(startWorkout({ kind: 'clock', title: 'Uhr', path: '/plan/uhr', now: 0 }), ctx)).toBeNull()
    // Kaputte Sätze im Zwischenstand werden verworfen, nicht gespeichert.
    const bad = touchWorkout(startWorkout({ kind: 'free', title: 'X', path: '/plan/frei', now: 0, data: { sets: [{ part: 'x' }] } }), 120_000)
    expect(forgottenWorkout(bad, ctx)?.exercises).toEqual([])
  })

  test('«letztes Mal» aus Plan und Trainingslog; 0 kg im Log heisst «nicht erfasst»; Folgesätze übernehmen den letzten Satz', () => {
    const blocks = [{ completions: [{ day: '2026-10-01', sets: [{ part: 0, exerciseId: THRUSTER, name: 'T', set: 1, reps: 6, weightKg: 35, rir: null, rpe: null, durationS: null, distanceM: null }] }] }] as never
    const workouts = [
      { id: 'a', day: '2026-10-10', title: '', exercises: [{ id: 'e', exerciseKey: 'custom', customName: 'Front Squat → Thruster', sets: [{ id: 's', weightKg: 42.5, reps: 5, rir: null }] }], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: '', updatedAt: '' },
      { id: 'b', day: '2026-10-05', title: '', exercises: [{ id: 'e', exerciseKey: 'custom', customName: 'Front Squat → Thruster', sets: [{ id: 's', weightKg: 0, reps: 8, rir: null }] }], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: '', updatedAt: '' },
    ] as never
    expect(lastSetsAnywhere(THRUSTER, 'Front Squat → Thruster', blocks, workouts, () => undefined)).toMatchObject({ day: '2026-10-10', sets: [{ weightKg: 42.5, reps: 5 }] })
    expect(lastSetsAnywhere(THRUSTER, 'Front Squat → Thruster', blocks, [], () => undefined)).toMatchObject({ day: '2026-10-01', sets: [{ weightKg: 35 }] })
    const zero = lastSetsAnywhere(THRUSTER, 'Front Squat → Thruster', [], [(workouts as unknown as unknown[])[1]] as never, () => undefined)
    expect(zero?.sets[0].weightKg).toBeNull()

    const rows = [
      { done: true, values: { weightKg: 50, reps: 6 } },
      { done: false, values: { weightKg: 40, reps: 6 } },
      { done: false, edited: true, values: { weightKg: 45, reps: 6 } },
      { done: false, values: { reps: 6 } },
    ]
    const next = carryForward(rows, 0)
    expect(next[1].values).toEqual({ weightKg: 50, reps: 6 })
    expect(next[2].values).toEqual({ weightKg: 45, reps: 6 })
    expect(next[3].values).toEqual({ reps: 6 })
    expect(carryForward([{ done: false, values: { weightKg: 1 } }], 0)).toEqual([{ done: false, values: { weightKg: 1 } }])
  })

  test('ohne Standort: Abschnitt von Hand beenden, Pace aus bekannter Strecke', () => {
    const spec = normalizeIntervals({ reps: 2, workM: 800, restS: 90 })
    const a = finishSegmentByHand(startRun(spec), 200, spec)
    expect(a).toMatchObject({ phase: 'rest', rep: 1, distanceM: 800, segStartT: 200 })
    expect(a.splits[0]).toMatchObject({ kind: 'work', distanceM: 800, seconds: 200 })
    const b = finishSegmentByHand({ ...a, phase: 'work', rep: 2, segStartT: 290 }, 480, spec)
    expect(b).toMatchObject({ phase: 'done', distanceM: 1600 })
    expect(finishSegmentByHand(b, 500, spec)).toBe(b)
  })

  test('Bild der Bühne: nur die aktuelle Übung, sonst neutral — nie eine andere Übung', () => {
    // R9: der Thruster hat jetzt seinen eigenen Freisteller; R10: das
    // Beinschwingen ebenso. Ohne Freisteller bleibt die Bühne neutral.
    expect(exerciseStageImage(THRUSTER)).toContain('EX_OLY_076_FRONT_SQUAT_THRUSTER')
    expect(exerciseStageImage('EX_MOB_106_AKTIVE_BEINSCHWINGEN')).toContain('EX_MOB_106_AKTIVE_BEINSCHWINGEN')
    expect(exerciseStageImage('EX_XXX_999_OHNE_BILD')).toBe(NEUTRAL_SPORT_IMAGE)
    expect(exerciseStageImage(null)).toBe(NEUTRAL_SPORT_IMAGE)
    expect(exerciseStageImage(BENCH_DB)).toContain('db_bench_press')
    expect(NEUTRAL_SPORT_IMAGE).toBe('/bilder/kydon-neutral.svg')
  })
})

// --- Bildschirme ------------------------------------------------------------

const mondayOf = () => {
  const d = new Date()
  const wd = ((d.getUTCDay() + 6) % 7) + 1
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
}

/** Ein Bibliotheksblock; die erste offene Einheit ab heute bekommt `blocks`, wenn gegeben. Gibt die Adresse des Players zurück. */
async function seedSession(page: Page, planId: string, pickSession: (blocks: { type: string; exerciseId?: string; description?: string }[]) => boolean, opts: { blocks?: unknown[]; completions?: unknown[] } = {}) {
  const today = new Date().toISOString().slice(0, 10)
  const p = index.plans.find((x) => x.plan_id === planId)!
  const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-start', startDay: mondayOf(), now: new Date().toISOString(), disciplineId: null })
  const o = occurrences(block, today).find((x) => x.date >= today && pickSession(x.session.blocks as never))!
  if (opts.blocks) for (const s of block.sessions) if (s.id === o.session.id) s.blocks = opts.blocks as never
  const stored = { ...block, completions: opts.completions ?? [] }
  await page.evaluate((b) => {
    localStorage.removeItem('kydon.workout.active.v1')
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, stored)
  return `/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}&auto=1`
}

test.describe('Training starten: Bildschirme', () => {
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')

  test('Kraft: Blatt mit Plan und letztem Mal → Start → Vollbild mit Gesamtzeit, eigenem bzw. neutralem Bild, Gewicht vom letzten Mal, Folgesatz vom letzten Satz', async ({ page }) => {
    await openDemo(page)
    const completion = { sessionId: 'alt', day: '2026-01-05', durationMin: 40, rpe: 7, sets: [{ part: 0, exerciseId: THRUSTER, name: 'Front Squat → Thruster', set: 1, reps: 6, weightKg: 40, rir: null, rpe: null, durationS: null, distanceM: null }] }
    const url = await seedSession(page, 'PLN_HYROX_PERF_12W', (b) => b[0]?.exerciseId === THRUSTER, { completions: [completion] })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    // Tipp 1 war «Training starten» (hier die Adresse mit auto=1); es folgt das Blatt.
    await expect(page.getByTestId('start-sheet')).toBeVisible()
    await expect(page.getByTestId('start-sheet-reps-0')).toHaveValue('6')
    await expect(page.getByTestId('start-sheet-sets-0')).toHaveValue('5')
    await expect(page.getByTestId('start-sheet-weight-0')).toHaveValue('40')
    // Nur der erste Kraftblock, nur diese Einheit.
    await page.getByTestId('start-sheet-sets-0').fill('3')
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/start-blatt-kraft.png` })
    // Tipp 2: Start — gleich das Vollbild.
    await page.getByTestId('start-sheet-go').click()
    await expect(page.getByTestId('setlog-stage')).toBeVisible()
    await expect(page.getByTestId('setlog-stage-name')).toContainText('Thruster')
    await expect(page.getByTestId('setlog-stage-image')).toHaveAttribute('src', /EX_OLY_076_FRONT_SQUAT_THRUSTER/)
    await expect(page.getByTestId('setlog-stage-elapsed')).toBeVisible()
    await expect(page.getByTestId('setlog-stage-weightKg')).toContainText('40')
    await expect(page.getByTestId('setlog-stage-set')).toContainText('1 von 3')
    // Höchstens sechs Bedienelemente auf der Bühne.
    expect(await page.getByTestId('setlog-stage').locator('button, a, input').count()).toBeLessThanOrEqual(6)
    // Nebenzahl antippen: −/+ verstellen das Gewicht.
    await querBlickDannHochkant(page, ['setlog-stage-card'])
    await page.getByTestId('setlog-stage-weightKg').click()
    await page.getByTestId('setlog-stage-plus-weightKg').click()
    await expect(page.getByTestId('setlog-stage-weightKg')).toContainText('42,5')
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/start-vollbild-kraft.png` })
    await page.getByTestId('setlog-stage-done').click()
    await expect(page.getByTestId('rest-elapsed')).toBeVisible()
    await page.getByTestId('setlog-rest-skip').click()
    await expect(page.getByTestId('setlog-stage-set')).toContainText('2 von 3')
    await expect(page.getByTestId('setlog-stage-weightKg')).toContainText('42,5')
    // ✕ führt in die Karte zum Bearbeiten.
    await page.getByTestId('setlog-stage-close').click()
    await expect(page.getByTestId('setlog-focus')).toBeVisible()
  })

  test('Laufintervalle: Blatt mit Zahlen des Plans, Zielpace → Lauf-Vollbild mit Zielzeit je Abschnitt und Gesamtzeit', async ({ page, context }) => {
    await context.grantPermissions(['geolocation'])
    await openDemo(page)
    const url = await seedSession(page, 'PLN_RUN5K_PERF_8W', (b) => b.some((x) => x.type === 'library_conditioning' && /800 m/.test(x.description ?? '')))
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('start-sheet')).toBeVisible()
    await expect(page.getByTestId('start-sheet-reps')).toHaveValue(/^[1-9][0-9]?$/)
    await expect(page.getByTestId('start-sheet-workM')).toHaveValue('800')
    await page.getByTestId('start-sheet-rest-walk').click()
    await expect(page.getByTestId('start-sheet-rest-walk')).toHaveAttribute('aria-checked', 'true')
    await page.getByTestId('start-sheet-target').fill('4:30')
    await page.getByTestId('start-sheet-go').click()
    await expect(page.getByTestId('run-active')).toBeVisible()
    await expect(page.getByTestId('run-total')).toBeVisible()
    await expect(page.getByTestId('run-target')).toContainText('3:36')
    expect(await page.getByTestId('run-stage-main').locator('button, a').count()).toBeLessThanOrEqual(6)
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/start-vollbild-lauf.png` })
  })

  test('Rad: Blatt mit einem Zielwert (Watt) → Zeit-Vollbild mit Gesamtzeit und Ziel', async ({ page }) => {
    await openDemo(page)
    const url = await seedSession(page, 'PLN_RUN5K_PERF_8W', () => true, { blocks: [cond('BIKE', 'Aerobe Basis, niedrig dosiert (K5)', 40)] })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('start-sheet')).toBeVisible()
    await page.getByTestId('start-sheet-target').fill('210')
    await page.getByTestId('start-sheet-go').click()
    await expect(page.getByTestId('time-stage')).toBeVisible()
    await expect(page.getByTestId('time-stage-sub')).toContainText('210 W')
    // Offene Zeitmessung: kein Ganzes, also weder Bogen noch Spur — nur die Glasscheibe.
    await expect(page.getByTestId('time-stage').locator('[data-arc], [data-track]')).toHaveCount(0)
    expect(await page.getByTestId('time-stage').evaluate((el) => el.parentElement === document.body)).toBe(true)
    await expect.poll(async () => page.getByTestId('time-stage-total').innerText()).not.toBe('0:00')
    await querBlickDannHochkant(page, ['time-stage-sub'])
    await page.getByTestId('time-stage-pause').click()
    await page.getByTestId('time-stage-finish').click()
    await expect(page.getByTestId('player-finish')).toBeVisible()
  })

  test('Mobilität: ohne Blatt sofort das Zeit-Vollbild', async ({ page }) => {
    await openDemo(page)
    const url = await seedSession(page, 'PLN_RUN5K_PERF_8W', () => true, { blocks: [cond('MOBILITAET', 'TS27: EX_MOB_097 je 2×30 s', 10)] })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('time-stage')).toBeVisible()
    await expect(page.getByTestId('start-sheet')).toHaveCount(0)
  })

  test('«mit Karte starten»: Einstellung unter Profil; freies Kraft-Training bleibt in der Karte', async ({ page }) => {
    await openDemo(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('settings-start-card').check()
    expect(await page.evaluate(() => localStorage.getItem('kydon.workout.startCard'))).toBe('on')
    await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('free-search').fill('Goblet')
    await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
    await page.getByTestId('free-build-start').click()
    await expect(page.getByTestId('setlog-focus')).toBeVisible()
    await expect(page.getByTestId('setlog-stage')).toHaveCount(0)
  })

  test('vergessene Einheit: nach 3 h ohne Aktivität gesichert (Zeit bis zur letzten Eingabe), beendet, Hinweis ohne Stundenzahlen', async ({ page }) => {
    await openDemo(page)
    const now = Date.now()
    await page.evaluate(({ now, H }) => {
      const sets = [{ part: 0, exerciseId: null, name: 'Kniebeuge', set: 1, reps: 5, weightKg: 60, rir: null, rpe: null, durationS: null, distanceM: null }]
      localStorage.setItem('kydon.workout.active.v1', JSON.stringify({ v: 1, kind: 'free', title: 'Kraft frei', path: '/plan/frei', startedAt: now - 5 * H, pausedMs: 0, pausedAt: null, restEnd: null, data: { sets }, lastActiveAt: now - 5 * H + 50 * 60_000 }))
    }, { now, H })
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('forgotten-notice')).toBeVisible()
    await expect(page.getByTestId('forgotten-notice')).toContainText('50 min')
    await expect(page.getByTestId('active-workout-bar')).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('kydon.workout.active.v1'))).toBeNull()
    const w = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].workouts.at(-1))
    expect(w).toMatchObject({ title: 'Kraft frei', durationMin: 50, rpe: null })
    expect(w.exercises[0].sets[0]).toMatchObject({ reps: 5, weightKg: 60 })
    // Ab Schema 48 auch im Tagebuch: Dauer ja, RPE ausdrücklich «nicht erfasst» (null + Kennzeichen, nie 0), keine Last.
    expect(typeof w.diarySessionId).toBe('string')
    const session = await page.evaluate((id) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      for (const e of data.athletes[0].diary) for (const s of e.sessions) if (s.id === id) return { ...s, day: e.day }
      return null
    }, w.diarySessionId)
    expect(session).toMatchObject({ durationMin: 50, rpe: null, rpeNotRecorded: true, day: w.day })
    await page.getByTestId('forgotten-close').click()
    await expect(page.getByTestId('forgotten-notice')).toHaveCount(0)
  })

  const TRAGEN = exercises.find((e) => /farmer/i.test(e.name))!

  test('Strecke statt Wiederholungen: das Blatt nennt Meter, und die Änderung kommt in der Bühne an', async ({ page }) => {
    await openDemo(page)
    const url = await seedSession(page, 'PLN_HYROX_PERF_12W', (b) => b[0]?.exerciseId === THRUSTER, { blocks: [libEx(TRAGEN.id, TRAGEN.name, 4, '30 m schwer')] })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    const feld = page.getByTestId('start-sheet-reps-0')
    await expect(feld).toHaveValue('30')
    await expect(page.locator('label').filter({ has: feld })).toContainText('Strecke (m)')
    await feld.fill('25')
    await page.getByTestId('start-sheet-go').click()
    await expect(page.getByTestId('setlog-stage-distanceM')).toContainText('25')
    // Name der grossen Zahl statt eines zweiten «m»; die Spalten der Karte überdecken sich nicht.
    await expect(page.getByTestId('setlog-stage')).toContainText('Strecke')
    const ueber = await page.getByTestId('setlog-stage-card').evaluate((k) => [...k.querySelectorAll('.kt-stat')].filter((e) => e.scrollWidth > e.clientWidth + 1).length)
    expect(ueber).toBe(0)
  })

  test('Tastatur bleibt in Blatt und Bühne; Esc schliesst; der Prüfstatus steht am Blatt', async ({ page }) => {
    await openDemo(page)
    const url = await seedSession(page, 'PLN_HYROX_PERF_12W', (b) => b[0]?.exerciseId === THRUSTER)
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('start-sheet')).toBeVisible()
    await expect(page.getByTestId('start-sheet-unreviewed')).toBeVisible()
    const dahinter = async (id: string) => {
      let raus = 0
      for (let i = 0; i < 14; i++) {
        await page.keyboard.press('Tab')
        raus += await page.evaluate((x) => { const a = document.activeElement; return a && a !== document.body && a !== document.documentElement && !document.querySelector(`[data-testid="${x}"]`)?.contains(a) && !a.contains(document.querySelector(`[data-testid="${x}"]`)) ? 1 : 0 }, id)
      }
      return raus
    }
    expect(await dahinter('start-sheet')).toBe(0)
    await page.getByTestId('start-sheet-go').click()
    await expect(page.getByTestId('setlog-stage')).toBeVisible()
    expect(await dahinter('setlog-stage')).toBe(0)
    await page.getByTestId('setlog-stage-done').focus()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('setlog-stage')).toHaveCount(0)
    // Die klebende Taste sagt, welche Werte sie abhakt.
    await expect(page.getByTestId('setlog-done-dose')).toContainText('6')
    expect(await page.evaluate(() => document.getElementById('root')!.inert)).toBe(false)
  })
  test('Zielart der Pace am Blatt: Bereich braucht zwei Grenzen; die Wahl kommt im Lauf an (K04)', async ({ page, context }) => {
    await context.grantPermissions(['geolocation'])
    await openDemo(page)
    const url = await seedSession(page, 'PLN_RUN5K_PERF_8W', (b) => b.some((x) => x.type === 'library_conditioning' && /800 m/.test(x.description ?? '')))
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.getByTestId('start-sheet-target').fill('4:30')
    await expect(page.getByTestId('start-sheet-pacekind-guide')).toHaveAttribute('aria-checked', 'true')
    // Auswahlgruppe: die Pfeiltasten wandern und wählen.
    await page.getByTestId('start-sheet-pacekind-guide').focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByTestId('start-sheet-pacekind-cap')).toBeFocused()
    await expect(page.getByTestId('start-sheet-pacekind-cap')).toHaveAttribute('aria-checked', 'true')
    await page.keyboard.press('ArrowLeft')
    await expect(page.getByTestId('start-sheet-pacekind-guide')).toBeFocused()
    await page.getByTestId('start-sheet-pacekind-range').click()
    await expect(page.getByTestId('start-sheet-go')).toBeDisabled()
    await page.getByTestId('start-sheet-pace-slow').fill('5:00')
    await page.getByTestId('start-sheet-go').click()
    await expect(page.getByTestId('run-active')).toBeVisible()
    await expect(page).toHaveURL(/paceKind=range/)
    await expect(page).toHaveURL(/paceSlow=300/)
  })

})
