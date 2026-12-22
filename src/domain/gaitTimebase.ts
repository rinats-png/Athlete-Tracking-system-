/**
 * Zeitbasis eines Videos für die Laufanalyse (R12.10, docs/r12/laufanalyse.md).
 *
 * WARUM EIN EIGENER SCHRITT: Jede Zeit der Laufanalyse (Schrittfrequenz,
 * Kontakt- und Flugzeit, Schrittzeiten, Winkelkurven über den Schrittzyklus)
 * hängt an den Bildzeitpunkten. Ein Video vom Telefon hat keine feste
 * Bildrate: bei wenig Licht wird sie gesenkt (variable Bildrate), beim Lesen
 * gehen Bilder verloren, in manchen Bildern wird keine Person erkannt, und
 * eine Zeitlupe läuft in der Datei langsamer als in Wirklichkeit. Diese Datei
 * macht daraus eine Echtzeit-Zeitbasis und sagt, wie gut sie ist.
 *
 * WAS HIER GERECHNET WIRD
 *   - doppelte Zeitstempel entfernt (dasselbe Bild zweimal gemeldet)
 *   - Zeitlupe: Medienzeit → Echtzeit mit dem Faktor Aufnahmerate/Dateirate,
 *     wenn die Aufnahmerate bekannt ist (Datei-Metadaten oder Angabe des
 *     Nutzers). Ohne diese Angabe wird nichts umgerechnet, nur vermutet
 *     (`slowMotionSuspect`).
 *   - Bildrate: aus dem Bildabstand (nominal, `baseStep`) und wirksam (gelesene
 *     Bilder je Sekunde Echtzeit)
 *   - Lücken (Abstand > 1,5 Bildabstände) und die darin fehlenden Bilder; mit der
 *     Bildzahl laut Datei, falls bekannt, der größere der beiden Werte
 *   - Gleichmäßigkeit: Variationskoeffizient der Abstände ohne Lücken
 *
 * FESTLEGUNGEN DIESER APP (technisch, nicht sportwissenschaftlich):
 *   - Lücke ab 1,5 Bildabständen: ein fehlendes Bild verdoppelt den Abstand;
 *     die Mitte zwischen 1 und 2 trennt beides.
 *   - Raster statt Median, wenn die Hälfte der Bilder oder mehr fehlt
 *     (`baseStep`): der mittlere der sortierten Abstände umfasst dann schon
 *     mehrere Bilder, und der Median hielte Lücken für den Bildabstand.
 *   - «variable Bildrate» ab 5 % Variationskoeffizient der Abstände — nur eine
 *     Beschreibung; das Fehlerband rechnet ohnehin mit der gemessenen Schwankung.
 *   - Zeitlupe erst ab einem Faktor 1,2: darunter ist es eine Rundung der
 *     Bildrate, keine Zeitlupe.
 *
 * Rein: kein React, kein Netz, kein Speicher, kein DOM.
 */
import { median, std } from './gaitSignals'

/** Abstand, ab dem zwischen zwei Bildern eines fehlt (Vielfaches des Bildabstands). */
export const GAP_FACTOR = 1.5
/** Raster: Anteil der Abstände, die ein Vielfaches des kleinsten sein müssen, und die Toleranz (Anteil eines Bildabstands). */
const GRID_SHARE = 0.9
const GRID_TOLERANCE = 0.2
/** Bildausfall wechselt ständig zwischen kurzen und langen Abständen (bei der Hälfte: 2 von 3 Nachbarn), eine wechselnde Bildrate nur zwischen Abschnitten. */
const GRID_SWITCH_SHARE = 0.5
/** Fehlen laut Bildzahl der Datei höchstens so viele Bilder (Anteil der gelesenen), gibt es kein Raster. */
const COMPLETE_TOLERANCE = 0.1
/** Ab diesem Variationskoeffizienten der Abstände heißt die Bildrate «variabel». */
export const VARIABLE_JITTER = 0.05
/** Ab diesem Verhältnis Aufnahmerate/Dateirate gilt ein Video als Zeitlupe. */
export const SLOW_MIN_FACTOR = 1.2

export interface TimebaseInput {
  /** Zeitpunkte der gelesenen Bilder in Sekunden (Medienzeit der Datei), aufsteigend. */
  t: ArrayLike<number>
  /** 'frame' = Zeitstempel der Bilder, 'seek' = Suchschritte (geschätzt). */
  timing: 'frame' | 'seek'
  /** Beim Abspielen übersprungene Bilder (`presentedFrames`), falls bekannt. */
  droppedWhileReading?: number
  /** Bilder ohne erkannte Person (gelesen, aber ohne Punkte), falls bekannt. */
  withoutPerson?: number
  /** Bildrate laut Datei (Container), falls bekannt. */
  containerFps?: number | null
  /** Bilder laut Datei im gelesenen Abschnitt, falls bekannt. */
  containerFrames?: number | null
  /** Aufnahmerate laut Datei-Metadaten (Android: `com.android.capture.fps`). */
  captureFpsMeta?: number | null
  /** Aufnahmerate laut Nutzer (Zeitlupe); hat Vorrang vor den Metadaten. */
  captureFpsUser?: number | null
}

