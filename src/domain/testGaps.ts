import { getTest } from '@/data/testCatalog'
import { assessQuality } from '@/domain/dataQuality'
import { incomparableReason } from '@/domain/protocolMatch'
import { comparableResults, missingForError } from '@/domain/change'
import { publishedErrorFor } from '@/domain/performanceAssessment'
import { selectForResult, type RatingContext } from '@/domain/referenceSelection'
import { sameDevice } from '@/domain/reactionTime'
import { localDay } from '@/domain/diary'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Benannte Lücken je Test statt einer Mischzahl (docs/sprint/BELASTBARKEIT.md).
 *
 * Jede Lücke ist einzeln nachprüfbar. Eine Stufe für das ganze Profil gibt es
 * nicht. Die Grenzen (zwei Messtage, 120 Tage) sind KYDON-Regeln ohne
 * wissenschaftliche Quelle.
 */
export type GapKind = 'unmeasured' | 'unusable' | 'otherProcedure' | 'noRepeat' | 'stale' | 'noScatter' | 'noGroup'

/** Die ersten fünf sperren das Plantor; unbekannte Schwankung und fehlende Gruppe werden nur genannt. */
export const BLOCKING_GAPS: readonly GapKind[] = ['unmeasured', 'unusable', 'otherProcedure', 'noRepeat', 'stale']
export const GAP_ORDER: readonly GapKind[] = [...BLOCKING_GAPS, 'noScatter', 'noGroup']

export interface TestGaps {
  slug: string
  gaps: GapKind[]
  /** Bei «nicht verwertbar»: der Textschlüssel des Grundes. */
  reason: string | null
  /** Tage seit der jüngsten verwertbaren Messung. */
  ageDays: number | null
  maxDays: number
  latestAt: string | null
  /** Die Wiederholung: eine vergleichbare Messung von einem anderen Tag. Ihr Alter zählt nicht als Lücke. */
  repeat: { at: string; ageDays: number } | null
}

const DAY = 86_400_000

export function testGaps(results: StoredResult[], slug: string, context: RatingContext, maxDays: number, asOf: Date = new Date()): TestGaps {
  const none: TestGaps = { slug, gaps: ['unmeasured'], reason: null, ageDays: null, maxDays, latestAt: null, repeat: null }
  const until = asOf.getTime()
  const scored = results
    .filter((r) => r.testSlug === slug && r.score != null && Date.parse(r.performedAt) <= until)
    .sort((a, b) => a.performedAt.localeCompare(b.performedAt))
  if (scored.length === 0) return none
  const age = (at: string) => Math.floor((until - Date.parse(at)) / DAY)

  const usable = scored.filter((r) => incomparableReason(r) == null && assessQuality(r, context).status !== 'questionable')
  const anchor = usable[usable.length - 1]
  if (!anchor) {
    const last = scored[scored.length - 1]
    return { ...none, gaps: ['unusable'], reason: incomparableReason(last) ?? assessQuality(last, context).reasons.filter((r) => r !== 'quality.noBenchmarkContext' && r !== 'quality.noBodyWeight').at(-1) ?? null, latestAt: last.performedAt, ageDays: age(last.performedAt) }
  }

  let same = comparableResults(usable, slug, undefined, anchor)
  if (getTest(slug)?.deviceBound === 'critical' && (anchor.context?.equipment ?? '').trim() !== '') {
    same = same.filter((r) => r.id === anchor.id || sameDevice(r.context?.equipment, anchor.context?.equipment))
  }
  const day = (r: StoredResult) => localDay(new Date(r.performedAt))
  const other = same.filter((r) => day(r) !== day(anchor))
  const repeat = other[other.length - 1] ?? null

  const gaps: GapKind[] = []
  if (same.length === 1 && usable.length > 1) gaps.push('otherProcedure')
  if (!repeat) gaps.push('noRepeat')
  if (age(anchor.performedAt) > maxDays) gaps.push('stale')
  if (missingForError(usable, slug, undefined, anchor) > 0 && !publishedErrorFor(anchor, context, same.filter((r) => r.id !== anchor.id))) gaps.push('noScatter')
  if (selectForResult(anchor, context).all.length === 0) gaps.push('noGroup')

  return { slug, gaps, reason: null, ageDays: age(anchor.performedAt), maxDays, latestAt: anchor.performedAt, repeat: repeat ? { at: repeat.performedAt, ageDays: age(repeat.performedAt) } : null }
}

export const blockingGaps = (g: TestGaps): GapKind[] => g.gaps.filter((k) => BLOCKING_GAPS.includes(k))
