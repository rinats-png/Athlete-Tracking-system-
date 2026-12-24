import { expect, test, type Page } from '@playwright/test'
import { BUILT_IN_METHODS, type BuiltInId } from '../src/data/builtInMethods'
import { builtInMethod, methodsForExercise, weekPlanMethods } from '../src/domain/builtInMethods'
import { DOUBLE_PROGRESSION } from '../src/data/progressionRules'
import { PLAN_TEMPLATES } from '../src/data/planTemplates'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { occurrences } from '../src/domain/trainingBlock'
import { readFileSync } from 'node:fs'
import { openDemo, openGuest, PLAN_OFF_REASON, PLAN_ON, EXPERIMENTAL_ON } from './helpers'

/**
 * Die eingebauten Methoden ohne Uhr- oder Satzform (docs/training/METHODENKLASSEN.md,
 * «Übrige eingebaute Methoden»): Klasse, Herkunft und Quellen dort, wo man ihnen begegnet.
 */
const PREVIEW = process.env.VITE_TRAINING_PLAN === 'preview'
const NAMES = { studied: 'Wissenschaftlich untersucht', practice: 'Praxisorientierte Trainingsmethode', configurable: 'Individuell konfigurierbar' } as const
const doi = (x: string) => (x.startsWith('https:') ? x : `https://doi.org/${x}`)

/** Aus der Tabelle des Dokuments: Nr., Klasse, Herkunft, Quellen (`~` = nur Hintergrund). */
const EXPECTED: Record<BuiltInId, [number, keyof typeof NAMES | null, string, string[]]> = {
  double_progression: [2, 'practice', 'start', ['~10.7717/peerj.10663', '~10.7717/peerj.14142']],
  isometric: [9, 'studied', 'start', ['10.1111/sms.13375']],
  running_strength: [31, 'studied', 'start', ['10.1007/s40279-023-01978-y']],
  concurrent: [34, 'studied', 'start', ['10.1007/s40279-021-01587-7']],
  taper: [35, 'studied', 'start', ['10.1371/journal.pone.0282838']],
  session_load: [36, null, 'study', ['10.3389/fnins.2017.00612']],
  warmup: [37, 'studied', 'start', ['10.1139/apnm-2015-0235']],
  anti_rotation: [41, 'practice', 'start', ['~10.1007/s40279-021-01637-0']],
  nordic: [43, 'studied', 'start', ['10.1136/bjsports-2018-100045', '10.1007/s40279-016-0638-2', '10.1016/j.jclinepi.2021.09.007']],
  split_sessions: [46, 'configurable', 'none', []],
  ankle_squat: [75, 'practice', 'start', ['~10.1016/j.jshs.2023.06.002']],
  ring_support: [71, 'practice', 'none', ['~https://pubmed.ncbi.nlm.nih.gov/34846050/']],
  adductor_levers: [80, 'studied', 'partly', ['10.1136/bjsports-2017-098937', '10.1136/bmjsem-2019-000570']],
  hurdle_legs: [82, 'practice', 'none', []],
  arabesque: [83, 'practice', 'none', []],
}

