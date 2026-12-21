/**
 * R13-Q Phase 1 · Prototyp der hybriden individuellen Referenz für den
 * Teilwiederholungsschutz. KEINE Produktübernahme: Diese Datei liegt im Prüfstand
 * (tools/), wird vom Produkt nicht importiert und ändert weder `repCounter.ts`
 * noch die Schwelle 0,5.
 *
 * Rein: keine React-, Netz- oder Speicher-Abhängigkeit. Eingabe sind Umfänge in
 * Grad bzw. in beliebigen gleichen Einheiten (der Vergleich ist relativ).
 *
 * Die Medianlösung 1.3.0 ist Variante A. Sie ist hier mit `admitSatz` so
 * nachgebaut, dass `tests/motion/teilwiederholung-referenz.spec.ts` sie gegen die
 * echte `partialRepCheck` aus `src/domain/repCounter.ts` prüft.
 *
 * Varianten (Auftrag, Phase 1):
 *   A  Satzmedian der bereits gezählten Wiederholungen (= 1.3.0).
 *   B  Individuelle Referenz aus einer separat gespeicherten Kalibrierung
 *      (Referenzwiederholungen des Nutzers), Rückfall A.
 *   C  Gewichtete Kombination aus B und A; der Satzbezug darf nur innerhalb
 *      ±C_OBERGRENZE vom Satzmedian abweichen. Rückfall A bzw. B.
 *   D  Übungsspezifischer Startwert (Median gezählter Wiederholungen früherer
 *      Sätze derselben Übung, Perspektive und Variante), angepasst durch die
 *      Kalibrierung, begrenzt auf ±D_ANPASSUNG. Rückfall A.
 *   E  Robuste Referenz: Median der Satzmediane mehrerer früherer vergleichbarer
 *      Sätze. Rückfall A.
 *
 * Schutzregeln, die alle Varianten mit eigener Referenz teilen:
 *   - Eine externe Referenz entsteht erst aus MIN_KAL plausiblen Kalibrier-
 *     wiederholungen bzw. MIN_VORSATZ_SAETZE früheren Sätzen mit je MIN_VORSATZ_WDH
 *     gezählten Wiederholungen.
 *   - Ausreißer: Kalibrierwerte mit mehr als KAL_AUSREISSER Abweichung vom Median
 *     fallen heraus; bleiben weniger als MIN_KAL, gibt es keine Kalibrierung.
 *   - Die externe Referenz ist während eines Satzes fest. Der Satzbezug (A) wird
 *     nur aus gezählten Wiederholungen gebildet (wie 1.3.0), nie aus verworfenen.
 *   - Frühere Sätze werden nur NACH Satzende für die Fortschreibung verwendet
 *     (`fortschreiben`, höchstens ±FORT_MAX je Fortschreibung).
 *   - Gibt es keine geeignete Referenz, gilt A. Zurücksetzen = Kontext leeren.
 *
 * Keine Variante bewertet einen kleineren Umfang als Ermüdung; alle verwerfen nur
 * über die Schwelle SCHWELLE gegen den jeweiligen Bezug.
 */

export type VarianteId = 'A' | 'B' | 'C' | 'D' | 'E'

/** Schwelle wie in 1.3.0: strikt kleiner als SCHWELLE × Bezug wird verworfen. */
export const SCHWELLE = 0.5
/** Mindestzahl plausibler Kalibrierwiederholungen. */
export const MIN_KAL = 3
/** Kalibrierwert mit mehr als diesem relativen Abstand zum Median fällt heraus. */
export const KAL_AUSREISSER = 0.2
/** Größte relative Streuung (max−min)/Median der bereinigten Kalibrierung. */
export const KAL_MAX_STREUUNG = 0.25
/** Mindestzahl früherer Sätze für eine Satzreferenz (D, E). */
export const MIN_VORSATZ_SAETZE = 2
/** Mindestzahl gezählter Wiederholungen je früherem Satz. */
export const MIN_VORSATZ_WDH = 3
/** Gewicht der Kalibrierung in C (Rest: Satzmedian). */
export const C_GEWICHT = 0.5
/** C: Obergrenze der Abweichung des Bezugs vom Satzmedian (relativ). */
export const C_OBERGRENZE = 0.25
/** D: Begrenzung der Anpassung des Startwerts durch die Kalibrierung (relativ). */
export const D_ANPASSUNG = 0.25
/** Fortschreibung: höchstens diese relative Änderung je Satzende. */
export const FORT_MAX = 0.1

