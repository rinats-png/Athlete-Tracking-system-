import { expect, test } from '@playwright/test'
import { compareSections } from '../src/domain/gaitProfile'
import { analyzeHrv } from '../src/domain/hrv'
import { sideDifferences } from '../src/domain/motionRecord'
import { predictions } from '../src/domain/runMetrics'
import { supersetGroups, toggleSupersetWithPrevious } from '../src/domain/superset'
import type { StoredActivity, StoredTrainingBlock } from '../src/lib/store/localStore'

// Gegenprüfung der Rechenkorrekturen, R3–R6, und M-C14.

// Der einzelne Buchstabe fällt dabei weg (so führt es der Stand in `superset.ts`).
test('R3: ein übrig gebliebener Buchstabe zieht keine fremde Übung in die neue Gruppe', () => {
  const ex = (superset?: string) => ({ type: 'exercise', ...(superset ? { superset } : {}) })
  const block = { sessions: [{ id: 's', blocks: [ex('A'), ex(), ex()] }] } as unknown as StoredTrainingBlock
  const out = toggleSupersetWithPrevious(block, 's', 2, '2026-12-23T00:00:00Z')
  if (!out.ok) throw new Error(out.error)
  const blocks = out.block.sessions[0].blocks
  // Welcher Buchstabe frei ist, legt `superset.ts` fest; der einzelne darf dabei entfallen.
  expect([...supersetGroups(blocks).keys()]).toEqual([1, 2])
  expect((blocks[0] as { superset?: string }).superset).not.toBe((blocks[1] as { superset?: string }).superset)
})

test('R4: Seitenunterschied 8 Grad bei Streuung 2 und je drei Wiederholungen liegt ausserhalb', () => {
  const f = (side: string, m: number) => ({ id: 'rom', unit: 'deg', side, n: 3, m, sd: 2, u: 0.5, q: 1 })
  expect(sideDifferences([f('L', 100), f('R', 108)] as never)[0].beyond).toBe(true)
})

test('R5: erste gegen zweite Hälfte rechnet mit der t-Verteilung', () => {
  const c = compareSections([1, 2, 3], [3, 4, 5])!
  expect(c.threshold).toBeCloseTo(2.776 * Math.sqrt(2 / 3), 2)
})

test('R6: bei Ablehnung steht nicht die Grenze selbst da', () => {
  const beats = Array.from({ length: 68 }, (_, i) => ({ at: 120_000 + i * 876, rr: i % 2 ? 876 : 880 }))
  const r = analyzeHrv(beats)
  expect([r.rejected, r.analysisSeconds]).toEqual(['too_short', 59])
})

test('M-C14: beide Enden der Spanne aus dem jüngsten Rennen, nicht aus einem älteren längeren', () => {
  const run = (id: string, day: string, distanceM: number, movingS: number) => ({ id, day, startedAt: `${day}T08:00:00Z`, sport: 'run', distanceM, movingS, elapsedS: movingS }) as StoredActivity
  const p = predictions([run('neu', '2026-12-13', 5000, 1200), run('alt', '2026-06-06', 10000, 2550)], '2026-12-23')!
  expect([p.vdot.activityId, p.baseRaceId]).toEqual(['neu', 'neu'])
  expect(p.list.find((x) => x.key === '10k')!.riegelTime).toBe(Math.round(1200 * 2 ** 1.06))
})
