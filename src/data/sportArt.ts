import { EDITORIAL } from './atmosphereArt'

const GRAPPLING = new Set(['judo', 'bjj', 'ju_jutsu'])

/** An editorial photograph only when its subject fits the sport. */
export function sportArt(disciplineId: string | null, categoryId: string | null): string | null {
  if (disciplineId && GRAPPLING.has(disciplineId)) return EDITORIAL.combat
  if (categoryId === 'running') return EDITORIAL.endurance
  if (disciplineId === 'rowing') return EDITORIAL.hybrid
  if (disciplineId === 'hyrox' || disciplineId === 'functional_fitness') return EDITORIAL.hybrid
  return null
}
