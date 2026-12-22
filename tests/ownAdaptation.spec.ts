import { expect, test } from '@playwright/test'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { applyAdjustment, revertLast, SESSION_PART } from '../src/domain/adaptation'
import { capRange, ownAdaptationApplies, ownPositions, proposeOwnAdjustment, cleanBounds, OWN_CAP_PCT } from '../src/domain/ownAdaptation'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'

/**
 * Bereich 9: Anpassung für eigene und berechnete Pläne. Grenzen aus der
 * Regel (berechnet), vom Menschen (eigene Grenzen) oder Kappung ohne Regel;
 * nichts ohne «Übernehmen»; rücknehmbar.
 */
const NOW = '2026-10-05T00:00:00.000Z'
const session = (over: Record<string, unknown>) => ({
  day: 1, weekFrom: 1, weekTo: null, kind: 'own', title: '', note: '', ruleId: null, ruleVersion: null, primaryIntent: 'MAX_STRENGTH',
  evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: null, highIntensity: false, blocks: [], retestMetric: '',
  coachModified: false, coachModificationReason: null, removed: false, ...over,
})
const mkBlock = (sessions: Record<string, unknown>[], startDay = '2026-10-05'): StoredTrainingBlock =>
  ({
    id: 'own-b', family: null, name: 'Eigen', disciplineId: null, phase: 'BUILD', startDay, weeks: 6, retestMetrics: [], templateId: null, eventDay: null,
    assignmentId: null, sessions, completions: [], libraryPlanId: null, libraryVersion: null, planVersion: 1, adjustments: [], moves: [], status: 'active',
    createdAt: NOW, updatedAt: NOW,
  }) as unknown as StoredTrainingBlock

const own = (sets = 3) =>
  mkBlock([
    session({ id: 's1', title: 'Kraft A', blocks: [{ type: 'exercise', exerciseKey: null, name: 'Kniebeuge', sets, reps: 8, load: '80 kg' }] }),
    session({ id: 's2', day: 3, title: 'Lauf', plannedDurationMin: 40 }),
    session({ id: 's3', day: 5, title: 'Alt', weekTo: 1, blocks: [{ type: 'exercise', exerciseKey: null, name: 'Bank', sets: 3, reps: 8, load: '' }] }),
  ])
const rules = TRAINING_RULES