test.describe('Fachlogik', () => {
  test('Fünfzehn Einträge, genau wie im Dokument, alle ungeprüft; Nr. 36 ohne Klasse', () => {
    expect(BUILT_IN_METHODS.map((m) => m.id).sort()).toEqual(Object.keys(EXPECTED).sort())
    for (const [id, [nr, klass, origin, sources]] of Object.entries(EXPECTED)) {
      const m = builtInMethod(id as BuiltInId)
      expect(m, id).toMatchObject({ nr, klass, origin, status: 'unreviewed' })
      expect(m.sources.map((s) => (s.background ? '~' : '') + s.url), id).toEqual(sources.map((s) => (s.startsWith('~') ? '~' + doi(s.slice(1)) : doi(s))))
    }
  })

  test('Keine Medizin: kein Kurztext nennt Verletzungen, Vorbeugung oder eine Risikozahl', () => {
    for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da']) {
      const all = JSON.parse(readFileSync(new URL(`../src/i18n/${lang}.extra.json`, import.meta.url), 'utf8')) as { method: { builtIn: Record<string, { name: string; note: string }> } }
      expect(Object.keys(all.method.builtIn)).toHaveLength(15)
      expect(JSON.stringify(all.method.builtIn), lang).not.toMatch(/51|verletz|vorbeug|präventi|injur|preventi|blessure|lesi[oó]n|skade|skador|forebyg|forebygg|förebygg/i)
    }
  })

  test('Jede Übung eines Hinweises gibt es; Wochenpläne nennen die passenden Methoden', () => {
    const ids = new Set((JSON.parse(readFileSync(new URL('../src/data/library/exerciseRegistry.json', import.meta.url), 'utf8')) as { id: string }[]).map((e) => e.id))
    for (const m of BUILT_IN_METHODS) for (const e of m.exercises ?? []) expect(ids.has(e), e).toBe(true)
    expect(methodsForExercise('EX_CORE_109_PALLOF_PRESS').map((m) => m.id)).toEqual(['anti_rotation'])
    expect(methodsForExercise('EX_STR_BAR_001_KNIEBEUGE')).toEqual([])
    expect(weekPlanMethods(['MAX_STRENGTH', 'AEROBIC_BASE'], { family: 'hybrid' })).toEqual(['running_strength', 'concurrent'])
    expect(weekPlanMethods(['MAX_STRENGTH', 'RECOVERY_AEROBIC', 'COMBAT_ROUNDS'], { family: 'combat_striking' })).toEqual(['concurrent'])
    expect(weekPlanMethods(['COMBAT_ROUNDS'], { family: 'combat_striking', phase: 'TAPER' })).toEqual(['taper'])
    // Eigener Plan: ohne Sportfamilie, mit Trennung nach Art (Nr. 46).
    expect(weekPlanMethods(['MAX_STRENGTH', 'COMBAT_ROUNDS', 'VO2MAX'])).toEqual(['running_strength', 'concurrent', 'split_sessions'])
    expect(weekPlanMethods(['MAX_STRENGTH'])).toEqual([])
  })
})

/** Kennzeichnung aufklappen: Klasse, Herkunft, jede Quelle als Link, Prüfstatus. */
async function expectMethod(page: Page, testId: string, id: BuiltInId) {
  const m = builtInMethod(id)
  const toggle = page.getByTestId(`${testId}-toggle`)
  const klass = EXPECTED[id][1]
  await expect(toggle, testId).toHaveText(klass ? NAMES[klass] : 'Messverfahren')
  expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await toggle.click()
  const box = page.getByTestId(testId)
  await expect(box).toContainText('Herkunft der Zahlen:')
  await expect(box).toContainText('Fachlich noch nicht freigegeben')
  expect(await page.getByTestId(`${testId}-source`).evaluateAll((xs) => xs.map((x) => (x as HTMLAnchorElement).href)), testId).toEqual(m.sources.map((s) => s.url))
}

const EXERCISES: [BuiltInId, string, string][] = [
  ['isometric', 'unterarm', 'EX_CORE_107_UNTERARMSTUTZ'],
  ['anti_rotation', 'pallof', 'EX_CORE_109_PALLOF_PRESS'],
  ['nordic', 'nordic', 'EX_BW_042_NORDIC_HAMSTRING_CURL'],
  ['ankle_squat', 'tiefe hock', 'EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION'],
  ['ring_support', 'ring support', 'EX_BW_129_RINGSTUTZ_HALTEN'],
  ['adductor_levers', 'copenhagen', 'EX_CORE_112_COPENHAGEN_ADDUKTION'],
  ['hurdle_legs', 'schwungbein', 'EX_MOB_130_HURDEN_SCHWUNGBEIN'],
  ['hurdle_legs', 'nachziehbein', 'EX_MOB_131_HURDEN_NACHZIEHBEIN'],
  ['arabesque', 'arabesque', 'EX_MOB_132_AKTIVE_ARABESQUE'],
]

