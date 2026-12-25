import type { TestDefinition } from '@/data/testCatalog'
import { procedureFor } from '@/data/testProcedure'

/**
 * Kurzangaben für die Vorbereitungsseite, abgeleitet aus dem Katalog. Reine
 * Anzeige: welche Frage über der Bildkarte steht und ob eine Strecke gebraucht
 * wird. Wo keine Frage sicher passt, steht die Messgrösse (`null`).
 */
export type HeroQuestion = 'distance' | 'time' | 'hold' | 'weight' | 'reps' | 'height'

export function heroQuestion(test: Pick<TestDefinition, 'primaryMetric' | 'primaryUnit' | 'direction'>): HeroQuestion | null {
  const { primaryMetric: metric, primaryUnit: unit } = test
  const higher = test.direction === 'higher_is_better'
  if (metric === 'distanceM' || metric === 'totalDistanceM') return 'distance'
  if (unit === 's') return higher ? 'hold' : 'time'
  if (!higher) return null
  if (unit === 'kg' && /_kg$|RmKg$|^loadKg$/.test(metric)) return 'weight'
  if (unit === 'Wdh.') return 'reps'
  return metric === 'jumpHeightCm' ? 'height' : null
}

/** Der Test läuft auf einer Bahn oder vermessenen Strecke. */
export const onTrack = (test: Pick<TestDefinition, 'equipmentIds'>): boolean =>
  (test.equipmentIds ?? []).flat().some((id) => id === 'track' || id === 'measured_course')

/** Braucht eine zweite Person zur Sicherung (dieselbe Regel wie im Hinweiskasten). */
export const usesSpotter = (test: TestDefinition): boolean =>
  /spotter/i.test(procedureFor(test).procedure.setup?.en ?? '') || /spotting/i.test(test.instructions.en)
