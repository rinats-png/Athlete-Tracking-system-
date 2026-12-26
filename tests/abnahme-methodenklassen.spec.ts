import AxeBuilder from '@axe-core/playwright'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { CLOCK_FORMATS, CLOCK_TIMER_METHODS, NAMED_PRESETS } from '../src/data/clockFormats'
import { buildDemoData } from '../src/data/demoSeed'
import { DOUBLE_PROGRESSION, PROGRESSION_RULES, YOUTH_TECHNIQUE_FIRST } from '../src/data/progressionRules'
import { PAIR_METHODS, SET_FORMATS } from '../src/data/setFormats'
import type { Method } from '../src/domain/methodClass'
import { loadHint } from '../src/domain/progression'
import type { PlanMode } from '../src/domain/planMode'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import { blocksFor } from '../src/domain/trainingPlan'
import { eligibleRules } from '../src/domain/trainingRules'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { MAX_SETS_PER_EXERCISE, MAX_SETS_PER_SESSION } from '../src/domain/setLog'
import { CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'
import { ADVICE_OFF_REASON, EXPERIMENTAL_ON, openDemo, openGuest, PLAN_ON, SKIP_ADVICE, uhrBestaetigen, erwachsen } from './helpers'

/**
 * Unabhängige Gegenprüfung der Methodenklassen
 * (docs/training/ABNAHME-METHODENKLASSEN.md). Läuft gegen alle drei Bauten.
 * Keine fachliche Freigabe: die gibt nur ein Mensch.
 *
 * `ABNAHME_STAND=<Ordner>`: der Vorschaubau legt dort echte Zwischenstände ab,
 * die beiden anderen Bauten setzen sie fort. Ohne den Ordner entsteht der
 * Zwischenstand im selben Bau aus denselben Daten.
 */
const PREVIEW = process.env.VITE_TRAINING_PLAN === 'preview'
/** Automatische, auf die Person bezogene Vorschläge: in der Vorschau nur mit eigenem Schalter. */
const ADVICE = EXPERIMENTAL_ON
const STAND = process.env.ABNAHME_STAND
const ACTIVE = 'kydon.workout.active.v1'
const STORE = 'kydon.data.v1'
const HIDDEN = ['steady_60_60', 'sprints_30m', 'kick_bursts']
const GOBLET = 'EX_KB_082_GOBLET_SQUAT'
const CLOCKS: { id: string; method: Method }[] = [
  ...Object.entries(CLOCK_TIMER_METHODS).map(([id, method]) => ({ id, method })),
  ...[...NAMED_PRESETS, ...CLOCK_FORMATS].map((f) => ({ id: f.id, method: f as Method })),
]
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any

const active = (page: Page): Promise<Any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), ACTIVE)
const athlete = (page: Page): Promise<Any> => page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)!); return s.athletes.find((a: { id: string }) => a.id === s.activeAthleteId) }, STORE)
const sessions = async (page: Page): Promise<Any[]> => (await athlete(page)).diary.flatMap((d: Any) => d.sessions)
const put = (page: Page, key: string, value: unknown) => page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(value)] as const)
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

async function openFree(page: Page, picks: [string, string][] = [['goblet', GOBLET]]) {
  await page.goto('/plan/frei/neu')
  for (const [q, id] of picks) {
    await page.getByTestId('free-search').fill(q)
    await page.getByTestId(`free-add-${id}`).click()
  }
}
async function startFree(page: Page) {
  await openFree(page)
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
}
async function saveFree(page: Page) {
  await page.getByTestId('free-minutes').fill('30')
  await page.getByTestId('free-rpe-6').click()
  await page.getByTestId('free-save').click()
  await expect(page).toHaveURL(/fertig/)
}
async function finishClock(page: Page, rounds = '2') {
  await expect(page.getByTestId('clock-run')).toBeVisible()
  if (await page.getByTestId('clock-pause').isVisible()) await page.getByTestId('clock-pause').click()
  await page.getByTestId('clock-finish').click()
  await page.getByTestId('finish-rounds').fill(rounds)
  await page.getByTestId('finish-rpe-6').click()
  await page.getByTestId('finish-save').click()
  await expect(page).toHaveURL(/fertig/)
}

test.describe('1 Wählbarkeit', () => {
  test('Uhr: genau die drei Studienvorlagen fehlen ausserhalb der Vorschau', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/uhr')
    await page.getByTestId('clock-more').click()
    const shown = await page.locator('[data-testid^="clock-preset-"]').evaluateAll((xs) => xs.map((x) => (x as HTMLElement).dataset.testid!.slice('clock-preset-'.length)))
    const missing = CLOCKS.map((c) => c.id).filter((id) => !shown.includes(id))
    expect(missing.sort()).toEqual(ADVICE ? [] : [...HIDDEN].sort())
    expect(shown).toHaveLength(CLOCKS.length - missing.length)
  })

  test('Freies Training: alle Satzformen, Supersatz und Kontrast', async ({ page }) => {
    await openGuest(page)
    await startFree(page)
    await page.getByTestId('setfmt-open-0').click()
    for (const f of SET_FORMATS) {
      await page.getByTestId(`setfmt-0-${f.id}`).click()
      await expect(page.getByTestId(`setfmt-0-${f.id}`)).toHaveAttribute('aria-pressed', 'true')
      const rows = (await active(page))?.data?.logger?.rows?.[0] ?? []
      if (rows.length) expect(rows.length).toBeLessThanOrEqual(MAX_SETS_PER_EXERCISE)
    }
  })

  /** Eigener Zeitplan, nicht aus `workoutClock.ts` übernommen: [Arbeit, Pause danach]. */
  const HAND: { name: string; fields: Record<string, number>; phases: [number, number][] }[] = [
    { name: '17', fields: { workS: 60, restS: 60, rounds: 10 }, phases: Array.from({ length: 10 }, (_, i): [number, number] => [60, i === 9 ? 0 : 60]) },
    { name: '63', fields: { workS: 6, restS: 10, rounds: 10, blocks: 3, blockRestS: 180, warnS: 0 }, phases: Array.from({ length: 30 }, (_, i): [number, number] => [6, i === 29 ? 0 : (i + 1) % 10 === 0 ? 180 : 10]) },
  ]
  for (const h of HAND) {
    test(`Nr. ${h.name} von Hand eingestellt läuft bis zum Ende richtig ab`, async ({ page }) => {
      test.setTimeout(120_000)
      await openGuest(page)
      await page.goto('/plan/uhr')
      await page.getByTestId('clock-preset-intervals').click()
      for (const [k, v] of Object.entries(h.fields)) await page.getByTestId(`clock-${k}`).fill(String(v))
      await page.clock.install()
      await page.getByTestId('clock-start').click()
      const run = page.getByTestId('clock-run')
      const phase = async (want: 'work' | 'rest') => expect(run).toHaveAttribute('data-phase', want === 'work' ? /work|warn/ : /rest|warn/)
      await page.clock.runFor(11_000)
      for (const [i, [work, rest]] of h.phases.entries()) {
        await phase('work')
        await expect(page.getByTestId('clock-chip-round')).toContainText(`${i + 1}/${h.phases.length}`)
        await page.clock.runFor(work * 1000)
        if (rest) {
          await phase('rest')
          await page.clock.runFor(rest * 1000)
        }
      }
      await expect(run).toHaveAttribute('data-phase', 'done')
      await page.getByTestId('clock-finish').click()
      await expect(page.getByTestId('finish-rounds')).toHaveValue(String(h.phases.length))
      await page.getByTestId('finish-rpe-6').click()
      await page.getByTestId('finish-save').click()
      await expect(page).toHaveURL(/fertig/)
      expect(await sessions(page)).toEqual([expect.objectContaining({ rounds: h.phases.length, rpe: 6 })])
    })
  }

  test('Nr. 20 von Hand: jeder Sprint endet mit dem Tipp, danach 20 s Pause, nach sechs ist Schluss', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/uhr')
    await page.getByTestId('clock-preset-intervals').click()
    for (const [k, v] of [['workS', 30], ['restS', 20], ['rounds', 6], ['warnS', 0]] as const) await page.getByTestId(`clock-${k}`).fill(String(v))
    await page.getByTestId('clock-openWork').check()
    await page.getByTestId('clock-metres').fill('30')
    await page.clock.install()
    await page.getByTestId('clock-start').click()
    const run = page.getByTestId('clock-run')
    await page.clock.runFor(11_000)
    for (let i = 1; i <= 6; i++) {
      await expect(run).toHaveAttribute('data-phase', 'work')
      await page.clock.runFor(4_000)
      await page.getByTestId('clock-confirm').click()
      await page.clock.runFor(500)
      if (i === 6) break
      await expect(run).toHaveAttribute('data-phase', 'rest')
      await page.clock.runFor(18_000)
      await expect(run).toHaveAttribute('data-phase', 'rest')
      await page.clock.runFor(2_500)
    }
    await expect(run).toHaveAttribute('data-phase', 'done')
    const w = await active(page)
    expect(Object.keys(w.data.confirmed)).toHaveLength(6)
  })
})