for (const [id, query, exercise] of EXERCISES) {
  test(`Nr. ${EXPECTED[id][0]} (${exercise}): Übungsseite und Satz-Log, in jedem Bau`, async ({ page }) => {
    await openGuest(page)
    await page.goto(`/plan/uebungen/${exercise}`)
    await expectMethod(page, `ex-method-${id}`, id)
    await page.goto('/plan/frei/neu')
    await page.getByTestId('free-search').fill(query)
    await page.getByTestId(`free-add-${exercise}`).click()
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
    await expectMethod(page, `setlog-method-0-${id}`, id)
  })
}

test('Nr. 43: neutral eingeordnet, keine Zahl zu Verletzungen', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uebungen/EX_BW_042_NORDIC_HAMSTRING_CURL')
  const box = page.getByTestId('ex-method')
  await expect(box).toContainText('eigener Startwert')
  await expect(box).not.toContainText(/51|verletz|vorbeug|schützt/i)
})

test('Nr. 36: Tagebuch, in jedem Bau: Messverfahren ohne Methodenklasse', async ({ page }) => {
  await openGuest(page)
  await page.goto('/tagebuch')
  await expectMethod(page, 'diary-method-session_load', 'session_load')
  const box = page.getByTestId('diary-method-session_load')
  await expect(box).toContainText('keine Trainingsform')
  await expect(box).not.toContainText(/Wissenschaftlich|Alle Klassen|Praxisorientiert/)
  await expect(page.getByTestId('diary-method-session_load-all')).toHaveCount(0)
})

test('Nr. 36: Belastung, in jedem Bau', async ({ page }) => {
  await openDemo(page)
  await page.goto('/belastung')
  await expectMethod(page, 'load-method-session_load', 'session_load')
})

test('Nr. 37: laufende Einheit mit Aufwärmteil, in jedem Bau', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/frei/neu')
  await page.getByTestId('free-search').fill('katze')
  await page.getByTestId('free-add-EX_MOB_104_KATZE_KUH_SEGMENTALE_WIRBELS').click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
  await expect(page.getByTestId('setlog-method-warmup')).toHaveCount(0)
  await page.waitForFunction(() => !!JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? '{}').data?.session)
  await page.goto('/plan')
  await page.evaluate(() => {
    const w = JSON.parse(localStorage.getItem('kydon.workout.active.v1')!)
    w.data.warmParts = [0]
    localStorage.setItem('kydon.workout.active.v1', JSON.stringify(w))
  })
  await page.goto('/plan/frei')
  await expectMethod(page, 'setlog-method-warmup', 'warmup')
})

test('Nr. 37: Hinweis in der Übungsdatenbank, wo sie sichtbar ist', async ({ page }) => {
  test.skip(!PLAN_ON, 'Ohne Schalter ist die Übungsdatenbank nicht eingeschaltet (ExerciseLibraryScreen)')
  await openGuest(page)
  await page.goto('/plan/uebungen')
  await page.getByTestId('exdb-pattern-MOBILITY_ROM').click()
  await expect(page.getByTestId('exdb-note-warmup')).toContainText('Leistungsplus')
  await expectMethod(page, 'exdb-method-warmup', 'warmup')
})

test('Nr. 35, 31, 34: Planvorlagen, wo sie sichtbar sind', async ({ page }) => {
  await openGuest(page)
  const taper = PLAN_TEMPLATES.find((t) => t.id === 'grappling_taper')!
  await page.goto(`/plan/vorlagen/${taper.id}`)
  if (!PLAN_ON) {
    // Ohne Schalter gibt es keine Vorlagen (Regel 11), also auch keine Kennzeichnung.
    await expect(page.getByTestId('plan-template')).toHaveCount(0)
    test.skip(true, PLAN_OFF_REASON)
  }
  await expectMethod(page, 'tpl-method-taper', 'taper')
  await page.goto('/plan/vorlagen/hybrid_base')
  await expectMethod(page, 'tpl-method-running_strength', 'running_strength')
  await expectMethod(page, 'tpl-method-concurrent', 'concurrent')
})

