import { mkdirSync, readFileSync } from 'node:fs'
import { test, type Page } from '@playwright/test'
import { openDemo } from '../tests/helpers'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { moveOccurrence, occurrences, createOwnBlock, addOwnSession, addExercise, setRotation } from '../src/domain/trainingBlock'
import { toggleSupersetWithPrevious } from '../src/domain/superset'
import { targetRepsOf } from '../src/domain/progression'

/**
 * Aufnahmen «Stand 27. Oktober 2026» (keine Prüfung): alles, was seit den
 * letzten Mockups dazukam. Suche mit Ziel und Sportart, Supersätze und
 * Rotation, Satz-Log-Werkzeuge, Muskelkarte, Import (Strong/Hevy, GPX),
 * Progressionshinweis, Katalogänderungen, Impressum.
 *
 * Aufruf: VITE_TRAINING_PLAN=preview npx playwright test -c playwright.mockups.config.ts mockups/stand-oktober.spec.ts
 */
const OUT = process.env.SHOTS ?? 'mockups/out/stand-oktober'
const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]
const today = () => new Date().toISOString().slice(0, 10)
const nowIso = () => new Date().toISOString()
const mondayOfToday = () => {
  const d = new Date()
  const wd = ((d.getUTCDay() + 6) % 7) + 1
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
}

const setBlocks = (page: Page, blocks: unknown[], extra?: Record<string, unknown>) =>
  page.evaluate(
    ([b, e]) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = b
      if (e) Object.assign(d.athletes[0], e)
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    },
    [blocks, extra] as [unknown[], Record<string, unknown> | undefined],
  )

const STRONG = [
  '"Date","Workout Name","Duration","Exercise Name","Set Order","Weight","Reps","Distance","Seconds","Notes","Workout Notes","RPE"',
  '"2026-10-20 18:13:00","Push Day","1h 5m","Bench Press (Barbell)","W","40","10","0","0","","",""',
  '"2026-10-20 18:13:00","Push Day","1h 5m","Bench Press (Barbell)","1","80","8","0","0","","","8"',
  '"2026-10-20 18:13:00","Push Day","1h 5m","Bench Press (Barbell)","2","80","7","0","0","","","9"',
  '"2026-10-20 18:13:00","Push Day","1h 5m","Bench Press (Barbell)","D","60","10","0","0","","",""',
  '"2026-10-20 18:13:00","Push Day","1h 5m","Cable Fly Crossovers","1","15","12","0","0","","",""',
  '"2026-10-23 18:02:00","Pull Day","58m","Pull Up","1","0","9","0","0","","","8"',
  '"2026-10-23 18:02:00","Pull Day","58m","Bent Over Row (Barbell)","1","70","8","0","0","","","8"',
].join('\n')

