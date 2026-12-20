import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openDemo } from '../tests/helpers'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { occurrences } from '../src/domain/trainingBlock'

/**
 * Vergleichszustände für das Redesign (docs/redesign.md): die sechs Ansichten
 * der beiden Referenzbilder — Heute, aktiver Satz mit Uhr, Satzpause und
 * Wochenrückblick («Persönlicher Coach») — je in Hell und Dunkel, bei
 * 390 × 844 CSS-Pixeln ohne Gerätegehäuse (`scale: 'css'`). Keine Prüfung;
 * Bilder zum Abgleich mit KYDON-Bildvergleich.html.
 *
 * Aufruf: SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/redesign.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'mockups-redesign'
const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]

const mondayOf = () => {
  const d = new Date()
  const wd = ((d.getUTCDay() + 6) % 7) + 1
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
}

/** Ein Kraftblock aus der Bibliothek; Adresse des Players für die erste Krafteinheit ab heute. */
async function seedStrength(page: Page) {
  const today = new Date().toISOString().slice(0, 10)
  const p = index.plans.find((x) => x.plan_id === 'PLN_HYROX_PERF_12W')!
  const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-start', startDay: mondayOf(), now: new Date().toISOString(), disciplineId: null })
  const o = occurrences(block, today).find((x) => x.date >= today && (x.session.blocks as { exerciseId?: string }[]).some((b) => b.exerciseId))!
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
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${OUT}/${theme}-${name}.png`, scale: 'css' })
}

for (const theme of ['light', 'dark'] as const) {
  test(`Redesign-Vergleich ${theme}`, async ({ page }) => {
    page.setDefaultTimeout(20_000)
    await page.setViewportSize({ width: 390, height: 844 })
    await openDemo(page)
    await setTheme(page, theme)
    // Heute
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await shot(page, '1-heute', theme)
    // Wochenrückblick («Persönlicher Coach»)
    await page.goto('/woche', { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await shot(page, '3-coach', theme)
    // Aktiver Satz und Satzpause
    const url = await seedStrength(page)
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.getByTestId('start-sheet-go').click()
    await page.getByTestId('setlog-stage').waitFor()
    await shot(page, '2-satz', theme)
    await page.getByTestId('setlog-stage-done').click()
    await page.getByTestId('rest-elapsed').waitFor()
    await shot(page, '2-pause', theme)
  })
}
