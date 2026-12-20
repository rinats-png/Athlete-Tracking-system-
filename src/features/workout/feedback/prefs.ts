/**
 * Gerätevorlieben der Technik-Rückmeldung im Kamerazähler (R12.8,
 * docs/r12/technikfeedback.md). Keine Fachdaten — Einstellungen dieses
 * Geräts wie `kydon.workout.voice`:
 *
 * - `overlay`: Markierungen im Bild (Gelenke nach Erkennungsqualität,
 *   Bewegungsspur, Hinweis im Bild). An.
 * - `angles`: Winkel im Bild anzeigen. Aus — ein Winkel im Kamerabild ist
 *   kein gemessener Gelenkwinkel und lenkt leicht ab.
 * - `tone`, `speech`: Ton und gesprochene Hinweise. Aus (Vorgabe R12.8).
 * - `summary`: Zusammenfassung nach dem Satz. An.
 *
 * Ohne Speicher (privater Modus) gelten die Vorgaben.
 */
import type { FeedbackSettings } from '@/domain/feedback'

const KEY = 'kydon.feedback.v1'

export interface FeedbackPrefs {
  overlay: boolean
  angles: boolean
  tone: boolean
  speech: boolean
  summary: boolean
}

export const DEFAULT_FEEDBACK_PREFS: FeedbackPrefs = { overlay: true, angles: false, tone: false, speech: false, summary: true }

export function readFeedbackPrefs(): FeedbackPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>
    const out = { ...DEFAULT_FEEDBACK_PREFS }
    for (const k of Object.keys(out) as (keyof FeedbackPrefs)[]) if (typeof raw[k] === 'boolean') out[k] = raw[k] as boolean
    return out
  } catch {
    return { ...DEFAULT_FEEDBACK_PREFS }
  }
}

export function writeFeedbackPrefs(p: FeedbackPrefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* ohne Speicher gilt die Wahl nicht über das Neuladen hinaus */
  }
}

/** Kanäle der Engine aus den Vorlieben: Bild = Markierungen im Bild. */
export const engineSettings = (p: FeedbackPrefs): FeedbackSettings => ({ visual: p.overlay, tone: p.tone, speech: p.speech })
