import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openDemo } from '../tests/helpers'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { occurrences } from '../src/domain/trainingBlock'

/**
 * Vergleichsaufnahmen der Trainingsbühnen (docs/redesign.md, R6 Punkt 5):
 * Satz am Anfang, ein tatsächlich fortgeschrittener Satz (Satz 3 von 4 nach
 * zwei erfassten Sätzen, Gewicht einmal erhöht), eine teilweise abgelaufene
 * Pause, Rundenuhr mitten in der Arbeitsphase, freier Lauf und Zeit-Vollbild
 * (offene Zeitmessung ohne Ganzes) — je Hell und Dunkel, 390 × 844 CSS-Pixel
 * (`scale: 'css'`). Der Zustand entsteht über die echte Oberfläche (Sätze
 * erfassen) und die Uhr der Seite (`page.clock`), nie über erfundene Werte.
 * Keine Prüfung.
 *
 * Aufruf: SHOTS=design/redesign/r6/t npx playwright test -c playwright.mockups.config.ts mockups/r6-t.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'design/redesign/r6/t'
const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]

const mondayOf = () => {
  const d = new Date()
  const wd = ((d.getUTCDay() + 6) % 7) + 1
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
}

/** Ein Bibliotheksblock; optional mit eigenen Teilen für die gewählte Einheit. Adresse des Players. */
async function seed(page: Page, pick: (blocks: { type: string; exerciseId?: string }[]) => boolean, blocks?: unknown[]) {
  const today = new Date().toISOString().slice(0, 10)
  const p = index.plans.find((x) => x.plan_id === 'PLN_HYROX_PERF_12W')!
  const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-start', startDay: mondayOf(), now: new Date().toISOString(), disciplineId: null })
  const o = occurrences(block, today).find((x) => x.date >= today && pick(x.session.blocks as never))!
  if (blocks) for (const s of block.sessions) if (s.id === o.session.id) s.blocks = blocks as never
  await page.evaluate((b) => {
    localStorage.removeItem('kydon.workout.active.v1')
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, { ...block, completions: [] })
  return `/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}&auto=1`
}

async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
  await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
}

async function shot(page: Page, name: string, theme: string) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/${theme}-${name}.png`, scale: process.env.SHOT_SCALE === 'device' ? 'device' : 'css' })
}

for (const theme of ['light', 'dark'] as const) {
  test(`Trainingsbühnen ${theme}`, async ({ page }) => {
    page.setDefaultTimeout(20_000)
    await page.clock.install()
    await page.setViewportSize({ width: 390, height: 844 })
    await openDemo(page)
    await setTheme(page, theme)

    // Kraft: Satz 1 von 4, dann zwei Sätze erfassen (Gewicht einmal erhöht) → Satz 3 von 4.
    const url = await seed(page, (b) => b.some((x) => !!x.exerciseId))
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.getByTestId('start-sheet-go').click()
    await page.getByTestId('setlog-stage').waitFor()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await page.clock.fastForward(4_000)
    await shot(page, 'satz-1', theme)
    for (let i = 0; i < 2; i++) {
      if (i === 1) {
        await page.getByTestId('setlog-stage-weightKg').click()
        await page.getByTestId('setlog-stage-plus-weightKg').click()
        await page.getByTestId('setlog-stage-weightKg').click()
      }
      await page.clock.fastForward(45_000)
      await page.getByTestId('setlog-stage-done').click()
      await page.getByTestId('setlog-rest').waitFor()
      await page.clock.fastForward(60_000)
      await page.getByTestId('setlog-rest-skip').click()
    }
    await expect(page.getByTestId('setlog-stage-set')).toContainText('3')
    await shot(page, 'satz-3von4', theme)

    // Pause nach Satz 3: teilweise abgelaufen (Uhr der Seite vorgestellt).
    await page.getByTestId('setlog-stage-done').click()
    await page.getByTestId('setlog-rest').waitFor()
    const total = await page.getByTestId('setlog-rest').getByText(/^von \d+:\d\d$/).innerText()
    const [m, s] = total.replace(/[^\d:]/g, '').split(':').map(Number)
    await page.clock.fastForward(Math.round((m * 60 + s) * 0.62) * 1000)
    await shot(page, 'pause-teil', theme)
    await page.getByTestId('setlog-rest-skip').click()

    // Rundenuhr (Tabata) mitten in der Arbeitsphase.
    await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => localStorage.removeItem('kydon.workout.active.v1'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('clock-preset-tabata').click()
    await page.getByTestId('clock-start').click()
    await page.getByTestId('clock-skip').click()
    await page.clock.fastForward(8_000)
    await shot(page, 'uhr', theme)
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    await page.getByTestId('finish-sheet').waitFor()

    // Freier Lauf: kein Ganzes → nur die Glasscheibe.
    await page.goto('/plan/lauf', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => localStorage.removeItem('kydon.workout.active.v1'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('run-start').click()
    await page.getByTestId('run-active').waitFor()
    await page.clock.fastForward(754_000)
    await shot(page, 'lauf-frei', theme)

    // Zeit-Vollbild (Mobilität): offene Zeitmessung.
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => localStorage.removeItem('kydon.workout.active.v1'))
    const timeUrl = await seed(page, () => true, [{ type: 'library_conditioning', modality: 'MOBILITAET', description: 'TS27: EX_MOB_097 je 2×30 s', durationMin: 10, distance: null, zone: null, note: '' }])
    await page.goto(timeUrl, { waitUntil: 'domcontentloaded' })
    await page.getByTestId('time-stage').waitFor()
    await page.clock.fastForward(312_000)
    await shot(page, 'zeit-offen', theme)
  })
}
