/**
 * Angefangene Einheit im Session Player.
 *
 * DER FEHLER, DEN DAS BEHEBT (R11.6): Abgehakte Sätze, getauschte Übungen,
 * Anstrengung und Startzeit lebten nur im Arbeitsspeicher des Bildschirms.
 * Ein Neuladen, ein Prozessabbruch durch das Betriebssystem oder die
 * automatische Aktualisierung der App mitten im Training — und die halbe
 * Einheit war weg, ohne Meldung.
 *
 * Deshalb liegt der Zwischenstand hier, bei jeder Änderung geschrieben.
 * Bewusst NEBEN dem Bestand und nicht darin: eine angefangene Einheit ist
 * noch kein Training (gezählt wird erst beim Abschluss), sie wird nicht
 * abgeglichen, nicht exportiert und von keiner Auswertung gelesen. Darum
 * auch keine Schemaänderung — der Entwurf ist ein Notizzettel, kein Datensatz.
 *
 * Genau ein Entwurf: es läuft immer nur eine Einheit. Ein Entwurf, der älter
 * als drei Stunden ist, gilt als vergessen — er wird nicht still
 * fortgesetzt, sondern zur Wahl gestellt (fortsetzen oder verwerfen). Die
 * drei Stunden sind eine Festlegung von KYDON: länger dauert kaum eine
 * Einheit, und wer am Abend weitermacht, soll gefragt werden.
 */

export const PLAYER_DRAFT_KEY = 'kydon.player.draft.v1'
export const PLAYER_DRAFT_STALE_MS = 3 * 60 * 60 * 1000

export interface PlayerDraftRow {
  done: boolean
  values: Record<string, number | null>
}

export interface PlayerDraftSwap {
  part: number
  from: string
  fromName: string
  to: string
  toName: string
  keep: boolean
}

export interface PlayerDraft {
  v: 1
  /** `blockId|sessionId|geplanter Tag` — welche Einheit das ist. */
  key: string
  /** Letzte Änderung (ms). Grundlage der Drei-Stunden-Regel. */
  savedAt: number
  /** Beginn der Einheit (ms) oder null, solange keine Uhr lief. */
  startedAt: number | null
  rows: Record<string, PlayerDraftRow[]>
  swaps: PlayerDraftSwap[]
  rpe: number | null
  minutes: number | null
  feedback: number | null
  pain: boolean
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** Geprüft gelesen: ein kaputter Entwurf ist keiner, er bricht nichts. */
export function readPlayerDraft(): PlayerDraft | null {
  let raw: string | null
  try {
    raw = localStorage.getItem(PLAYER_DRAFT_KEY)
  } catch {
    return null
  }
  if (!raw) return null
  try {
    const d = JSON.parse(raw) as Partial<PlayerDraft>
    if (d.v !== 1 || typeof d.key !== 'string' || num(d.savedAt) == null) return null
    const rows: Record<string, PlayerDraftRow[]> = {}
    if (d.rows && typeof d.rows === 'object') {
      for (const [part, list] of Object.entries(d.rows)) {
        if (!Array.isArray(list)) continue
        rows[part] = list.slice(0, 20).map((r) => {
          const values: Record<string, number | null> = {}
          const src = r && typeof r === 'object' && r.values && typeof r.values === 'object' ? r.values : {}
          for (const [f, v] of Object.entries(src)) values[f] = num(v)
          return { done: r?.done === true, values }
        })
      }
    }
    const swaps = Array.isArray(d.swaps)
      ? d.swaps.filter((s): s is PlayerDraftSwap => !!s && typeof s.part === 'number' && typeof s.from === 'string' && typeof s.to === 'string').slice(0, 12)
      : []
    return {
      v: 1,
      key: d.key,
      savedAt: d.savedAt as number,
      startedAt: num(d.startedAt),
      rows,
      swaps: swaps.map((s) => ({ ...s, fromName: String(s.fromName ?? ''), toName: String(s.toName ?? ''), keep: s.keep === true })),
      rpe: num(d.rpe),
      minutes: num(d.minutes),
      feedback: num(d.feedback),
      pain: d.pain === true,
    }
  } catch {
    return null
  }
}

/** Schreiben. Scheitert es (Speicher voll), läuft die Einheit trotzdem weiter. */
export function writePlayerDraft(draft: PlayerDraft): boolean {
  try {
    localStorage.setItem(PLAYER_DRAFT_KEY, JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

export function clearPlayerDraft(): void {
  try {
    localStorage.removeItem(PLAYER_DRAFT_KEY)
  } catch {
    /* Nichts zu räumen. */
  }
}

/** Vergessen: die letzte Änderung liegt mehr als drei Stunden zurück. */
export function isStaleDraft(draft: PlayerDraft, now = Date.now()): boolean {
  return now - draft.savedAt > PLAYER_DRAFT_STALE_MS
}

/** Hat der Entwurf etwas, das es zu bewahren lohnt? Ein blosses Ansehen nicht. */
export function draftHasContent(d: Pick<PlayerDraft, 'rows' | 'swaps' | 'rpe' | 'feedback' | 'pain' | 'startedAt'>): boolean {
  return (
    d.startedAt != null ||
    d.rpe != null ||
    d.feedback != null ||
    d.pain ||
    d.swaps.length > 0 ||
    Object.values(d.rows).some((list) => list.some((r) => r.done))
  )
}
