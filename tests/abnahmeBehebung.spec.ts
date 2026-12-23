import { expect, test, type Page } from '@playwright/test'
import type { StoredResult } from '../src/lib/store/localStore'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { painRecently, shownReview, reviewFeedback } from '../src/domain/adaptation'
import { recommendations } from '../src/domain/insights'
import { withoutLoadSuggestions, type FormatRow } from '../src/domain/setFormats'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { EXPERIMENTAL_ON, openGuest } from './helpers'

/**
 * Behebung der Mängel aus der unabhängigen Abnahme
 * (docs/training/ABNAHME-METHODENKLASSEN.md): M1, M2, M5. Läuft gegen alle
 * drei Bauten. Mit `ABNAHME_STAND=<Ordner>` wandert ein echter Stand durch die
 * Kette Vorschau → `off` → Vorschau (drei Läufe nacheinander).
 */
const PREVIEW = process.env.VITE_TRAINING_PLAN === 'preview'
const ON = process.env.VITE_TRAINING_PLAN === 'on'
const OFF = !PREVIEW && !ON
const STAND = process.env.ABNAHME_STAND
const ACTIVE = 'kydon.workout.active.v1'
const STORE = 'kydon.data.v1'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)
const unitPath = `/plan/heute?s=s-heute&d=${day(0)}`

