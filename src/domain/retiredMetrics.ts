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
 * GRIFF-, LAUFÖKONOMIE-, RADSCHWELLEN- und SCHWIMMTECHNIK-PUNKTE sind
 * ausgeblendet (Entscheidung des Betreibers vom 23.12.2026, Nr. 7): Ihre Grenzen
 * auf 0–100 haben keine Quelle (harte Regel 6). Sie erscheinen nirgends und
 * gehen in keine Achse und keinen Gesamtwert ein. Die Messwerte dahinter
 * (Zuglänge, Leistung, Haltezeit, Laufzeit) bleiben sichtbar.
 *
 * Gespeicherte Werte bleiben unverändert im Bestand und in der Datensicherung,
 * nicht im CSV-Export. Sie
 * werden nur nicht mehr als Ergebnis, Verlauf, Vergleich oder im Bericht
 * gezeigt.
 *
 * Rückgängig: auf `true` setzen (dann `DERIVE_VERSION` erhöhen). Ganz
 * entfernen: Betreiberentscheid, docs/offen.md.
 */
export const SINCLAIR_SHOWN: boolean = false

/** Punktwerte mit Grenzen ohne Quelle. */
const UNSOURCED_SCORES = ['grip_score', 'run_economy_score', 'bike_threshold_score', 'swim_technique_score']

const RETIRED: ReadonlySet<string> = new Set([...UNSOURCED_SCORES, ...(SINCLAIR_SHOWN ? [] : ['sinclair_points'])])

/** Darf die Kennzahl berechnet und gezeigt werden? */
export function isMetricShown(key: string): boolean {
  return !RETIRED.has(key)
}

/**
 * Beim erneuten Speichern eines Ergebnisses: Ein abgeschalteter, schon
 * gespeicherter Wert wird nicht neu gerechnet und darum mitgenommen. Haben sich
 * Last, Wiederholungen, Körpergewicht oder Geschlecht geändert, gehört der alte
 * Wert nicht mehr zur Messung und entfällt. Die Punktwerte ohne Quelle rechnet
 * `deriveMetrics` weiter; für sie gilt nur die neue Rechnung.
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
