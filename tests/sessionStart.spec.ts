import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openDemo, querBlickDannHochkant } from './helpers'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { occurrences } from '../src/domain/trainingBlock'
import { parseConditioning, safeBack, startSuggestions } from '../src/domain/sessionStart'

/** «Training starten» aus der geplanten Einheit: Lauf-Intervalle, Intervalluhr, freier Lauf. */

const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]

test.describe('Start: Lesart der Planbeschreibung', () => {
  test('Strecke, Zeit, Pause nach Zeit und nach Strecke', () => {
    expect(parseConditioning('6 × 800 m, Pause 400 m Trab', 'LAUFEN', null)).toMatchObject({ kind: 'run_intervals', reps: 6, workM: 800, restS: null })
    expect(parseConditioning('8 × 1000 m, Pause 90 s', 'LAUFEN', null)).toMatchObject({ kind: 'run_intervals', reps: 8, workM: 1000, restS: 90 })
    expect(parseConditioning('3 × 2000 m Tempo, Pause 2 min', 'LAUFEN', null)).toMatchObject({ reps: 3, workM: 2000, restS: 120 })
    expect(parseConditioning('6 × 30 s zügig / 90 s locker', 'ASSAULT_BIKE', 9)).toMatchObject({ kind: 'clock_intervals', rounds: 6, workS: 30, restS: 90 })
    expect(parseConditioning('3 × 6 min schwellig, Pause 2 min', 'RUDERERGOMETER', 22)).toMatchObject({ kind: 'clock_intervals', rounds: 3, workS: 360, restS: 120 })
    expect(parseConditioning('4 × 4 min @ 90–95 % HFmax, Pause 3 min Trab', 'LAUFEN', 28)).toMatchObject({ kind: 'clock_intervals', rounds: 4, workS: 240, restS: 180 })
    expect(parseConditioning('GA1-Lauf', 'LAUFEN', 40)).toMatchObject({ kind: 'run_free', minutes: 40 })
    // Mobilität «je 2×30 s» ist keine Intervalluhr; Lockerer Spaziergang ohne Start.
    expect(parseConditioning('TS27: EX_MOB_097 je 2×30 s', 'MOBILITAET', 10)).toBeNull()
    expect(parseConditioning('Lockerer Spaziergang', 'GEHEN', 20)).toBeNull()
  })

  test('jede Konditionseinheit der Bibliothek: Lauf hat einen Start; gelesene Zahlen in den Grenzen', () => {
    let runs = 0
    for (const p of index.plans) {
      const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b', startDay: '2026-10-26', now: '2026-10-27T10:00:00Z', disciplineId: null })
      for (const s of block.sessions) {
        for (const b of s.blocks) {
          if (b.type !== 'library_conditioning') continue
          const x = parseConditioning(b.description, b.modality, b.durationMin)
          if (/^LAUFEN/.test(b.modality)) {
            runs++
            expect(x, b.description).not.toBeNull()
          }
          if (x?.kind === 'run_intervals') expect(x.reps >= 1 && x.reps <= 30 && x.workM >= 50 && x.workM <= 10000, b.description).toBe(true)
          if (x?.kind === 'clock_intervals') expect(x.rounds >= 1 && x.rounds <= 30 && x.workS >= 5 && x.workS <= 3600, b.description).toBe(true)
        }
        expect(startSuggestions(s).length).toBeLessThanOrEqual(s.blocks.length)
      }
    }
    expect(runs).toBeGreaterThan(50)
  })

  test('Rückweg nur in den Player', () => {
    expect(safeBack('/plan/heute?s=PLN_A%3Aw1%3A0&d=2026-10-27')).toBe('/plan/heute?s=PLN_A%3Aw1%3A0&d=2026-10-27')
    expect(safeBack('https://example.com')).toBeNull()
    expect(safeBack('//evil.example')).toBeNull()
    expect(safeBack('/profil')).toBeNull()
    expect(safeBack(null)).toBeNull()
  })
})