function block(foreign: boolean): StoredTrainingBlock {
  const now = `${day(-20)}T08:00:00.000Z`
  const weekday = new Date(`${day(0)}T12:00:00Z`).getUTCDay() || 7
  const r = addOwnSession(createOwnBlock({ id: foreign ? 'b-tpl' : 'b-eigen', name: foreign ? 'Vorlagenplan' : 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: day(-14), now }), { id: 's-heute', day: weekday, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  const s = { ...r.block.sessions[0], blocks: [{ type: 'exercise' as const, exerciseKey: null, name: 'Kreuzheben', sets: 3, reps: 5, load: '100 kg' }] }
  return { ...r.block, templateId: foreign ? 'grappling_gpp' : null, sessions: [s] }
}
function runningUnit(extra: Record<string, unknown> = {}): Any {
  const at = Date.now() - 60_000
  const sets = [1, 2].map((set) => ({ part: 0, exerciseId: null, name: 'Kreuzheben', set, reps: 5, weightKg: 100, rir: 2 }))
  return { v: 1, kind: 'plan', title: 'Krafttag', path: unitPath, startedAt: at - 20 * 60_000, lastActiveAt: at, pausedAt: null, pausedMs: 0, restEnd: null, data: { sets, ...extra } }
}

const put = (page: Page, key: string, value: unknown) => page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(value)] as const)
const read = (page: Page, key: string): Promise<Any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key)
const athlete = async (page: Page): Promise<Any> => {
  const s = await read(page, STORE)
  return s.athletes.find((a: Any) => a.id === s.activeAthleteId)
}
async function seed(page: Page, blocks: StoredTrainingBlock[], unit?: unknown) {
  await openGuest(page)
  const s = await read(page, STORE)
  s.athletes.find((a: Any) => a.id === s.activeAthleteId).trainingBlocks = blocks
  await put(page, STORE, s)
  await page.evaluate(() => localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' })))
  if (unit) await put(page, ACTIVE, unit)
}
/** Genau ein gesicherter Eintrag mit beiden Sätzen, Plan unangetastet, nichts läuft. */
async function savedOnce(page: Page) {
  await expect.poll(() => read(page, ACTIVE)).toBeNull()
  const a = await athlete(page)
  expect(a.workouts).toHaveLength(1)
  expect(a.workouts[0].exercises[0].sets.map((s: Any) => [s.weightKg, s.reps])).toEqual([[100, 5], [100, 5]])
  expect(a.diary.flatMap((d: Any) => d.sessions)).toHaveLength(1)
  expect(a.trainingBlocks[0].completions).toHaveLength(0)
  return a
}

test.describe('M1 Begonnene Einheit eines gesperrten Plans', () => {
  test.skip(!OFF, 'nur Bau off')

  test('Auf dem Hinweis sichern: einmal, auch bei doppeltem Tipp und nach Neuladen', async ({ page }) => {
    await seed(page, [block(true)], runningUnit())
    await page.goto(unitPath)
    await page.getByTestId('unit-save').dblclick()
    await expect(page.getByTestId('forgotten-notice')).toContainText('Krafttag')
    const a = await savedOnce(page)
    expect(a.diary[0].sessions[0].rpeNotRecorded).toBe(true)
    await page.reload()
    await expect(page.getByTestId('plan-locked')).toBeVisible()
    await expect(page.getByTestId('unit-save')).toHaveCount(0)
    await savedOnce(page)
  })

  test('Schon gewählte Anstrengung und Dauer gehen mit', async ({ page }) => {
    await seed(page, [block(true)], runningUnit({ finish: { rpe: 7, minutes: 45, feedback: null, pain: false } }))
    await page.goto(unitPath)
    await page.getByTestId('unit-save').click()
    const a = await savedOnce(page)
    expect(a.diary[0].sessions[0]).toMatchObject({ rpe: 7, durationMin: 45 })
  })

  test('Eingetragene Beschwerden und Rückmeldung gehen wie beim Abschluss mit und sperren Steigerungen', async ({ page }) => {
    await seed(page, [block(true)], runningUnit({ finish: { rpe: 7, minutes: 45, feedback: 4, pain: true } }))
    await page.goto(unitPath)
    await page.getByTestId('unit-save').dblclick()
    await expect.poll(() => read(page, ACTIVE)).toBeNull()
    const a = await athlete(page)
    expect(a.trainingBlocks[0].completions).toHaveLength(1)
    expect(a.trainingBlocks[0].completions[0]).toMatchObject({ sessionId: 's-heute', rpe: 7, durationMin: 45, feedback: 4, pain: true })
    expect(a.trainingBlocks[0].completions[0].sets).toHaveLength(2)
    expect(a.workouts).toHaveLength(1)
    expect(a.diary.flatMap((d: Any) => d.sessions)).toHaveLength(1)
    expect(painRecently(a.trainingBlocks, a.trainingBlocks[0].completions[0].day)).toBe(true)
  })

  test('Beschwerden ohne gewählte Anstrengung: erst wählen, nichts wird erfunden oder verworfen', async ({ page }) => {
    await seed(page, [block(true)], runningUnit({ finish: { rpe: null, minutes: null, feedback: null, pain: true } }))
    await page.goto(unitPath)
    await page.getByTestId('unit-save').click()
    await expect(page.getByTestId('unit-save-rpe-6')).toBeVisible()
    expect((await read(page, ACTIVE)).data.sets).toHaveLength(2)
    expect((await athlete(page)).workouts).toHaveLength(0)
    await page.getByTestId('unit-save-rpe-6').click()
    await expect.poll(() => read(page, ACTIVE)).toBeNull()
    const a = await athlete(page)
    expect(a.trainingBlocks[0].completions[0]).toMatchObject({ rpe: 6, pain: true, feedback: null })
    expect(a.workouts).toHaveLength(1)
  })

  for (const [name, path] of [['Rundenuhr', '/plan/uhr'], ['freies Training', '/plan/frei/neu']] as const) {
    test(`Wo nur «Verwerfen» stand (${name}): sichern geht auch dort`, async ({ page }) => {
      await seed(page, [block(true)], runningUnit())
      await page.goto(path)
      if (path === '/plan/frei/neu') {
        await page.getByTestId('free-search').fill('goblet')
        await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
        await page.getByTestId('free-build-start').click()
        // Das Vollbild liegt über dem Hinweis; der Weg dorthin ist sein ✕.
        await page.getByTestId('setlog-stage-close').click()
      }
      await expect(page.getByTestId('workout-conflict')).toBeVisible()
      await page.getByTestId('unit-save').click()
      await expect(page.getByTestId('workout-conflict')).toHaveCount(0)
      await expect.poll(async () => (await athlete(page)).workouts.length).toBe(1)
      const a = await athlete(page)
      expect(a.workouts[0].exercises[0].sets).toHaveLength(2)
      expect((await read(page, ACTIVE))?.path ?? null).not.toBe(unitPath)
    })
  }

  test('Uhr aus der begonnenen Einheit: ihr Ergebnis geht nicht verloren, die Sätze auch nicht', async ({ page }) => {
    await seed(page, [block(true)], runningUnit())
    await page.goto(`/plan/uhr?back=${encodeURIComponent(unitPath)}`)
    await page.getByTestId('clock-preset-intervals').click()
    await page.getByTestId('clock-start').click()
    await page.getByTestId('clock-skip').click()
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    await page.getByTestId('finish-rounds').fill('2')
    await page.getByTestId('finish-rpe-6').click()
    await page.getByTestId('finish-save').click()
    await expect.poll(async () => (await athlete(page)).diary.flatMap((d: Any) => d.sessions).length).toBe(1)
    expect((await read(page, ACTIVE)).data.sets).toHaveLength(2)
  })

  test('Ohne Netz', async ({ page, context }) => {
    await seed(page, [block(true)])
    await page.goto('/')
    await page.evaluate(async () => { await navigator.serviceWorker.ready })
    await page.reload()
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await put(page, ACTIVE, runningUnit())
    await context.setOffline(true)
    await page.goto(unitPath)
    await page.getByTestId('unit-save').click()
    await savedOnce(page)
    await page.reload()
    await savedOnce(page)
  })
})

test.describe('M1 Kette Vorschau → off → Vorschau', () => {
  const file = (n: string) => `${STAND}/kette-${n}.json`
  const load = async (page: Page, n: string) => {
    const s = JSON.parse(readFileSync(file(n), 'utf8')) as Record<string, string | null>
    await openGuest(page)
    await page.evaluate((all) => {
      localStorage.clear()
      for (const [k, v] of Object.entries(all)) if (v != null) localStorage.setItem(k, v as string)
    }, s)
  }
  const dump = async (page: Page, n: string) => {
    const all = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))
    mkdirSync(STAND!, { recursive: true })
    writeFileSync(file(n), JSON.stringify(all))
  }

  test('1 und 3: Vorschau beginnt, sieht nach dem Sichern in off genau einen Eintrag', async ({ page }) => {
    test.skip(!PREVIEW || !STAND, 'Vorschauschritt der Kette')
    if (existsSync(file('off'))) {
      await load(page, 'off')
      await page.goto(unitPath)
      await page.waitForLoadState('load')
      await expect(page.getByTestId('workout-conflict')).toHaveCount(0)
      const a = await athlete(page)
      expect(a.workouts).toHaveLength(1)
      expect(a.diary.flatMap((d: Any) => d.sessions)).toHaveLength(1)
      expect(a.trainingBlocks[0].completions).toHaveLength(0)
      return
    }
    await seed(page, [block(true)])
    await page.goto(unitPath)
    for (const n of [0, 1]) {
      await page.getByTestId(`setlog-0-${n}-weightKg`).fill('100')
      await page.getByTestId(`setlog-0-${n}-reps`).fill('5')
      await page.getByTestId(`setlog-tick-0-${n}`).click()
    }
    await expect.poll(async () => (await read(page, ACTIVE))?.data?.sets?.length).toBe(2)
    await dump(page, 'preview')
  })

  test('2: off sichert die in der Vorschau begonnene Einheit', async ({ page }) => {
    test.skip(!OFF || !STAND || !existsSync(`${STAND}/kette-preview.json`), 'off-Schritt der Kette')
    await load(page, 'preview')
    await page.goto(unitPath)
    await page.getByTestId('unit-save').click()
    await savedOnce(page)
    await dump(page, 'off')
  })
})

