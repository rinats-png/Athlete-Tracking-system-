import { observePoseTiming } from '@/lib/pose'
import type { EnergyProbe } from '@/domain/deviceProtocol'

/**
 * Akku und Wärme im Prüfmodus (R12.16 Teil 2 für R12.17): was der Browser
 * über Akku und Rechenlast verrät, mitgeschrieben über einen Durchgang oder
 * eine freie Messung (z. B. fünf Videoanalysen hintereinander).
 *
 * - Akku: Stand und Laden zu Beginn und am Ende (`navigator.getBattery`,
 *   Chromium; Safari und Firefox bieten es nicht an).
 * - CPU-Druck: Verlauf der Zustände nominal/fair/serious/critical
 *   (Compute Pressure API, `PressureObserver`) — der Browser leitet ihn aus
 *   Auslastung und Wärme ab; eine Temperatur gibt es im Web nicht.
 * - Bildrate über die Zeit: Erkennungen je Fenster (`binS`) und ihre mittlere
 *   Dauer, aus dem Messpunkt der Erkennung (`observePoseTiming`). Drosselt
 *   das Gerät, fällt die Rate und die Dauer steigt.
 *
 * NIE GESCHÄTZT: Fehlt eine Schnittstelle oder verweigert sie, steht dort
 * «nicht verfügbar» (`status: 'unavailable'`), im Export ebenso.
 *
 * AKKU-VORGABE (R12.19e): Kennt der Browser keinen Akku (Rechner am Netz,
 * Headless-Chromium), meldet `getBattery` laut Spezifikation die Vorgabe
 * «voll, lädt, Ladezeit 0, Entladezeit unendlich» (in Chromium 158 headless
 * gemessen: 1 · true · 0 · Infinity). Das ist kein Messwert. Sieht der Akku
 * zu Beginn UND am Ende genau so aus, gilt er als «nicht verfügbar» — ein
 * echtes volles Telefon am Ladegerät sähe gleich aus, taugt für eine
 * Entlademessung aber ohnehin nicht (`isBatteryDefault`).
 *
 * DATENSCHUTZ: nur auf diesem Gerät, nur im Prüfmodus (eigener Schlüssel,
 * kein Abgleich). Kein Bild, keine Körperpunkte — nur Zahlen der Technik.
 */

export type PressureStateName = 'nominal' | 'fair' | 'serious' | 'critical'

export interface BatterySnapshot {
  /** Ladestand 0..1, wie der Browser ihn meldet. */
  level: number | null
  charging: boolean | null
}

export interface EnergyBin {
  /** Beginn des Fensters, s ab Messbeginn. */
  t: number
  /** Erkennungen im Fenster. */
  frames: number
  /** Erkennungen je Sekunde (letztes Fenster: über seine tatsächliche Länge). */
  fps: number | null
  /** Mittlere Dauer einer Erkennung, ms. */
  procMsMean: number | null
}

export interface EnergyRecord {
  /** Gemessene Dauer, s. */
  durationS: number
  battery: { status: 'ok' | 'unavailable'; start: BatterySnapshot | null; end: BatterySnapshot | null }
  /** Zustandswechsel mit Zeit (s ab Messbeginn); der erste Eintrag ist der Ausgangszustand. */
  pressure: { status: 'ok' | 'unavailable'; states: { t: number; state: PressureStateName }[]; truncated: boolean }
  timeline: { binS: number; bins: EnergyBin[]; truncated: boolean }
}

/** Freie Messung (ohne Durchgang): z. B. mehrere Videoanalysen hintereinander. */
export interface EnergySession {
  id: string
  startedAt: string
  endedAt: string
  origin: 'real'
  appVersion: string
  record: EnergyRecord
}

export const ENERGY_BIN_S = 10
/** Höchstens so viele Fenster (bei 10 s: 2 h) und Zustandswechsel. */
export const MAX_BINS = 720
export const MAX_PRESSURE_STATES = 500

const PRESSURE_STATES: readonly PressureStateName[] = ['nominal', 'fair', 'serious', 'critical']

type BatteryManagerLike = { level: number; charging: boolean; chargingTime?: number; dischargingTime?: number }

/**
 * Die Vorgabe der Spezifikation für «kein Akku bekannt» (Battery Status API,
 * Standardwerte): voll, lädt, Ladezeit 0, Entladezeit unendlich. Rein.
 */
export function isBatteryDefault(m: BatteryManagerLike | null | undefined): boolean {
  return !!m && m.level === 1 && m.charging === true && m.chargingTime === 0 && m.dischargingTime === Infinity
}
type PressureRecordLike = { state: string; time?: number }
type PressureObserverLike = { observe(source: 'cpu', options?: { sampleInterval?: number }): Promise<void>; disconnect(): void }
type PressureObserverCtor = new (cb: (records: PressureRecordLike[]) => void) => PressureObserverLike

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d