export interface Kontext {
  /** Kalibrierwiederholungen (gleiche Übung, Perspektive, Variante), separat gespeichert. */
  kalibrierung?: readonly number[]
  /** Gezählte Wiederholungen früherer, vergleichbarer Sätze (je Satz eine Liste). */
  vorsaetze?: readonly (readonly number[])[]
}

export const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b)
  const k = s.length >> 1
  const hoch = s[k] ?? NaN
  const tief = s[k - 1] ?? NaN
  return s.length % 2 ? hoch : (tief + hoch) / 2
}

/** Kalibrierung nach Ausreißerfilter und Streuungsprüfung; null, wenn nicht belastbar. */
export function robusteKalibrierung(werte: readonly number[]): { ref: number; n: number } | null {
  const ok = werte.filter((w) => Number.isFinite(w) && w > 0)
  if (ok.length < MIN_KAL) return null
  const m0 = median(ok)
  const rein = ok.filter((w) => Math.abs(w - m0) / m0 <= KAL_AUSREISSER)
  if (rein.length < MIN_KAL) return null
  const ref = median(rein)
  const streuung = (Math.max(...rein) - Math.min(...rein)) / ref
  if (streuung > KAL_MAX_STREUUNG) return null
  return { ref, n: rein.length }
}

/** Früherer Satz zählt nur mit genug gezählten Wiederholungen. */
const brauchbareVorsaetze = (kontext: Kontext): (readonly number[])[] => (kontext.vorsaetze ?? []).filter((s) => s.length >= MIN_VORSATZ_WDH)

/** E: Median der Satzmediane früherer Sätze; null ohne genug Sätze. */
export function vorsatzReferenz(kontext: Kontext): number | null {
  const s = brauchbareVorsaetze(kontext)
  if (s.length < MIN_VORSATZ_SAETZE) return null
  return median(s.map((x) => median(x)))
}

/** D: Startwert = Median aller gezählten Wiederholungen früherer Sätze (gepoolt); null ohne genug Sätze. */
export function uebungsStartwert(kontext: Kontext): number | null {
  const s = brauchbareVorsaetze(kontext)
  if (s.length < MIN_VORSATZ_SAETZE) return null
  return median(s.flat())
}

const klemme = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x))

/**
 * Bezug, gegen den die nächste Wiederholung verglichen wird. `gezaehlt` sind die
 * bisher gezählten Wiederholungen DIESES Satzes. Kausal: nur Vergangenes.
 */
export function bezug(variante: VarianteId, gezaehlt: readonly number[], kontext: Kontext): number | null {
  const satz = gezaehlt.length ? median(gezaehlt) : null
  const kal = robusteKalibrierung(kontext.kalibrierung ?? [])?.ref ?? null
  switch (variante) {
    case 'A':
      return satz
    case 'B':
      return kal ?? satz
    case 'C': {
      if (kal == null) return satz
      if (satz == null) return kal
      return klemme(C_GEWICHT * kal + (1 - C_GEWICHT) * satz, satz * (1 - C_OBERGRENZE), satz * (1 + C_OBERGRENZE))
    }
    case 'D': {
      const start = uebungsStartwert(kontext)
      if (start == null) return satz
      if (kal == null) return start
      return klemme(kal, start * (1 - D_ANPASSUNG), start * (1 + D_ANPASSUNG))
    }
    case 'E':
      return vorsatzReferenz(kontext) ?? satz
  }
}

export interface SatzErgebnis {
  gezaehlt: number[]
  verworfen: number[]
  /** Entscheidung je Wiederholung in Reihenfolge (true = gezählt). */
  entscheide: boolean[]
}

/** Einen Satz in Reihenfolge durchlaufen; jede Wiederholung gegen den Bezug zum Zeitpunkt. */
export function admitSatz(umfaenge: readonly number[], variante: VarianteId, kontext: Kontext = {}): SatzErgebnis {
  const gezaehlt: number[] = []
  const verworfen: number[] = []
  const entscheide: boolean[] = []
  for (const u of umfaenge) {
    const b = bezug(variante, gezaehlt, kontext)
    if (b != null && u < SCHWELLE * b) {
      verworfen.push(u)
      entscheide.push(false)
    } else {
      gezaehlt.push(u)
      entscheide.push(true)
    }
  }
  return { gezaehlt, verworfen, entscheide }
}

/**
 * Fortschreibung einer gespeicherten Referenz nach Satzende: höchstens ±FORT_MAX
 * gegenüber dem bisherigen Wert. Verhindert schleichendes Nachziehen.
 */
export function fortschreiben(bisher: number, neuerWert: number): number {
  return klemme(neuerWert, bisher * (1 - FORT_MAX), bisher * (1 + FORT_MAX))
}