test.describe('M2 Reduktionssätze ausserhalb der Vorschau', () => {
  const rows: FormatRow[] = [
    { done: true, fmt: 'drop_sets', values: { weightKg: 60, reps: 8 } },
    { done: true, fmt: 'drop_sets', share: 0.8, kind: 'drop', values: { weightKg: 47.5, reps: 6 } },
    { done: false, fmt: 'drop_sets', share: 0.8, kind: 'drop', values: { weightKg: 47.5, reps: null } },
    { done: false, fmt: 'drop_sets', share: 0.6, kind: 'drop', edited: true, values: { weightKg: 30, reps: null } },
    { done: false, values: { weightKg: 60, reps: 5 } },
  ]
  test('offene Vorschläge werden leer, Eingetragenes und die Sätze bleiben', () => {
    expect(withoutLoadSuggestions(rows, 'preview')).toEqual(rows)
    for (const mode of ['off', 'live'] as const) {
      const out = withoutLoadSuggestions(rows, mode)
      expect(out).toHaveLength(rows.length)
      expect(out.map((r) => r.values.weightKg)).toEqual([60, 47.5, null, 30, 60])
      expect(out.map((r) => r.share)).toEqual([undefined, 0.8, 0, 0, undefined])
      expect(out.map((r) => r.done)).toEqual(rows.map((r) => r.done))
    }
  })
})

