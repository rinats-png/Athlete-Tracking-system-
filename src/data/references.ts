import type { ScoringDirection, Sex } from '@/types/domain'
import { quarterOf, shownOf, type GroupCenter, type Quarter, type ShownReference } from '../domain/groupSize.ts'
import { type ReferenceBand, type ReferenceEntry, type WithheldReference } from './referenceModel.ts'
import { BASIS_REFERENCES, BASIS_WITHHELD } from './referencesBase.ts'
import { EXTENDED_WITHHELD } from './referencesExtended.ts'
import { WITHDRAWN_WITHHELD } from './referencesWithdrawn.ts'

// Endung `.ts`, weil `scripts/checkReferenceBase.mjs` den Bestand direkt mit Node lädt.

/**
 * Referenzwerte aus publizierten Quellen.
 *
 * WAS SICH GEGENÜBER `norms.ts` ÄNDERT
 *
 * Die alte Belegung war eine einzige, namenlose «Population» mit
 * Perzentilstützstellen, die niemand belegt hatte. Die Quellen, die jetzt
 * vorliegen, sehen anders aus: fast alle liefern Mittelwert und
 * Standardabweichung einer klar benannten Gruppe — «Elite-MMA-Kämpfer,
 * n=?», «nicht-athletische Kontrollen», «Nationalkader Fechten». Damit ein
 * Vergleich etwas aussagt, muss die Gruppe mitgeliefert werden.
 *
 * Deshalb trägt jeder Eintrag hier:
 *   — die KOHORTE (Bevölkerung oder Athleten) und ihre Bezeichnung,
 *   — die METHODE, mit der aus dem Wert eine Einordnung wird,
 *   — die QUELLE mit Stichprobengrösse,
 *   — die DATENQUALITÄT A–D aus der Quellübersicht.
 *
 * SECHS METHODEN, WEIL DIE QUELLEN SECHS FORMEN HABEN
 *
 *   `mean_sd`      Mittelwert und Streuung. Daraus wird ein Perzentil über die
 *                  Normalverteilung gerechnet — eine ANNAHME, die in der
 *                  Oberfläche als solche steht. Zusätzlich wird der Abstand in
 *                  Standardabweichungen gezeigt, der ohne diese Annahme gilt.
 *   `percentiles`  Echte Stützstellen. Wird linear interpoliert, an den
 *                  Rändern geklemmt statt extrapoliert.
 *   `bands`        Publizierte Klassifikation (etwa der SJFT: «excellent» bis
 *                  «very poor»). Kein Perzentil — die Quelle gibt keines her.
 *   `anchor`       Ein einzelner belegter Bezugswert, etwa der Altersgipfel der
 *                  Griffkraft. Zeigt den Abstand dazu, mehr nicht.
 *   `mean`         Mittelwert (und Streuung) einer benannten Gruppe, bei der
 *                  ein gerechnetes Perzentil nicht zulässig ist. Gezeigt wird
 *                  der Abstand zum Mittel in Prozent, KEINE Stufe.
 *   `median`       Der publizierte Median einer benannten Gruppe, ohne
 *                  Streuung. Daraus folgt genau eine Aussage: darüber oder
 *                  darunter, und um wie viel Prozent. KEINE Stufe — für
 *                  «Sehr gut» bräuchte es eine Verteilung, und die gibt die
 *                  Quelle nicht her. Das ist die häufigste Form, in der
 *                  grosse Register ihre Werte berichten.
 *
 * ATHLETENKOHORTEN SIND SPORTARTGEBUNDEN. Ein Wert aus einer
 * Elite-MMA-Stichprobe gilt für MMA und nicht für Rudern. Deshalb schränkt
 * `disciplineIds` ein, wo der Eintrag überhaupt angeboten wird.
 *
 * WAS HIER NICHT STEHT: alles, was die Quelle nur qualitativ sagt
 * («National > Liga signifikant», «Medaillisten besser»). Daraus lässt sich
 * kein Referenzwert bilden, und ein geschätzter wäre schlimmer als keiner.
 * Die betroffenen Zeilen stehen in `referenceGaps.ts` mit Grund.
 */

export type {
  ReferenceCohort,
  ReferenceMethod,
  ReferenceQuality,
  ReferenceSource,
  ReferenceBand,
  ReferenceEntry,
  WithheldReference,
} from './referenceModel'

