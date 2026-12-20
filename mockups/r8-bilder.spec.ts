import { expect, test, type Page } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
import { openDemo } from '../tests/helpers'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { occurrences } from '../src/domain/trainingBlock'

/**
 * R8 (docs/redesign.md «R8»): die fünf Bildplätze der Übungen mit den drei
 * Pilotmotiven — aktiver Satz, Satzpause, nächste Übung, Übungsdatenbank,
 * Trainingsübersicht — je Hell und Dunkel, 390 × 844 CSS-Pixel. Die Einheit
 * besteht aus genau den Pilotübungen (Kniebeuge 2 Sätze, RDL, Klimmzug), der
 * Zustand entsteht über die echte Oberfläche. Keine Prüfung.
 *
 * Aufruf: SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/r8-bilder.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'design/redesign/r8/nachher'
const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]

const ex = (exerciseId: string, name: string, sets: number) => ({
  type: 'library_exercise', exerciseId, name, sets, reps: '5', rpe: null, restS: 120, intensity: null,
  intent: 'MAX_STRENGTH', role: 'primary', ruleId: null, note: '',
})
const BLOCKS = [
  ex('EX_STR_BAR_001_KNIEBEUGE', 'Kniebeuge (Back Squat)', 2),
  ex('EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN', 'Rumänisches Kreuzheben (RDL)', 3),
  ex('EX_BW_035_KLIMMZUG', 'Klimmzug', 3),
]

const mondayOf = () => {
  const d = new Date()
  const wd = ((d.getUTCDay() + 6) % 7) + 1
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
}

async function seed(page: Page) {
  const today = new Date().toISOString().slice(0, 10)
  const p = index.plans.find((x) => x.plan_id === 'PLN_HYROX_PERF_12W')!
  const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-start', startDay: mondayOf(), now: new Date().toISOString(), disciplineId: null })
  const o = occurrences(block, today).find((x) => x.date >= today && (x.session.blocks as { exerciseId?: string }[]).some((b) => !!b.exerciseId))!
  for (const s of block.sessions) if (s.id === o.session.id) s.blocks = BLOCKS as never
  await page.evaluate((b) => {
    localStorage.removeItem('kydon.workout.active.v1')
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, { ...block, completions: [] })
  return { overview: `/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`, auto: `/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}&auto=1` }
}

async function shot(page: Page, name: string, theme: string) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${OUT}/${theme}-${name}.png`, scale: 'css' })
}

for (const theme of ['light', 'dark'] as const) {
  test(`Übungsbilder ${theme}`, async ({ page }) => {
    mkdirSync(OUT, { recursive: true })
    page.setDefaultTimeout(20_000)
    await page.clock.install()
    await page.setViewportSize({ width: 390, height: 844 })
    await openDemo(page)
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
    const url = await seed(page)

    // Trainingsübersicht der Einheit (vor dem Start).
    await page.goto(url.overview, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await page.getByText('Rumänisches Kreuzheben (RDL)').first().scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollBy(0, 160))
    await shot(page, 'einheit', theme)

    // Trainingsübersicht (/training): erfasste Einheiten des Demobestands mit Übungsbild.
    await page.goto('/training', { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { level: 1 }).waitFor()
    await shot(page, 'uebersicht', theme)

    // Aktiver Satz: Kniebeuge Satz 1, «Als Nächstes» darunter.
    await page.goto(url.auto, { waitUntil: 'domcontentloaded' })
    await page.getByTestId('start-sheet-go').click()
    await page.getByTestId('setlog-stage').waitFor()
    await page.clock.fastForward(4_000)
    await shot(page, 'satz', theme)

    // Satzpause nach Satz 1 (nächster Satz derselben Übung).
    await page.clock.fastForward(40_000)
    await page.getByTestId('setlog-stage-done').click()
    await page.getByTestId('setlog-rest').waitFor()
    await page.clock.fastForward(45_000)
    await shot(page, 'pause', theme)
    await page.getByTestId('setlog-rest-skip').click()

    // Nächste Übung: Pause nach dem letzten Kniebeugesatz, als Nächstes der RDL.
    await page.clock.fastForward(40_000)
    await page.getByTestId('setlog-stage-done').click()
    await page.getByTestId('setlog-rest').waitFor()
    await page.clock.fastForward(30_000)
    await shot(page, 'naechste', theme)

    // Übungsdatenbank: Anfang der Liste (Kniebeuge, RDL) und Klimmzug.
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => localStorage.removeItem('kydon.workout.active.v1'))
    await page.goto('/plan/uebungen', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('exdb-list').waitFor()
    await page.getByTestId('exdb-item-EX_STR_BAR_001_KNIEBEUGE').scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollBy(0, -40))
    await shot(page, 'datenbank', theme)
    await page.getByTestId('exdb-item-EX_BW_035_KLIMMZUG').scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollBy(0, 200))
    await shot(page, 'datenbank-klimmzug', theme)
  })
}