const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="x" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Dauerlauf</name><trkseg>${Array.from({ length: 40 }, (_, i) => `<trkpt lat="${(52.52 + i * 0.0009).toFixed(5)}" lon="13.405"><ele>${34 + (i % 5)}</ele><time>2026-10-24T07:${String(Math.floor((i * 40) / 60)).padStart(2, '0')}:${String((i * 40) % 60).padStart(2, '0')}Z</time></trkpt>`).join('')}</trkseg></trk></gpx>`

test('Stand Oktober: alle neuen Ansichten', async ({ page }) => {
  mkdirSync(OUT, { recursive: true })
  await openDemo(page)
  const shot = async (name: string, el?: string) => {
    await page.waitForTimeout(1000)
    if (el) {
      await page.getByTestId(el).screenshot({ path: `${OUT}/${name}.png` })
      return
    }
    // Fenster so hoch wie die Seite, damit die feststehende Leiste unten steht
    // und der ganze Inhalt zu sehen ist (wie in all-areas.spec.ts).
    const view = page.viewportSize() as { width: number; height: number }
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    const grown = Math.min(Math.max(height, view.height), 3200)
    if (grown > view.height) {
      await page.setViewportSize({ width: view.width, height: grown })
      await page.waitForTimeout(500)
    }
    await page.screenshot({ path: `${OUT}/${name}.png` })
    if (grown > view.height) await page.setViewportSize(view)
  }
  const go = async (path: string, waitFor?: string) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    if (waitFor) await page.getByTestId(waitFor).first().waitFor({ timeout: 20_000 })
  }
  const theme = async (v: 'light' | 'dark') => {
    await page.evaluate((x) => localStorage.setItem('kydon.theme', x), v)
    await page.reload({ waitUntil: 'domcontentloaded' })
  }
  await theme('dark')

  // 01 Heute mit Lupe und Plus-Leiste
  await go('/')
  await shot('01-heute')

  // 02 Suche: Griffkraft mit Sportart Judo (Ziel und Bezug zur Sportart)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].profile.disciplineId = 'judo'
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
  await go('/suche?q=Griffkraft', 'search-input')
  await shot('02-suche-griffkraft-judo')
  await go('/suche?q=barbell%20bench', 'search-input')
  await shot('03-suche-englisch')
  await go('/suche?q=norwegian%204x4', 'search-group-session')
  await shot('04-suche-einheit')

  // 05 Training starten
  await go('/plan/start', 'start-search')
  await shot('05-training-starten')

  // 06 Eigener Plan: Rotation und Supersatz
  const NOW = nowIso()
  let own = createOwnBlock({ id: 'b-own', name: 'Mein Plan', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: today(), now: NOW })
  for (const [id, day, title] of [['s-a', 1, 'Push'], ['s-b', 2, 'Pull'], ['s-c', 3, 'Beine']] as const) {
    const r = addOwnSession(own, { id, day, intent: 'MAX_STRENGTH', title, note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, NOW)
    if (r.ok) own = r.block
  }
  for (const name of ['Bankdrücken', 'Rudern vorgebeugt', 'Kniebeuge']) {
    const r = addExercise(own, 's-a', { exerciseKey: null, name, sets: 3, reps: 8, load: '' }, NOW)
    if (r.ok) own = r.block
  }
  own = { ...own, startDay: today() }
  await setBlocks(page, [own])
  await go('/plan/eigen', 'own-rotation')
  await shot('06-eigener-plan-wochentage')
  await page.getByTestId('own-rotation').check()
  const link = await toggleSupersetWithPrevious(setRotation(own, true, NOW), 's-a', 1, NOW)
  await page.getByTestId('own-link-s-a-1').click()
  await page.waitForTimeout(400)
  await shot('07-eigener-plan-rotation-supersatz')
  void link

  // 08 Player mit Supersatz und Plattenrechner
  await page.waitForTimeout(800)
  await go('/plan/heute', 'setlog-focus-name')
  await page.getByTestId('setlog-focus-weightKg').fill('100')
  await shot('08-player-supersatz')
  await page.getByTestId('setlog-done-set').click()
  await page.waitForTimeout(500)
  await shot('09-player-naechste-uebung')

  // 10 Player mit Bibliotheksplan: Plattenrechner, Satzmenü, Progressionshinweis
  const p = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
  let block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-lib', startDay: mondayOfToday(), now: NOW, disciplineId: null })
  const o = occurrences(block).find((x) => x.week === 1 && (x.session.blocks[0] as { exerciseId?: string }).exerciseId === 'EX_STR_BAR_001_KNIEBEUGE')!
  if (o.date !== today()) {
    const r = moveOccurrence(block, o.session.id, o.planned, today(), today(), NOW)
    if (r.ok) block = r.block
  }
  const target = targetRepsOf((o.session.blocks[0] as { reps: string }).reps)!
  const past = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
  const done = (day: string) => ({ sessionId: 'frueher', day, durationMin: 50, rpe: 7, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay: null, swaps: [], sets: [{ part: 0, exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', set: 1, reps: target + 2, weightKg: 100, rir: null, rpe: null, durationS: null, distanceM: null }] })
  block = { ...block, completions: [done(past(7)), done(past(4))] }
  await page.evaluate(() => localStorage.removeItem('kydon.workout.active.v1'))
  await setBlocks(page, [block])
  await go('/plan/heute', 'setlog-focus-name')
  await page.getByTestId('setlog-focus-weightKg').fill('100')
  await shot('10-player-plattenrechner-progression')
  await page.getByTestId('setlog-menu-0-0').click()
  await shot('11-player-satzart-menue')

  // 12 Plan-Kalender
  await page.evaluate(() => localStorage.removeItem('kydon.workout.active.v1'))
  await go('/plan/kalender')
  await shot('12-plan-kalender')

  // 13 Training: Muskelkarte
  const day = today()
  await page.evaluate((d) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const set = (id: string, kg: number) => ({ id, weightKg: kg, reps: 8, rir: 2 })
    data.athletes[0].workouts = [{
      id: 'w-map', day: d, title: 'Oberkörper',
      exercises: [
        { id: 'e1', exerciseKey: 'bench_press', customName: '', sets: [set('a', 80), set('b', 80), set('c', 80), { ...set('w', 40), kind: 'warmup' }] },
        { id: 'e2', exerciseKey: 'barbell_row', customName: '', sets: [set('d', 70), set('e', 70)] },
        { id: 'e3', exerciseKey: 'back_squat', customName: '', sets: [set('f', 100), set('g', 100)] },
      ],
      durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: `${d}T10:00:00.000Z`, updatedAt: `${d}T10:00:00.000Z`,
    }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, day)
  await go('/training', 'muscle-map')
  await shot('13-training-muskelkarte')

  // 14 Strong-/Hevy-Import mit Vorschau
  await page.getByTestId('workout-import-file').setInputFiles({ name: 'strong.csv', mimeType: 'text/csv', buffer: Buffer.from(STRONG) })
  await page.getByTestId('workout-import-preview').waitFor()
  await page.getByTestId('workout-import').scrollIntoViewIfNeeded()
  await shot('14-import-strong-vorschau', 'workout-import')

  // 15 Lauf aus GPX
  await go('/analyse/laeufe', 'runs-file')
  await page.getByTestId('runs-file').setInputFiles([{ name: 'dauerlauf.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(GPX) }])
  await page.waitForTimeout(1500)
  await shot('15-lauf-gpx')

  // 16–17 Katalog: Messsystem-Umbenennung und Feldtest
  await go('/tests/force_velocity_jump_profile/details')
  await shot('16-test-fv-profil-messsystem')
  await go('/tests/sandbag_lunges_100m/details')
  await shot('17-test-sandsack-ausfallschritte')

  // 18 Impressum mit Open-Source-Hinweis
  await go('/impressum', 'imprint-opensource')
  await shot('18-impressum-opensource')

  // Hell: die wichtigsten drei
  await theme('light')
  await go('/suche?q=Griffkraft', 'search-input')
  await shot('19-hell-suche')
  await go('/plan/eigen', 'own-rotation')
  await shot('20-hell-eigener-plan')
  await go('/training', 'muscle-map')
  await shot('21-hell-muskelkarte')
})
