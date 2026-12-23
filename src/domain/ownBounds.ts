import type { Range } from '@/domain/trainingTypes'

/**
 * Eigene Grenzen je Position. Eigene Datei: Der Bestand prüft beim Start nur
 * sie; die Anpassung selbst und woher ihre Grenzen kommen, steht in
 * `ownAdaptation.ts`.
 */

export type OwnField = 'sets' | 'reps' | 'durationMin'

/** Grenzen, die der Mensch je Position festlegt: Schlüssel `Einheit:Teil` (Teil 12 = die Einheit selbst). */
export type OwnBounds = Record<string, Partial<Record<OwnField, Range>>>

/** Technische Grenzen des Speicherformats (Schema), keine Trainingsaussage. */
export const HARD: Record<OwnField, Range> = { sets: [1, 20], reps: [1, 100], durationMin: [1, 600] }

/** Eine eigene Grenze nur, wenn sie gültig ist (Zahlen, min ≤ max, im Speicherformat). */
export function validOwn(r: Range | undefined, field: OwnField): Range | null {
  if (!r || !Number.isFinite(r[0]) || !Number.isFinite(r[1]) || r[0] > r[1]) return null
  return [Math.max(HARD[field][0], r[0]), Math.min(HARD[field][1], r[1])]
}

/** Grenzen aufräumen: nur gültige Spannen bekannter Stellgrößen (für Gerätespeicher und Eingaben). */
export function cleanBounds(raw: unknown): OwnBounds {
  const out: OwnBounds = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k !== 'string' || k.length > 100 || !v || typeof v !== 'object') continue
    const entry: Partial<Record<OwnField, Range>> = {}
    for (const f of ['sets', 'reps', 'durationMin'] as OwnField[]) {
      const r = (v as Record<string, unknown>)[f]
      if (Array.isArray(r) && r.length === 2) {
        const ok = validOwn([Number(r[0]), Number(r[1])], f)
        if (ok) entry[f] = ok
      }
    }
    if (Object.keys(entry).length) out[k] = entry
  }
  return out
}
