import { storedUser } from '@/lib/supabase/session'
import type { AttemptSelection, ProtocolInfo, ValidatedContext } from '@/lib/store/schema'

/**
 * Begonnene Erfassung eines Einzeltests.
 *
 * Ein Neuladen — das Telefon räumt den Tab weg, während man noch läuft —
 * nahm die Eingabe ohne Warnung mit. Der Entwurf liegt wie beim Gruppentest
 * (features/coach/groupDraft.ts) im Sitzungsspeicher dieses Tabs und geht mit
 * «Gerät leeren» (lib/store/wipeDevice.ts). Der Schlüssel bindet ihn an
 * Konto, Person, Test und Termin: Werte wandern nie zu jemand anderem. In den
 * Bestand kommt nichts davon ohne «Speichern».
 */
export interface RunDraft {
  values: Record<string, number | null>
  attempts: Record<string, number>[]
  invalid: Record<number, string>
  selection: AttemptSelection
  notes: string
  performedOn: string
  measurementContext: Partial<ValidatedContext>
  protocol: Partial<ProtocolInfo>
}

export const runDraftKey = (athleteId: string, slug: string, assessmentId: string | null) =>
  `kydon.draft.test.${[storedUser()?.id ?? '', athleteId, slug, assessmentId ?? ''].join('|')}`

export function readRunDraft(key: string): Partial<RunDraft> | null {
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    return raw && typeof raw === 'object' ? (raw as Partial<RunDraft>) : null
  } catch {
    return null
  }
}

/** `null` verwirft den Entwurf. */
export function writeRunDraft(key: string, draft: RunDraft | null): void {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft))
    else sessionStorage.removeItem(key)
  } catch {
    // Ohne Sitzungsspeicher gilt das bisherige Verhalten: nur im Bildschirm.
  }
}
