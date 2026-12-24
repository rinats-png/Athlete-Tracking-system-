import type { ReferenceComparison } from '@/data/references'
import type { AxisBasis } from '@/types/domain'
import { kindOfEntry, type ComparisonKind } from '@/domain/evaluation'
import { shownRank } from '@/domain/rankDisplay'

/**
 * Wogegen ein Perzentil steht — und was sich miteinander verrechnen lässt.
 *
 * Ein P60 gegen eine Elitekohorte und ein P60 gegen nicht-athletische
 * Erwachsene sind zwei verschiedene Aussagen; ihr Mittel ist keine. Dasselbe
 * gilt für ein publiziertes Perzentil und eines, das aus Mittelwert und
 * Streuung geschätzt ist. Verrechnet und gegeneinander gestellt wird deshalb
 * nur, was dieselbe benannte Gruppe UND dieselbe Belegart hat.
 *
 * Massgeblich ist der Name der Gruppe in der Quelle: er trägt Sportart und
 * Leistungsniveau («Nationalmannschaft», «Regionalliga»). Alter und
 * Geschlecht stehen nicht im Schlüssel, weil jede ausgewählte Gruppe darin
 * ohnehin zur Person passt.
 */
/** Grundlage einer Achse, dazu ob die Lage darin für sich eine Entwicklungsmöglichkeit ist. */
export interface ComparisonBasis extends AxisBasis {
  /** Nur geprüfte Norm im unteren Viertel — dieselbe Regel wie in `staerken.ts`. */
  moeglichkeit: boolean
  /** Ob die Grundlage eine geprüfte Norm ist. */
  norm: boolean
  /** Art der Grundlage: Norm, Gruppenvergleich, Orientierung oder Modell. */
  art: ComparisonKind | null
}

export function basisOf(comparison: ReferenceComparison): ComparisonBasis {
  const { entry } = comparison
  const evidence = entry.method === 'mean_sd' ? 'model' : 'published'
  // Ohne gezeigte Angaben (`shown`) gibt es keine Lage und damit kein Etikett.
  const art = kindOfEntry(entry)
  const norm = art === 'norm'
  const oben = norm ? shownRank(comparison).range?.to : null
  return {
    norm,
    art,
    moeglichkeit: oben != null && oben <= 25,
    key: [evidence, entry.cohort, [...(entry.disciplineIds ?? [])].sort().join('+'), entry.cohortLabel.de].join('|'),
    cohort: entry.cohort,
    label: entry.cohortLabel,
    evidence,
  }
}

/** Belegte Achsen, nach gemeinsamer Grundlage gebündelt — grösste Gruppe zuerst, sonst in Achsenreihenfolge. */
export function axesByBasis<T extends { score: number | null; basis?: AxisBasis | null }>(axes: T[]): (T & { score: number })[][] {
  const groups = new Map<string, (T & { score: number })[]>()
  for (const axis of axes) {
    if (axis.score == null) continue
    const key = axis.basis?.key ?? ''
    groups.set(key, [...(groups.get(key) ?? []), axis as T & { score: number }])
  }
  return [...groups.values()].sort((a, b) => b.length - a.length)
}
