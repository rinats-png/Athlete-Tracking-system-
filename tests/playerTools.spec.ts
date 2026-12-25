import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { openDemo, PLAN_ON, PLAN_OFF_REASON } from './helpers'
import { readableIds } from '../src/domain/readableIds'
import { plateLine, plateLoad } from '../src/domain/plates'
import { setVolumeKg, workoutFromSets } from '../src/domain/setLog'

/**
 * Werkzeuge im Satz-Log: Hantel-Beladung, Satzart, Satz kopieren, Löschen
 * mit «Rückgängig» (Vorbild openGym, eigene Umsetzung).
 */
const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]
const today = () => new Date().toISOString().slice(0, 10)
const mondayOfToday = () => {
  const d = new Date()
  const wd = ((d.getUTCDay() + 6) % 7) + 1
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
}

test.describe('Hantel-Beladung', () => {
  const fmt = (n: number) => String(n).replace('.', ',')
  test('100 kg auf der 20-kg-Stange: 25 + 15 je Seite', () => {
    const load = plateLoad(100)
    expect(load.perSide).toEqual([{ plate: 25, count: 1 }, { plate: 15, count: 1 }])
    expect(load.loadedKg).toBe(100)
    expect(load.remainderKg).toBe(0)
    expect(plateLine(load, fmt)).toBe('25 + 15')
  })

  test('kleine Scheiben ohne Rundungsfehler; Rest, wo keine Scheibe passt', () => {
    expect(plateLine(plateLoad(62.5), fmt)).toBe('20 + 1,25')
    expect(plateLoad(62.5).remainderKg).toBe(0)
    const odd = plateLoad(101)
    expect(odd.loadedKg).toBe(100)
    expect(odd.remainderKg).toBe(1)
    expect(plateLine(plateLoad(180), fmt)).toBe('3 × 25 + 5')
  })

  test('andere Stange, und unter dem Stangengewicht keine Scheiben', () => {
    expect(plateLine(plateLoad(45, 15), fmt)).toBe('15')
    expect(plateLoad(15, 20)).toEqual({ perSide: [], loadedKg: 20, remainderKg: 0 })
    // Ab drei gleichen zusammengefasst; über der Eingabegrenze bleibt die Zeile endlich.
    expect(plateLine(plateLoad(240), fmt)).toBe('4 × 25 + 10')
    expect(plateLine(plateLoad(1e12), fmt)).toBe('19 × 25 + 15')
  })
})