export interface Timebase {
  /** Zeitpunkte in Echtzeit (s), Zeitlupe herausgerechnet, doppelte entfernt. */
  t: Float64Array
  /** Index je behaltenem Zeitpunkt in der Eingabe (für die Punkte). */
  kept: number[]
  timing: 'frame' | 'seek'
  /** Medienzeit → Echtzeit: geteilt durch diesen Faktor (1 = keine Zeitlupe). */
  slowFactor: number
  slowSource: 'none' | 'metadata' | 'user'
  /** Aufnahmerate, wenn eine Zeitlupe herausgerechnet wurde. */
  captureFps: number | null
  /** Bildrate der Datei aus dem Bildabstand in Medienzeit (`baseStep`). */
  fileFps: number
  /** Bildrate in Echtzeit aus dem Bildabstand. */
  nominalFps: number
  /** Wirksame Bildrate in Echtzeit: gelesene Bilder je Sekunde, Lücken eingerechnet. */
  effectiveFps: number
  /** Bildabstand in Echtzeit (`baseStep`), s. */
  frameIntervalS: number
  /** Größter Abstand zweier gelesener Bilder in Echtzeit, s. */
  maxIntervalS: number
  /** Variationskoeffizient der Abstände ohne Lücken. */
  jitter: number
  variable: boolean
  /** Anzahl Lücken und die darin fehlenden Bilder. */
  gaps: number
  missingFrames: number
  /** fehlende / erwartete Bilder (0..1). */
  missingShare: number
  droppedWhileReading: number
  withoutPerson: number
  duplicates: number
  /** Dauer in Echtzeit, s. */
  durationS: number
}

/**
 * Bildabstand der Datei: der Median der Abstände. Fehlt die Hälfte der Bilder
 * oder mehr, ist der Median selbst schon eine Lücke. Dann zählt der kleinste
 * Abstand, aber nur, wenn fast alle anderen Vielfache davon sind, kurze und
 * lange Abstände sich ständig abwechseln und die Bildzahl der Datei nicht
 * Vollständigkeit belegt. Sonst (schwankende oder abschnittsweise wechselnde
 * Bildrate, etwa 30/60) bleibt es beim Median.
 */
function baseStep(steps: number[], containerFrames: number | null | undefined): number {
  const med = median(steps)
  if (containerFrames != null && containerFrames > 0 && containerFrames <= (1 + COMPLETE_TOLERANCE) * (steps.length + 1)) return med
  const low = [...steps].sort((a, b) => a - b)[Math.floor(0.1 * (steps.length - 1))]
  // Mittel statt Median: auf 1 ms gerundete Zeitstempel träfen sonst das Raster nicht
  const short = steps.filter((d) => d <= GAP_FACTOR * low)
  const base = short.reduce((a, b) => a + b, 0) / short.length
  // Lücke nach derselben Grenze wie unten: sonst ist der Median der Bildabstand
  if (!(base > 0) || med <= GAP_FACTOR * base) return med
  const frames = steps.map((d) => Math.round(d / base))
  const onGrid = steps.filter((d, k) => Math.abs(d / base - frames[k]) <= GRID_TOLERANCE).length
  const switches = frames.filter((f, k) => k > 0 && f !== frames[k - 1]).length
  return onGrid >= GRID_SHARE * steps.length && switches >= GRID_SWITCH_SHARE * (steps.length - 1) ? base : med
}

/**
 * Zeitbasis aus den gelesenen Bildzeitpunkten. Gibt `null` zurück, wenn
 * weniger als zwei verschiedene Zeitpunkte vorliegen.
 */