test.describe('2 Einordnung erreichbar', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`Uhr: jede Methode nur mit der Tastatur, 320 px, benannt, ${scheme}`, async ({ page }) => {
      test.setTimeout(180_000)
      await page.setViewportSize({ width: 320, height: 640 })
      await openGuest(page)
      await page.evaluate((s) => localStorage.setItem('kydon.theme', s), scheme)
      await page.goto('/plan/uhr')
      await page.getByTestId('clock-more').press('Enter')
      for (const { id, method } of CLOCKS.filter((c) => ADVICE || !HIDDEN.includes(c.id))) {
        await page.getByTestId(`clock-preset-${id}`).press('Enter')
        // Vom gewählten Knopf aus mit Tab bis zur Einordnung.
        const toggle = page.getByTestId('clock-class-toggle')
        let steps = 0
        while (!(await toggle.evaluate((e) => e === document.activeElement))) {
          await page.keyboard.press('Tab')
          expect(++steps, id).toBeLessThan(40)
        }
        await page.keyboard.press('Enter')
        await expect(toggle, id).toHaveAttribute('aria-expanded', 'true')
        await expect(toggle, id).toHaveAccessibleName(/\S/)
        const box = page.getByTestId('clock-class-details')
        await expect(box, id).toContainText('Herkunft der Zahlen:')
        await expect(box.getByRole('link'), id).toHaveCount(method.sources.length)
        for (const [i, s] of method.sources.entries()) await expect(box.getByRole('link').nth(i), id).toHaveAccessibleName(new RegExp(`(Quelle|Hintergrund).*${s.label.slice(0, 6)}`))
        if (method.sources.length === 0) await expect(box, id).toContainText('Keine Quelle')
        expect(await noOverflow(page), id).toBe(true)
      }
      const axe = await new AxeBuilder({ page }).include('[data-testid="clock-class"]').analyze()
      expect(axe.violations.map((v) => v.id)).toEqual([])
    })

    test(`Satzformen und Paare: Einordnung mit Tastatur, 320 px, ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 })
      await openGuest(page)
      await page.evaluate((s) => localStorage.setItem('kydon.theme', s), scheme)
      await openFree(page, [['liegestütz', 'EX_BW_034_LIEGESTUTZ'], ['goblet', GOBLET]])
      await page.getByTestId('free-pair-1').press('Space')
      for (const m of PAIR_METHODS) {
        const id = `free-pair-notes-${m.id}`
        await page.getByTestId(`${id}-toggle`).press('Enter')
        await expect(page.getByTestId(`${id}-details`).getByRole('link')).toHaveCount(m.sources.length)
      }
      expect(await noOverflow(page)).toBe(true)
      await startFree(page)
      await page.getByTestId('setfmt-open-0').press('Enter')
      for (const f of SET_FORMATS) {
        await page.getByTestId(`setfmt-0-${f.id}`).press('Enter')
        await page.getByTestId('setfmt-class-0-toggle').press('Enter')
        await expect(page.getByTestId('setfmt-class-0-details').getByRole('link'), f.id).toHaveCount(f.sources.length)
        expect(await noOverflow(page), f.id).toBe(true)
      }
      const axe = await new AxeBuilder({ page }).include('[data-testid="setfmt-class-0"]').analyze()
      expect(axe.violations.map((v) => v.id)).toEqual([])
    })
  }
})

test.describe('3 Direkte Navigation', () => {
  test('Unbekannte Angaben in der Adresse stören nicht, auch nicht zu den verborgenen Vorlagen', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await openGuest(page)
    for (const id of [...HIDDEN, 'tabata', 'gibt_es_nicht']) for (const key of ['preset', 'format']) {
      await page.goto(`/plan/uhr?${key}=${id}`)
      await expect(page.getByTestId('clock-setup'), `${key}=${id}`).toBeVisible()
      await expect(page.getByTestId('clock-class')).toBeVisible()
      if (!ADVICE && HIDDEN.includes(id)) await expect(page.locator(`[data-testid="clock-preset-${id}"]`)).toHaveCount(0)
    }
    await page.goto('/plan/uhr?rounds=9999&workS=abc&restS=-5')
    await expect(page.getByTestId('clock-setup')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('Zahlen aus der Einheit: vorbelegt, Herkunft «Einheit», mit go=1 läuft die Uhr sofort', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/uhr?rounds=6&workS=30&restS=20&plan=Sprints')
    await expect(page.getByTestId('clock-workS')).toHaveValue('30')
    await page.getByTestId('clock-class-toggle').click()
    await expect(page.getByTestId('clock-class-details')).toContainText('aus deiner Einheit')
    await page.goto('/plan/uhr?rounds=6&workS=30&restS=20&plan=Sprints&go=1')
    await expect(page.getByTestId('clock-run')).toBeVisible()
    expect((await active(page)).data.spec).toMatchObject({ rounds: 6, workS: 30, restS: 20 })
  })
})

test.describe('4 Gespeichertes', () => {
  /** Zwischenstand der Uhr: aus dem Vorschaubau, sonst aus denselben Daten nachgebaut. */
  async function clockState(page: Page, id: string): Promise<Any> {
    const file = STAND ? `${STAND}/uhr-${id}.json` : ''
    if (!ADVICE && file && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
    await erwachsen(page)
    await page.goto('/plan/uhr')
    if (ADVICE) {
      await page.getByTestId('clock-more').click()
      await page.getByTestId(`clock-preset-${id}`).click()
      if (id === 'ladder') await page.getByTestId('clock-sides-total').click()
    }
    await uhrBestaetigen(page)
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    const w = await active(page)
    if (!ADVICE) Object.assign(w.data, { preset: id, spec: [...NAMED_PRESETS, ...CLOCK_FORMATS].find((f) => f.id === id)?.spec ?? w.data.spec })
    if (ADVICE && STAND) {
      mkdirSync(STAND, { recursive: true })
      writeFileSync(file, JSON.stringify(w))
    }
    return w
  }

  test('Laufende Uhr mit jedem Format: fortsetzen, neu laden, zurück, speichern', async ({ page }) => {
    test.setTimeout(600_000)
    for (const { id, method } of CLOCKS) {
      await openGuest(page)
      const w = await clockState(page, id)
      // Weg von der Uhr, dann den Stand ablegen, als hätte ein anderer Bau ihn geschrieben.
      await page.goto('/plan')
      const now = Date.now()
      await put(page, ACTIVE, { ...w, startedAt: typeof w.startedAt === 'number' ? now - 3_000 : w.startedAt, ...(w.lastActiveAt != null ? { lastActiveAt: now } : {}) })
      await page.goto('/plan/uhr')
      await expect(page.getByTestId('clock-run'), id).toBeVisible()
      await expect(page.getByTestId('clock-run-class'), id).toHaveText({ studied: 'Wissenschaftlich untersucht', practice: 'Praxisorientierte Trainingsmethode', configurable: 'Individuell konfigurierbar', experimental: 'Experimentell / fachlich ungeprüft', proven: 'Wissenschaftlich belegt' }[method.klass])
      await page.reload()
      await expect(page.getByTestId('clock-run'), id).toBeVisible()
      await page.goto('/training')
      await page.goBack()
      await expect(page.getByTestId('clock-run'), id).toBeVisible()
      expect((await active(page)).data, id).toMatchObject({ preset: id, spec: w.data.spec })
      await finishClock(page)
      expect(await active(page), id).toBeNull()
      expect(await sessions(page), id).toEqual([expect.objectContaining({ rpe: 6, rounds: 2, kind: 'endurance' })])
      expect(JSON.stringify(await sessions(page)), id).toContain(w.title)
    }
  })

  test('Laufendes Satz-Log mit jeder Satzform: fortsetzen, neu laden, speichern, im Verlauf', async ({ page }) => {
    test.setTimeout(300_000)
    for (const f of SET_FORMATS) {
      await openGuest(page)
      const file = STAND ? `${STAND}/satz-${f.id}.json` : ''
      let w: Any
      if (!ADVICE && file && existsSync(file)) w = JSON.parse(readFileSync(file, 'utf8'))
      else {
        await startFree(page)
        await page.getByTestId('setlog-0-0-weightKg').fill('40')
        await page.getByTestId('setfmt-open-0').click()
        await page.getByTestId(`setfmt-0-${f.id}`).click()
        await page.getByTestId('setlog-0-0-reps').fill('7')
        await page.getByTestId('setlog-tick-0-0').click()
        await expect.poll(async () => (await active(page))?.data?.logger?.rows?.[0]?.[0]?.done).toBe(true)
        w = await active(page)
        if (ADVICE && STAND) {
          mkdirSync(STAND, { recursive: true })
          writeFileSync(file, JSON.stringify(w))
        }
      }
      await page.goto('/plan')
      const now = Date.now()
      await put(page, ACTIVE, { ...w, startedAt: typeof w.startedAt === 'number' ? now - 60_000 : w.startedAt, ...(w.lastActiveAt != null ? { lastActiveAt: now } : {}) })
      await page.goto('/plan/frei')
      await expect(page.getByTestId('setfmt-open-0'), f.id).toBeVisible()
      await expect(page.locator('[data-testid^="setlog-tick-0-"]'), f.id).toHaveCount(w.data.logger.rows[0].length)
      await expect(page.getByTestId('setfmt-class-0-toggle'), f.id).toHaveText('Wissenschaftlich untersucht')
      await page.reload()
      await expect(page.getByTestId('setlog-0-0-reps'), f.id).toHaveValue('7')
      await expect(page.getByTestId('setlog-0-0-weightKg'), f.id).toHaveValue('40')
      await saveFree(page)
      const a = await athlete(page)
      expect(a.workouts, f.id).toHaveLength(1)
      expect(a.workouts[0].exercises[0].sets, f.id).toEqual([expect.objectContaining({ weightKg: 40, reps: 7 })])
      await page.goto('/training')
      await expect(page.getByTestId('training-list'), f.id).toContainText(a.workouts[0].title)
    }
  })
})

test('5 Ohne Netz: Uhr und freies Training mit Satzform vollständig, danach neu geladen', async ({ page, context }) => {
  test.setTimeout(180_000)
  await openGuest(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload({ waitUntil: 'load' })
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 60_000 }).toBe(true)
  await context.setOffline(true)
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-more').click()
  await page.getByTestId('clock-preset-four_by_four').click()
  await page.getByTestId('clock-class-toggle').click()
  await expect(page.getByTestId('clock-class-details')).toContainText('Helgerud 2007')
  await page.getByTestId('clock-start').click()
  await page.getByTestId('clock-skip').click()
  await page.reload()
  await finishClock(page, '4')
  await startFree(page)
  await page.getByTestId('setfmt-open-0').click()
  await page.getByTestId('setfmt-0-gvt_10x10').click()
  await page.getByTestId('setlog-0-0-weightKg').fill('24')
  for (let i = 0; i < 10; i++) await page.getByTestId(`setlog-tick-0-${i}`).click()
  await expect(page.getByTestId('setlog-total-0')).toHaveText('100 von 100 Wiederholungen')
  await page.reload()
  await saveFree(page)
  await page.goto('/training')
  const a = await athlete(page)
  expect(a.workouts[0].exercises[0].sets).toHaveLength(10)
  expect(await sessions(page)).toHaveLength(2)
  await context.setOffline(false)
})

test.describe('6 Bestandskonten', () => {
  /** Der Demobestand, zurückgesetzt auf eine ältere Fassung ohne die Felder danach. */
  function older(version: number): Any {
    const s = JSON.parse(JSON.stringify(buildDemoData())) as Any
    s.version = version
    for (const a of s.athletes) {
      if (version < 49) delete a.calibrations
      a.workouts = [{ id: 'alt', day: '2026-01-10', title: 'Tabata am Sack', durationMin: 20, rpe: 7, diarySessionId: null, note: '', createdAt: '2026-01-10T10:00:00.000Z', updatedAt: '2026-01-10T10:00:00.000Z', exercises: [{ id: 'alt-e', exerciseKey: 'back_squat', customName: '', sets: Array.from({ length: 12 }, (_, i) => ({ id: `alt-${i}`, weightKg: 60, reps: 10, rir: null })) }] }]
    }
    return s
  }
  const count = (a: Any) => ({ results: a.results.length, workouts: a.workouts.length, sets: a.workouts[0].exercises[0].sets.length, diary: a.diary.length, sessions: a.diary.flatMap((d: Any) => d.sessions).length, blocks: a.trainingBlocks.length })

  for (const version of [48, 49, 50, 51]) {
    test(`Schemastand ${version}: nichts verloren, altes Training ohne Methodenklasse`, async ({ page }) => {
      await openGuest(page)
      const old = older(version)
      await put(page, STORE, old)
      await page.goto('/training')
      await expect(page.getByTestId('training-list')).toContainText('Tabata am Sack')
      await expect(page.locator('main, #root').first()).not.toContainText(/Wissenschaftlich untersucht|Praxisorientierte Trainingsmethode|Individuell konfigurierbar/)
      // Eine Änderung schreibt den Bestand im neuen Stand.
      await startFree(page)
      await page.getByTestId('setlog-0-0-reps').fill('5')
      await page.getByTestId('setlog-tick-0-0').click()
      await saveFree(page)
      const now = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), STORE) as Any
      expect(now.version).toBe(CURRENT_SCHEMA_VERSION)
      const at = (s: Any) => s.athletes.find((a: Any) => a.id === old.activeAthleteId)
      const before = count(at(old))
      const after = at(now)
      expect(after.workouts.find((w: Any) => w.id === 'alt').exercises[0].sets).toHaveLength(12)
      expect({ ...count(after), workouts: after.workouts.length - 1, sets: 12, sessions: after.diary.flatMap((d: Any) => d.sessions).length - 1, diary: before.diary }).toEqual(before)
    })
  }

  test('Alte laufende Uhr (Runden unter dem früheren Feld, unbekannte Vorlage) läuft weiter, ohne falsche Klasse', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/uhr')
    await page.getByTestId('clock-start').click()
    const w = await active(page)
    await page.goto('/plan')
    await put(page, ACTIVE, { ...w, title: 'AMRAP alt', data: { spec: { kind: 'amrap', workS: 720, restS: 0, rounds: 1, warnS: 10, prepS: 10 }, preset: 'amrap', amrapRounds: 4, punches: [] } })
    await page.goto('/plan/uhr')
    await expect(page.getByTestId('clock-chip-round')).toContainText('4')
    await expect(page.getByTestId('clock-run-class')).toHaveText('Individuell konfigurierbar')
    await page.goto('/plan')
    await put(page, ACTIVE, { ...w, title: 'Unbekannt', data: { ...w.data, preset: 'frueher' } })
    await page.goto('/plan/uhr')
    await expect(page.getByTestId('clock-run')).toContainText('Unbekannt')
    await expect(page.getByTestId('clock-run-class')).toHaveCount(0)
    await finishClock(page)
    expect(await sessions(page)).toHaveLength(1)
  })
})

test.describe('7 Keine Belastungsempfehlung aus Ungeprüftem ausserhalb der Vorschau', () => {
  test('Reduktionssätze: im Satz-Log und im Vollbild bleibt die Last der leichteren Stufen leer', async ({ page }) => {
    await openGuest(page)
    await startFree(page)
    await page.getByTestId('setlog-0-0-weightKg').fill('60')
    await page.getByTestId('setfmt-open-0').click()
    await page.getByTestId('setfmt-0-drop_sets').click()
    await page.getByTestId('setlog-0-0-reps').fill('8')
    await page.getByTestId('setlog-tick-0-0').click()
    const loads = await page.locator('[data-testid^="setlog-0-"][data-testid$="-weightKg"]').evaluateAll((xs) => xs.map((x) => (x as HTMLInputElement).value))
    if (ADVICE) expect(Number(loads[1].replace(',', '.'))).toBeLessThan(60)
    else expect(loads).toEqual(['60', '', ''])
    await page.reload()
    await page.getByTestId('setlog-stage-open').click()
    if (!ADVICE) await expect(page.getByTestId('setlog-focus-weightKg')).toHaveValue('')
  })

  test('Reduktionssätze aus der Vorschau, im anderen Bau fortgesetzt: neue Last des ersten Satzes erzeugt keinen neuen Vorschlag', async ({ page }) => {
    const file = `${STAND}/satz-drop_sets.json`
    test.skip(PREVIEW || !STAND || !existsSync(file), 'braucht den Zwischenstand der Vorschau')
    await openGuest(page)
    const w = JSON.parse(readFileSync(file, 'utf8')) as Any
    w.data.logger.rows[0][0].done = false
    w.data.sets = []
    await page.goto('/plan')
    await put(page, ACTIVE, { ...w, startedAt: Date.now() - 60_000, lastActiveAt: Date.now() })
    await page.goto('/plan/frei')
    await page.getByTestId('setlog-0-0-weightKg').fill('100')
    await page.getByTestId('setlog-tick-0-0').click()
    await expect(page.getByTestId('setlog-0-1-weightKg')).not.toHaveValue('80')
  })

  const ago = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
  test('Progressionsregeln: dieselbe erfüllte Lage spricht nur in der Vorschau', () => {
    const block = createOwnBlock({ id: 'b', name: 'B', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: ago(20), now: `${ago(20)}T08:00:00.000Z` }) as Any
    block.sessions = [{ id: 's', kind: 'library', day: 1, weekFrom: 1, weekTo: 6, note: '', blocks: [{ type: 'library_exercise', exerciseId: GOBLET, name: 'G', sets: 3, reps: '6–8' }] }]
    const done = (n: number, reps: number) => ({ sessionId: 's', day: ago(n), rpe: 7, durationMin: 40, sets: [1, 2, 3].map((set) => ({ part: 0, exerciseId: GOBLET, name: 'G', set, reps, rir: 3, weightKg: 24 })) })
    block.completions = [done(3, 10), done(6, 10)]
    const hint = (mode: PlanMode, minor = false) => loadHint({ mode, minor, rules: { twoForTwo: PROGRESSION_RULES[0], double: DOUBLE_PROGRESSION, youth: YOUTH_TECHNIQUE_FIRST }, exerciseId: GOBLET, planned: { reps: '6–8', sets: 3 }, hasReserve: true, lastDay: ago(3), today: ago(0), session: { id: 's', note: '' }, blocks: [block] })
    expect(hint('preview')).not.toBeNull()
    for (const mode of ['off', 'live'] as const) for (const minor of [false, true]) expect(hint(mode, minor), mode).toBeNull()
  })

  /** Eigener Block, vor zehn Tagen begonnen, zweimal bewertet. */
  function rated(feedback: number): Any {
    const now = `${ago(10)}T08:00:00.000Z`
    const r = addOwnSession(createOwnBlock({ id: 'b-r', name: 'Eigen', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: ago(10), now }), { id: 's-a', day: 2, intent: 'MAX_STRENGTH', title: 'Beine', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
    if (!r.ok) throw new Error(r.error)
    const done = (n: number) => ({ sessionId: 's-a', day: ago(n), diarySessionId: null, rpe: 7, durationMin: 60, sets: [], feedback, pain: false, avgHr: null, maxHr: null, planDay: null, swaps: [] })
    return { ...r.block, completions: [done(6), done(3)] }
  }
  test('Rückmeldung «zu leicht»: keine vorgeschlagene Steigerung, auch nicht in Bestand aus der Vorschau', async ({ page }) => {
    await openGuest(page)
    const s = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), STORE) as Any
    s.athletes[0].trainingBlocks = [rated(1)]
    await put(page, STORE, s)
    await page.evaluate(() => localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' })))
    for (const path of ['/plan/block', '/plan', '/hinweise', '/uebersicht']) {
      await page.goto(path)
      await page.waitForLoadState('load')
      if (path === '/plan/block' && PLAN_ON) await expect(page.getByTestId('own-adjust-panel')).toBeVisible()
      await expect(page.getByTestId('own-adjust-suggested'), path).toHaveCount(0)
    }
    expect((await athlete(page)).trainingBlocks[0].planVersion).toBe(1)
  })

  test('Rückmeldung «zu schwer»: was der Bau von sich aus vorschlägt', async ({ page }) => {
    await openGuest(page)
    await putBlocks(page, [rated(5)])
    await page.evaluate(() => localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' })))
    await page.goto('/plan/block')
    await expect(page.getByTestId('own-adjust-panel')).toBeVisible()
    // Auftrag 07, Abschnitt 2 kennt keine Ausnahme fürs Entlasten: nur die Vorschau schlägt vor (M5).
    await expect(page.getByTestId('own-adjust-suggested')).toHaveCount(ADVICE ? 1 : 0)
    if (ADVICE) await expect(page.getByTestId('own-adjust-suggested')).not.toContainText(/\+ ?\d/)
  })

  test('Berechneter Plan: ausserhalb der Vorschau keine einzige Regel, der Bildschirm legt keine Einheit vor', async ({ page }) => {
    const n = (mode: PlanMode) => TRAINING_RULES.flatMap((r) => r.eligibleFamilies.flatMap((family) => eligibleRules({ family, mode, trainingAgeYears: 10, ageYears: 25 }, TRAINING_RULES))).length
    expect(n('off')).toBe(0)
    expect(n('live')).toBe(0)
    expect(n('preview')).toBeGreaterThan(0)
    await openGuest(page)
    await page.goto('/plan/neu')
    await page.waitForLoadState('load')
    if (!ADVICE) await expect(page.getByTestId('plan-adopt')).toHaveCount(0)
  })

  test('Schlagzählung über das Mikrofon: nur in der Vorschau angeboten', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/uhr')
    await page.getByTestId('clock-preset-boxing').click()
    // Die Wahl steht in den Optionen vor dem Start, nicht in der laufenden Uhr.
    await expect(page.getByTestId('punch-option')).toHaveCount(PREVIEW ? 1 : 0)
    await page.getByTestId('clock-start').click()
    await page.getByTestId('clock-skip').click()
    await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', 'work')
    await expect(page.getByTestId('punch-counter')).toHaveCount(0)
  })
})

test.describe('8 Satzgrenze', () => {
  test('12 Sätze, dann 10 × 10; Kopieren und Rückgängig an der Grenze; gespeichert sind genau 20', async ({ page }) => {
    await openGuest(page)
    await startFree(page)
    const ticks = page.locator('[data-testid^="setlog-tick-0-"]')
    while (await ticks.count() < 12) await page.getByTestId('setlog-add-0').click()
    for (let i = 0; i < 12; i++) {
      await page.getByTestId(`setlog-0-${i}-reps`).fill(String(i + 1))
      await page.getByTestId(`setlog-tick-0-${i}`).click()
    }
    await page.getByTestId('setfmt-open-0').click()
    await page.getByTestId('setfmt-0-gvt_10x10').click()
    await expect(ticks).toHaveCount(12)
    await expect(page.getByTestId('setfmt-toolong-0')).toContainText('Nötige Sätze: 10, noch frei: 8.')
    // Kopieren bis zur Grenze, der 21. Satz geht nicht.
    for (let i = 12; i < MAX_SETS_PER_EXERCISE; i++) {
      await page.getByTestId(`setlog-menu-0-${i - 1}`).click()
      await page.getByTestId(`setlog-copy-0-${i - 1}`).click()
      await expect(ticks).toHaveCount(i + 1)
    }
    await expect(page.getByTestId('setlog-add-0')).toBeDisabled()
    if (!(await page.getByTestId('setlog-copy-0-19').isVisible())) await page.getByTestId('setlog-menu-0-19').click()
    await expect(page.getByTestId('setlog-copy-0-19')).toBeDisabled()
    await expect(page.getByTestId('setlog-max-0')).toBeVisible()
    // Löschen, rückgängig: wieder 20, dieselbe Zahl.
    await page.getByTestId('setlog-delete-0-19').click()
    await expect(ticks).toHaveCount(19)
    await page.getByTestId('setlog-undo-0').getByRole('button').click()
    await expect(ticks).toHaveCount(20)
    for (let i = 12; i < 20; i++) await page.getByTestId(`setlog-tick-0-${i}`).click()
    await page.reload()
    await saveFree(page)
    expect((await athlete(page)).workouts[0].exercises[0].sets.map((s: Any) => s.reps)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, ...Array(8).fill(12)])
  })

  test('161. Satz: bleibt offen, mit Hinweis; 160 kommen ganz in den Bestand', async ({ page }) => {
    test.setTimeout(120_000)
    await openGuest(page)
    await page.goto('/plan/frei/neu')
    for (let i = 0; i < 9; i++) {
      await page.getByTestId('free-search').fill(`Gerät ${i}`)
      await page.getByTestId('free-add-own').click()
      await page.getByTestId(`free-reps-${i}`).fill('5')
    }
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
    await page.getByTestId('setlog-0-0-reps').fill('5')
    await expect.poll(async () => !!(await active(page))?.data?.logger?.rows).toBe(true)
    await page.goto('/plan')
    const w = await active(page)
    for (let i = 0; i < 9; i++) w.data.logger.rows[i] = Array.from({ length: i < 8 ? 20 : 1 }, () => ({ done: i < 8, values: { reps: 5 } }))
    await put(page, ACTIVE, w)
    await page.goto('/plan/frei')
    await expect(page.getByTestId('setlog-count')).toContainText(String(MAX_SETS_PER_SESSION))
    await page.getByTestId('setlog-tick-8-0').click()
    await expect(page.getByTestId('setlog-tick-8-0')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByTestId('setlog-max-session')).toContainText('160')
    await expect(page.getByTestId('setlog-add-8')).toBeDisabled()
    await saveFree(page)
    expect((await athlete(page)).workouts[0].exercises.flatMap((e: Any) => e.sets)).toHaveLength(160)
  })
})

test.describe('9 Sprachen', () => {
  for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'da', 'nb', 'sv']) {
    test(`${lang}: Uhr und Satzformen ohne rohen Schlüssel und ohne deutschen Rest`, async ({ page }) => {
      test.setTimeout(120_000)
      await openGuest(page)
      await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
      await page.goto('/plan/uhr')
      const german = /Herkunft|Wissenschaftlich|Startwert|Runden|Pause kommt|Quelle|fachlich|konfigurierbar/
      const check = async (where: string) => {
        const text = await page.locator('#root').innerText()
        expect(text, where).not.toMatch(/\b(method|workout|setlog|free|clock)\.[a-zA-Z_]+(\.[a-zA-Z_0-9]+)*/)
        expect(text, where).not.toMatch(/\{\{|\}\}/)
        if (lang !== 'de') expect(text, where).not.toMatch(german)
      }
      await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${lang}`))
      await page.getByTestId('clock-more').click()
      for (const { id } of CLOCKS.filter((c) => ADVICE || !HIDDEN.includes(c.id))) {
        await page.getByTestId(`clock-preset-${id}`).click()
        await page.getByTestId('clock-class-toggle').click()
        await page.getByTestId('clock-class-all').click()
        await check(id)
      }
      await startFree(page)
      await page.getByTestId('setfmt-open-0').click()
      for (const f of SET_FORMATS) {
        await page.getByTestId(`setfmt-0-${f.id}`).click()
        await page.getByTestId('setfmt-class-0-toggle').click()
        const text = await page.getByTestId('setfmt-class-0').innerText() + await page.getByTestId('setfmt-about-0').innerText()
        expect(text, f.id).not.toMatch(/\b(method|setlog)\.|\{\{/)
        if (lang !== 'de') expect(text, f.id).not.toMatch(german)
      }
    })
  }
})

