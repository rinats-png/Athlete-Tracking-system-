import { resultDay } from '@/domain/diary'
import { comparableResults } from '@/domain/change'
import { incomparableReason, protocolKey } from '@/domain/protocolMatch'
import { getTest, TEST_CATALOG } from '@/data/testCatalog'
import type { AppLocale, PerformanceDimension, TestCategory } from '@/types/domain'
import type { AthleteData, StoredResult } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'

/**
 * Filtern, Suchen und Sortieren der Historie (§66, §67, §68).
 *
 * Absichtlich eine reine Funktion ohne Zustand: derselbe Filter wird von der
 * Historie und vom Bericht gebraucht, und zwei Implementierungen derselben
 * Auswahl liefern früher oder später zwei verschiedene Listen.
 */

export type HistorySort = 'newest' | 'oldest' | 'best' | 'worst'

export interface HistoryQuery {
  /** Freitext über Testname, Kurzname und Kategorie. */
  search: string
  category: TestCategory | 'all'
  dimension: PerformanceDimension | 'all'
  assessmentId: string | 'all'
  /** ISO-Tage. Leer heisst unbegrenzt. */
  from: string
  to: string
  sort: HistorySort
}

export const EMPTY_QUERY: HistoryQuery = {
  search: '',
  category: 'all',
  dimension: 'all',
  assessmentId: 'all',
  from: '',
  to: '',
  sort: 'newest',
}

/** Ab wie vielen Tests die Suche überhaupt angeboten wird (§67). */
export const SEARCH_THRESHOLD = 12

export function searchWorthwhile(): boolean {
  // Der Auftrag verlangt Suche, «wenn der Datenumfang es rechtfertigt».
  // Bei 32 Tests im Katalog ist das der Fall — bei einer Handvoll wäre ein
  // Suchfeld nur ein zusätzliches Bedienelement.
  return TEST_CATALOG.length >= SEARCH_THRESHOLD
}

/**
 * «Bester» und «schlechtester» hängen an der Richtung des Tests.
 *
 * Über verschiedene Tests hinweg lassen sich Rohwerte nicht vergleichen —
 * 165 kg und 2400 m sind keine Skala. Sortiert wird deshalb nach dem
 * Abstand zur eigenen Bestleistung dieses Tests, in Prozent. Damit steht
 * oben, was für den Athleten am nächsten an seinem Maximum liegt.
 * Die Bestleistung gilt je Protokoll (`protocolMatch.ts`).
 */
function relativeToBest(all: StoredResult[]): (result: StoredResult) => number {
  const best = new Map<string, number>()
  const keys = new Map<string, string>()
  for (const r of all) {
    const test = getTest(r.testSlug)
    if (!test || r.score == null) continue
    const key = `${r.testSlug}|${protocolKey(r)}`
    keys.set(r.id, key)
    const current = best.get(key)
    best.set(key, current == null ? r.score : test.direction === 'higher_is_better' ? Math.max(current, r.score) : Math.min(current, r.score))
  }
  return (result) => {
    const reference = best.get(keys.get(result.id) ?? '')
    if (!reference || result.score == null || incomparableReason(result) != null) return 0
    return getTest(result.testSlug)?.direction === 'higher_is_better' ? result.score / reference : reference / result.score
  }
}

export function queryHistory(
  data: AthleteData,
  query: HistoryQuery,
  locale: AppLocale,
): StoredResult[] {
  const needle = query.search.trim().toLowerCase()

  const filtered = data.results.filter((result) => {
    const test = getTest(result.testSlug)
    if (!test) return false

    if (query.category !== 'all' && test.category !== query.category) return false
    if (query.dimension !== 'all' && !(query.dimension in test.dimensionMetrics)) return false
    if (query.assessmentId !== 'all' && result.assessmentId !== query.assessmentId) return false

    const day = resultDay(result.performedAt)
    if (query.from && day < query.from) return false
    if (query.to && day > query.to) return false

    if (needle) {
      const haystack = [
        pick(test.name, locale),
        pick(test.shortName, locale),
        test.name.de,
        test.name.en,
        result.notes ?? '',
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(needle)) return false
    }

    return true
  })

  const sorted = [...filtered]
  const relative = query.sort === 'best' || query.sort === 'worst' ? relativeToBest(data.results) : () => 0
  switch (query.sort) {
    case 'oldest':
      sorted.sort((a, b) => a.performedAt.localeCompare(b.performedAt))
      break
    case 'best':
      sorted.sort((a, b) => relative(b) - relative(a))
      break
    case 'worst':
      sorted.sort((a, b) => relative(a) - relative(b))
      break
    default:
      sorted.sort((a, b) => b.performedAt.localeCompare(a.performedAt))
  }
  return sorted
}

/**
 * Bestleistungen je Test (§69).
 *
 * Nur Tests mit mindestens einer auswertbaren Messung. Das Datum steht
 * dabei, weil eine Bestleistung von vor zwei Jahren etwas anderes aussagt
 * als eine von letzter Woche.
 */
export interface PersonalBest {
  testSlug: string
  result: StoredResult
  /** Wie viele vergleichbare Messungen dieses Tests gibt es? */
  attempts: number
}

export function personalBests(results: StoredResult[]): PersonalBest[] {
  const out: PersonalBest[] = []
  for (const testSlug of new Set(results.filter((r) => r.score != null).map((r) => r.testSlug))) {
    const test = getTest(testSlug)
    if (!test) continue
    // Nur unter dem Protokoll der jüngsten Messung: 20 kg über 400 m sind
    // keine Bestzeit gegenüber 40 kg.
    // Ohne Pflichtangabe ist auch eine einzelne Messung kein Bestwert.
    const list = comparableResults(results, testSlug).filter((r) => incomparableReason(r) == null)
    if (list.length === 0) continue
    const best = list.reduce((acc, r) =>
      test.direction === 'higher_is_better'
        ? (r.score as number) > (acc.score as number)
          ? r
          : acc
        : (r.score as number) < (acc.score as number)
          ? r
          : acc,
    )
    out.push({ testSlug, result: best, attempts: list.length })
  }

  return out.sort((a, b) => {
    const ta = getTest(a.testSlug)
    const tb = getTest(b.testSlug)
    return (ta?.sortOrder ?? 0) - (tb?.sortOrder ?? 0)
  })
}
