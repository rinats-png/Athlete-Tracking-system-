import type { TestCategory } from '@/types/domain'
import { type TestDefinition, TEST_CATALOG } from '@/data/testCatalog'
import { type Area, AREAS, type SportFilter } from './areas'

/** Teil von `areas.ts`, den der Start nicht braucht. Von dort weitergereicht. */

export const AREA_CATEGORIES: Record<Area, TestCategory[]> = {
  strength: ['max_strength', 'strength_endurance'],
  endurance: ['endurance', 'conditioning'],
  power: ['power'],
  speed: ['speed', 'agility'],
}

export function areaOf(test: TestDefinition): Area | null {
  return AREAS.find((area) => AREA_CATEGORIES[area].includes(test.category)) ?? null
}

export function testsForArea(area: Area): TestDefinition[] {
  return TEST_CATALOG.filter((test) => AREA_CATEGORIES[area].includes(test.category)).sort(
    (a, b) => a.sortOrder - b.sortOrder,
  )
}

export const SPORT_FILTERS: SportFilter[] = ['all', 'strength', 'endurance', 'power', 'speed', 'technique', 'other']

const TECHNIQUE_METRICS = ['swim_technique_score', 'strokes_per_100m', 'run_economy_score']

export function matchesSportFilter(test: TestDefinition, filter: SportFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'technique') return test.derivedMetrics.some((m) => TECHNIQUE_METRICS.includes(m))
  if (filter === 'other') return areaOf(test) == null
  return areaOf(test) === filter
}