test.describe('Start: Bildschirm', () => {
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')

  test('Player → «Intervalle starten: 6 × 800 m» → Lauf mit Vorgaben → beenden → zurück, Dauer und RPE übernommen, kein zweiter Tagebucheintrag', async ({ page }) => {
    const today = new Date().toISOString().slice(0, 10)
    const monday = (() => {
      const d = new Date()
      const wd = ((d.getUTCDay() + 6) % 7) + 1
      return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
    })()
    const p = index.plans.find((x) => x.plan_id === 'PLN_RUN5K_PERF_8W')!
    // Die Einheit eines anderen Tages öffnet der Player über s und d (wie aus dem Kalender).
    const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-run', startDay: monday, now: new Date().toISOString(), disciplineId: null })
    const o = occurrences(block, today).find((x) => x.date >= today && x.session.blocks.some((b) => b.type === 'library_conditioning' && /800 m/.test(b.description)))!
    await openDemo(page)
    await page.evaluate((b) => {
      localStorage.removeItem('kydon.workout.active.v1')
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = [b]
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, block)
    const diaryBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].diary.length)
    await page.goto(`/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('player-start-run_intervals')).toContainText('× 800 m')
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/player-start.png` })
    await page.getByTestId('player-start-run_intervals').click()
    await expect(page.getByTestId('run-setup')).toBeVisible()
    await expect(page.getByTestId('run-plan')).toContainText('800 m')
    await expect(page.getByTestId('run-mode-intervals')).toHaveAttribute('aria-pressed', 'true')
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/run-setup.png` })
    await page.getByTestId('run-start').click()
    await expect(page.getByTestId('run-active')).toBeVisible()
    await querBlickDannHochkant(page, ['run-pause'])
    await page.getByTestId('run-pause').click()
    await page.getByTestId('run-finish').click()
    await page.getByTestId('finish-rpe-7').click()
    await page.getByTestId('finish-save').click()
    await expect(page.getByTestId('session-player')).toBeVisible()
    await expect(page.getByTestId('player-from-workout')).toBeVisible()
    await expect(page.getByTestId('player-rpe-7')).toHaveAttribute('aria-checked', 'true')
    const diaryAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].diary.length)
    expect(diaryAfter).toBe(diaryBefore)
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
  })

  test('«Training starten» bei einer Laufeinheit: Einstellungsblatt mit den Zahlen des Plans, «Start» öffnet die Vollbild-Uhr', async ({ page, context }) => {
    await context.grantPermissions(['geolocation'])
    const today = new Date().toISOString().slice(0, 10)
    const monday = (() => {
      const d = new Date()
      const wd = ((d.getUTCDay() + 6) % 7) + 1
      return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
    })()
    const p = index.plans.find((x) => x.plan_id === 'PLN_RUN5K_PERF_8W')!
    const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-run', startDay: monday, now: new Date().toISOString(), disciplineId: null })
    const o = occurrences(block, today).find((x) => x.date >= today && x.session.blocks.some((b) => b.type === 'library_conditioning' && /800 m/.test(b.description)))!
    await openDemo(page)
    await page.evaluate((b) => {
      localStorage.removeItem('kydon.workout.active.v1')
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = [b]
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, block)
    await page.goto(`/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}&auto=1`, { waitUntil: 'domcontentloaded' })
    // Laufintervalle haben ein Blatt (docs/training-starten.md): vorausgefüllt, «Start» übernimmt ohne Änderung.
    await expect(page.getByTestId('start-sheet-reps')).toHaveValue(/^[1-9][0-9]?$/)
    await page.getByTestId('start-sheet-go').click()
    await expect(page.getByTestId('run-active')).toBeVisible()
    await querBlickDannHochkant(page, ['run-pause'])
    await expect(page.getByTestId('run-phase')).toContainText('1')
    await expect(page.getByTestId('run-time')).toBeVisible()
  })
})
