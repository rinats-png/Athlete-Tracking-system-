import type { ReferenceEntry } from '@/data/referenceModel'

/**
 * Vergleiche, die sichtbar bleiben, obwohl der Ablauf der Quelle von der App
 * abweicht oder nicht vollständig beschrieben ist. Neben ihnen steht immer
 * eine Zeile, die die Einzelheit nennt (`evaluation.deviation.<Test>`), bis
 * der Betreiber über den Vergleich entschieden hat.
 *
 * Gebunden an Test und Quelle: Eine andere Quelle zum selben Test erbt den
 * Hinweis nicht. Beleg: Gegenlesung der Originalarbeiten vom 23.12.2026.
 */
export const PROTOCOL_DEVIATIONS: Readonly<Record<string, string>> = {
  pull_up_max_reps: '10.1007/s00421-021-04784-4',
  vertical_jump_reach: '10.1186/s13102-016-0059-4',
  judogi_chin_up_reps: '10.3390/jcm15135176',
  shuttle_5x5m: '10.3390/ijerph22030417',
  seated_med_ball_throw: '10.3389/fspor.2021.629453',
}

/** Schlüssel der Hinweiszeile zu diesem Vergleich, `null`, wo keine nötig ist. */
export function protocolDeviationKey(entry: Pick<ReferenceEntry, 'testSlug' | 'source'>): string | null {
  const doi = PROTOCOL_DEVIATIONS[entry.testSlug]
  return doi && entry.source.study.includes(doi) ? `evaluation.deviation.${entry.testSlug}` : null
}