/** Zeitfenster aus Erkennungszählern bauen (rein). */
export function binsFrom(counts: readonly number[], sums: readonly number[], binS: number, durationS: number): EnergyBin[] {
  const out: EnergyBin[] = []
  const n = Math.max(counts.length, durationS > 0 ? Math.ceil(durationS / binS) : 0)
  for (let k = 0; k < n; k++) {
    const frames = counts[k] ?? 0
    const len = Math.min(binS, durationS - k * binS)
    out.push({ t: k * binS, frames, fps: len > 0.5 ? round(frames / len, 1) : null, procMsMean: frames > 0 ? round((sums[k] ?? 0) / frames, 1) : null })
  }
  return out
}

/** Nur Zustandswechsel behalten (rein). */
export function pushPressure(states: { t: number; state: PressureStateName }[], t: number, state: string): boolean {
  if (!PRESSURE_STATES.includes(state as PressureStateName)) return false
  if (states.length > 0 && states[states.length - 1].state === state) return false
  states.push({ t: round(Math.max(0, t), 1), state: state as PressureStateName })
  return true
}

export interface EnergyRecorder {
  /** Messung beenden: Akku am Ende lesen, Beobachter abmelden. Mehrfach rufbar. */
  stop(): EnergyRecord
  /** Messung verwerfen (nur abmelden). */
  cancel(): void
}

export function startEnergyRecorder(opts: { binS?: number } = {}): EnergyRecorder {
  const binS = opts.binS ?? ENERGY_BIN_S
  const t0 = performance.now()
  const sec = (ms: number) => (ms - t0) / 1000

  // Akku
  let manager: BatteryManagerLike | null = null
  let batteryStatus: 'ok' | 'unavailable' = 'unavailable'
  let start: BatterySnapshot | null = null
  let startDefault = false
  const nav = typeof navigator === 'undefined' ? null : (navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> })
  if (nav && typeof nav.getBattery === 'function') {
    try {
      nav
        .getBattery()
        .then((m) => {
          manager = m
          batteryStatus = 'ok'
          start = { level: Number.isFinite(m.level) ? m.level : null, charging: typeof m.charging === 'boolean' ? m.charging : null }
          startDefault = isBatteryDefault(m)
        })
        .catch(() => {})
    } catch {
      // Gesperrt (Berechtigungsrichtlinie): nicht verfügbar.
    }
  }

  // CPU-Druck
  const states: { t: number; state: PressureStateName }[] = []
  let pressureStatus: 'ok' | 'unavailable' = 'unavailable'
  let pressureTruncated = false
  let observer: PressureObserverLike | null = null
  const Ctor = (globalThis as { PressureObserver?: PressureObserverCtor }).PressureObserver
  if (typeof Ctor === 'function') {
    try {
      observer = new Ctor((records) => {
        for (const r of records) {
          if (states.length >= MAX_PRESSURE_STATES) {
            pressureTruncated = true
            return
          }
          pushPressure(states, sec(typeof r.time === 'number' ? r.time : performance.now()), r.state)
        }
      })
      observer
        .observe('cpu', { sampleInterval: 1000 })
        .then(() => {
          if (observer) pressureStatus = 'ok'
        })
        .catch(() => {
          observer = null
        })
    } catch {
      observer = null
    }
  }

  // Bildrate über die Zeit
  const counts: number[] = []
  const sums: number[] = []
  let binsTruncated = false
  let off: (() => void) | null = observePoseTiming((ms) => {
    const k = Math.floor(sec(performance.now()) / binS)
    if (k >= MAX_BINS) {
      binsTruncated = true
      return
    }
    counts[k] = (counts[k] ?? 0) + 1
    sums[k] = (sums[k] ?? 0) + ms
  })

  let result: EnergyRecord | null = null
  const detach = () => {
    off?.()
    off = null
    try {
      observer?.disconnect()
    } catch {
      // schon getrennt
    }
    observer = null
  }
  return {
    stop() {
      if (result) return result
      const durationS = round(Math.min(sec(performance.now()), MAX_BINS * binS), 1)
      const m = manager as BatteryManagerLike | null
      const end: BatterySnapshot | null = m ? { level: Number.isFinite(m.level) ? m.level : null, charging: typeof m.charging === 'boolean' ? m.charging : null } : null
      const pressureOk = pressureStatus === 'ok' || states.length > 0
      // Vorgabe ohne Akku zu Beginn und am Ende: kein Messwert (siehe Kopf).
      const batteryOk = batteryStatus === 'ok' && !(startDefault && isBatteryDefault(m))
      detach()
      result = {
        durationS,
        battery: batteryOk ? { status: 'ok', start, end } : { status: 'unavailable', start: null, end: null },
        pressure: { status: pressureOk ? 'ok' : 'unavailable', states: pressureOk ? states.map((s) => ({ ...s })) : [], truncated: pressureTruncated },
        timeline: { binS, bins: binsFrom(counts, sums, binS, durationS), truncated: binsTruncated },
      }
      return result
    },
    cancel() {
      detach()
    },
  }
}

