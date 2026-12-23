/**
 * Freies Training: eine Einheit ohne Termin im Plan.
 *
 * Drei Wege führen hierher: etwas eintragen (Trainingslog), eine fertige
 * Einheit aus dem Katalog der Pläne wählen (`librarySession` in
 * `domain/library.ts`) oder eine eigene Einheit für heute zusammenstellen
 * (`customSession`). Beide letzten ergeben eine geplante Einheit, die der
 * Player wie jede andere führt — sie gehört aber zu keinem Block und hakt
 * deshalb keinen Termin ab. Gespeichert wird sie als Training (Satz-Log →
 * Trainingslog) und als Einheit im Tagebuch.
 *
 * Rein: kein React, kein Speicher, keine Uhr außer den übergebenen Werten.
 */
import type { StoredPlannedSession } from '@/lib/store/localStore'
import { SUPERSET_LETTERS, type SupersetLetter } from './superset'

export interface FreePick {
  exerciseId: string
  name: string
  sets: number
  /** Wiederholungen oder Dauer als Text, wie im Plan ("8", "30 s"); leer = frei. */
  reps: string | null
  /** Satzpause in Sekunden; null = die Vorgabe des Geräts. */
  restS?: number | null
  /** Wechselt sich Satz um Satz mit der Übung davor ab (Supersatz, Kontrast). */
  pair?: boolean
  /** Gehört zum Aufwärmen: zählt nicht als Arbeitssatz. */
  warmup?: boolean
}

export const MAX_FREE_EXERCISES = 12

/** Übung entfernen. Wer nur mit ihr verbunden war, steht danach allein und hängt nicht an der nächsten davor. */
export function removePick(picks: FreePick[], i: number): FreePick[] {
  const linked = i > 0 && (picks[i]?.pair ?? false)
  return picks.filter((_, j) => j !== i).map((p, j) => (j === i && p.pair && !linked ? { ...p, pair: false } : p))
}

/** Buchstaben für verbundene Übungen; mehr als sechs Gruppen gibt es bei zwölf Übungen nicht. */
function pairLetters(picks: FreePick[]): (SupersetLetter | undefined)[] {
  const out: (SupersetLetter | undefined)[] = picks.map(() => undefined)
  let used = 0
  picks.forEach((p, i) => {
    if (i === 0 || !p.pair) return
    const letter = out[i - 1] ?? SUPERSET_LETTERS[used++]
    out[i - 1] = letter
    out[i] = letter
  })
  return out
}

/** Eine selbst zusammengestellte Einheit für heute. */
export function customSession(id: string, title: string, picks: FreePick[]): StoredPlannedSession {
  const letters = pairLetters(picks.slice(0, MAX_FREE_EXERCISES))
  return {
    id: id.slice(0, 80),
    day: 1,
    weekFrom: 1,
    weekTo: null,
    kind: 'own',
    title: title.trim().slice(0, 60),
    note: '',
    ruleId: null,
    ruleVersion: null,
    primaryIntent: 'GPP',
    evidenceStrength: null,
    evidenceSpecificity: null,
    plannedDurationMin: null,
    highIntensity: false,
    // Ohne Kennung: eigene Übung (nur Name, Sätze, Wiederholungen als Zahl).
    blocks: picks.slice(0, MAX_FREE_EXERCISES).map((p, i) => !p.exerciseId ? {
      type: 'exercise' as const,
      exerciseKey: null,
      name: p.name.trim().slice(0, 60),
      sets: Math.min(20, Math.max(1, Math.round(p.sets))),
      reps: wholeReps(p.reps),
      load: '',
      ...(letters[i] ? { superset: letters[i] } : {}),
    } : {
      type: 'library_exercise' as const,
      exerciseId: p.exerciseId.slice(0, 60),
      name: p.name.slice(0, 120),
      sets: Math.min(20, Math.max(1, Math.round(p.sets))),
      reps: p.reps ? p.reps.slice(0, 40) : null,
      rpe: null,
      restS: p.restS != null ? Math.min(1200, Math.max(0, Math.round(p.restS))) : null,
      intensity: null,
      intent: '',
      role: 'primary' as const,
      ruleId: null,
      note: '',
      ...(letters[i] ? { superset: letters[i] } : {}),
    }),
    retestMetric: '',
    coachModified: false,
    coachModificationReason: null,
    removed: false,
  }
}

/** Eingabefeld einer eigenen Übung: nur eine Zahl 1–100 bleibt stehen, nichts geht beim Start still verloren. */
export function wholeRepsInput(text: string): string {
  // Nur die erste Zahl: «8-10» wäre sonst 810 und damit 100.
  const digits = (text.match(/\d+/)?.[0] ?? '').replace(/^0+/, '').slice(0, 3)
  return Number(digits) > 100 ? '100' : digits
}

/** Eigene Übungen kennen nur ganze Wiederholungen (1..100); sonst frei. */
function wholeReps(text: string | null): number | null {
  const n = text && /^\s*\d+\s*$/.test(text) ? Number(text) : 0
  return n >= 1 && n <= 100 ? n : null
}

/** Ob eine Einheit sich führen lässt: Name und mindestens eine Übung. */
export function canStartCustom(title: string, picks: FreePick[]): boolean {
  return title.trim().length > 0 && picks.length > 0 && picks.length <= MAX_FREE_EXERCISES
}