test.describe('Anpassung eigener Pläne', () => {
  test('gilt nur ohne Bibliotheksplan; Positionen eigener Einheiten für Grenzen', () => {
    const b = own()
    expect(ownAdaptationApplies(b)).toBe(true)
    expect(ownAdaptationApplies({ ...b, libraryPlanId: 'PLN_X' })).toBe(false)
    const pos = ownPositions(b, '2026-10-14')
    expect(pos.map((p) => p.key)).toEqual(['s1:0', `s2:${SESSION_PART}`]) // s3 endet in Woche 1
  })

  test('je Position eine Stellgröße: ±10 Wdh, ±20 ein Satz, ±30 zwei Sätze, Dauer ±%', () => {
    const b = own()
    const today = '2026-10-14'
    const p10 = proposeOwnAdjustment(b, 10, { today, bounds: {}, rules })
    expect(p10.changes).toEqual([
      { sessionId: 's1', part: 0, field: 'reps', from: '8', to: '9', ruleId: null },
      { sessionId: 's2', part: SESSION_PART, field: 'durationMin', from: '40', to: '44', ruleId: null },
    ])
    expect(p10.bounds.every((x) => x.source === 'cap')).toBe(true)
    const vier = own(4)
    const p20 = proposeOwnAdjustment(vier, 20, { today, bounds: {}, rules })
    expect(p20.changes.find((c) => c.sessionId === 's1')).toMatchObject({ field: 'sets', from: '4', to: '5' })
    const m20 = proposeOwnAdjustment(vier, -20, { today, bounds: {}, rules })
    expect(m20.changes.find((c) => c.sessionId === 's1')).toMatchObject({ field: 'sets', from: '4', to: '3' })
    // Bei 3 Sätzen wäre ein Satz mehr +33 %: die Position bleibt und wird als «an der Grenze» gezählt.
    const drei = proposeOwnAdjustment(b, 20, { today, bounds: {}, rules })
    expect(drei.changes.find((c) => c.sessionId === 's1')).toBeUndefined()
    expect(drei.atLimit).toBeGreaterThan(0)
    // Weniger bleibt möglich: nach gemeldetem Schmerz muss leichter gehen.
    expect(proposeOwnAdjustment(b, -20, { today, bounds: {}, rules }).changes.find((c) => c.sessionId === 's1')).toMatchObject({ from: '3', to: '2' })
    // −30 hieße 4 → 2 Sätze: unter der Kappung (3–5), also bis zur nächsten erlaubten Zahl.
    const m30 = proposeOwnAdjustment(vier, -30, { today, bounds: {}, rules })
    expect(m30.changes.find((c) => c.sessionId === 's1')).toMatchObject({ field: 'sets', from: '4', to: '3' })
    expect(m30.changes.find((c) => c.sessionId === 's2')).toMatchObject({ from: '40', to: '28' })
    // Woche 1 ist vorbei: s3 bleibt.
    expect(p10.changes.some((c) => c.sessionId === 's3')).toBe(false)
  })

  test('Kappung ohne Regel: höchstens ±30 % um den ursprünglichen Wert, auch über mehrere Versionen', () => {
    expect(OWN_CAP_PCT).toBe(30)
    expect(capRange(4, 'sets')).toEqual([3, 5])
    expect(capRange(40, 'durationMin')).toEqual([28, 52])
    let b = own(4)
    const today = '2026-10-14'
    for (let i = 0; i < 6; i++) {
      const p = proposeOwnAdjustment(b, 20, { today, bounds: {}, rules })
      b = applyAdjustment(b, p, { id: `a${i}`, now: NOW, source: 'manual' })
    }
    const ex = b.sessions[0].blocks[0]
    expect(ex.type === 'exercise' && ex.sets).toBe(5) // 4 → 5, dann Grenze
    expect(b.sessions[1].plannedDurationMin).toBeLessThanOrEqual(52)
  })

  test('eigene Grenzen ersetzen die Kappung und werden gekennzeichnet', () => {
    const b = own()
    const bounds = cleanBounds({ 's1:0': { sets: [3, 6] }, 'x': { sets: [5, 1] } })
    expect(bounds).toEqual({ 's1:0': { sets: [3, 6] } })
    const p = proposeOwnAdjustment(b, 30, { today: '2026-10-14', bounds, rules })
    const i = p.changes.findIndex((c) => c.sessionId === 's1')
    expect(p.changes[i]).toMatchObject({ field: 'sets', from: '3', to: '5' })
    expect(p.bounds[i]).toEqual({ source: 'own', range: [3, 6], ruleId: null })
    const down = proposeOwnAdjustment(b, -20, { today: '2026-10-14', bounds, rules })
    expect(down.changes.some((c) => c.sessionId === 's1')).toBe(false)
    expect(down.atLimit).toBeGreaterThan(0)
  })

  test('berechneter Plan: nur Spanne der Regel; ohne Spanne bleibt die Position', () => {
    const b = mkBlock([
      session({ id: 'r1', kind: 'rule', ruleId: 'max_strength_80', blocks: [{ type: 'strength', exerciseKey: null, sets: 2, reps: null, maxRepsPerSet: null, loadTarget: { type: 'percent_1rm', min: 80, max: 100 } }] }),
      session({ id: 'r2', kind: 'rule', day: 3, ruleId: 'vo2_4x4', blocks: [{ type: 'interval', modality: 'run', repetitions: 4, workSeconds: 240, recoverySeconds: 180, intensity: { type: 'hr_percent_max', min: 90, max: 95 } }] }),
    ])
    const up = proposeOwnAdjustment(b, 20, { today: '2026-10-14', bounds: { 'r1:0': { sets: [1, 10] } }, rules })
    expect(up.changes).toEqual([{ sessionId: 'r1', part: 0, field: 'sets', from: '2', to: '3', ruleId: 'max_strength_80' }])
    expect(up.bounds[0]).toEqual({ source: 'rule', range: [2, 3], ruleId: 'max_strength_80' })
    expect(up.atLimit).toBe(1) // 4×4 steht fest
    const up30 = proposeOwnAdjustment(b, 30, { today: '2026-10-14', bounds: {}, rules })
    expect(up30.changes.some((c) => c.sessionId === 'r1')).toBe(false) // 2 + 2 > 3
    const p10 = proposeOwnAdjustment(b, 10, { today: '2026-10-14', bounds: {}, rules })
    expect(p10.noRuleRange).toBe(0) // Kraft ohne Wiederholungen: keine Stellgröße
  })

  test('Schmerz sperrt Steigerungen; Übernehmen erzeugt eine Version, Rücknahme stellt den Stand her', () => {
    const b = { ...own(), completions: [{ sessionId: 's1', day: '2026-10-12', durationMin: 40, rpe: 7, diarySessionId: null, avgHr: null, maxHr: null, feedback: 3, pain: true, planDay: null, sets: [], swaps: [] }] } as StoredTrainingBlock
    expect(proposeOwnAdjustment(b, 10, { today: '2026-10-14', bounds: {}, rules })).toMatchObject({ blocked: true, changes: [] })
    const down = proposeOwnAdjustment(b, -10, { today: '2026-10-14', bounds: {}, rules })
    expect(down.blocked).toBe(false)
    const v2 = applyAdjustment(b, down, { id: 'a', now: NOW, source: 'feedback' })
    expect(v2.planVersion).toBe(2)
    expect(v2.sessions[1].plannedDurationMin).toBe(36)
    const v3 = revertLast(v2, { id: 'r', now: NOW })
    expect(v3.planVersion).toBe(3)
    expect(v3.sessions).toEqual(b.sessions)
  })

  test('Bildschirm: Kennzeichnung, Grenzen am Block, Vorschau, Übernehmen und Zurücknehmen', async ({ page }) => {
    const { openDemo } = await import('./helpers')
    await openDemo(page)
    const start = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)
    await page.evaluate((b) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = [b]
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, { ...own(), startDay: start })
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('own-adjust-panel')).toBeVisible()
    await expect(page.getByTestId('adjust-panel')).toHaveCount(0)
    await expect(page.getByTestId('own-adjust-mark')).toContainText('keine geprüfte Regel')
    await page.getByTestId('own-bounds').locator('summary').click()
    await page.getByTestId('own-bound-s1:0-sets-max').fill('6')
    await page.getByTestId('own-bound-s1:0-sets-min').fill('3')
    // Ab Schema 48 am Block im Bestand, nicht mehr auf dem Gerät.
    const stored = await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      return { block: data.athletes.find((a: { id: string }) => a.id === data.activeAthleteId).trainingBlocks.find((b: { id: string }) => b.id === 'own-b'), legacy: localStorage.getItem('kydon.ownBounds.v1') }
    })
    expect(stored.block.ownBounds['s1:0'].sets).toEqual([3, 6])
    expect(stored.legacy).toBeNull()
    await page.getByTestId('own-adjust-30').click()
    const items = page.getByTestId('own-adjust-changes').locator('li')
    await expect(items.first()).toContainText('3 → 5')
    await expect(items.first()).toHaveAttribute('data-source', 'own')
    await page.getByTestId('own-adjust-accept').click()
    await expect(page.getByTestId('own-adjust-panel')).toContainText('Planversion 2')
    const blk = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].trainingBlocks[0])
    expect(blk.sessions[0].blocks[0].sets).toBe(5)
    await page.getByTestId('own-adjust-revert').click()
    await expect(page.getByTestId('own-adjust-panel')).toContainText('Planversion 3')
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(over).toBeLessThanOrEqual(0)
  })
})

