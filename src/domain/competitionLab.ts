import { HYROX_STATIONS } from '@/data/testCatalogRaceSim'

export const HYROX_SEGMENTS = [
  'run1', HYROX_STATIONS[0], 'run2', HYROX_STATIONS[1],
  'run3', HYROX_STATIONS[2], 'run4', HYROX_STATIONS[3],
  'run5', HYROX_STATIONS[4], 'run6', HYROX_STATIONS[5],
  'run7', HYROX_STATIONS[6], 'run8', HYROX_STATIONS[7], 'roxzone',
] as const
export const SPLIT_SOURCES = ['race', 'training', 'estimate', 'substitute'] as const
export type HyroxSegment = (typeof HYROX_SEGMENTS)[number]
export type SplitSource = (typeof SPLIT_SOURCES)[number]

export function hyroxSegmentLabelKey(segment: HyroxSegment) {
  return segment === 'roxzone' || segment.startsWith('run')
    ? `fields.${segment}Seconds`
    : `sportAnalysis.station.${segment}`
}

export interface RaceSplit {
  segment: HyroxSegment
  source: SplitSource
  seconds: number
  distanceM: number | null
  loadKg: number | null
  context: string
}

export interface RaceBaseline {
  id: string
  day: string
  title: string
  season: string
  format: string
  division: string
  splits: RaceSplit[]
  resultId: string | null
}

export interface ManualPathway {
  id: string
  title: string
  basisId: string | null
  linkedBlockId: string | null
  retestOn: string | null
  nextTestSlug: string | null
  completionOn: string | null
  retestedOn: string | null
}

export interface CompetitionLab {
  season: string
  format: string
  division: string
  goalSeconds: number | null
  baselines: RaceBaseline[]
  pathways: ManualPathway[]
}

/** Addiert ausschließlich die manuell als zusammengehöriges Rennen erfassten Teile. */
export function observedRaceTotal(baseline: RaceBaseline): number | null {
  if (baseline.splits.length !== HYROX_SEGMENTS.length) return null
  const times = new Map(baseline.splits.map((split) => [split.segment, split]))
  if (!HYROX_SEGMENTS.every((segment) => times.get(segment)?.source === 'race')) return null
  return baseline.splits.reduce((seconds, split) => seconds + split.seconds, 0)
}

export function baselineFromSimulation(
  result: { id: string; testSlug: string; performedAt: string; values: Record<string, number> },
  title: string,
  profile: Pick<CompetitionLab, 'season' | 'format' | 'division'>,
): RaceBaseline | null {
  if (result.testSlug !== 'hyrox_simulation') return null
  const splits = HYROX_SEGMENTS.flatMap((segment): RaceSplit[] => {
    const seconds = result.values[`${segment}Seconds`]
    if (!(seconds >= 1 && seconds <= 86_400)) return []
    return [{ segment, source: 'training', seconds, distanceM: null, loadKg: null, context: '' }]
  })
  if (!splits.length) return null
  const { season, format, division } = profile
  return { id: result.id, resultId: result.id, day: result.performedAt.slice(0, 10), title, season, format, division, splits }
}
