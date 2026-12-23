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

/** Nach der Beschreibung der Deary-Liewald-Aufgabe (Volltext gegenlesen). */
export const REACTION_PROTOCOL: Record<ReactionMode, ReactionProtocol> = {
  simple: { practice: 8, trials: 20, choices: 1, isiMs: [1000, 3000] },
  choice: { practice: 8, trials: 40, choices: 4, isiMs: [1000, 3000] },
}

/** Produktfestlegung: schneller als 100 ms gilt als vorweggenommen (Fehlstart). */
export const ANTICIPATION_MS = 100
/** Produktfestlegung: ohne Tippen nach 2000 ms gilt der Durchgang als ausgelassen. */
export const TIMEOUT_MS = 2000
/** Produktfestlegung: Ausreißer liegen mehr als 3 robuste Streuungen (1,4826 · MAD) vom Median entfernt. */
export const OUTLIER_Z = 3
/**
 * Produktfestlegung: näher als 50 ms am Median ist nie ein Ausreißer. Bei sehr
 * gleichmäßigen Zeiten wäre die robuste Streuung sonst so klein, dass schon
 * ein bis zwei Bilder Versatz (bei 60 Hz je 16,7 ms) als Ausreißer fielen.
 */
export const OUTLIER_MIN_MS = 50
/** Produktfestlegung: ohne mindestens die Hälfte gültiger Durchgänge gibt es kein Ergebnis. */
export const MIN_VALID_SHARE = 0.5
/** Produktfestlegung: nach so vielen Fehlstarts in Folge bricht der Test ab. */
export const MAX_FALSE_STARTS = 10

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

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Wertet die gewerteten Durchgänge aus (Übungsdurchgänge gehören nicht hinein). */
export function summarizeTrials(trials: Trial[], planned: number): ReactionSummary {
  let falseStarts = 0
  let anticipations = 0
  let timeouts = 0
  let errors = 0
  const rts: number[] = []
  for (const t of trials) {
    if (t.falseStart) falseStarts++
    else if (t.rtMs == null || t.rtMs > TIMEOUT_MS) timeouts++
    else if (t.rtMs < ANTICIPATION_MS) anticipations++
    else if (!t.correct) errors++
    else rts.push(t.rtMs)
  }
  let kept = rts
  let outliers = 0
  if (rts.length >= 3) {
    const m = median(rts)
    const mad = median(rts.map((x) => Math.abs(x - m))) * 1.4826
    const limit = Math.max(OUTLIER_Z * mad, OUTLIER_MIN_MS)
    kept = rts.filter((x) => Math.abs(x - m) <= limit)
    outliers = rts.length - kept.length
  }
  const ok = kept.length >= Math.ceil(planned * MIN_VALID_SHARE)
  const med = kept.length ? Math.round(median(kept)) : null
  let sd: number | null = null
  if (kept.length >= 2) {
    const mean = kept.reduce((a, b) => a + b, 0) / kept.length
    sd = Math.round(Math.sqrt(kept.reduce((a, b) => a + (b - mean) ** 2, 0) / (kept.length - 1)))
  }
  return { planned, valid: kept.length, falseStarts, anticipations, timeouts, errors, outliers, medianMs: ok ? med : null, sdMs: ok ? sd : null, ok }
}

/** Kleiner, deterministischer Zufall (mulberry32) — Saat von außen. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface PlannedStimulus {
  isiMs: number
  /** Feld 0–3 (Einfachreaktion immer 0). */
  target: number
  practice: boolean
}

/** Reihenfolge der Reize: Abstände gleichverteilt, bei Wahlreaktion jedes Feld gleich oft (so weit teilbar). */
export function planStimuli(mode: ReactionMode, seed: number): PlannedStimulus[] {
  const p = REACTION_PROTOCOL[mode]
  const rnd = seededRandom(seed)
  const targets = (n: number): number[] => {
    if (p.choices === 1) return Array(n).fill(0)
    const xs = Array.from({ length: n }, (_, i) => i % p.choices)
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      ;[xs[i], xs[j]] = [xs[j], xs[i]]
    }
    return xs
  }
  const isi = () => Math.round(p.isiMs[0] + rnd() * (p.isiMs[1] - p.isiMs[0]))
  return [...targets(p.practice).map((target) => ({ isiMs: isi(), target, practice: true })), ...targets(p.trials).map((target) => ({ isiMs: isi(), target, practice: false }))]
}

/**
 * Bildwiederholrate aus gemessenen Bildabständen (ms), auf eine übliche Rate
 * gerundet (die nächstliegende), wenn sie innerhalb von 5 % liegt — sonst ganzzahlig. So trägt
 * dasselbe Gerät an zwei Tagen dieselbe Angabe.
 */
export function refreshHz(frameIntervalsMs: number[]): number | null {
  const xs = frameIntervalsMs.filter((x) => Number.isFinite(x) && x > 2 && x < 100)
  if (xs.length < 5) return null
  const hz = 1000 / median(xs)
  const common = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 240]
  const near = common.reduce((a, b) => (Math.abs(hz - b) / b < Math.abs(hz - a) / a ? b : a))
  return Math.abs(hz - near) / near <= 0.05 ? near : Math.round(hz)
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

/** Geräteangabe zum Mitspeichern (höchstens 80 Zeichen, Feld `context.equipment`). */
export function deviceLabel(d: DeviceInfo): string {
  const [a, b] = [...d.screen].map((x) => Math.round(x)).sort((x, y) => x - y)
  return [d.platform || '?', d.browser || '?', `${a}×${b}`, d.hz != null ? `${d.hz} Hz` : '? Hz', d.pointer || '?'].join(' · ').slice(0, 80)
}

/** Plattform und Browser aus der Kennung des Browsers (nur Kurzform, keine Versionsnummern). */
export function parseAgent(ua: string): { platform: string; browser: string } {
  const platform = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS' : /Mac OS X|Macintosh/i.test(ua) ? 'macOS' : /Windows/i.test(ua) ? 'Windows' : /CrOS/i.test(ua) ? 'ChromeOS' : /Linux/i.test(ua) ? 'Linux' : 'Web'
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Chrome|CriOS|Chromium/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Browser'
  return { platform, browser }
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