const allBlocks = async (page: Page): Promise<Any[]> => (await athlete(page)).trainingBlocks
async function putBlocks(page: Page, blocks: Any[]) {
  const s = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), STORE) as Any
  s.athletes.find((a: Any) => a.id === s.activeAthleteId).trainingBlocks = blocks
  await put(page, STORE, s)
}
const isoDay = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)
/** Ein Plan mit einer Einheit heute; `foreign` macht ihn zum Vorlagenplan mit einer Regeleinheit. */
function planToday(foreign: boolean): Any {
  const now = `${isoDay(-7)}T08:00:00.000Z`
  const weekday = new Date(`${isoDay(0)}T12:00:00Z`).getUTCDay() || 7
  const r = addOwnSession(createOwnBlock({ id: foreign ? 'b-tpl' : 'b-eigen', name: foreign ? 'Vorlagenplan' : 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: isoDay(-7), now }), { id: 's-heute', day: weekday, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  const s = { ...r.block.sessions[0], blocks: [{ type: 'exercise', exerciseKey: null, name: 'Kreuzheben', sets: 3, reps: 5, load: '100 kg' }] }
  return { ...r.block, templateId: foreign ? 'grappling_gpp' : null, sessions: [s] }
}
const unitPath = `/plan/heute?s=s-heute&d=${isoDay(0)}`
/** Laufende Einheit mit zwei abgehakten Sätzen, wie der Player sie ablegt. */
function runningUnit(lastActive: number): Any {
  const sets = [1, 2].map((set) => ({ part: 0, exerciseId: null, name: 'Kreuzheben', set, reps: 5, weightKg: 100, rir: 2 }))
  return { v: 1, kind: 'plan', title: 'Krafttag', path: unitPath, startedAt: lastActive - 20 * 60_000, lastActiveAt: lastActive, pausedAt: null, pausedMs: 0, restEnd: null, data: { sets } }
}

test.describe('10 Bau off: eigener Plan offen, Übriges gesperrt', () => {
  test('Plan anlegen, ändern, Einheit starten, Satz abhaken, abschliessen; Kalender und Heute', async ({ page }) => {
    test.setTimeout(120_000)
    await openGuest(page)
    await page.goto('/plan/eigen')
    await page.getByTestId('own-name').fill('Mein Weg')
    await page.getByTestId('own-start').fill(isoDay(-7))
    await page.getByTestId('own-create-button').click()
    await page.getByTestId('own-title').fill('Beintag')
    await page.getByTestId('own-day').selectOption(String(new Date(`${isoDay(0)}T12:00:00Z`).getUTCDay() || 7))
    await page.getByTestId('own-minutes').fill('50')
    await page.getByTestId('own-add-button').click()
    await expect(page.getByTestId('own-list')).toContainText('Beintag')
    const id = (await allBlocks(page))[0].sessions[0].id
    // Ändern: Übung über den Bestand, Verdoppeln und Löschen über die Oberfläche.
    const other = ((new Date(`${isoDay(0)}T12:00:00Z`).getUTCDay() || 7) % 7) + 1
    await page.getByTestId(`own-dup-${id}`).selectOption(String(other))
    await expect.poll(async () => (await allBlocks(page))[0].sessions.length).toBe(2)
    const copy = (await allBlocks(page))[0].sessions[1].id
    await page.getByTestId(`own-del-${copy}`).click()
    await expect.poll(async () => (await allBlocks(page))[0].sessions.length).toBe(1)
    const b = await allBlocks(page)
    b[0].sessions[0].blocks = planToday(false).sessions[0].blocks
    await putBlocks(page, b)
    await page.goto('/plan/kalender')
    await expect(page.locator('main')).toContainText('Beintag')
    await page.goto('/plan/heute')
    await expect(page.getByTestId('session-player')).toContainText('Kreuzheben')
    await page.getByTestId('setlog-0-0-weightKg').fill('80')
    await page.getByTestId('setlog-0-0-reps').fill('5')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.reload()
    await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('80')
    await page.getByTestId('player-rpe-7').click()
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/fertig/)
    const done = (await allBlocks(page))[0].completions
    expect(done).toHaveLength(1)
    expect(done[0].sets).toEqual([expect.objectContaining({ reps: 5, weightKg: 80 })])
  })

  test('Gesperrte Wege auch über die direkte Adresse, samt Unterseiten', async ({ page }) => {
    test.skip(PLAN_ON, 'nur Bau off')
    test.setTimeout(120_000)
    await openGuest(page)
    for (const path of ['/plan/vorlagen', '/plan/vorlagen/grappling_gpp', '/plan/vorlagen/grappling_gpp/anpassen', '/plan/programme', '/plan/programme/PLN_RUN5K_BASE_8W', '/plan/neu', '/plan/pruefung', '/plan/waehlen', '/plan/frei/katalog', '/plan/hantelweg', '/plan/sprung', '/plan/zuweisen', '/plan/entwicklung']) {
      await page.goto(path)
      await expect(page.locator('main'), path).toContainText(/nicht eingeschaltet|nicht gefunden|ausgeschaltet|^Trainingsplan \(Vorschau\)Plan zuweisen$/i)
      await expect(page.locator('[data-testid="fit-adopt"], [data-testid="prog-adopt-button"], [data-testid^="prog-fit-"], [data-testid^="tpl-card-"]'), path).toHaveCount(0)
    }
  })
})

test.describe('11 Gespeicherte Pläne wandern zwischen den Bauten', () => {
  for (const kind of ['bibliothek', 'vorlage'] as const) {
    const file = `${STAND}/plan-${kind}.json`
    test(`${kind}: in der Vorschau über die Oberfläche übernommen`, async ({ page }) => {
      test.skip(!PREVIEW || !STAND, 'legt den Zwischenstand für die anderen Bauten ab')
      await openDemo(page)
      if (kind === 'bibliothek') {
        await page.goto('/plan/programme/PLN_RUN5K_BASE_8W')
        await page.getByTestId('prog-adopt-button').click()
        if (await page.getByTestId('prog-replace-note').count()) await page.getByTestId('prog-adopt-button').click()
        await expect.poll(async () => (await allBlocks(page)).find((b: Any) => b.status === 'active')?.libraryPlanId).toBe('PLN_RUN5K_BASE_8W')
      } else {
        await page.goto('/plan/vorlagen/grappling_gpp/anpassen')
        await page.getByTestId('fit-adopt').click()
        await expect.poll(async () => (await allBlocks(page)).find((b: Any) => b.status === 'active')?.templateId).toBe('grappling_gpp')
      }
      mkdirSync(STAND!, { recursive: true })
      writeFileSync(file, JSON.stringify(await allBlocks(page)))
    })

    test(`${kind}: im anderen Bau unverändert, nach Neuladen und ohne Netz`, async ({ page, context }) => {
      test.skip(!STAND || !existsSync(file), 'braucht den Zwischenstand der Vorschau')
      test.setTimeout(180_000)
      const before = JSON.parse(readFileSync(file, 'utf8')) as Any[]
      await openDemo(page)
      await putBlocks(page, before)
      await page.goto('/')
      await page.evaluate(() => navigator.serviceWorker.ready)
      await page.reload()
      await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 60_000 }).toBe(true)
      for (const offline of [false, true]) {
        await context.setOffline(offline)
        for (const path of ['/', '/plan', '/plan/block', '/plan/heute', '/plan/kalender', '/plan/eigen', '/plan/start']) {
          await page.goto(path)
          await page.reload()
          if (PLAN_ON) await expect(page.getByTestId('plan-locked'), path).toHaveCount(0)
          else await expect(page.getByTestId('plan-locked').first(), path).toContainText('Er bleibt mit allen Einheiten unverändert erhalten.')
        }
      }
      await context.setOffline(false)
      const norm = (list: Any[]) => list.map((b) => JSON.parse(JSON.stringify(b)))
      expect(norm(await allBlocks(page))).toEqual(norm(before))
      if (PLAN_ON) {
        await page.goto('/plan/block')
        await expect(page.getByTestId('plan-block')).toBeVisible()
      }
    })
  }
})

