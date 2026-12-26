import { MUSCLES, type Muscle } from '@/data/exercises'

/**
 * Stufe je Muskelgruppe für die Muskelkarte: 0 (kein Arbeitssatz) bis 3.
 *
 * RELATIV, NICHT NORMATIV. Die Stufe misst die Woche an ihrem eigenen
 * meistbelasteten Muskel: Stufe 3 heisst «so viel wie das Meiste diese
 * Woche», nicht «genug». Eine Spanne «optimal» gibt es nicht; das wäre eine
 * Trainingsempfehlung ohne Quelle (CLAUDE.md Regel 11, §81).
 */
export type HeatLevel = 0 | 1 | 2 | 3

export function muscleHeat(sets: Record<Muscle, number>): Record<Muscle, HeatLevel> {
  const max = Math.max(0, ...MUSCLES.map((m) => sets[m] ?? 0))
  const out = {} as Record<Muscle, HeatLevel>
  for (const m of MUSCLES) {
    const n = sets[m] ?? 0
    out[m] = n <= 0 || max === 0 ? 0 : (Math.min(3, Math.max(1, Math.ceil((3 * n) / max))) as HeatLevel)
  }
  return out
}
