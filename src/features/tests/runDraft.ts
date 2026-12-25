import { storedUser } from '@/lib/supabase/session'
import type { Gone } from '@/domain/goneAthletes'
import type { AttemptSelection, ProtocolInfo, ValidatedContext } from '@/lib/store/schema'

/**
 * Begonnene Erfassung eines Einzeltests.
 *
 * Ein Neuladen — das Telefon räumt den Tab weg, während man noch läuft —
 * nahm die Eingabe ohne Warnung mit. Der Entwurf liegt wie beim Gruppentest
 * (features/coach/groupDraft.ts) im Sitzungsspeicher dieses Tabs und geht mit
 * «Gerät leeren» (lib/store/wipeDevice.ts). Der Schlüssel bindet ihn an
 * Konto, Person, Test und den in der Adresse genannten Termin: Werte wandern
 * nie zu jemand anderem. Der bloss vorgeschlagene laufende Termin gehört NICHT
 * in den Schlüssel — er kann sich während der Eingabe ändern, der Entwurf muss
 * derselbe bleiben. In den Bestand kommt nichts davon ohne «Speichern».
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
  /** Haken «Zum laufenden Termin zählen». */
  useOpen: boolean
  /** Der Termin, für den die Eingabe begonnen wurde. */
  openId: string | null
  /** Schon aufgezeichnet, aber vielleicht noch nicht gesichert (voller Speicher). */
  recorded?: { resultId: string; to: string; assessmentId: string }
}

const PREFIX = 'kydon.draft.test.'

export const draftAccount = (): string => storedUser()?.id ?? ''

/** Unter wem eine Eingabe liegt. Ist noch offen, wem sie gehört (`gone.unsure`), bleibt sie beim gewichenen Platzhalter. */
export const draftPerson = (gone: Gone, activeAthleteId: string): string => gone.unsure ?? activeAthleteId

export const runDraftKey = (athleteId: string, slug: string, assessmentId: string | null, account = draftAccount()) =>
  `${PREFIX}${[account, athleteId, slug, assessmentId ?? ''].join('|')}`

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

/**
 * Nach dem Speichern: die Entwürfe dieses Kontos, dieser Person und dieses
 * Tests gehen. `keep` rettet, was zu etwas anderem gehört (ein anderer, noch
 * offener Termin mit anderem Wert).
 */
export function clearRunDrafts(
  /** Der beim Öffnen festgehaltene Schlüssel: die Sitzung kann inzwischen zu Ende sein. */
  draftKey: string,
  keep: (assessmentId: string, draft: Partial<RunDraft>) => boolean,
): void {
  const own = draftKey.slice(0, draftKey.lastIndexOf('|') + 1)
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (!key.startsWith(own)) continue
      const draft = readRunDraft(key)
      if (!draft || !keep(key.slice(own.length), draft)) sessionStorage.removeItem(key)
    }
  } catch {
    // Ohne Sitzungsspeicher gibt es keine Entwürfe.
  }
}

/**
 * Dieselben Mittel für Check-in und Beobachtungswert: gebunden an Konto und
 * Person (beim Check-in auch an den Tag), nur in diesem Tab.
 */
export const inputDraftKey = (kind: 'checkin' | 'observation', ...parts: string[]) =>
  `kydon.draft.${kind}.${[draftAccount(), ...parts].join('|')}`

export function readInputDraft<T>(key: string): T | null {
  return readRunDraft(key) as T | null
}

export function writeInputDraft(key: string, draft: object | null): void {
  writeRunDraft(key, draft as RunDraft | null)
}

/** Beim Abmelden: keine begonnene Eingabe bleibt liegen. */
export function clearAllRunDrafts(): void {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if ([PREFIX, 'kydon.draft.checkin.', 'kydon.draft.observation.'].some((p) => key.startsWith(p))) sessionStorage.removeItem(key)
    }
  } catch {
    // Ohne Sitzungsspeicher gibt es keine Entwürfe.
  }
}