test.describe('12 Begonnene Einheit eines gesperrten Plans', () => {
  const open = async (page: Page, unit: Any) => {
    await openGuest(page)
    await putBlocks(page, [planToday(true)])
    await put(page, ACTIVE, unit)
    await page.goto('/')
  }

  test('off: Einheit und Sätze bleiben beim Zurückgehen und Neuladen stehen', async ({ page }) => {
    test.skip(PLAN_ON, 'nur Bau off')
    const unit = runningUnit(Date.now() - 60_000)
    await open(page, unit)
    await page.getByTestId('active-workout-back').click()
    await expect(page.getByTestId('plan-locked')).toBeVisible()
    await page.reload()
    expect((await active(page)).data.sets).toEqual(unit.data.sets)
    expect((await allBlocks(page))[0].completions).toHaveLength(0)
  })

  test('off: aus der begonnenen Einheit führt ein Weg zum Beenden, ohne Sätze zu verlieren', async ({ page }) => {
    test.skip(PLAN_ON, 'nur Bau off')
    await open(page, runningUnit(Date.now() - 60_000))
    await page.getByTestId('active-workout-back').click()
    await expect(page.getByTestId('plan-locked')).toBeVisible()
    await expect(page.locator('main').getByRole('button', { name: /beenden|speichern|sichern|abschliessen/i }).first()).toBeVisible()
  })

  test('Drei Stunden ohne Aktivität: beide Sätze stehen im Trainingslog, der Plan bleibt', async ({ page }) => {
    await open(page, runningUnit(Date.now() - 4 * 3_600_000))
    await expect(page.getByTestId('forgotten-notice')).toBeVisible()
    expect(await active(page)).toBeNull()
    const a = await athlete(page)
    expect(a.workouts[0].exercises[0].sets.map((s: Any) => [s.weightKg, s.reps])).toEqual([[100, 5], [100, 5]])
    expect(a.trainingBlocks).toHaveLength(1)
  })

  test('off: andere Einheit starten fragt zuerst; «Verwerfen» löscht die Sätze', async ({ page }) => {
    test.skip(PLAN_ON, 'nur Bau off')
    await open(page, runningUnit(Date.now() - 60_000))
    await page.goto('/plan/uhr')
    await expect(page.getByTestId('workout-conflict')).toBeVisible()
    await expect(page.getByTestId('clock-start')).toBeDisabled()
    expect((await active(page)).data.sets).toHaveLength(2)
    await page.getByTestId('workout-conflict-replace').click()
    const a = await athlete(page)
    test.info().annotations.push({ type: 'Befund', description: JSON.stringify({ aktiv: (await active(page))?.path, trainings: a.workouts.length }) })
    expect((await active(page))?.data?.sets ?? null).toBeNull()
    expect(a.workouts).toHaveLength(0)
  })
})

