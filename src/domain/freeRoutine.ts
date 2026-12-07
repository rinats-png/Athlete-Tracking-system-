import { customSession, MAX_FREE_EXERCISES, type FreePick } from './freeSession'
import { CLOCK_PRESETS, clockTotalS, normalizeClock, type ClockPreset, type ClockSpec } from './workoutClock'

export type StrengthRoutineBlock = { kind: 'strength'; name: string; picks: FreePick[]; group?: boolean }
export type ClockRoutineBlock = { kind: 'clock'; name: string; preset: ClockPreset; spec: ClockSpec; tasks?: string; intervalTasks?: string[] }
export type RunRoutineBlock = { kind: 'run'; name: string; targetM: number | null; targetMin: number | null }
export type RoutineBlockDraft = StrengthRoutineBlock | ClockRoutineBlock | RunRoutineBlock

export type RoutineDraft = { title: string; blocks: RoutineBlockDraft[] }
export type RoutineTemplate = RoutineDraft & { id: string }
export type RoutineVersion = RoutineDraft & { id: string; routineId: string; ordinal: number; createdAt: string | null }
export type RoutineVersionRef = { routineId: string; routineVersionId: string }
export type RoutineSession = ReturnType<typeof customSession> & { routine: RoutineBlockDraft[]; template?: RoutineVersionRef; athleteId?: string }
export const MAX_ROUTINE_BLOCKS = 12

export function routineReady({ title, blocks }: RoutineDraft): boolean {
  if (!title.trim() || !blocks.length || blocks.length > MAX_ROUTINE_BLOCKS) return false
  let exercises = 0
  for (const block of blocks) {
    if (block.kind === 'strength') {
      if (!block.picks.length || block.picks.length > MAX_FREE_EXERCISES) return false
      exercises += block.picks.length
    }
  }
  return exercises <= 20
}

export function latestRoutineVersion(versions: RoutineVersion[], routineId: string): RoutineVersion | undefined {
  return versions.reduce<RoutineVersion | undefined>((latest, version) =>
    version.routineId === routineId && (!latest || version.ordinal > latest.ordinal) ? version : latest, undefined)
}

/** Die geprüften Katalog- und Zeitfelder einer Vorlage sind geordnet und JSON-fähig. */
export function sameRoutineDraft(a: RoutineDraft, b: RoutineDraft): boolean {
  return a.title === b.title && JSON.stringify(a.blocks) === JSON.stringify(b.blocks)
}

export function routineSession(id: string, draft: RoutineDraft, athleteId: string, version?: RoutineVersion): RoutineSession {
  return {
    ...customSession(id, draft.title, []),
    routine: draft.blocks.map((block) => block.kind === 'clock' ? { ...block, spec: normalizeClock(block.spec) } : block),
    athleteId,
    ...(version && { template: { routineId: version.routineId, routineVersionId: version.id } }),
  }
}

export function routineStrengthSession(id: string, block: StrengthRoutineBlock) {
  return customSession(id, block.name, block.picks, block.group === true)
}

export function routineClockBlock(preset: ClockPreset): ClockRoutineBlock {
  return { kind: 'clock', name: '', preset, spec: CLOCK_PRESETS[preset] }
}

export function timedBlockLink(block: ClockRoutineBlock | RunRoutineBlock): string {
  const params = new URLSearchParams({ go: '1', back: '/plan/frei' })
  if (block.name.trim()) params.set('label', block.name.trim())
  if (block.kind === 'run') {
    if (block.targetM != null) params.set('distM', String(block.targetM))
    if (block.targetMin != null) params.set('durMin', String(block.targetMin))
    return `/plan/lauf?${params}`
  }
  const clock = normalizeClock(block.spec)
  params.set('preset', block.preset)
  for (const key of ['workS', 'restS', 'rounds', 'warnS', 'prepS'] as const) params.set(key, String(clock[key]))
  if (block.tasks?.trim()) params.set('plan', block.tasks.trim())
  return `/plan/uhr?${params}`
}

export function routineBlockSeconds(block: RoutineBlockDraft): number | null {
  if (block.kind === 'run') return block.targetMin == null ? null : block.targetMin * 60
  return block.kind === 'clock' ? clockTotalS(block.spec) : null
}
