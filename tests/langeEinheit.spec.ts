import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * Vergessene Einheit, Ausnahme für lange Einheiten (docs/training-starten.md,
 * A8): über 3 h geplant → automatisch gesichert erst nach geplanter Dauer +
 * Puffer (60 min), nicht nach 3 h; die Zeit bis zur geplanten Dauer gilt dann
 * als angenommen und wird so benannt.
 */

const H = 3_600_000
const M = 60_000

test.describe('Lange Einheit: Fachlogik', () => {
  test('3-h-Regel bleibt für kurze Einheiten; über 3 h geplant erst nach geplanter Dauer + Puffer', async () => {
    const { isForgotten, forgottenAfterMs, LONG_SESSION_BUFFER_MIN, FORGOTTEN_HOURS, parseActiveWorkout, startWorkout } = await import('../src/domain/activeWorkout')
    expect(LONG_SESSION_BUFFER_MIN).toBe(60)
    expect(FORGOTTEN_HOURS).toBe(3)
    const t0 = 1_000_000_000_000
    const short = startWorkout({ kind: 'plan', title: 'Rad', path: '/plan/heute', now: t0, plannedMin: 90 })
    expect(isForgotten(short, t0 + 3 * H - M)).toBe(false)
    expect(isForgotten(short, t0 + 3 * H)).toBe(true)
    // Genau 3 h geplant: keine Ausnahme.
    expect(forgottenAfterMs(startWorkout({ kind: 'plan', title: 'Rad', path: '/plan/heute', now: t0, plannedMin: 180 }))).toBeNull()
    const long = startWorkout({ kind: 'plan', title: 'Rad lang', path: '/plan/heute', now: t0, plannedMin: 240 })
    expect(forgottenAfterMs(long)).toBe(300 * M)
    expect(isForgotten(long, t0 + 3 * H)).toBe(false)
    expect(isForgotten(long, t0 + 5 * H - M)).toBe(false)
    expect(isForgotten(long, t0 + 5 * H)).toBe(true)
    // Aktivität spät in der Einheit: weiterhin 3 h nach der letzten Aktivität.
    expect(isForgotten({ ...long, lastActiveAt: t0 + 4 * H }, t0 + 5 * H + M)).toBe(false)
    expect(isForgotten({ ...long, lastActiveAt: t0 + 4 * H }, t0 + 7 * H)).toBe(true)
    // Ohne geplante Dauer (ältere Zwischenstände): Grundregel.
    expect(isForgotten(startWorkout({ kind: 'clock', title: 'Uhr', path: '/plan/uhr', now: t0 }), t0 + 3 * H)).toBe(true)
    // Zwischenstand: geplante Dauer übersteht das Lesen, Unsinn fällt weg.
    expect(parseActiveWorkout(JSON.parse(JSON.stringify(long)))?.plannedMin).toBe(240)
    expect(parseActiveWorkout({ ...long, plannedMin: -5 })?.plannedMin).toBeUndefined()
    expect(parseActiveWorkout({ ...long, plannedMin: 99_999 })?.plannedMin).toBeUndefined()
  })

  test('gesicherte Zeit: kurze Einheit bis zur letzten Aktivität; lange ohne Tipp bis zur geplanten Dauer (angenommen), nie darüber', async () => {
    const { forgottenElapsedS, forgottenAssumedPlanned, startWorkout } = await import('../src/domain/activeWorkout')
    const { forgottenWorkout } = await import('../src/domain/forgottenWorkout')
    const t0 = 1_000_000_000_000
    const ctx = (now: number) => ({ id: 'w1', now: new Date(now).toISOString(), newId: () => 'n', legacyOf: () => undefined, note: 'kurz', notePlanned: 'angenommen' })
    const short = { ...startWorkout({ kind: 'plan', title: 'Rad', path: '/plan/heute', now: t0, plannedMin: 90 }), lastActiveAt: t0 + 50 * M }
    expect(forgottenElapsedS(short, t0 + 4 * H)).toBe(50 * 60)
    expect(forgottenAssumedPlanned(short, t0 + 4 * H)).toBe(false)
    expect(forgottenWorkout(short, ctx(t0 + 4 * H))).toMatchObject({ durationMin: 50, note: 'kurz', rpe: null })

    const long = startWorkout({ kind: 'plan', title: 'Rad lang', path: '/plan/heute', now: t0, plannedMin: 240 })
    expect(forgottenElapsedS(long, t0 + 5 * H)).toBe(240 * 60)
    expect(forgottenAssumedPlanned(long, t0 + 5 * H)).toBe(true)
    expect(forgottenWorkout(long, ctx(t0 + 5 * H))).toMatchObject({ durationMin: 240, note: 'angenommen' })
    // 90 min Pause: Laufzeit ohne Pausen nur 3 h 30 — gesichert wird nie mehr als gelaufen.
    const paused = { ...long, pausedMs: 90 * M }
    expect(forgottenElapsedS(paused, t0 + 5 * H)).toBe(210 * 60)
    // Aktivität nach der geplanten Dauer: dann zählt sie (keine Annahme).
    const tapped = { ...long, lastActiveAt: t0 + 4 * H + 20 * M }
    expect(forgottenElapsedS(tapped, t0 + 8 * H)).toBe(260 * 60)
    expect(forgottenAssumedPlanned(tapped, t0 + 8 * H)).toBe(false)
  })
})

