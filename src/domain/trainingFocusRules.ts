import type { ValidatedFocus } from '@/lib/store/schema'
import type { StoredResult } from '@/lib/store/localStore'
import type { RatingContext } from '@/domain/referenceSelection'
import { testsForDimension } from '@/domain/insights'
import { latestComparable } from '@/domain/protocolMatch'
import { judgedChange } from '@/domain/performanceAssessment'
import { activeFocuses, FOCUS_HARD_LIMIT, type FocusOutcome } from './trainingFocus'

/** Teil von `trainingFocus.ts`, den der Start nicht braucht. Von dort weitergereicht. */


/**
 * Höchstens drei offene Schwerpunkte je Athlet.
 *
 * Eine Liste mit zwölf Prioritäten hat keine. Drei sind ausserdem die Menge,
 * die im Bericht vollständig auf die zweite Seite passt — was dort nicht
 * abgebildet werden kann, würde in der App eine Wichtigkeit vortäuschen, die
 * beim Ausdruck verschwindet.
 */
export const MAX_ACTIVE_FOCUSES = 3

export const FOCUS_PRIORITIES = [1, 2, 3] as const

export function closedFocuses(focuses: ValidatedFocus[]): ValidatedFocus[] {
  return focuses
    .filter((focus) => focus.closedAt != null)
    .sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? ''))
}

/** Ist noch Platz für einen weiteren offenen Schwerpunkt? */
export function canAddFocus(focuses: ValidatedFocus[]): boolean {
  return activeFocuses(focuses).length < MAX_ACTIVE_FOCUSES && focuses.length < FOCUS_HARD_LIMIT
}

/** Ein Schwerpunkt auf derselben Achse ist schon offen. */
export function hasOpenFocusFor(focuses: ValidatedFocus[], axisId: string): boolean {
  return activeFocuses(focuses).some((focus) => focus.axisId === axisId)
}

/**
 * Steht die Nachmessung an? Vergleicht auf den Tag, nicht auf die Sekunde —
 * eine Nachmessung ist ein Termin, kein Zeitpunkt.
 */
export function reviewDue(focus: ValidatedFocus, today: string): boolean {
  return focus.closedAt == null && focus.reviewAt != null && focus.reviewAt <= today.slice(0, 10)
}

/**
 * Hat der Schwerpunkt gewirkt?
 *
 * Die Antwort kommt aus der Messung, nicht aus einem Häkchen. Gesucht wird die
 * jüngste Messung NACH Anlage des Schwerpunkts in einem Test, der diese
 * Fähigkeit trägt; bewertet wird sie mit derselben Rechnung wie überall sonst,
 * also mit dem typischen Fehler dieses Athleten in diesem Test.
 *
 * Bei einer Achse ohne allgemeine Fähigkeit — den sportartspezifischen
 * Kennzahlachsen — gibt es keine Testliste, und dann steht hier ehrlich
 * nichts. Eine hilfsweise Zuordnung würde eine andere Fähigkeit messen und
 * das Ergebnis diesem Schwerpunkt zuschreiben.
 */
export function focusOutcome(focus: ValidatedFocus, results: StoredResult[], context?: RatingContext): FocusOutcome {
  if (!focus.dimension) return { result: null, change: null }
  const slugs = new Set(testsForDimension(focus.dimension))
  const after = results
    .filter((r) => slugs.has(r.testSlug) && r.score != null && r.performedAt > focus.createdAt)
    .sort((a, b) => a.performedAt.localeCompare(b.performedAt))
  const latest = latestComparable(after) ?? null
  return { result: latest, change: latest ? judgedChange(results, latest, context) : null }
}
