import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { ROM_KIND, WARMUP_FLOW } from '../src/data/mobility'
import { openGuest } from './helpers'

/** Nr. 37 dynamisches Aufwärmen: Folge aus bewegten Übungen, bis ins Trainingslog. */
const PREVIEW = process.env.VITE_TRAINING_PLAN === 'preview'

test('Folge: nur bewegte Übungen, Wiederholungen wie in der Übungsdatenbank, ungeprüft', () => {
  const texts = JSON.parse(readFileSync(new URL('../src/data/library/exerciseTexts/MOB.json', import.meta.url), 'utf8')) as Record<string, { steps: string[]; cues?: string }>
  expect(WARMUP_FLOW.status).toBe('unreviewed')
  for (const s of WARMUP_FLOW.steps) {
    expect(ROM_KIND[s.exerciseId], s.exerciseId).toBe('active')
    expect(`${texts[s.exerciseId].steps.join(' ')} ${texts[s.exerciseId].cues}`, s.exerciseId).toContain(s.reps)
  }
})

test('Schon gewählte Aufwärmübung: nur die fehlenden kommen dazu', async ({ page }) => {
  test.skip(!PREVIEW, 'ungeprüfte Folge nur in der Vorschau (Regel 11)')
  await openGuest(page)
  await page.goto('/plan/frei/neu')
  await page.getByTestId('free-search').fill('beinschwingen')
  await page.getByTestId('free-add-EX_MOB_106_AKTIVE_BEINSCHWINGEN').click()
  await page.getByTestId('free-warmup-add').click()
  await expect(page.getByTestId('free-picks').getByRole('listitem')).toHaveCount(4)
})

test('Freies Training: Aufwärmen steht vorn, wird Übung für Übung geführt und gespeichert', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/frei/neu')
  await page.getByTestId('free-search').fill('goblet')
  await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
  if (!PREVIEW) {
    await expect(page.getByTestId('free-picks')).toContainText('Goblet')
    await expect(page.getByTestId('free-warmup')).toHaveCount(0)
    return
  }
  await expect(page.getByTestId('free-warmup')).toContainText('unsere Vorgabe')
  await expect(page.getByTestId('free-warmup')).toContainText('fachlich ungeprüft')
  await page.getByTestId('free-warmup-add').click()
  // Nicht doppelt.
  await expect(page.getByTestId('free-warmup')).toHaveCount(0)
  await expect(page.getByTestId('free-picks').getByRole('listitem')).toHaveCount(5)
  await expect(page.getByTestId('free-reps-0')).toHaveValue('8–12')
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
  const names: string[] = []
  for (const reps of ['10', '8', '12', '12']) {
    names.push((await page.getByTestId('setlog-focus-name').textContent()) ?? '')
    await page.getByTestId('setlog-focus-reps').fill(reps)
    await page.getByTestId('setlog-done-set').click()
  }
  expect(new Set(names).size).toBe(4)
  // Danach ist die eigene Übung dran.
  await expect(page.getByTestId('setlog-focus-name')).toContainText('Goblet')
  await page.getByTestId('free-minutes').fill('15')
  await page.getByTestId('free-rpe-3').click()
  await page.getByTestId('free-save').click()
  await expect(page).toHaveURL(/fertig/)
  const stored = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    return JSON.stringify(d.athletes.find((a: { id: string }) => a.id === d.activeAthleteId).workouts)
  })
  for (const n of names) expect(stored).toContain(n)
  // Als Aufwärmsätze gespeichert, mit den eingetragenen Wiederholungen.
  const sets = (JSON.parse(stored) as { exercises: { customName?: string; sets: { reps: number; kind?: string }[] }[] }[])[0].exercises.flatMap((e) => e.sets.map((s) => [s.reps, s.kind]))
  expect(sets).toEqual([[10, 'warmup'], [8, 'warmup'], [12, 'warmup'], [12, 'warmup']])
})

test('Aufwärmsatz bleibt Aufwärmsatz: über die Leiste zurück, Übung getauscht, Satz ergänzt', async ({ page }) => {
  test.skip(!PREVIEW, 'ungeprüfte Folge nur in der Vorschau (Regel 11)')
  await openGuest(page)
  await page.goto('/plan/frei/neu')
  await page.getByTestId('free-search').fill('goblet')
  await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
  await page.getByTestId('free-warmup-add').click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
  await page.locator('[data-testid="free-player"] a[href="/plan/start"]').click()
  await page.getByTestId('active-workout-back').click()
  await page.getByTestId('setlog-swap-1').click()
  await page.locator('[data-testid^="setlog-option-"]').first().click()
  await page.getByTestId('setlog-add-1').click()
  const kinds = () => page.evaluate(() => {
    const raw = Object.values(localStorage).map((v) => { try { return JSON.parse(v) } catch { return null } }).find((v) => v?.data?.logger?.rows)
    const rows = raw?.data.logger.rows as Record<string, { kind?: string }[]> | undefined
    return rows && [rows[1].map((r) => r.kind), rows[4].map((r) => r.kind ?? null)]
  })
  await expect.poll(kinds).toEqual([['warmup', 'warmup'], [null, null, null]])
})