/**
 * Grundbestand. Nach der Quellenprüfung vom 22.12.2026 steht hier nur noch,
 * was sie nicht beanstandet hat; alles übrige ist zurückgezogen und mit Grund
 * in `referencesWithdrawn.ts` geführt. Griffkraft und SJFT kommen aus der
 * Referenzbasis (`referencesBase.ts`).
 */
const BASE_REFERENCES: ReferenceEntry[] = []

/**
 * Alle Referenzwerte: der Grundbestand und die zweitgelesene Referenzbasis.
 * Eine Liste, weil die Auswertung nicht wissen muss, aus welcher Datei ein
 * Eintrag stammt — die Quelle steht am Eintrag. Die Reihenfolge trägt keine
 * Bedeutung: die Auswahl (`domain/referenceSelection.ts`) ordnet selbst.
 */
export const REFERENCES: ReferenceEntry[] = [...BASE_REFERENCES, ...BASIS_REFERENCES]

/**
 * Normen ohne Fremdvergleich (Protokoll weicht ab, Lizenz offen, zurückgezogen).
 * Ohne Werte — die Auswahl nennt damit den Grund statt «keine Referenz».
 */
export const WITHHELD_REFERENCES: WithheldReference[] = [...BASIS_WITHHELD, ...EXTENDED_WITHHELD, ...WITHDRAWN_WITHHELD]

// Protokoll vor Lizenz: ein Protokollunterschied bleibt, auch wenn die Lizenz geklärt wird.
const GRUND_RANG: Record<WithheldReference['reason'], number> = { protocol: 0, license: 1, age: 2, sample: 3, data_doubt: 4, review: 5 }

/** Passt eine gesperrte Norm auf diese Messung? Dieselben Regeln wie bei den Werten. */
export function withheldFor(
  testSlug: string,
  metricKey: string,
  sex: Sex | null,
  age: number | null,
  disciplineId: string | null,
): WithheldReference | null {
  const passend = WITHHELD_REFERENCES.filter(
    (w) =>
      w.testSlug === testSlug &&
      w.metricKeys.includes(metricKey) &&
      (w.sex === 'all' || w.sex === sex) &&
      age != null &&
      age >= w.ageMin &&
      age <= w.ageMax &&
      (!w.disciplineIds || (disciplineId != null && w.disciplineIds.includes(disciplineId))),
  )
  return passend.sort((a, b) => GRUND_RANG[a.reason] - GRUND_RANG[b.reason] || (a.basisId < b.basisId ? -1 : 1))[0] ?? null
}

// --- Auswertung --------------------------------------------------------------

/** Normalverteilung, kumulativ. Abramowitz & Stegun 7.1.26. */
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2)
  const p =
    d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return z >= 0 ? 1 - p : p
}

export interface ReferenceComparison {
  entry: ReferenceEntry
  /** 0–100, nur bei `mean_sd` und `percentiles`. Nie bei Einträgen nur zur Orientierung. */
  percentile: number | null
  /**
   * Nur bei `orientationOnly`: das Perzentil der Quelle, das keine Stufe und
   * kein Profil trägt. Steht getrennt, damit kein Verbraucher es versehentlich
   * als Einordnung liest.
   */
  orientationPercentile?: number | null
  /**
   * Abstand zum Mittelwert in Standardabweichungen, VORZEICHENRICHTIG ZUR
   * LEISTUNG: positiv heisst besser als der Gruppenmittelwert, auch bei
   * Tests, bei denen ein kleinerer Wert besser ist.
   */
  sdFromMean: number | null
  /** Nur bei `bands`. */
  band: ReferenceBand | null
  /** Nur bei `anchor`: Anteil am Bezugswert in Prozent. */
  percentOfAnchor: number | null
  /**
   * Nur bei `median`: Abstand zum Median in Prozent, vorzeichenrichtig zur
   * Leistung. Positiv heisst besser als die Hälfte der Gruppe, auch bei
   * Tests, bei denen ein kleinerer Wert besser ist.
   */
  percentFromMedian: number | null
  /** Nur bei `mean`: Abstand zum Gruppenmittel in Prozent, vorzeichenrichtig zur Leistung. */
  percentFromMean?: number | null
  /**
   * Nur bei `percentiles`, wenn sich kein Perzentil angeben lässt: der Wert
   * liegt ausserhalb der belegten Reihe (`to: null` = über dem höchsten,
   * `from: null` = unter dem tiefsten Perzentil) oder zwischen den Nachbarn
   * einer gesperrten Stützstelle. Trägt keine Stufe.
   */
  percentileRange?: { from: number | null; to: number | null } | null
  /** Was die Grösse der Gruppe zu zeigen erlaubt; `null`: nichts, dann sind auch alle übrigen Angaben leer. */
  shown: ShownReference | null
  /** Nur unter 50 Personen: der Mittelpunkt der Gruppe allein, ohne Abstand und ohne Rang. */
  smallSample?: GroupCenter | null
  /** Unter 120 Personen: der Wert liegt im 95-%-Intervall des Medians. Dann steht kein Abstand da. */
  nearCenter?: boolean
  /** Nur bei `fieldRanking` ab 120 Personen: Viertel innerhalb des Wettkampffelds. */
  quarter?: Quarter | null
}

