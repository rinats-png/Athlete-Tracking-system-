import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openDemo } from '../tests/helpers'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { occurrences } from '../src/domain/trainingBlock'

/**
 * Redesign Gruppe A (Training): Planung, Bibliothek, Durchführung, Uhr, Lauf,
 * Kamera, Bewegung und Läufe — je Hell und Dunkel bei 390 × 844 CSS-Pixeln
 * (`scale: 'css'`). Keine Prüfung, sondern Belege für den Abgleich mit den
 * Referenzen 63461/63462 (design/redesign/pruefung/belege-a.csv).
 *
 * Jeder Schritt ist für sich: scheitert einer (Route im Bau aus, Zustand
 * nicht erreichbar), wird er protokolliert und der nächste läuft weiter.
 *
 * Aufruf (Umgebung aus .env.example und VITE_TRAINING_PLAN=preview im Bau):
 * SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/redesign-a.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'mockups-redesign-a'
const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]

const mondayOf = () => {
  const d = new Date()
  const wd = ((d.getUTCDay() + 6) % 7) + 1
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
}

const cond = (modality: string, description: string, durationMin: number | null = null) => ({ type: 'library_conditioning' as const, modality, description, durationMin, distance: null, zone: null, note: '' })

/** Ein Block aus der Bibliothek; Adresse des Players für die gewählte Einheit ab heute. */
async function seedSession(page: Page, planId: string, pick: (blocks: { type: string; exerciseId?: string }[]) => boolean, blocks?: unknown[]) {
  const today = new Date().toISOString().slice(0, 10)
  const p = index.plans.find((x) => x.plan_id === planId)!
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

const seedStrength = (page: Page) => seedSession(page, 'PLN_HYROX_PERF_12W', (b) => b.some((x) => x.exerciseId))

/** Intervall-Block (Regel), damit der Player die Intervallbühne zeigt. */
async function seedIntervals(page: Page) {
  await page.evaluate(() => {
    localStorage.removeItem('kydon.workout.active.v1')
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const d = new Date()
    const wd = ((d.getDay() + 6) % 7) + 1
    const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (wd - 1))
    const monday = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`
    const now = new Date().toISOString()
    data.athletes[0].trainingBlocks = [{
      id: 'b1', family: 'combat_grappling', disciplineId: 'judo', phase: 'BUILD', startDay: monday, weeks: 6, retestMetrics: ['countermovement_jump'],
      sessions: [{ id: 's1', day: wd, ruleId: 'vo2_4x4', ruleVersion: '1.0.0', primaryIntent: 'VO2MAX', evidenceStrength: 'HIGH', evidenceSpecificity: 'EXTRAPOLATED', plannedDurationMin: 25, highIntensity: true, blocks: [{ type: 'interval', modality: 'mixed', repetitions: 4, workSeconds: 240, recoverySeconds: 180, intensity: { type: 'hr_percent_max', min: 90, max: 95 } }], retestMetric: 'countermovement_jump', coachModified: false, coachModificationReason: null, removed: false }],
      completions: [], status: 'active', createdAt: now, updatedAt: now,
    }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
}

async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
  await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
}

for (const theme of ['light', 'dark'] as const) {
  test(`Redesign Gruppe A ${theme}`, async ({ page }) => {
    test.setTimeout(600_000)
    page.setDefaultTimeout(12_000)
    await page.setViewportSize({ width: 390, height: 844 })
    await openDemo(page)
    await setTheme(page, theme)
    const failed: string[] = []
    const shot = async (name: string, steps: () => Promise<void>) => {
      try {
        await steps()
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(500)
        await page.screenshot({ path: `${OUT}/${theme}-${name}.png`, scale: 'css' })
      } catch (e) {
        failed.push(`${name}: ${String(e).split('\n')[0]}`)
      }
    }
    const go = async (path: string, testId?: string) => {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      if (testId) await page.getByTestId(testId).first().waitFor()
      else await page.getByRole('heading', { level: 1 }).first().waitFor()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    }

    // Planung ohne Block
    await shot('plan-hub-leer', () => go('/plan'))
    await shot('plan-waehlen', () => go('/plan/waehlen', 'plan-way'))
    await shot('plan-vorlagen', () => go('/plan/vorlagen', 'plan-library'))
    await shot('plan-vorlage', () => go('/plan/vorlagen/grappling_gpp', 'plan-template'))
    await shot('plan-vorlage-anpassen', () => go('/plan/vorlagen/grappling_gpp/anpassen', 'plan-fit'))
    await shot('plan-eigen', () => go('/plan/eigen'))
    await shot('plan-pruefung', () => go('/plan/pruefung'))
    await shot('plan-zuweisen', () => go('/plan/zuweisen'))
    await shot('plan-entwicklung', () => go('/plan/entwicklung'))
    await shot('plan-uebungen', () => go('/plan/uebungen', 'exdb-list'))
    await shot('plan-uebung', () => go('/plan/uebungen/EX_STR_BAR_001_KNIEBEUGE', 'exercise-detail'))
    await shot('plan-programme', () => go('/plan/programme', 'program-library'))
    await shot('plan-programm', () => go('/plan/programme/PLN_HYROX_BASE_8W', 'program-detail'))
    await shot('plan-neu', () => go('/plan/neu'))
    await shot('plan-start', () => go('/plan/start'))
    await shot('plan-frei', () => go('/plan/frei'))
    await shot('plan-frei-katalog', () => go('/plan/frei/katalog'))
    await shot('plan-frei-neu', () => go('/plan/frei/neu'))
    await shot('training', () => go('/training'))
    await shot('training-laufanalyse', () => go('/training/laufanalyse'))
    await shot('analyse-laeufe', () => go('/analyse/laeufe'))
    await shot('plan-hantelweg', () => go('/plan/hantelweg'))
    await shot('plan-kamera', () => go('/plan/kamera'))

    // Uhr: Auswahl, dann laufende Bühne
    await shot('plan-uhr', () => go('/plan/uhr'))
    await shot('uhr-laeuft', async () => {
      await page.getByTestId('clock-preset-tabata').click()
      await page.getByTestId('clock-start').click()
      await page.getByTestId('clock-skip').click()
      await page.getByTestId('clock-run').waitFor()
    })
    await shot('uhr-pause', async () => {
      await page.getByTestId('clock-pause').click()
    })

    // Lauf: Auswahl, dann laufende Bühne
    await page.evaluate(() => localStorage.removeItem('kydon.workout.active.v1'))
    await shot('plan-lauf', () => go('/plan/lauf'))
    await shot('lauf-laeuft', async () => {
      await page.getByTestId('run-mode-intervals').click().catch(() => {})
      await page.getByTestId('run-start').click()
      await page.getByTestId('run-active').waitFor()
    })

    // Kraftblock: Hub mit Block, Kalender, Block, Startblatt, aktive Leiste, Abschluss
    const url = await seedStrength(page)
    await shot('plan-hub-block', () => go('/plan', 'hub-start-card'))
    await shot('plan-kalender', () => go('/plan/kalender', 'plan-calendar'))
    await shot('plan-block', () => go('/plan/block'))
    await shot('startblatt', async () => {
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      await page.getByTestId('start-sheet').waitFor()
    })
    await shot('satz-karte', async () => {
      await page.getByTestId('start-sheet-go').click()
      await page.getByTestId('setlog-stage').waitFor()
      await page.getByTestId('setlog-stage-close').click()
      await page.getByTestId('set-logger').waitFor()
    })
    await shot('aktive-leiste', async () => {
      await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
      await page.getByTestId('active-workout-back').waitFor()
    })
    await shot('schnelltimer', async () => {
      await page.goto('/', { waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: 'Schnellaktionen öffnen' }).click()
      await page.getByTestId('orb-timer').filter({ visible: true }).click()
      await page.getByTestId('quick-timer-90').click()
    })
    await shot('schnelltimer-pille', async () => {
      await page.getByTestId('quick-timer-close').click()
      await page.getByTestId('quick-timer-pill').waitFor()
    })

    // Zeitbühne (Rad mit Zielwatt)
    const bike = await seedSession(page, 'PLN_RUN5K_PERF_8W', () => true, [cond('BIKE', 'Aerobe Basis, niedrig dosiert (K5)', 40)])
    await shot('zeitbuehne', async () => {
      await page.goto(bike, { waitUntil: 'domcontentloaded' })
      await page.getByTestId('start-sheet-target').fill('210')
      await page.getByTestId('start-sheet-go').click()
      await page.getByTestId('time-stage').waitFor()
    })
    await shot('zeitbuehne-ende', async () => {
      await page.getByTestId('time-stage-pause').click()
      await page.getByTestId('time-stage-finish').click()
      await page.getByTestId('player-finish').waitFor()
    })

    // Intervallbühne im Player
    await seedIntervals(page)
    await shot('player', () => go('/plan/heute', 'session-player'))
    await shot('player-buehne', async () => {
      await page.getByTestId('player-toggle').click()
      await page.getByTestId('player-stage').waitFor()
    })

    // Abschluss eines freien Trainings
    await shot('plan-fertig', async () => {
      await page.evaluate(() => localStorage.removeItem('kydon.workout.active.v1'))
      await go('/plan/frei/neu')
      await page.getByTestId('free-search').fill('Kniebeuge')
      await page.getByRole('button', { name: /Kniebeuge/ }).first().click().catch(() => {})
      await page.getByTestId('free-build-start').click()
      await page.getByTestId('setlog-stage-close').click().catch(() => {})
      await page.getByTestId('setlog-focus-reps').fill('5').catch(() => {})
      await page.getByTestId('setlog-done-set').click()
      await page.getByTestId('setlog-rest-skip').click().catch(() => {})
      await page.getByTestId('free-rpe-7').click()
      await page.getByTestId('free-save').click()
      await page.getByTestId('workout-summary').waitFor()
    })

    if (failed.length) console.log(`[${theme}] nicht aufgenommen:\n  ${failed.join('\n  ')}`)
  })
}