/** Ein selbst erstellter Plan mit Kraft, Laufen und Kampfsport: in jedem Bau offen. */
const ownBlock = () => {
  const now = new Date().toISOString()
  const mk = (id: string, day: number, primaryIntent: string) => ({ id, day, weekFrom: 1, weekTo: null, kind: 'own', title: id, note: '', ruleId: null, ruleVersion: null, primaryIntent, evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: null, highIntensity: false, blocks: [], retestMetric: '', coachModified: false, coachModificationReason: null, removed: false })
  return { id: 'b-own', name: 'Eigen', family: null, disciplineId: null, phase: 'BUILD', startDay: now.slice(0, 10), weeks: 6, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, sessions: [mk('a', 1, 'MAX_STRENGTH'), mk('b', 3, 'AEROBIC_BASE'), mk('c', 5, 'COMBAT_ROUNDS')], completions: [], libraryPlanId: null, libraryVersion: null, planVersion: 1, adjustments: [], moves: [], status: 'active', createdAt: now, updatedAt: now }
}

for (const [path, testId] of [['/plan/eigen', 'own-method'], ['/plan/kalender', 'cal-method']] as const) {
  test(`Nr. 31, 34, 46: eigener Plan unter ${path}, einmal je Bildschirm, in jedem Bau`, async ({ page }) => {
    await openDemo(page)
    await page.evaluate((b) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes.find((a: { id: string }) => a.id === d.activeAthleteId).trainingBlocks = [b]
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, ownBlock())
    await page.goto(path)
    for (const id of ['running_strength', 'concurrent', 'split_sessions'] as const) {
      await expect(page.getByTestId(`${testId}-${id}`)).toHaveCount(1)
      await expectMethod(page, `${testId}-${id}`, id)
    }
  })
}

test('Nr. 37: beim Knopf «Aufwärmen dazu» im freien Training', async ({ page }) => {
  test.skip(!PREVIEW, 'Die Aufwärmfolge ist ungeprüft und nur in der Vorschau angeboten (Regel 11)')
  await openGuest(page)
  await page.goto('/plan/frei/neu')
  await expectMethod(page, 'free-method-warmup', 'warmup')
})

const read = <T>(p: string) => JSON.parse(readFileSync(new URL(`../src/data/library/${p}`, import.meta.url), 'utf8')) as T
const SQUAT = 'EX_STR_BAR_001_KNIEBEUGE'

test('Nr. 2: beim Hinweis zur Laststeigerung; die Regel bleibt hinter dem Schalter', async ({ page }) => {
  const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
  const index = read<ProgramIndex>('programIndex.json')
  const plan = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
  const b = materializePlan(plan, read<PlanWeek[]>(`plans/${plan.plan_id}.json`), index, read<LibraryExercise[]>('exerciseRegistry.json'), { id: 'b-lib', startDay: day((new Date().getUTCDay() + 6) % 7), now: new Date().toISOString(), disciplineId: null })
  const session = b.sessions.find((s) => (s.blocks[0] as { exerciseId?: string }).exerciseId === SQUAT)!
  Object.assign(session.blocks[0], { reps: '6–8', sets: 3 })
  Object.assign(session, { note: '' })
  b.sessions.push({ ...structuredClone(session), id: 'frueher', removed: true })
  const sets = [8, 8, 8].map((reps, i) => ({ part: 0, exerciseId: SQUAT, name: 'Kniebeuge', set: i + 1, reps, weightKg: 80, rir: 2, rpe: null, durationS: null, distanceM: null }))
  const completions = [{ sessionId: 'frueher', day: day(3), durationMin: 50, rpe: 7, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay: null, swaps: [], sets }]
  await openDemo(page)
  await page.evaluate((bl) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = [bl]
    d.athletes[0].workouts = []
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, { ...b, completions })
  await page.goto(`/plan/heute?s=${encodeURIComponent(session.id)}&d=${occurrences(b).find((o) => o.session.id === session.id)!.planned}`, { waitUntil: 'domcontentloaded' })
  if (!EXPERIMENTAL_ON) {
    await expect(page.getByTestId('setlog-double')).toHaveCount(0)
    return
  }
  expect(DOUBLE_PROGRESSION.review.state).toBe('unreviewed')
  // Der Hinweis steht an der Fokuskarte; im Vollbild erst nach dem Schliessen.
  const close = page.getByTestId('setlog-stage-close')
  if (await close.isVisible()) await close.click()
  await expectMethod(page, 'setlog-double-method', 'double_progression')
})
