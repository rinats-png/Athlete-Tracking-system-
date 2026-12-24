/**
 * Gerätevorlieben rund um «Training starten» (docs/training-starten.md).
 * Keine Fachdaten — Einstellungen und Merkzettel dieses Geräts, wie
 * `kydon.workout.voice` oder die Hantelstange:
 *
 * - `kydon.workout.startCard`: «mit Karte starten» (F6, für Trainer, Tablet,
 *   Kiosk) — Kraft und Player öffnen dann in der Karte statt im Vollbild.
 * - `kydon.workout.targets.v1`: die zuletzt gewählten Zielwerte je Einheit
 *   (Vorbelegung «letztes Mal» im Einstellungsblatt).
 * - `kydon.workout.autosaved.v1`: Hinweis, dass eine vergessene Einheit nach
 *   drei Stunden gesichert wurde (A8/F3), bis er gelesen ist.
 *
 * Ohne Speicher (privater Modus) gelten die Vorgaben.
 */
import { TARGETS_KEY } from './personKeys'

const CARD_KEY = 'kydon.workout.startCard'
const AUTOSAVED_KEY = 'kydon.workout.autosaved.v1'
const REST_KEY = 'kydon.workout.restS'
const EVENT = 'kydon:workout-autosaved'

/** Satzpause in Sekunden, wo die Einheit keine eigene nennt (eigene und berechnete Pläne). */
export const DEFAULT_REST_S = 90
export const REST_CHOICES = [0, 30, 60, 90, 120, 180, 240, 300] as const

export function defaultRestS(): number {
  try {
    const v = Number(localStorage.getItem(REST_KEY) ?? DEFAULT_REST_S)
    return (REST_CHOICES as readonly number[]).includes(v) ? v : DEFAULT_REST_S
  } catch {
    return DEFAULT_REST_S
  }
}

export function setDefaultRestS(seconds: number): void {
  try {
    localStorage.setItem(REST_KEY, String(seconds))
  } catch {
    /* dann gilt weiter die Vorgabe */
  }
}

export function startWithCard(): boolean {
  try {
    return localStorage.getItem(CARD_KEY) === 'on'
  } catch {
    return false
  }
}

export function setStartWithCard(on: boolean): void {
  try {
    localStorage.setItem(CARD_KEY, on ? 'on' : 'off')
  } catch {
    /* ohne Speicher gilt die Wahl nicht über das Neuladen hinaus */
  }
}

/** Zuletzt gewählte Zielwerte (Zahl je Feld) einer Einheit oder Art. */
export type StartTargets = Record<string, number | null>

export function readTargets(key: string): StartTargets | null {
  try {
    const all = JSON.parse(localStorage.getItem(TARGETS_KEY) ?? '{}') as Record<string, unknown>
    const v = all[key]
    if (!v || typeof v !== 'object') return null
    const out: StartTargets = {}
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) out[k] = typeof x === 'number' && Number.isFinite(x) ? x : null
    return out
  } catch {
    return null
  }
}

export function writeTargets(key: string, targets: StartTargets): void {
  try {
    const all = JSON.parse(localStorage.getItem(TARGETS_KEY) ?? '{}') as Record<string, unknown>
    all[key] = targets
    // Höchstens 40 Einheiten merken; älteste zuerst weg.
    const keys = Object.keys(all)
    for (const k of keys.slice(0, Math.max(0, keys.length - 40))) delete all[k]
    localStorage.setItem(TARGETS_KEY, JSON.stringify(all))
  } catch {
    /* Merkzettel, kein Verlust */
  }
}

export interface AutoSaved {
  title: string
  minutes: number
  sets: number
  /** Lange geplante Einheit ohne Tipp: Zeit bis zur geplanten Dauer angenommen. */
  planned?: boolean
  /** Es gab nichts zu sichern: kein Satz und weniger als eine Minute. `deleted`: beendet, weil die Person gelöscht wurde. */
  empty?: 'idle' | 'deleted'
  /** Vom Athleten selbst gesichert (`SaveUnitButton`); `rated`: mit Anstrengung. */
  manual?: boolean
  rated?: boolean
  /** Was mit eingetragenen Beschwerden und Rückmeldung geschah (`workout.report.*`). */
  report?: 'done' | 'noted' | 'ask' | 'gone' | 'loose'
  /** `noSets`: beendet ohne abgehakte Sätze. `none`: ins Trainingslog ging nichts. */
  body?: 'noSets' | 'none'
  /** Konto, dem die Einheit gehört; ein anderes sieht den Hinweis nicht. */
  owner?: string
}

export function readAutoSaved(): AutoSaved | null {
  try {
    const v = JSON.parse(localStorage.getItem(AUTOSAVED_KEY) ?? 'null') as AutoSaved | null
    return v && typeof v.title === 'string' && typeof v.minutes === 'number' ? { title: v.title.slice(0, 80), minutes: v.minutes, sets: typeof v.sets === 'number' ? v.sets : 0, ...(v.planned === true ? { planned: true } : {}), ...(v.empty === 'idle' || v.empty === 'deleted' ? { empty: v.empty } : {}), ...(v.manual === true ? { manual: true, rated: v.rated === true } : {}), ...(v.report && ['done', 'noted', 'ask', 'gone', 'loose'].includes(v.report) ? { report: v.report } : {}), ...(v.body === 'noSets' || v.body === 'none' ? { body: v.body } : {}), ...(typeof v.owner === 'string' ? { owner: v.owner } : {}) } : null
  } catch {
    return null
  }
}

export function writeAutoSaved(v: AutoSaved | null): void {
  try {
    if (v) localStorage.setItem(AUTOSAVED_KEY, JSON.stringify(v))
    else localStorage.removeItem(AUTOSAVED_KEY)
  } catch {
    /* der Hinweis fehlt dann, gesichert ist trotzdem */
  }
  window.dispatchEvent(new Event(EVENT))
}

export function onAutoSavedChange(fn: () => void): () => void {
  const storage = (e: StorageEvent) => {
    if (e.key === AUTOSAVED_KEY) fn()
  }
  window.addEventListener(EVENT, fn)
  window.addEventListener('storage', storage)
  // Auch gleich: ein Schreiben zwischen erstem Zeichnen und Zuhören ginge sonst verloren.
  fn()
  return () => {
    window.removeEventListener(EVENT, fn)
    window.removeEventListener('storage', storage)
  }
}