test.describe('13 Bau off: kein Regelinhalt auf Nebenwegen', () => {
  test('Plandatei: Regel- und Bibliothekseinheit bringen keine Dosis mit', async ({ page }) => {
    test.skip(PLAN_ON, 'nur Bau off')
    await openGuest(page)
    await page.goto('/plan/eigen')
    const upload = (o: Any) => page.getByTestId('plan-import-input').setInputFiles({ name: 'plan.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(o)) })
    const lib = { format: 'kydon-plan', version: 2, name: 'Fremd', weeks: 8, phase: 'BUILD', library: { planId: 'PLN_RUN5K_BASE_8W', version: '1' }, parts: [], sessions: [{ day: 1, weekFrom: 1, weekTo: 1, kind: 'library', intent: 'MAX_STRENGTH', title: 'X', note: '', minutes: 30, ruleId: null, highIntensity: false, parts: [] }] }
    await upload(lib)
    await expect(page.getByTestId('plan-import-error')).toBeVisible()
    expect(await allBlocks(page)).toHaveLength(0)
    await upload({ format: 'kydon-plan', version: 2, name: 'Regel', weeks: 6, phase: 'BUILD', parts: blocksFor(TRAINING_RULES.find((r) => r.id === 'max_strength_80')!), sessions: [{ day: 1, weekFrom: 1, weekTo: null, kind: 'rule', intent: 'MAX_STRENGTH', title: '', note: '', minutes: 30, ruleId: 'max_strength_80', highIntensity: false, parts: [0] }] })
    await expect(page.getByTestId('own-plan')).toBeVisible()
    const b = (await allBlocks(page))[0]
    expect(b.sessions.map((s: Any) => [s.kind, s.ruleId, s.blocks.length])).toEqual([['own', null, 0]])
  })

  test('Suche und Heute nennen bei gesperrtem Plan weder Einheit noch Vorlage', async ({ page }) => {
    test.skip(PLAN_ON, 'nur Bau off')
    await openDemo(page)
    await putBlocks(page, [planToday(true)])
    for (const path of ['/', '/hinweise', '/uebersicht', '/training']) {
      await page.goto(path)
      await page.waitForLoadState('load')
      await expect(page.locator('main'), path).not.toContainText('Krafttag')
    }
    for (const q of ['Krafttag', '5 km', 'Grappling', 'Maximalkraft']) {
      await page.goto(`/suche?q=${encodeURIComponent(q)}`)
      await page.waitForLoadState('load')
      await expect(page.locator('[data-testid="search-group-session"], [data-testid="search-group-plan"]'), q).toHaveCount(0)
    }
  })

  test('Erinnerung: gesperrter Plan meldet nichts, eigener schon', async ({ page }) => {
    test.skip(PLAN_ON, 'nur Bau off')
    // Örtliche Mitteilungen erlaubt, Uhr der App gestellt.
    await page.addInitScript(() => {
      const w = window as Any
      w.__shown = []
      class N { static permission = 'granted'; static requestPermission = async () => 'granted'; constructor(title: string) { w.__shown.push(title) } }
      Object.defineProperty(window, 'Notification', { value: N, configurable: true })
      ServiceWorkerRegistration.prototype.showNotification = async (title: string) => { w.__shown.push(title) }
    })
    const shown: Record<string, number> = {}
    await openGuest(page)
    await page.clock.install()
    for (const foreign of [true, false]) {
      // Ortszeit des Browsers, nicht des Prüfrechners.
      const time = await page.evaluate(() => { const at = new Date(Date.now() + 10 * 60_000); return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}` })
      await putBlocks(page, [{ ...planToday(foreign), reminder: { leadMin: 0, dayAt: time } }])
      await page.goto('/plan')
      await page.waitForLoadState('load')
      await page.waitForTimeout(1500)
      await page.clock.runFor(15 * 60_000)
      await page.waitForTimeout(500)
      shown[String(foreign)] = await page.evaluate(() => (window as Any).__shown.length)
    }
    expect(shown.true).toBe(0)
    test.info().annotations.push({ type: 'Befund', description: JSON.stringify(shown) })
    expect(shown.false).toBeGreaterThan(0)
  })
})

test.describe('16 Suche und Formatadresse', () => {
  test('Jedes Uhrformat: Suche und ?format= zeigen genau, was der Bau zur Wahl stellt', async ({ page }) => {
    test.setTimeout(240_000)
    await openGuest(page)
    await erwachsen(page)
    const names = JSON.parse(readFileSync('src/i18n/de.extra.json', 'utf8')) as Any
    for (const { id } of CLOCKS) {
      const visible = ADVICE || !HIDDEN.includes(id)
      await page.goto(`/suche?q=${encodeURIComponent(names.workout.clock.preset[id])}`)
      await expect(page.locator('main h1')).toBeVisible()
      // Fehlen lässt sich nur prüfen, wenn die Suche fertig ist.
      if (!visible) await page.waitForTimeout(1500)
      await expect(page.getByTestId(`search-clock-${id}`), id).toHaveCount(visible ? 1 : 0)
      await page.goto(`/plan/uhr?format=${id}`)
      // Die Leiter fragt erst, wie die Seiten zählen.
      if (id === 'ladder') await page.getByTestId('clock-sides-total').click()
      await uhrBestaetigen(page)
      await expect(page.getByTestId('clock-start'), id).toBeEnabled()
      if (visible) await expect(page.getByTestId('clock-class-toggle'), id).toBeVisible()
      else {
        // Zurück auf den neutralen Zeitgeber: weder Name noch Werte der Vorlage, und gestartet wird «Runden».
        await expect(page.locator('main'), id).not.toContainText(names.workout.clock.preset[id])
        await page.getByTestId('clock-start').click()
        await expect.poll(async () => (await active(page))?.data?.preset, id).toBe('rounds')
        await page.evaluate((k) => localStorage.removeItem(k), ACTIVE)
      }
    }
  })

  test('Unsinnige Formatadresse und Format neben laufender Uhr stören nichts', async ({ page }) => {
    await openGuest(page)
    for (const bad of ['constructor', '__proto__', '%3Cb%3E', '']) {
      await page.goto(`/plan/uhr?format=${bad}`)
      await expect(page.getByTestId('clock-start'), bad).toBeEnabled()
    }
    await page.goto('/plan/uhr?format=tabata')
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await page.goto('/plan/uhr?format=judo')
    await expect(page.getByTestId('clock-run')).toBeVisible()
    expect((await active(page)).data.preset).toBe('tabata')
  })
})

/**
 * Zweite Prüfung (nach den Behebungen). Die Mängel N1 bis N4 lagen als
 * `test.fail` vor und sind behoben; die Fälle prüfen jetzt den Soll-Zustand.
 */
const ON = process.env.VITE_TRAINING_PLAN === 'on'
type Finish = { rpe: number | null; minutes: number | null; feedback: number | null; pain: boolean }
const NOTHING: Finish = { rpe: null, minutes: null, feedback: null, pain: false }
const store = (page: Page): Promise<Any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), STORE)
const withFinish = (finish: Partial<Finish>, extra: Any = {}, ago = 60_000) => {
  const u = runningUnit(Date.now() - ago)
  return { ...u, ...extra, data: { ...u.data, finish: { ...NOTHING, ...finish }, ...(extra.data ?? {}) } }
}
const allowPainNotes = (page: Page) => page.evaluate(() => localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' })))
/** Bestand mit Plan und laufender Einheit, danach die Adresse der Einheit. */
async function held(page: Page, unit: Any, blocks: Any[] = [planToday(true)], path = unitPath) {
  await openGuest(page)
  await allowPainNotes(page)
  await putBlocks(page, blocks)
  await put(page, ACTIVE, unit)
  await page.goto(path)
}
const painSaved = async (page: Page) => (await allBlocks(page)).some((b: Any) => b.completions.some((c: Any) => c.pain))

test.describe('17 «Sätze sichern und beenden», Bau off', () => {
  test.skip(PLAN_ON, 'nur Bau off')

  for (const pain of [false, true]) for (const feedback of [null, 5]) for (const rpe of [null, 8]) {
    test(`Schmerz ${pain}, Rückmeldung ${feedback}, Anstrengung ${rpe}: zweimal getippt, einmal gesichert, nichts erfunden`, async ({ page }) => {
      await held(page, withFinish({ pain, feedback, rpe }))
      await page.getByTestId('unit-save').dblclick()
      const report = pain || feedback != null
      if (report && rpe == null) {
        expect((await active(page)).data.sets).toHaveLength(2)
        await page.getByTestId('unit-save-rpe-3').dblclick()
      }
      await expect.poll(() => active(page)).toBeNull()
      await page.waitForTimeout(300)
      const a = await athlete(page)
      expect(a.workouts).toHaveLength(1)
      expect(a.workouts[0].exercises[0].sets.map((s: Any) => [s.weightKg, s.reps, s.rir])).toEqual([[100, 5, 2], [100, 5, 2]])
      const diary = a.diary.flatMap((d: Any) => d.sessions)
      expect(diary).toHaveLength(1)
      const want = rpe ?? (report ? 3 : null)
      expect(diary[0].rpe ?? null).toBe(want)
      const done = a.trainingBlocks[0].completions
      expect(done).toHaveLength(report ? 1 : 0)
      if (report) expect(done[0]).toMatchObject({ pain, feedback, rpe: want, sessionId: 's-heute' })
    })
  }

  test('Neuladen mitten in der Frage nach der Anstrengung: Sätze und Beschwerden sind noch da', async ({ page }) => {
    await held(page, withFinish({ pain: true }))
    await page.getByTestId('unit-save').click()
    await expect(page.getByTestId('unit-save-rpe-3')).toBeVisible()
    await page.reload()
    await expect(page.getByTestId('unit-save-rpe-3')).toHaveCount(0)
    expect((await active(page)).data).toMatchObject({ finish: { pain: true }, sets: [{}, {}] })
    await page.getByTestId('unit-save').click()
    await page.getByTestId('unit-save-rpe-3').click()
    await expect.poll(() => painSaved(page)).toBe(true)
    await page.reload()
    expect((await athlete(page)).workouts).toHaveLength(1)
  })

  test('Ohne Netz, mit Beschwerden und ohne Anstrengung: nichts geht verloren', async ({ page, context }) => {
    await openGuest(page)
    await allowPainNotes(page)
    await putBlocks(page, [planToday(true)])
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 60_000 }).toBe(true)
    await put(page, ACTIVE, withFinish({ pain: true, feedback: 4 }))
    await context.setOffline(true)
    await page.goto(unitPath)
    await page.getByTestId('unit-save').click()
    await page.getByTestId('unit-save-rpe-9').click()
    await expect.poll(() => active(page)).toBeNull()
    await page.reload()
    const a = await athlete(page)
    expect(a.trainingBlocks[0].completions).toEqual([expect.objectContaining({ pain: true, feedback: 4, rpe: 9 })])
    expect(a.workouts).toHaveLength(1)
  })

  test('Anderer Athlet gewählt: Sätze und Beschwerden landen bei der Person der Einheit', async ({ page }) => {
    await openGuest(page)
    await allowPainNotes(page)
    const s = await store(page)
    s.role = 'coach'
    Object.assign(s.athletes[0], { id: 'erste', name: 'Erste Person', isSelf: false, trainingBlocks: [planToday(true)] })
    s.athletes.push({ ...structuredClone(s.athletes[0]), id: 'zweite', name: 'Zweite Person', trainingBlocks: [] })
    s.activeAthleteId = 'zweite'
    await put(page, STORE, s)
    await put(page, ACTIVE, withFinish({ pain: true, rpe: 7 }, { athleteId: 'erste' }))
    await page.goto('/plan/uhr')
    await expect(page.getByTestId('workout-conflict')).toContainText('Erste Person')
    await page.getByTestId('unit-save').dblclick()
    await expect.poll(async () => (await store(page)).athletes.map((a: Any) => [a.id, a.workouts.length, a.trainingBlocks.flatMap((b: Any) => b.completions).map((c: Any) => c.pain)])).toEqual([['erste', 1, [true]], ['zweite', 0, []]])
  })

  test('Planeinheit gelöscht: die Sätze sind gesichert', async ({ page }) => {
    await held(page, withFinish({ pain: true, rpe: 7 }), [], '/plan/uhr')
    await page.getByTestId('unit-save').click()
    await expect.poll(async () => (await athlete(page)).workouts.length).toBe(1)
  })

  test('Planeinheit gelöscht: Beschwerden gehen nicht still verloren', async ({ page }) => {
    await held(page, withFinish({ pain: true, rpe: 7 }), [], '/plan/uhr')
    await expect(page.getByTestId('unit-save-report')).toContainText('nicht verloren')
    await page.getByTestId('unit-save').click()
    await expect.poll(async () => (await athlete(page)).workouts.length).toBe(1)
    const a = await athlete(page)
    // Ohne Planeinheit gibt es kein Feld im Bestand: die Meldung bleibt auf dem Gerät (`kydon.workout.reports.v1`).
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.workout.reports.v1') ?? '[]'))
    expect(a.workouts.length === 1 && kept.map((r: Any) => r.pain)).toEqual([true])
    await expect(page.getByTestId('forgotten-report')).toContainText('nur auf diesem Gerät')
  })

  test('Termin schon erledigt: Beschwerden der zweiten Einheit gehen nicht still verloren', async ({ page }) => {
    const done = { sessionId: 's-heute', day: isoDay(0), diarySessionId: null, rpe: 7, durationMin: 60, sets: [], feedback: null, pain: false, avgHr: null, maxHr: null, planDay: isoDay(0), swaps: [] }
    await held(page, withFinish({ pain: true, rpe: 7 }), [{ ...planToday(true), completions: [done] }], '/plan/uhr')
    await page.getByTestId('unit-save').click()
    await expect.poll(async () => (await athlete(page)).workouts.length).toBe(1)
    expect(await painSaved(page)).toBe(true)
  })

  test('Hinweistext widerspricht sich bei Beschwerden nicht (bleibt offen / gilt als erledigt)', async ({ page }) => {
    await held(page, withFinish({ pain: true }))
    const box = page.getByTestId('unit-unfinished')
    await expect(box).toContainText('gilt im Plan als erledigt')
    await expect(box).not.toContainText('bleibt im Plan offen')
  })

  test('Beschwerden ohne abgehakten Satz: auch im Konflikt gibt es einen Weg zum Sichern', async ({ page }) => {
    await held(page, withFinish({ pain: true, rpe: 7 }, { data: { sets: [] } }), [planToday(true)], '/plan/uhr')
    await expect(page.getByTestId('workout-conflict')).toBeVisible()
    await expect(page.getByTestId('unit-save')).toBeVisible({ timeout: 3_000 })
  })

  test('Uhr aus der Einheit läuft: anderswo kein Sichern, das die Uhr verschluckt; zurück und speichern verliert nichts', async ({ page }) => {
    await held(page, withFinish({ pain: true, rpe: 7 }), [planToday(true)], `/plan/uhr?back=${encodeURIComponent(unitPath)}`)
    await page.getByTestId('clock-preset-intervals').click()
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    expect((await active(page)).parent.data.sets).toHaveLength(2)
    await page.goto('/plan/lauf')
    await expect(page.getByTestId('workout-conflict')).toBeVisible()
    await expect(page.getByTestId('unit-save')).toHaveCount(0)
    await page.goto('/plan/uhr')
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    await page.getByTestId('finish-rounds').fill('2')
    await page.getByTestId('finish-rpe-6').click()
    await page.getByTestId('finish-save').click()
    await expect.poll(async () => (await sessions(page)).length).toBe(1)
    expect((await active(page)).data).toMatchObject({ finish: { pain: true }, sets: [{}, {}] })
    await page.goto(unitPath)
    await page.getByTestId('unit-save').click()
    await expect.poll(() => painSaved(page)).toBe(true)
    expect(await sessions(page)).toHaveLength(2)
  })

  test('Zuvor angesehene Einheit (data.units) mit Beschwerden: gesichert wird nur die laufende', async ({ page }) => {
    const other = { logger: null, finish: { ...NOTHING, pain: true } }
    await held(page, withFinish({ rpe: 7 }, { data: { units: { 's-anders|x': other } } }))
    await page.getByTestId('unit-save').click()
    await expect.poll(() => active(page)).toBeNull()
    test.info().annotations.push({ type: 'Befund', description: `Beschwerden der anderen Einheit gespeichert: ${await painSaved(page)}` })
    expect((await athlete(page)).workouts).toHaveLength(1)
  })
})

test.describe('18 Drei Stunden ohne Eingabe, Beschwerden waren angekreuzt', () => {
  const done = (n: number) => ({ sessionId: 's-heute', day: isoDay(n), diarySessionId: null, rpe: 5, durationMin: 60, sets: [], feedback: 1, pain: false, avgHr: null, maxHr: null, planDay: isoDay(n), swaps: [] })
  const own = () => ({ ...planToday(false), startDay: isoDay(-14), completions: [done(-7)] })
  const auto = async (page: Page) => {
    await held(page, withFinish({ pain: true, feedback: 1, rpe: 7 }, {}, 4 * 3_600_000), [own()], '/')
    await expect(page.getByTestId('forgotten-notice')).toBeVisible()
    expect((await athlete(page)).workouts).toHaveLength(1)
  }

  test('Beschwerden bleiben erhalten', async ({ page }) => {
    await auto(page)
    expect(await painSaved(page)).toBe(true)
  })

  test('Die Meldung sagt, was mit den Beschwerden geschah', async ({ page }) => {
    await auto(page)
    await expect(page.getByTestId('forgotten-notice')).toContainText(/Beschwerden|Schmerz/, { timeout: 3_000 })
  })

  test('Danach bleibt «+10 %» gesperrt', async ({ page }) => {
    await auto(page)
    await page.goto('/plan/block')
    await page.getByTestId('own-adjust-10').click()
    const outcome = page.locator('[data-testid="own-adjust-blocked"], [data-testid="own-adjust-preview"]')
    await outcome.first().waitFor()
    test.info().annotations.push({ type: 'Befund', description: await outcome.first().innerText() })
    // Die Sperrmeldung steht in der Vorschau-Box: nach ihr selbst fragen, nicht nach dem ersten Treffer.
    await expect(page.getByTestId('own-adjust-blocked')).toBeVisible({ timeout: 1_000 })
  })

  test('Gegenprobe: dieselbe Angabe als Erledigung gespeichert sperrt «+10 %»', async ({ page }) => {
    await openGuest(page)
    await allowPainNotes(page)
    await putBlocks(page, [{ ...own(), completions: [done(-7), { ...done(0), pain: true }] }])
    await page.goto('/plan/block')
    await page.getByTestId('own-adjust-10').click()
    await expect(page.getByTestId('own-adjust-blocked')).toBeVisible()
  })

  test('Vorschau: nach dem Verlust schlägt die App keine Steigerung vor', async ({ page }) => {
    test.skip(!ADVICE, 'Vorschläge gibt es nur in der Vorschau')
    await openGuest(page)
    await allowPainNotes(page)
    await putBlocks(page, [{ ...own(), completions: [done(-7), done(-5)] }])
    await put(page, ACTIVE, withFinish({ pain: true, rpe: 7 }, {}, 4 * 3_600_000))
    await page.goto('/')
    await expect(page.getByTestId('forgotten-notice')).toBeVisible()
    await page.goto('/plan/block')
    await expect(page.getByTestId('own-adjust-panel')).toBeVisible()
    await page.waitForTimeout(1_000)
    test.info().annotations.push({ type: 'Befund', description: await page.getByTestId('own-adjust-panel').innerText() })
    // Nach Beschwerden darf der Vorschlag entlasten, nie steigern.
    await expect(page.getByTestId('own-adjust-suggested')).toHaveCount(1)
    await expect(page.getByTestId('own-adjust-suggested')).not.toContainText(/\+ ?\d/)
    await page.getByTestId('own-adjust-10').click()
    await expect(page.getByTestId('own-adjust-blocked')).toBeVisible()
  })
})

/**
 * Vier Stellen im ausgelieferten Bestand geändert: zwei Gruppen dürfen eine
 * Stufe tragen, die VO2-Gruppe gilt als gross genug, und die Griffkraft zählt
 * mit den Kilogramm auf die Relativkraft. Ohne diese Eingriffe hat keine
 * HYROX-Person je eine offene Lücke (nächster Fall).
 */
async function freeReferences(page: Page, extra: [RegExp, string][] = []) {
  const hit = Array.from({ length: 4 + extra.length }, () => 0)
  await page.route('**/assets/*.js', async (route) => {
    const got = await route.fetch().then(async (response) => ({ response, body: await response.text() })).catch(() => null)
    if (!got) return void (await route.abort().catch(() => {}))
    let body = got.body
    const swaps: [RegExp, string][] = [
      [/(international_bevoelkerung:\s*)(["'`])orientierung\2/, '$1$2stufe$2'],
      [/(vo2_fahrrad:\s*)(["'`])orientierung\2/, '$1$2stufe$2'],
      [/(vo2_fahrrad:\s*\(?\w+\)?\s*=>\s*)(\w+\.geschlecht)/, '$1!0?500:$2'],
      [/(relative_strength:\s*)(["'`])grip_relative\2/, '$1$2gripKg$2'],
      ...extra,
    ]
    swaps.forEach(([from, to], i) => { const next = body.replace(from, to); if (next !== body) hit[i]++; body = next })
    await route.fulfill({ response: got.response, body })
  })
  return () => expect(hit.every((n) => n > 0), `Eingriffe: ${hit}`).toBe(true)
}
/** HYROX, 62 Jahre, je zwei Messungen Griffkraft und VO2max weit unter der Mitte. */
async function hyroxGaps(page: Page, vo2 = 29) {
  const s = await store(page)
  const a = s.athletes.find((x: Any) => x.id === s.activeAthleteId)
  const base = a.results[0]
  Object.assign(a.profile, { disciplineId: 'hyrox', sex: 'male', birthDate: '1964-03-01', trainingAgeYears: 9, maxHr: 165 })
  const mk = (testSlug: string, ago: number, values: Any, method: string | null) => ({ ...base, id: crypto.randomUUID(), testSlug, score: Object.values(values)[0], values, metrics: values, performedAt: new Date(Date.now() - ago * 86_400_000).toISOString(), assessmentId: null, sex: 'male', ageYears: 62, protocol: { ...base.protocol, version: null, method } })
  a.results = [3, 30].flatMap((n) => [mk('grip_strength', n, { gripKg: 34, posture: 1 }, null), mk('vo2max_ergospirometry', n, { vo2max_ml_kg_min: vo2 }, 'cycle_ergometer')])
  await put(page, STORE, s)
}

/** Im Betrieb (`on`) führt ein gesperrtes Bewertungstor auch über die Adresse zurück zur Prüfung (training-engine.md, Etappe 6). */
async function gateLocked(page: Page) {
  await expect(page).toHaveURL(/\/plan\/pruefung$/)
  await expect(page.getByTestId('gate-closed')).toBeVisible()
  await expect(page.getByTestId('gate-compute')).toHaveCount(0)
  await expect(page.locator('[data-testid^="plan-session-"], [data-testid^="plan-method-"]')).toHaveCount(0)
}

test.describe('19 /plan/neu mit Kraft und Ausdauer zugleich', () => {
  test('Mit freigegebenen Vergleichen: Einheiten für beides und der Hinweis zu Nr. 31 und 34, nur in der Vorschau', async ({ page }) => {
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    const check = await freeReferences(page)
    await openDemo(page)
    await hyroxGaps(page)
    await page.goto('/plan/neu')
    if (!PLAN_ON) return void (await expect(page.getByTestId('plan-preview')).toHaveCount(0))
    if (ON) return void (await gateLocked(page))
    await expect(page.getByTestId('plan-preview')).toBeVisible()
    check()
    test.info().annotations.push({ type: 'Befund', description: (await page.getByTestId('plan-preview').innerText()).slice(0, 1500) })
    // Mehrere offene Achsen: KYDON wählt keine aus. Ohne Wahl entsteht keine Einheit.
    await expect(page.locator('main')).toContainText('KYDON wählt keine davon aus')
    await expect(page.getByTestId('plan-none')).toContainText('Wähle zuerst einen Schwerpunkt')
    await expect(page.locator('[data-testid^="plan-session-"]')).toHaveCount(0)
    await expect(page.locator('[data-testid^="plan-method-"]')).toHaveCount(0)
    const wahl = page.getByTestId('focus-chips').getByRole('button')
    const n = await wahl.count()
    expect(n).toBeGreaterThan(1)
    for (let k = 0; k < n; k++) { await wahl.nth(k).click(); await expect(wahl.nth(k)).toHaveAttribute('aria-pressed', 'true') }
    // Orientierung: auch die Häufigkeit setzt der Mensch.
    const haeufig = page.locator('[data-testid^="plan-frequency-"]')
    for (let k = 0; k < (await haeufig.count()); k++) await haeufig.nth(k).selectOption('1')
    await expect(page.locator('[data-testid^="plan-session-"]').first()).toBeVisible()
    for (const id of ['running_strength', 'concurrent']) {
      await expect(page.getByTestId(`plan-method-${id}`)).toBeVisible()
      await page.getByTestId(`plan-method-${id}-toggle`).click()
      await expect(page.getByTestId(`plan-method-${id}`)).toContainText('Wissenschaftlich untersucht')
      await expect(page.getByTestId(`plan-method-${id}`).getByRole('link').first()).toBeVisible()
    }
  })

  test('Mit dem Bestand, wie er ausgeliefert ist: dieselben Messwerte ergeben keine Einheit, also keinen Hinweis', async ({ page }) => {
    test.skip(!PLAN_ON, 'Bildschirm gesperrt')
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    await openDemo(page)
    await hyroxGaps(page)
    await page.goto('/plan/neu')
    if (ON) return void (await gateLocked(page))
    await expect(page.getByTestId('plan-no-gap')).toBeVisible()
    await expect(page.locator('[data-testid^="plan-session-"]')).toHaveCount(0)
    await expect(page.locator('[data-testid^="plan-method-"]')).toHaveCount(0)
  })
})

test.describe('20 Eingebaute Methoden und Messverfahren', () => {
  const CLASS = /Wissenschaftlich (untersucht|belegt)|Praxisorientierte Trainingsmethode|Individuell konfigurierbar|Experimentell/
  test('Nr. 13: Test und Übungen tragen keine Methodenklasse', async ({ page }) => {
    await openGuest(page)
    for (const path of ['/tests/agility_505', '/plan/uebungen/EX_SPD_090_5_10_5_SHUTTLE_RUN', '/plan/uebungen/EX_SPD_091_REAKTIVE_AGILITAT']) {
      await page.goto(path)
      await expect(page.locator('main')).toContainText(/505|5-10-5|[Rr]eaktiv/)
      await expect(page.locator('main'), path).not.toContainText(CLASS)
    }
  })

  test('Nr. 71, 82 (beide Beine), 83 in einem Training: neu geladen, gespeichert, im Verlauf, nach Neuladen', async ({ page }) => {
    await openGuest(page)
    await openFree(page, [['stütz an ringen', 'EX_BW_129_RINGSTUTZ_HALTEN'], ['schwungbein', 'EX_MOB_130_HURDEN_SCHWUNGBEIN'], ['nachziehbein', 'EX_MOB_131_HURDEN_NACHZIEHBEIN'], ['arabesque', 'EX_MOB_132_AKTIVE_ARABESQUE']])
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
    for (const i of [0, 1, 2, 3]) {
      await page.locator(['reps', 'durationS'].map((f) => `input[data-testid="setlog-${i}-0-${f}"]`).join(', ')).first().fill(String(11 + i))
      await page.getByTestId(`setlog-tick-${i}-0`).click()
    }
    await expect.poll(async () => (await active(page))?.data?.sets?.length).toBe(4)
    await page.reload()
    await saveFree(page)
    await page.goto('/training')
    await page.reload()
    const log = (await athlete(page)).workouts
    expect(log).toHaveLength(1)
    expect(log[0].exercises.map((x: Any) => x.sets.map((s: Any) => s.reps ?? s.durationS))).toEqual([[11], [12], [13], [14]])
    expect(log[0].exercises.map((x: Any) => x.customName).join(' ')).toMatch(/Ring.*Schwungbein.*Nachziehbein.*Arabesque/)
    await expect(page.getByTestId('training-list')).toContainText(log[0].title)
  })
})

test('21 Abstand zwischen Achsen: Analyse und Bericht leiten daraus keinen Trainingsschwerpunkt ab', async ({ page }) => {
  // Vorgabe docs/sprint/STAERKEN.md: Ein Abstand zwischen Achsen ist kein Grund für einen Schwerpunkt.
  // Der Fall stellt genau diesen Abstand her, auf drei Achsen mit einer Grundlage. Darum zählt die Griffkraft hier auch auf
  // die Kraftausdauer, alle Gruppen gelten als eine, und die VO2max liegt weit über der Kraft.
  const check = await freeReferences(page, [
    [/(relative_strength:\s*)(["'`])gripKg\2/, '$1$2gripKg$2,strength_endurance:$2gripKg$2'],
    [/(\.cohortLabel\.de\]\.join\((["'`])\|\2\))/, '$1.slice(0,0)'],
  ])
  await openDemo(page)
  await hyroxGaps(page, 36)
  const seen: Record<string, boolean> = {}
  for (const path of ['/analyse', '/bericht']) {
    await page.goto(path)
    await page.waitForTimeout(1_500)
    const text = await page.locator('main').innerText()
    seen[path] = /Kraft am eigenen Körpergewicht|Progressive Belastungssteigerung|Aerobe Grundlage/.test(text)
  }
  check()
  test.info().annotations.push({ type: 'Befund', description: JSON.stringify(seen) })
  // In keinem Bau, auch nicht mit Vorschlags-Schalter.
  expect(Object.values(seen)).toEqual([false, false])
  await expect(page.locator('main')).toContainText(/Griffkraft|Kraft|Ausdauer/)
})
