import { expect, test, type Page } from '@playwright/test'
import { applyReaction, RETURN_TASKS, taskState, type ReturnPlan } from '../src/domain/returnToTraining'
import { openGuest, EXPERIMENTAL_ON, querBlickDannHochkant, uhrBestaetigen, erwachsen } from './helpers'

/**
 * Unabhängige Abnahme der K-Fälle, die auf `eebf016d` neu eine Funktion haben: eigene Zahlen,
 * durchgespielt vom Einstellen bis zum gespeicherten Eintrag.
 */
const KEY = 'kydon.workout.active.v1'

/** Bildschirm gesperrt: die Einheit hat vor `s` Sekunden mehr begonnen. */
async function away(page: Page, s: number) {
  await page.evaluate(([k, sec]) => {
    const w = JSON.parse(localStorage.getItem(k as string)!)
    w.startedAt -= (sec as number) * 1000
    localStorage.setItem(k as string, JSON.stringify(w))
  }, [KEY, s] as const)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('clock-run')).toBeVisible()
}

async function setup(page: Page, preset: string, fields: Record<string, string> = {}) {
  await openGuest(page)
  await erwachsen(page)
  await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('clock-setup')).toBeVisible()
  const button = page.getByTestId(`clock-preset-${preset}`)
  if (!(await button.isVisible())) await page.getByTestId('clock-more').click()
  await button.click()
  for (const [k, v] of Object.entries(fields)) await page.getByTestId(`clock-${k}`).fill(v)
}
async function start(page: Page) {
  await uhrBestaetigen(page)
  await page.getByTestId('clock-start').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
  await querBlickDannHochkant(page, ['clock-pause'])
}

async function finish(page: Page) {
  if (await page.getByTestId('clock-pause').isVisible()) await page.getByTestId('clock-pause').click()
  await page.getByTestId('clock-finish').click()
  await expect(page.getByTestId('finish-rpe-7')).toBeVisible()
}
async function save(page: Page) {
  await page.getByTestId('finish-rpe-7').click()
  await page.getByTestId('finish-save').click()
  await expect(page.getByTestId('workout-summary')).toBeVisible()
  return page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].diary[0].sessions.at(-1))
}

test('K-028: 4 × 12 s mit 8 s Pause sind 72 s, drei Pausen, keine erfundenen Wiederholungen', async ({ page }) => {
  await setup(page, 'intervals', { workS: '12', restS: '8', rounds: '4' })
  await expect(page.getByTestId('clock-total')).toContainText('1:22') // 72 s und 10 s Vorlauf
  await start(page)
  await away(page, 78) // letzte Arbeitsphase (70–82 s)
  await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', /work|warn/)
  await away(page, 30)
  await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', 'done')
  await finish(page)
  const s = await save(page)
  expect(s.rounds).toBe(4)
  expect(s.reps ?? null).toBeNull()
})

test('K-034: Auslaufen ist eine eigene Phase; Abbruch darin behält alle sechs Runden', async ({ page }) => {
  // Vorlage 17 gibt es nur in der Vorschau; die eigenen Zahlen gelten im freien Zeitgeber genauso.
  await setup(page, EXPERIMENTAL_ON ? 'steady_60_60' : 'intervals', { workS: '45', restS: '30', rounds: '6', cooldownS: '90' })
  await expect(page.getByTestId('clock-total')).toContainText('8:40') // 10 + 270 + 150 + 90
  await start(page)
  await away(page, 10 + 270 + 150 + 20)
  await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', 'cooldown')
  await finish(page)
  expect((await save(page)).rounds).toBe(6)
})

test('K-035: gleichmässig und so viel wie möglich bleiben im Tagebuch zwei verschiedene Einträge', async ({ page }) => {
  test.skip(!EXPERIMENTAL_ON, '«Gleichmässig» ist Vorlage 17 und nur in der Vorschau wählbar')
  const notes: string[] = []
  for (const preset of ['steady_60_60', 'max_60_60']) {
    await setup(page, preset)
    await start(page)
    await away(page, 130)
    await finish(page)
    const s = await save(page)
    expect(s.rounds).toBe(1)
    notes.push(s.note)
  }
  expect(notes[0]).not.toBe(notes[1])
})

