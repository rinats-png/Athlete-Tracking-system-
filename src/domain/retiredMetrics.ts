/**
 * Abgeschaltete Kennzahlen — Berechnung und Anzeige. DIE EINZIGE STELLE.
 *
 * SINCLAIR-PUNKTE sind abgeschaltet:
 *   - Die Formel ist für das Zweikampf-Total gemacht; die App rechnet aus dem
 *     geschätzten 1RM einer einzelnen Übung (auch Umsetzen ohne Ausstoßen).
 *   - Die hinterlegten Faktoren gehören zum abgelaufenen Zyklus 2021–2024, und
 *     die amtlichen Werte sind aus keiner erlaubten Quelle belegbar
 *     (IWF-Dokument nicht eingesehen, sonst nur Zweitquellen).
 *
 * RADSCHWELLEN- und SCHWIMMTECHNIK-PUNKTE sind abgeschaltet: Ihre Grenzen auf
 * 0–100 haben keine Quelle (harte Regel 6). Sie werden weiter gerechnet und
 * gespeichert, aber weder angezeigt noch in Achsen oder Gesamtwerte eingerechnet.
 *
 * Gespeicherte Werte bleiben unverändert im Bestand und im Datenexport. Sie
 * werden nur nicht mehr als Ergebnis, Verlauf, Vergleich oder im Bericht
 * gezeigt.
 *
 * Rückgängig: auf `true` setzen (dann `DERIVE_VERSION` erhöhen). Ganz
 * entfernen: Betreiberentscheid, docs/offen.md.
 */
export const SINCLAIR_SHOWN: boolean = false

/** Punktwerte mit Grenzen ohne Quelle. */
const UNSOURCED_SCORES = ['bike_threshold_score', 'swim_technique_score']

const RETIRED: ReadonlySet<string> = new Set([...UNSOURCED_SCORES, ...(SINCLAIR_SHOWN ? [] : ['sinclair_points'])])

/** Trägt das Ergebnis einen Punktwert, den es nicht einordnen darf? */
export function hasUnsourcedScore(metrics: Record<string, number>): string | null {
  return UNSOURCED_SCORES.find((key) => metrics[key] != null) ?? null
}

/** Darf die Kennzahl berechnet und gezeigt werden? */
export function isMetricShown(key: string): boolean {
  return !RETIRED.has(key)
}

/**
 * Beim erneuten Speichern eines Ergebnisses: Ein abgeschalteter, schon
 * gespeicherter Wert wird nicht neu gerechnet und darum mitgenommen. Haben sich
 * Last, Wiederholungen, Körpergewicht oder Geschlecht geändert, gehört der alte
 * Wert nicht mehr zur Messung und entfällt.
 */
export function carryRetiredMetrics(
  previous: MetricBasis & { metrics: Record<string, number> },
  next: MetricBasis & { metrics: Record<string, number> },
): Record<string, number> {
  const same =
    previous.values.loadKg === next.values.loadKg &&
    previous.values.reps === next.values.reps &&
    previous.bodyWeightKg === next.bodyWeightKg &&
    previous.sex === next.sex
  if (!same) return next.metrics
  const kept = Object.entries(previous.metrics).filter(([key]) => !isMetricShown(key) && !UNSOURCED_SCORES.includes(key))
  // Neu Gerechnetes geht vor: nur mitnehmen, was nicht mehr gerechnet wird.
  return { ...Object.fromEntries(kept), ...next.metrics }
}

interface MetricBasis {
  values: Record<string, number>
  bodyWeightKg: number | null
  sex: string | null
}