// ---------------------------------------------------------------------------
// Freie Messung über Bildschirme hinweg: lebt im Arbeitsspeicher der Seite,
// bis sie beendet wird (Neuladen beendet sie ohne Ergebnis).

let running: { recorder: EnergyRecorder; startedAt: string } | null = null

export function energySessionRunning(): { startedAt: string } | null {
  return running ? { startedAt: running.startedAt } : null
}

export function startEnergySession(): { startedAt: string } {
  if (!running) running = { recorder: startEnergyRecorder(), startedAt: new Date().toISOString() }
  return { startedAt: running.startedAt }
}

export function stopEnergySession(appVersion: string): EnergySession | null {
  if (!running) return null
  const { recorder, startedAt } = running
  running = null
  const record = recorder.stop()
  return { id: `energy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, startedAt, endedAt: new Date().toISOString(), origin: 'real', appVersion, record }
}

/** Kurzform für CSV und Anzeige: Ladestand in Prozent (ganzzahlig) oder null. */
export const batteryPct = (s: BatterySnapshot | null | undefined): number | null => (s?.level != null && Number.isFinite(s.level) ? Math.round(s.level * 100) : null)

// ---------------------------------------------------------------------------
// Geführter Ablauf (R12.19d, Schritt 14): was der Browser auf DIESEM Gerät
// tatsächlich anbietet — ausprobiert, nicht aus der Kennung geraten.

export interface EnergyCapabilities {
  /** `navigator.getBattery()` liefert einen Akku. */
  battery: boolean
  /** `PressureObserver` lässt sich für `cpu` anmelden. */
  pressure: boolean
  /** `performance.memory` (nur Chromium, grob gerundet) nennt den JS-Speicher. */
  memory: boolean
}

const within = <T>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p, new Promise<null>((res) => setTimeout(() => res(null), ms))])

export async function energyCapabilities(): Promise<EnergyCapabilities> {
  let battery = false
  const nav = typeof navigator === 'undefined' ? null : (navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> })
  if (nav && typeof nav.getBattery === 'function') {
    try {
      const m = await within(nav.getBattery(), 2000)
      // Die Vorgabe «voll, lädt, 0, ∞» meldet auch ein Gerät ohne Akku (R12.19e): kein Nachweis eines Akkus.
      battery = !!m && Number.isFinite(m.level) && !isBatteryDefault(m)
    } catch {
      battery = false
    }
  }
  let pressure = false
  const Ctor = (globalThis as { PressureObserver?: PressureObserverCtor }).PressureObserver
  if (typeof Ctor === 'function') {
    let obs: PressureObserverLike | null = null
    try {
      obs = new Ctor(() => {})
      pressure = (await within(obs.observe('cpu', { sampleInterval: 1000 }).then(() => true), 2000)) === true
    } catch {
      pressure = false
    }
    try {
      obs?.disconnect()
    } catch {
      // schon getrennt
    }
  }
  return { battery, pressure, memory: heapMb() != null }
}

/** JS-Speicher der Seite in MB (`performance.memory.usedJSHeapSize`, nur Chromium); sonst null. */
export function heapMb(): number | null {
  const mem = typeof performance === 'undefined' ? undefined : (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory
  const v = mem?.usedJSHeapSize
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? round(v / 1_048_576, 1) : null
}

const PRESSURE_RANK: Record<PressureStateName, number> = { nominal: 0, fair: 1, serious: 2, critical: 3 }

/** Abschrift für Schritt 14: Angebot des Browsers plus die zuletzt verknüpfte Messung. Nicht Gemessenes bleibt null. */
export function energyProbe(caps: EnergyCapabilities, source: { kind: 'session' | 'run'; id: string; record: EnergyRecord } | null, checkedAt: string): EnergyProbe {
  const rec = source?.record ?? null
  const pressureOk = rec?.pressure.status === 'ok'
  const max = pressureOk && rec.pressure.states.length ? rec.pressure.states.reduce((a, b) => (PRESSURE_RANK[b.state] > PRESSURE_RANK[a.state] ? b : a)).state : null
  return {
    checkedAt,
    battery: caps.battery ? 'available' : 'unavailable',
    pressure: caps.pressure ? 'available' : 'unavailable',
    memory: caps.memory ? 'available' : 'unavailable',
    source: source ? { kind: source.kind, id: source.id } : null,
    durationS: rec?.durationS ?? null,
    batteryStartPct: rec?.battery.status === 'ok' ? batteryPct(rec.battery.start) : null,
    batteryEndPct: rec?.battery.status === 'ok' ? batteryPct(rec.battery.end) : null,
    pressureStates: pressureOk ? rec.pressure.states.length : null,
    pressureMax: max,
  }
}
