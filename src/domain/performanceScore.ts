import type { RadarAxis } from '@/types/domain'

/**
 * Abdeckung der Achsen: wie viele eingestuft, wie viele nur gemessen sind.
 *
 * Bewusst KEIN Gesamtwert und keine Ausgewogenheit: eine Zahl über alle Achsen
 * springt schon mit einer fehlenden Achse und wäre eine künstliche Note
 * (Betreiberentscheide 02 und 03, Doktrin §9). Achsen stehen einzeln.
 */

/** Ab so vielen eingestuften Achsen vergleicht KYDON eine Achse mit den übrigen. */
export const MIN_AXES_FOR_FINDINGS = 3

/**
 * Gemessen ist nicht belegt: eine Achse ohne Wert auf der Skala (keine
 * Referenz, oder erst eine Messung) zählt nicht als abgedeckt.
 */
export function axisCoverage(axes: RadarAxis[]): { rated: number; measuredUnrated: number } {
  return {
    rated: axes.filter((a) => a.score != null).length,
    measuredUnrated: axes.filter((a) => a.hasData && a.score == null).length,
  }
}

/**
 * Gemessene Achsen ohne Einstufung, wenn sie allein eine Aussage verhindern,
 * die `needed` eingestufte Achsen braucht. 0 heisst, der Grund liegt woanders:
 * genug eingestuft oder zu wenig gemessen.
 */
export function unratedAxesBlocking(axes: RadarAxis[], needed: number): number {
  const { rated, measuredUnrated } = axisCoverage(axes)
  return rated < needed && rated + measuredUnrated >= needed ? measuredUnrated : 0
}