test('K-038: EMOM mit zwei verpassten Minuten nennt sie im Abschluss; die geschaffte Arbeit bleibt', async ({ page }) => {
  await setup(page, 'emom')
  await start(page)
  await page.getByTestId('clock-skip').click()
  await page.getByTestId('clock-confirm').click()
  await away(page, 185) // Minuten 2 und 3 ohne Haken, jetzt Minute 4
  await page.getByTestId('clock-confirm').click()
  await finish(page)
  await expect(page.getByTestId('finish-hint')).toContainText('2, 3')
  expect((await save(page)).rounds).toBe(2)
})

test('K-039: AMRAP 4 + 6 + 9, zwei Runden und zwei Stationen sind 48; die Folge bleibt lesbar', async ({ page }) => {
  await setup(page, 'amrap', { steps: '4, 6, 9' })
  await start(page)
  await page.getByTestId('clock-skip').click()
  for (let i = 0; i < 8; i++) await page.getByTestId('clock-tap').click()
  await finish(page)
  await expect(page.getByTestId('finish-repsPerRound')).toHaveValue('19')
  await expect(page.getByTestId('finish-extraReps')).toHaveValue('10')
  const s = await save(page)
  expect(s).toMatchObject({ rounds: 2, reps: 48 })
  expect(s.note).toContain('4-6-9')
})

test('K-040: Leiter startet nur mit Seitenangabe; je Seite zählt doppelt und steht in der Notiz', async ({ page }) => {
  for (const [sides, reps] of [['total', 20], ['each', 40]] as const) {
    await setup(page, 'ladder', { steps: '3,5,7,5,3' })
    await expect(page.getByTestId('clock-start')).toBeDisabled()
    await page.getByTestId(`clock-sides-${sides}`).click()
    await start(page)
    await page.getByTestId('clock-skip').click()
    for (let i = 0; i < 4; i++) await page.getByTestId('clock-tap').click() // 3 + 5 + 7 + 5
    await finish(page)
    const s = await save(page)
    expect(s.reps).toBe(reps)
    expect(/je Seite/.test(s.note)).toBe(sides === 'each')
  }
})

const plan = (p: Partial<ReturnPlan>): ReturnPlan => ({ releases: [], haltedOn: null, concussionOn: null, warningOn: null, ...p })
const free = (task: (typeof RETURN_TASKS)[number], day: string) => ({ task, day, by: 'Ärztin', scope: '20 min' })

test('K-044 (nur Rechenlogik): Laufen frei gibt nichts anderes frei; gute Werte ändern nichts', () => {
  const p = applyReaction(plan({ releases: [free('running', '2026-11-03')] }), { worse: false, concussionSuspected: false, warningSign: false }, '2026-11-09')
  expect(RETURN_TASKS.filter((t) => taskState(p, t, '2026-12-01').released)).toEqual(['running'])
})

test('K-045 (nur Rechenlogik): nach Verdacht gilt keine ältere oder gleichtägige Freigabe, auch nach einem Jahr nicht', () => {
  const p = applyReaction(plan({ releases: [free('contact', '2026-11-03'), free('running', '2026-11-05')] }), { worse: false, concussionSuspected: true, warningSign: false }, '2026-11-05')
  for (const day of ['2026-11-05', '2026-11-06', '2027-11-05']) expect(RETURN_TASKS.filter((t) => taskState(p, t, day).released)).toEqual([])
  const later = { ...p, releases: [...p.releases, free('running', '2026-11-20')] }
  expect(RETURN_TASKS.filter((t) => taskState(later, t, '2026-11-20').released)).toEqual(['running'])
})