function matches(
  entry: ReferenceEntry,
  testSlug: string,
  metricKey: string,
  sex: Sex | null,
  age: number | null,
  disciplineId: string | null,
): boolean {
  if (entry.metricKey !== metricKey) return false
  if (entry.testSlug !== '*' && entry.testSlug !== testSlug) return false
  // Niveau, Position oder Messmethode kennt diese Suche nicht — dann kein Treffer.
  if (entry.requires) return false
  if (entry.sex !== 'all' && entry.sex !== sex) return false
  // Ohne Alter nur Referenzen ohne Altersgrenze — nie ein Ersatzwert.
  if (age == null) {
    if (entry.ageMin > 0 || entry.ageMax < 120) return false
  } else if (age < entry.ageMin || age > entry.ageMax) return false
  if (entry.disciplineIds && (disciplineId == null || !entry.disciplineIds.includes(disciplineId))) {
    return false
  }
  return true
}

/**
 * Alle passenden Vergleiche zu einem Messwert.
 *
 * Gibt bewusst eine Liste zurück: Bevölkerung und Athletenkohorte sind zwei
 * Antworten auf zwei verschiedene Fragen («Wo stehe ich im Alltag?» und «Wie
 * weit ist es bis zum Wettkampfniveau?»). Die Oberfläche zeigt beide.
 */
export function compareToReferences(
  testSlug: string,
  metricKey: string,
  value: number | null,
  passedDirection: ScoringDirection,
  sex: Sex | null,
  age: number | null,
  disciplineId: string | null,
): ReferenceComparison[] {
  if (value == null || !Number.isFinite(value)) return []

  return REFERENCES.filter((entry) => matches(entry, testSlug, metricKey, sex, age, disciplineId)).map((entry) =>
    compareToEntry(entry, value, passedDirection),
  )
}

/**
 * Der Vergleich eines Messwerts mit genau einer Referenz — ob sie zur Person
 * passt, ist schon entschieden. Was dabei herauskommt, begrenzt die Grösse der
 * Gruppe (`domain/groupSize.ts`); alle Anzeigen lesen nur dieses Ergebnis.
 */
