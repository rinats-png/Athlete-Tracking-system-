import { expect, test } from '@playwright/test'
import { groupStats } from '../src/domain/groupStats'
import type { StoredAthlete } from '../src/lib/store/localStore'

/** Kampfsport-Runden: drei und fünf Runden sind andere Vorgaben (dieselbe Regel wie `protocolKey`). */

const DAY = '2026-05-02'

const athlete = (id: string, rounds: number, score: number): StoredAthlete =>
  ({
    results: [
      {
        id,
        testSlug: 'combat_rounds',
        performedAt: `${DAY}T10:00:00.000Z`,
        values: { ...Object.fromEntries(Array.from({ length: rounds }, (_, i) => [`round${i + 1}Actions`, score])), roundSeconds: 180, restSeconds: 60 },
        score,
      },
    ],
  }) as unknown as StoredAthlete

test('der Gruppenmedian mischt drei und fünf Runden nicht', () => {
  const stats = groupStats([athlete('a', 3, 50), athlete('b', 3, 54), athlete('c', 3, 58), athlete('d', 5, 90), athlete('e', 5, 94)], 'combat_rounds', DAY)
  expect(stats).toMatchObject({ measured: 3, otherMethod: 2, median: 54, total: 5 })
})