/* ---------- Bildschirm ---------- */

async function putActive(page: Page, over: Record<string, unknown>) {
  await page.evaluate((w) => localStorage.setItem('kydon.workout.active.v1', JSON.stringify(w)), { v: 1, kind: 'plan', title: 'Rad lang', path: '/plan/heute?s=x&d=2026-10-28', pausedMs: 0, pausedAt: null, restEnd: null, data: null, ...over })
}

test.describe('Lange Einheit: App', () => {
  test('4 h geplant, 3,5 h ohne Tipp: läuft weiter; nach 5 h gesichert mit 240 min und Hinweis «angenommen»', async ({ page }) => {
    await openDemo(page)
    const now = Date.now()
    await putActive(page, { startedAt: now - 3.5 * H, lastActiveAt: now - 3.5 * H, plannedMin: 240 })
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('active-workout-bar')).toBeVisible()
    await expect(page.getByTestId('forgotten-notice')).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('kydon.workout.active.v1'))).not.toBeNull()

    await putActive(page, { startedAt: now - 5 * H - M, lastActiveAt: now - 5 * H - M, plannedMin: 240 })
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('forgotten-notice')).toBeVisible()
    await expect(page.getByTestId('forgotten-notice')).toContainText('240 min')
    await expect(page.getByTestId('forgotten-notice')).toContainText('angenommen')
    expect(await page.evaluate(() => localStorage.getItem('kydon.workout.active.v1'))).toBeNull()
    const w = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].workouts.at(-1))
    expect(w).toMatchObject({ title: 'Rad lang', durationMin: 240, rpe: null })
    expect(w.note).toContain('angenommen')
  })

  test('kurz geplant: nach 3 h wie bisher gesichert', async ({ page }) => {
    await openDemo(page)
    const now = Date.now()
    await putActive(page, { startedAt: now - 4 * H, lastActiveAt: now - 4 * H + 40 * M, plannedMin: 60 })
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('forgotten-notice')).toContainText('40 min')
    await expect(page.getByTestId('forgotten-notice')).not.toContainText('angenommen')
  })

  test('Player trägt die geplante Dauer der Einheit in den Zwischenstand ein', async ({ page }) => {
    await openDemo(page)
    const today = new Date().toISOString().slice(0, 10)
    const wd = ((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7) + 1
    const monday = new Date(Date.parse(`${today}T00:00:00Z`) - (wd - 1) * 86_400_000).toISOString().slice(0, 10)
    await page.evaluate(({ monday, wd }) => {
      const now = new Date().toISOString()
      const session = { id: 'lang', day: wd, weekFrom: 1, weekTo: null, kind: 'open', title: 'Rad lang', note: '', ruleId: null, ruleVersion: null, primaryIntent: 'AEROBIC_BASE', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: 240, highIntensity: false, blocks: [], retestMetric: '', coachModified: false, coachModificationReason: null, removed: false }
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = [{ id: 'bl', name: 'Lang', family: 'hybrid', disciplineId: null, phase: 'BUILD', startDay: monday, weeks: 1, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, sessions: [session], completions: [], libraryPlanId: null, libraryVersion: null, planVersion: 1, adjustments: [], moves: [], status: 'active', createdAt: now, updatedAt: now }]
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, { monday, wd })
    await page.goto(`/plan/heute?s=lang&d=${today}`, { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? 'null')?.plannedMin)).toBe(240)
  })
})