export function compareToEntry(entry: ReferenceEntry, measured: number, passedDirection: ScoringDirection): ReferenceComparison {
  const value = entry.valueFloor ? Math.floor(Number((measured / entry.valueFloor).toFixed(9))) * entry.valueFloor : measured
  // Die Richtung der Quelle gilt vor der übergebenen; sie stimmen überein
  // (Prüffall), aber der Eintrag weiss es genauer.
  const lower = (entry.direction ?? passedDirection) === 'lower_is_better'
  const shown = shownOf(entry)
  const result: ReferenceComparison = {
    entry, shown, percentile: null, percentileRange: null, sdFromMean: null, band: null, percentOfAnchor: null, percentFromMedian: null, percentFromMean: null,
  }
  if (!shown) return result
  const ci = shown.tier === 'orientation' || shown.tier === 'median' ? entry.medianCi : undefined
  if (ci) result.nearCenter = value >= ci[0] && value <= ci[1]
  if (shown.tier === 'orientation') return { ...result, smallSample: shown.center }

  let percentile: number | null = null
  if (entry.method === 'mean_sd' && entry.mean != null && entry.sd) {
    // Steht nicht im Bestand (Bauprüfung): aus Mittel und Streuung wird kein Perzentil gerechnet.
    // Vorzeichen zur Leistung drehen: bei «kleiner ist besser» liegt ein
    // Wert UNTER dem Mittel über dem Mittel im Sinne der Leistung.
    const raw = (value - entry.mean) / entry.sd
    result.sdFromMean = lower ? -raw : raw
    // Modellperzentil (Normalverteilung angenommen): nie P0 oder P100.
    percentile = Math.min(99, Math.max(1, normalCdf(result.sdFromMean) * 100))
  } else if (shown.percentiles.length) {
    const place = placeInPercentiles(shown.percentiles, value, entry.withheldAnchors)
    if (shown.tier === 'quartiles') {
      // Quartile sagen, in welchem Viertel der Wert liegt, nicht wo darin.
      const quarter = place.percentile == null ? null : quarterOf(place.percentile)
      result.percentileRange = quarter == null ? place.range : { from: quarter === 1 ? null : (quarter - 1) * 25, to: quarter === 4 ? null : quarter * 25 }
    } else {
      percentile = place.percentile
      result.percentileRange = place.range
    }
    if (entry.fieldRanking) {
      // Unter dem tiefsten und über dem höchsten Perzentil liegt das äusserste Viertel.
      const range = result.percentileRange
      result.quarter = percentile != null ? quarterOf(percentile) : range?.from != null ? quarterOf(range.from) : range?.to != null ? 1 : null
    }
  } else if (shown.bands.length) {
    const v = roundTo(value, entry.bandRounding)
    result.band = shown.bands.find((b) => b.upTo == null || v <= b.upTo) ?? null
  } else if (entry.method === 'anchor' && entry.anchor) {
    result.percentOfAnchor = (value / entry.anchor) * 100
  } else if (shown.center?.value && !result.nearCenter) {
    const raw = ((value - shown.center.value) / shown.center.value) * 100
    result[shown.center.kind === 'median' ? 'percentFromMedian' : 'percentFromMean'] = lower ? -raw : raw
  }

  // Nur zur Orientierung: das Perzentil wandert in ein eigenes Feld.
  // Stufe, Profil und Bericht lesen `percentile` und `band` — dort steht nichts.
  if (entry.orientationOnly) return { ...result, percentile: null, orientationPercentile: percentile, sdFromMean: null, band: null }
  return { ...result, percentile }
}

/**
 * Auf das Raster der Quelle runden, über ganze Rasterschritte, damit 15,925
 * bei 0,01 sicher 15,93 wird (und nicht 15,92 durch Gleitkommareste).
 */
export function roundTo(value: number, step: number | undefined): number {
  if (!step) return value
  const decimals = Math.max(0, Math.ceil(-Math.log10(step) - 1e-9))
  const steps = Math.round(Number((value / step).toFixed(9)))
  return Number((steps * step).toFixed(decimals))
}

/**
 * Platz eines Werts in der Perzentilreihe: lineare Interpolation zwischen
 * Stützstellen, die in der Quelle benachbart sind.
 *
 * Nur im belegten Bereich: unterhalb der ersten und oberhalb der letzten
 * Stützstelle sagt die Quelle nichts, dort gibt es kein Perzentil. Klemmen
 * hiesse, einen Randwert als gemessene Einordnung auszugeben. Dasselbe gilt
 * über eine gesperrte Stützstelle hinweg. In beiden Fällen steht statt des
 * Perzentils der Bereich da, der belegt ist («über P90»).
 */
function placeInPercentiles(
  shown: ShownReference['percentiles'], value: number, withheld: number[] | undefined,
): { percentile: number | null; range: ReferenceComparison['percentileRange'] } {
  const anchors = shown.map(({ p, value: v }) => ({ value: v, percentile: p }))
  const sorted = [...anchors].sort((a, b) => a.value - b.value)
  const lower = [...sorted].reverse().find((a) => a.value <= value)
  const upper = sorted.find((a) => a.value >= value)
  if (!lower || !upper) {
    const edge = (lower ?? upper)?.percentile
    if (edge == null) return { percentile: null, range: null }
    // Welche Seite das ist, sagen die Perzentile selbst — auch bei «kleiner ist besser».
    const top = edge === Math.max(...anchors.map((a) => a.percentile))
    return { percentile: null, range: top ? { from: edge, to: null } : { from: null, to: edge } }
  }
  if (upper.value === lower.value) return { percentile: Math.max(lower.percentile, upper.percentile), range: null }
  const from = Math.min(lower.percentile, upper.percentile)
  const to = Math.max(lower.percentile, upper.percentile)
  if (withheld?.some((p) => p > from && p < to)) return { percentile: null, range: { from, to } }
  const share = (value - lower.value) / (upper.value - lower.value)
  return { percentile: lower.percentile + share * (upper.percentile - lower.percentile), range: null }
}