export function gaitTimebase(input: TimebaseInput): Timebase | null {
  const raw = Array.from(input.t)
  const kept: number[] = []
  let last = -Infinity
  let duplicates = 0
  for (let i = 0; i < raw.length; i++) {
    const x = raw[i]
    if (!Number.isFinite(x)) continue
    // streng steigend: gleiche oder rückläufige Zeitstempel sind dasselbe Bild
    if (x <= last) {
      duplicates++
      continue
    }
    kept.push(i)
    last = x
  }
  if (kept.length < 2) return null
  const tm = kept.map((i) => raw[i])
  const steps = tm.slice(1).map((x, k) => x - tm[k])
  const medFile = baseStep(steps, input.containerFrames)
  if (!(medFile > 0)) return null
  const fileFps = 1 / medFile

  // Zeitlupe nur mit bekannter Aufnahmerate umrechnen; der Nutzer hat Vorrang.
  let slowFactor = 1
  let slowSource: Timebase['slowSource'] = 'none'
  const pick = (fps: number | null | undefined, src: Timebase['slowSource']) => {
    if (slowSource !== 'none' || fps == null || !(fps > 0)) return
    const k = fps / fileFps
    if (k >= SLOW_MIN_FACTOR) {
      slowFactor = k
      slowSource = src
    }
  }
  pick(input.captureFpsUser, 'user')
  pick(input.captureFpsMeta, 'metadata')

  const t = Float64Array.from(tm, (x) => x / slowFactor)
  const dt = steps.map((d) => d / slowFactor)
  const med = medFile / slowFactor
  const regular = dt.filter((d) => d <= GAP_FACTOR * med)
  let gaps = 0
  let missingTs = 0
  for (const d of dt) {
    if (d > GAP_FACTOR * med) {
      gaps++
      missingTs += Math.max(1, Math.round(d / med) - 1)
    }
  }
  const n = t.length
  const durationS = t[n - 1] - t[0]
  // Bildzahl laut Datei: was dort steht und nicht gelesen wurde, fehlt auch
  const missingContainer = input.containerFrames != null && input.containerFrames > n ? input.containerFrames - n : 0
  const missingFrames = Math.max(missingTs, missingContainer)
  const mean = regular.length ? regular.reduce((a, b) => a + b, 0) / regular.length : med
  const jitter = regular.length >= 3 ? std(regular, 1) / mean : 0
  return {
    t,
    kept,
    timing: input.timing,
    slowFactor,
    slowSource,
    captureFps: slowSource === 'none' ? null : fileFps * slowFactor,
    fileFps,
    nominalFps: 1 / med,
    effectiveFps: durationS > 0 ? (n - 1) / durationS : 1 / med,
    frameIntervalS: med,
    maxIntervalS: Math.max(...dt),
    jitter: Number.isFinite(jitter) ? jitter : 0,
    variable: Number.isFinite(jitter) && jitter > VARIABLE_JITTER,
    gaps,
    missingFrames,
    missingShare: missingFrames / (n + missingFrames),
    droppedWhileReading: input.droppedWhileReading ?? 0,
    withoutPerson: input.withoutPerson ?? 0,
    duplicates,
    durationS,
  }
}

/**
 * Untergrenze der Unsicherheit einer Dauer aus zwei Bildereignissen
 * (Kontaktzeit, Flugzeit), s: ein Bildintervall in Echtzeit. Der
 * Knickpunkt-Fit legt Ereignisse zwischen die Bilder, aber was zwischen zwei
 * Bildern geschah, hat keine Kamera gesehen — kleiner wird eine solche Dauer
 * hier nie ausgewiesen (Auftrag R12.10).
 */
export const durationFloorS = (tb: Pick<Timebase, 'frameIntervalS'>): number => tb.frameIntervalS

/** Abstände der Zeitbasis in Echtzeit (s). */
export function intervalsOf(tb: Pick<Timebase, 't'>): Float64Array {
  const out = new Float64Array(Math.max(0, tb.t.length - 1))
  for (let i = 1; i < tb.t.length; i++) out[i - 1] = tb.t[i] - tb.t[i - 1]
  return out
}

/**
 * Zeitlupe vermutet? Die Messkette sucht die Schrittbewegung zwischen 0,5 und
 * 6 Hz (Grenzen von `mainFrequency`, technisch). Liegt die stärkste
 * periodische Beinbewegung darunter und ergäbe sie mit einem üblichen
 * Zeitlupenfaktor (Aufnahme 120 oder 240 Bilder/s) einen Wert im Suchbereich,
 * wird gefragt — umgerechnet wird nur mit Angabe des Nutzers.
 */
export function slowMotionSuspect(legFrequencyHz: number, fileFps: number): { suspect: boolean; candidates: number[] } {
  if (!Number.isFinite(legFrequencyHz) || legFrequencyHz <= 0 || legFrequencyHz >= 0.5) return { suspect: false, candidates: [] }
  const candidates = [120, 240].filter((fps) => fps / fileFps >= SLOW_MIN_FACTOR && legFrequencyHz * (fps / fileFps) >= 0.5 && legFrequencyHz * (fps / fileFps) <= 6)
  return { suspect: candidates.length > 0, candidates }
}