test.describe('M5 Keine Vorschläge aus Rückmeldungen ausserhalb der Vorschau', () => {
  function rated(feedback: number, pain = false): StoredTrainingBlock {
    const done = (n: number) => ({ sessionId: 's-heute', day: day(n), diarySessionId: null, rpe: 7, durationMin: 60, sets: [], feedback, pain, avgHr: null, maxHr: null, planDay: null, swaps: [] })
    return { ...block(false), completions: [done(-6), done(-3)] }
  }

  test('Domäne: nur die Vorschau behält die Richtung; die Schmerzsperre bleibt', () => {
    for (const [fb, pain] of [[1, false], [5, false], [3, true]] as const) {
      const b = rated(fb, pain)
      const r = reviewFeedback(b, day(0))
      expect(shownReview(r, 'preview')).toEqual(r)
      for (const mode of ['off', 'live'] as const) expect(shownReview(r, mode)?.suggestedPct).toBeNull()
      expect(painRecently([b], day(0))).toBe(pain)
    }
  })

  for (const [name, feedback, pain] of [['leicht', 1, false], ['schwer', 5, false], ['Schmerz', 3, true]] as const) {
    // Zu mehr Belastung rät die App in keinem Bau (Schutzregeln).
    test(`${name}: Vorschlag nur in der Vorschau, eigener Wunsch bleibt`, async ({ page }) => {
      await seed(page, [rated(feedback, pain)])
      await page.goto('/plan/block')
      await expect(page.getByTestId('own-adjust-panel')).toBeVisible()
      await expect(page.getByTestId('own-adjust-suggested')).toHaveCount(EXPERIMENTAL_ON && feedback !== 1 ? 1 : 0)
      if (!EXPERIMENTAL_ON) await expect(page.getByTestId('own-adjust-review').filter({ hasText: 'Vorschlag:' })).toHaveCount(0)
      if (!EXPERIMENTAL_ON && !pain) await expect(page.getByTestId('own-adjust-review')).toContainText(feedback === 5 ? 'schlägt hier daraus nichts vor' : 'keine Steigerung')
      if (pain) await expect(page.getByTestId('own-adjust-review')).toContainText('Steigerungen sind gesperrt')
      await page.getByTestId(pain ? 'own-adjust-10' : 'own-adjust--10').click()
      await expect(page.getByTestId(pain ? 'own-adjust-blocked' : 'own-adjust-preview')).toBeVisible()
    })
  }

  test('Übernommene Anpassungen bleiben samt Rücknahme', async ({ page }) => {
    const b = rated(5)
    const applied = { ...b, planVersion: 2, adjustments: [{ id: 'adj', at: `${day(-1)}T08:00:00.000Z`, intentPct: -10, source: 'feedback' as const, fromVersion: 1, toVersion: 2, changes: [{ sessionId: 's-heute', part: 0, field: 'reps' as const, from: '6', to: '5', ruleId: null }] }] }
    await seed(page, [applied as unknown as StoredTrainingBlock])
    await page.goto('/plan/block')
    await expect(page.getByTestId('own-adjust-history')).toContainText('-10')
    await page.getByTestId('own-adjust-revert').click()
    await expect.poll(async () => (await athlete(page)).trainingBlocks[0].planVersion).toBeGreaterThan(2)
  })
})

test('L6: Zuweisen und gesperrtes Programm sagen, dass sie nicht eingeschaltet sind', async ({ page }) => {
  test.skip(process.env.VITE_TRAINING_PLAN === 'preview' || process.env.VITE_TRAINING_PLAN === 'on', 'nur ohne Plan-Schalter')
  await openGuest(page)
  for (const path of ['/plan/zuweisen', '/plan/programme/PLN_STR_BASE_8W']) {
    await page.goto(path)
    await expect(page.locator('main'), path).toContainText('nicht eingeschaltet')
    await expect(page.locator('main'), path).not.toContainText('gibt es in der Bibliothek nicht')
  }
})

test('L7: Der Knopf zur Klasse nennt Screenreadern die Methode', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uebungen/EX_BW_042_NORDIC_HAMSTRING_CURL')
  await expect(page.getByTestId('ex-method-nordic-toggle')).toHaveAccessibleName(/^Nordic.*: Wissenschaftlich untersucht$/)
})

