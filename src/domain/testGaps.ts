import { getTest } from '@/data/testCatalog'
import { assessQuality } from '@/domain/dataQuality'
import { incomparableReason } from '@/domain/protocolMatch'
import { comparableResults, missingForError } from '@/domain/change'
import { publishedErrorFor } from '@/domain/performanceAssessment'
import { selectForResult, type RatingContext } from '@/domain/referenceSelection'
import { sameDevice } from '@/domain/reactionTime'
import { daysSince, localDay } from '@/domain/diary'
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

export function testGaps(results: StoredResult[], slug: string, context: RatingContext, maxDays: number, asOf: Date = new Date()): TestGaps {
  const none: TestGaps = { slug, gaps: ['unmeasured'], reason: null, ageDays: null, maxDays, latestAt: null, repeat: null }
  // Nach Kalendertag: eine heute erfasste Messung trägt 12:00 Uhr und zählt auch am Vormittag.
  const until = localDay(asOf)
  const scored = results
    .filter((r) => r.testSlug === slug && r.score != null && localDay(new Date(r.performedAt)) <= until)
    .sort((a, b) => a.performedAt.localeCompare(b.performedAt))
  if (scored.length === 0) return none
  // Kalendertage am Ort, nicht 24-Stunden-Blöcke.
  const age = (at: string) => daysSince(at, asOf)
  // Eine abgebrochene Messung zählt nicht und ist nie der Bezug.
  const aborted = (r: StoredResult) => !!r.protocol?.abortReason?.trim()

  const usable = scored.filter((r) => !aborted(r) && incomparableReason(r) == null && assessQuality(r, context).status !== 'questionable')
  const anchor = usable[usable.length - 1]
  if (!anchor) {
    const last = scored[scored.length - 1]
    return { ...none, gaps: ['unusable'], reason: aborted(last) ? 'quality.aborted' : incomparableReason(last) ?? assessQuality(last, context).reasons.filter((r) => r !== 'quality.noBenchmarkContext' && r !== 'quality.noBodyWeight').at(-1) ?? null, latestAt: last.performedAt, ageDays: age(last.performedAt) }
  }

  let same = comparableResults(usable, slug, undefined, anchor)
  if (getTest(slug)?.deviceBound === 'critical' && (anchor.context?.equipment ?? '').trim() !== '') {
    same = same.filter((r) => r.id === anchor.id || sameDevice(r.context?.equipment, anchor.context?.equipment))
  }
  const day = (r: StoredResult) => localDay(new Date(r.performedAt))
  const other = same.filter((r) => day(r) !== day(anchor))
  const repeat = other[other.length - 1] ?? null

  const gaps: GapKind[] = []
  // Gibt es andere verwertbare Messungen, aber keine im gleichen Verfahren, stimmt «an einem Tag gemessen» nicht.
  if (!repeat) gaps.push(usable.length > same.length ? 'otherProcedure' : 'noRepeat')
  if (age(anchor.performedAt) > maxDays) gaps.push('stale')
  if (missingForError(usable, slug, undefined, anchor) > 0 && !publishedErrorFor(anchor, context, same.filter((r) => r.id !== anchor.id))) gaps.push('noScatter')
  if (selectForResult(anchor, context).all.length === 0) gaps.push('noGroup')

  return { slug, gaps, reason: null, ageDays: age(anchor.performedAt), maxDays, latestAt: anchor.performedAt, repeat: repeat ? { at: repeat.performedAt, ageDays: age(repeat.performedAt) } : null }
}

export const blockingGaps = (g: TestGaps): GapKind[] => g.gaps.filter((k) => BLOCKING_GAPS.includes(k))