test('M-C13: bei kleinen Werten lieber nicht ändern als mehr als 30 %', () => {
  expect(capRange(2, 'reps')).toEqual([1, 2])
  expect(capRange(3, 'sets')).toEqual([2, 3])
  expect(capRange(10, 'reps')).toEqual([7, 13])
  expect(capRange(45, 'durationMin')).toEqual([32, 58])
})

test('Kappung: ein grosser Schritt geht bis zur Grenze – 2 bis 12, nie über der Zusage, nie weniger als beim kleineren Wunsch', () => {
  const today = '2026-10-14'
  const change = (part: Record<string, unknown>, pct: number) => {
    const b = mkBlock([session({ id: 'x', blocks: [part] })])
    const c = proposeOwnAdjustment(b, pct as never, { today, bounds: {}, rules }).changes[0]
    return c ? { field: c.field, delta: Number(c.to) - Number(c.from) } : null
  }
  for (let n = 2; n <= 12; n++) {
    for (const sign of [1, -1]) {
      // Nach oben höchstens 30 %, nach unten mindestens ein Schritt.
      const allowed = sign > 0 ? Math.floor((n * 30) / 100) : Math.max(1, Math.floor((n * 30) / 100))
      const sets = [20, 30].map((p) => change({ type: 'exercise', exerciseKey: null, name: 'K', sets: n, reps: 8, load: '' }, sign * p))
      const reps = [10, 20, 30].map((p) => change({ type: 'interval', modality: 'run', repetitions: n, workSeconds: 60, recoverySeconds: 60, intensity: null }, sign * p))
      for (const series of [sets, reps]) {
        const sizes = series.map((c) => Math.abs(c?.delta ?? 0))
        for (const c of series) if (c) expect(Math.sign(c.delta), `${n}`).toBe(sign)
        expect(Math.max(...sizes), `${n}/${sign}`).toBeLessThanOrEqual(allowed)
        expect(sizes, `${n}/${sign}`).toEqual([...sizes].sort((a, b) => a - b))
      }
      expect(Math.abs(sets[1]?.delta ?? 0), `${n}/${sign}`).toBe(Math.min(2, allowed))
    }
  }
  expect(change({ type: 'exercise', exerciseKey: null, name: 'K', sets: 6, reps: 8, load: '' }, 30)).toEqual({ field: 'sets', delta: 1 })
})