test.describe('Gemeldete Beschwerden verschwinden nicht', () => {
  const REPORTS = 'kydon.workout.reports.v1'
  const old = (finish: Record<string, unknown>, extra: Record<string, unknown> = {}) => {
    const u = runningUnit({ finish, ...extra })
    return { ...u, startedAt: u.startedAt - 4 * 3_600_000, lastActiveAt: u.lastActiveAt - 4 * 3_600_000 }
  }

  test('Drei Stunden ohne Anstrengung: Sätze gesichert, Angaben behalten und sperren; beim nächsten Öffnen gefragt', async ({ page }) => {
    await seed(page, [block(false)], old({ rpe: null, minutes: null, feedback: 4, pain: true }))
    await page.goto('/')
    await expect(page.getByTestId('forgotten-report')).toContainText('auf diesem Gerät gemerkt')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    let a = await athlete(page)
    expect(a.workouts).toHaveLength(1)
    expect(a.trainingBlocks[0].completions).toHaveLength(0)
    expect((await read(page, REPORTS)).map((r: Any) => [r.pain, r.feedback, r.ask])).toEqual([[true, 4, true]])
    // Nichts ist blockiert: «Später», und beim nächsten Öffnen wieder.
    await page.getByTestId('report-later').click()
    await expect(page.getByTestId('report-ask')).toHaveCount(0)
    await page.goto('/plan/block')
    await page.getByTestId('own-adjust-10').click()
    await expect(page.getByTestId('own-adjust-blocked')).toBeVisible()
    await page.getByTestId('report-rpe-7').click()
    await expect(page.getByTestId('report-ask')).toHaveCount(0)
    await expect.poll(() => read(page, REPORTS)).toBeNull()
    a = await athlete(page)
    expect(a.trainingBlocks[0].completions).toEqual([expect.objectContaining({ pain: true, feedback: 4, rpe: 7 })])
    expect(a.trainingBlocks[0].completions[0].sets).toHaveLength(2)
    expect(a.workouts).toHaveLength(1)
    expect(a.diary.flatMap((d: Any) => d.sessions)).toEqual([expect.objectContaining({ rpe: 7 })])
  })

  test('Planeinheit gelöscht: die Sperre gilt auch für einen neuen Plan', async ({ page }) => {
    await seed(page, [], old({ rpe: null, minutes: null, feedback: null, pain: true }))
    await page.goto('/')
    await expect(page.getByTestId('forgotten-report')).toContainText('nur auf diesem Gerät')
    await expect(page.getByTestId('report-ask')).toHaveCount(0)
    const s = await read(page, STORE)
    s.athletes.find((a: Any) => a.id === s.activeAthleteId).trainingBlocks = [{ ...block(false), id: 'b-neu', sessions: block(false).sessions.map((x) => ({ ...x, id: 's-neu' })) }]
    await put(page, STORE, s)
    await page.goto('/plan/block')
    await page.getByTestId('own-adjust-10').click()
    await expect(page.getByTestId('own-adjust-blocked')).toBeVisible()
  })

  test('Ohne abgehakten Satz im Konflikt: sichern, Angaben bleiben', async ({ page }) => {
    await seed(page, [block(false)], runningUnit({ sets: [], finish: { rpe: null, minutes: null, feedback: null, pain: true } }))
    await page.goto('/plan/uhr')
    await expect(page.getByTestId('unit-save')).toHaveText('Angaben sichern und beenden')
    await page.getByTestId('unit-save').click()
    await page.getByTestId('unit-save-rpe-5').click()
    await expect.poll(async () => (await athlete(page)).trainingBlocks[0].completions.map((c: Any) => c.pain)).toEqual([true])
    await expect(page.getByTestId('forgotten-notice')).toContainText('ohne abgehakte Sätze')
  })
})

test('E2: Schwerpunkt nur in der Vorschau, die Diagnose in jedem Bau', () => {
  // Ein offenes eigenes Ziel ergibt die Entwicklungsmöglichkeit.
  const squat = { id: 'e2', testSlug: 'back_squat_1rm', performedAt: '2026-04-01T09:00:00.000Z', createdAt: '2026-04-01T09:00:00.000Z', values: {}, metrics: {}, score: 100 } as unknown as StoredResult
  const run = (mode: 'off' | 'live' | 'preview') => recommendations([squat], { sex: 'male', birthDate: '1992-01-01', testGoals: { back_squat_1rm: 140 } }, new Date('2026-05-01T12:00:00.000Z'), mode).find((r) => r.kind === 'address_limiter')!
  for (const mode of ['off', 'live', 'preview'] as const) {
    const r = run(mode)
    expect(r.dimension, mode).toBe('max_strength')
    expect(r.values.grundlage, mode).toBe('ziel')
    if (mode === 'preview') expect(r.emphasis?.focusKeys).toContain('emphasis.focus.progressiveOverload')
    else expect(r.emphasis, mode).toBeNull()
  }
})
