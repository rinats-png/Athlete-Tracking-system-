/**
 * Reaktionszeit am Bildschirm: Einfach- und Wahlreaktion (Tippen).
 *
 * VERFAHREN: angelehnt an die Deary-Liewald-Aufgabe (Deary, Liewald & Nissan
 * 2011, Behavior Research Methods 43(1):258–268, doi:10.3758/s13428-010-0024-1):
 * Einfachreaktion auf ein Zeichen in einem Feld, Wahlreaktion auf eines von
 * vier Feldern, zufälliger Abstand zwischen den Reizen, Übungsdurchgänge vor
 * der Wertung. Die Studie prüft die Aufgabe am Computer mit Tastatur, nicht
 * am Telefon mit Touch. Die Zahlen hier (Durchgänge, Abstand) folgen der
 * Beschreibung der Aufgabe; sie sind vor einer fachlichen Freigabe im
 * Volltext gegenzulesen. Alles Übrige — Fehlstartgrenze, Zeitgrenze,
 * Ausreißerregel, Mindestzahl gültiger Durchgänge — sind
 * PRODUKTFESTLEGUNGEN dieser App und als solche gekennzeichnet.
 *
 * WAS NICHT PASSIERT: keine Einordnung gegen Normen oder andere Menschen
 * (Regel 6). Millisekunden am Bildschirm hängen am Gerät — Bildwiederholrate,
 * Touch-Abtastung, Browser —; dieselbe Person misst auf zwei Telefonen
 * verschiedene Zeiten. Verglichen wird darum nur mit eigenen Messungen auf
 * demselben Gerät (`sameDevice`), und «schneller/langsamer» sagt nur
 * `change.ts` gegen den eigenen Messfehler (Regel 7).
 *
 * Rein: keine Uhr, kein Zufall ohne Saat, kein DOM. Die Zeitstempel liefert
 * die Oberfläche (performance.now, Pointer-Ereignisse).
 */

export type ReactionMode = 'simple' | 'choice'

export interface ReactionProtocol {
  practice: number
  trials: number
  choices: 1 | 4
  /** Abstand bis zum Reiz, gleichverteilt (ms). */
  isiMs: [number, number]
}

export interface Trial {
  /** Zeit vom Erscheinen des Reizes bis zum Tippen (ms); `null` = nicht getippt. */
  rtMs: number | null
  /** Vor dem Reiz getippt. */
  falseStart: boolean
  /** Bei Wahlreaktion: richtiges Feld? Bei Einfachreaktion immer `true`. */
  correct: boolean
}

export interface ReactionSummary {
  planned: number
  valid: number
  falseStarts: number
  anticipations: number
  timeouts: number
  errors: number
  outliers: number
  medianMs: number | null
  sdMs: number | null
  /** Genug gültige Durchgänge für ein Ergebnis. */
  ok: boolean
}

export interface PlannedStimulus {
  isiMs: number
  /** Feld 0–3 (Einfachreaktion immer 0). */
  target: number
  practice: boolean
}

export interface DeviceInfo {
  /** Betriebssystem/Plattform in Kurzform (z. B. «Android», «iOS», «Windows»). */
  platform: string
  /** Browser in Kurzform (die Touch-Verarbeitung unterscheidet sich je Browser). */
  browser: string
  /** Bildschirmgröße in CSS-Pixeln (Reihenfolge egal). */
  screen: [number, number]
  hz: number | null
  pointer: string
}

const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

/** Dasselbe Gerät? Nur dann sind zwei Reaktionszeiten vergleichbar. Leere Angaben sind nie gleich. */
export function sameDevice(a: string | null | undefined, b: string | null | undefined): boolean {
  return norm(a) !== '' && norm(a) === norm(b)
}

/** Früher gemeldete Rate bei Bildschirmen, die in Wahrheit 50 oder 75 Hz haben (M-C78). */
const RENAMED_HZ: Record<number, number> = { 50: 48, 75: 72 }

/**
 * Beginnt die Reihe neu, nur weil die Bildrate jetzt richtig benannt ist? Ja, wenn eine
 * andere Messung bis auf 48 statt 50 (72 statt 75) Hz dieselbe Geräteangabe trägt.
 * Umgedeutet wird nichts: 48 und 72 Hz gibt es auch wirklich.
 */
export function rateRenamed(device: string | null | undefined, others: readonly (string | null | undefined)[]): { now: number; before: number } | null {
  const now = Number(/ · (\d+) Hz · /.exec(device ?? '')?.[1])
  const before = RENAMED_HZ[now]
  if (!before) return null
  const old = device!.replace(` · ${now} Hz · `, ` · ${before} Hz · `)
  return others.some((o) => sameDevice(o, old)) ? { now, before } : null
}

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `reactionSeries.ts`.
export { REACTION_PROTOCOL, ANTICIPATION_MS, TIMEOUT_MS, OUTLIER_Z, OUTLIER_MIN_MS, MIN_VALID_SHARE, MAX_FALSE_STARTS, summarizeTrials, seededRandom, planStimuli, refreshHz, deviceLabel, parseAgent } from './reactionSeries'