test.describe('Satzart im Satz-Log', () => {
  test('Aufwärmsatz geht mit Satzart ins Trainingslog und zählt nicht ins Volumen', () => {
    const sets = [
      { part: 0, exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', set: 1, reps: 8, weightKg: 60, rir: null, rpe: null, durationS: null, distanceM: null, kind: 'warmup' as const },
      { part: 0, exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', set: 2, reps: 5, weightKg: 100, rir: 2, rpe: null, durationS: null, distanceM: null },
    ]
    expect(setVolumeKg(sets)).toBe(500)
    let n = 0
    const w = workoutFromSets(sets, { id: 'w', day: '2026-10-27', title: 'A', diarySessionId: 'd', now: '2026-10-27T10:00:00Z', newId: () => `id${n++}`, legacyOf: () => 'back_squat' })!
    expect(w.exercises[0].sets.map((s) => s.kind)).toEqual(['warmup', undefined])
  })
})

test.describe('Satz-Log: Bildschirm', () => {
  test('Scheiben je Seite, Satzart, kopieren, löschen und zurückholen', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    const { materializePlan } = await import('../src/domain/library')
    const { moveOccurrence, occurrences } = await import('../src/domain/trainingBlock')
    const p = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
    let block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-lib', startDay: mondayOfToday(), now: new Date().toISOString(), disciplineId: null })
    const o = occurrences(block).find((x) => x.week === 1 && x.session.blocks[0]?.type === 'library_exercise' && (x.session.blocks[0] as { exerciseId?: string }).exerciseId === 'EX_STR_BAR_001_KNIEBEUGE')!
    if (o.date !== today()) {
      const r = moveOccurrence(block, o.session.id, o.planned, today(), today(), new Date().toISOString())
      if (!r.ok) throw new Error(r.error)
      block = r.block
    }
    await openDemo(page)
    await page.evaluate((b) => {
      localStorage.removeItem('kydon.barKg')
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = [b]
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, block)
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-focus-name')).toContainText('Kniebeuge')

    // Hantel-Beladung im Fokus.
    await page.getByTestId('setlog-focus-weightKg').fill('100')
    await expect(page.getByTestId('setlog-plates')).toContainText('Je Seite: 25 + 15')
    await page.getByTestId('setlog-bar').click()
    await expect(page.getByTestId('setlog-plates')).toContainText('Stange 15 kg')
    await expect(page.getByTestId('setlog-plates')).toContainText('Je Seite: 25 + 15 + 2,5')

    // Satzart über das Menü an der Satznummer.
    const rows = page.locator('[data-testid^="setlog-menu-0-"]:not([data-testid*="open"])')
    const before = await rows.count()
    await page.getByTestId('setlog-menu-0-0').click()
    await page.getByTestId('setlog-kind-0-0-warmup').click()
    await expect(page.getByTestId('setlog-menu-0-0')).toHaveText('A')
    await expect(page.getByTestId('setlog-focus-set')).toContainText('Aufwärmen')

    // Kopieren legt eine Zeile darunter an, mit derselben Satzart.
    await page.getByTestId('setlog-copy-0-0').click()
    await expect(rows).toHaveCount(before + 1)
    await expect(page.getByTestId('setlog-menu-0-1')).toHaveText('A')

    // Löschen mit «Rückgängig».
    await page.getByTestId('setlog-menu-0-1').click()
    await page.getByTestId('setlog-delete-0-1').click()
    await expect(rows).toHaveCount(before)
    await expect(page.getByTestId('setlog-undo-0')).toContainText('Satz 2 gelöscht')
    await page.getByTestId('setlog-undo-0').getByRole('button').click()
    await expect(rows).toHaveCount(before + 1)
    await expect(page.getByTestId('setlog-undo-0')).toHaveCount(0)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(over).toBeLessThanOrEqual(0)
  })
})

test.describe('Progression: 2-für-2-Regel', () => {
  test('Fachlogik: Ziel, letzte Arbeitssätze, Bedingung, Sichtbarkeit, Register', async () => {
    const { targetRepsOf, recentLastSets, suggestsIncrease, progressionVisible } = await import('../src/domain/progression')
    const { PROGRESSION_RULES, PROGRESSION_SOURCES } = await import('../src/data/progressionRules')
    const rule = PROGRESSION_RULES[0]
    expect(targetRepsOf('6–8')).toBe(8)
    expect(targetRepsOf('5')).toBe(5)
    expect(targetRepsOf('30 s')).toBeNull()
    expect(targetRepsOf(null)).toBeNull()
    const set = (n: number, reps: number, kind?: 'warmup') => ({ part: 0, exerciseId: 'X', name: 'X', set: n, reps, weightKg: 100, rir: null, rpe: null, durationS: null, distanceM: null, ...(kind ? { kind } : {}) })
    const blocks = [{ completions: [
      { day: '2026-10-20', sets: [set(1, 12, 'warmup'), set(2, 8), set(3, 10)] },
      { day: '2026-10-23', sets: [set(1, 10), set(2, 11)] },
      { day: '2026-10-13', sets: [set(1, 5)] },
    ] }] as never
    expect(recentLastSets('X', blocks, 2)).toEqual([{ day: '2026-10-23', reps: 11 }, { day: '2026-10-20', reps: 10 }])
    expect(suggestsIncrease(rule, recentLastSets('X', blocks, 2), 8)).toBe(true)
    expect(suggestsIncrease(rule, recentLastSets('X', blocks, 2), 9)).toBe(false)
    expect(suggestsIncrease(rule, [{ reps: 12 }], 8)).toBe(false)
    expect(progressionVisible(rule, 'preview')).toBe(true)
    expect(progressionVisible(rule, 'live')).toBe(false)
    expect(progressionVisible(rule, 'off')).toBe(false)
    // Gate wie beim Regelregister: Quelle vorhanden, Grenzen genannt, ungeprüft.
    for (const r of PROGRESSION_RULES) {
      expect(r.evidence.sourceIds.every((s) => PROGRESSION_SOURCES[s])).toBe(true)
      expect(r.evidence.limitations.length).toBeGreaterThan(0)
      expect(r.review.state).toBe('unreviewed')
    }
  })

  test('Bildschirm (Vorschau): nach zwei Einheiten über dem Ziel steht der Hinweis, ohne Betrag', async ({ page }) => {
    test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'nur im Vorschaubau sichtbar')
    const { materializePlan } = await import('../src/domain/library')
    const { moveOccurrence, occurrences } = await import('../src/domain/trainingBlock')
    const { targetRepsOf } = await import('../src/domain/progression')
    const p = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
    let block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-lib', startDay: mondayOfToday(), now: new Date().toISOString(), disciplineId: null })
    const o = occurrences(block).find((x) => x.week === 1 && (x.session.blocks[0] as { exerciseId?: string }).exerciseId === 'EX_STR_BAR_001_KNIEBEUGE')!
    if (o.date !== today()) {
      const r = moveOccurrence(block, o.session.id, o.planned, today(), today(), new Date().toISOString())
      if (!r.ok) throw new Error(r.error)
      block = r.block
    }
    const target = targetRepsOf((o.session.blocks[0] as { reps: string }).reps)!
    const done = (day: string) => ({ sessionId: o.session.id, day, durationMin: 50, rpe: 7, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay: null, swaps: [], sets: [
      { part: 0, exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', set: 1, reps: target + 2, weightKg: 100, rir: null, rpe: null, durationS: null, distanceM: null },
    ] })
    // Beide Tage vor dem Block: Fällt einer auf den Plantermin (freitags war es so), gilt die Einheit als erledigt.
    const wd = (new Date().getUTCDay() + 6) % 7
    const past = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10)
    block = { ...block, completions: [done(past(wd + 7)), done(past(wd + 3))] }
    await openDemo(page)
    await page.evaluate((b) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = [b]
      // Ein späteres freies Training mit der Übung liesse den Hinweis schweigen.
      d.athletes[0].workouts = []
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, block)
    // Mit der Kennung: Liegt heute (je nach Wochentag) noch eine andere Einheit des Plans, öffnete sonst sie.
    await page.goto(`/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-progression')).toContainText('ungeprüft')
    await expect(page.getByTestId('setlog-progression')).toContainText(`(${target})`)
    await expect(page.getByTestId('setlog-progression')).toContainText('NSCA')
  })
})

test('Übungskennungen im Blocktext werden zu Namen', () => {
  const uebungen = [{ id: 'EX_SPD_093_A_SKIP_B_SKIP', name: 'A-Skip / B-Skip (Lauf-ABC)' }, { id: 'EX_MOB_105_BAND', name: 'Band Shoulder' }]
  expect(readableIds('EX_SPD_093 A-/B-Skip, 2×20 m', uebungen)).toBe('A-/B-Skip, 2×20 m')
  expect(readableIds('TS27: EX_MOB_105 je 2×30 s', uebungen)).toBe('TS27: Band Shoulder je 2×30 s')
  expect(readableIds('TS27: (EX_MOB_105, EX_UNBEKANNT_001)', uebungen)).toBe('TS27: (Band Shoulder, EX_UNBEKANNT_001)')
})
