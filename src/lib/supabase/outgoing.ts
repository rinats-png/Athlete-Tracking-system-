import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from './client'
import { halfDeleted } from './deletionNote'
import { storedUser } from './session'
import { foreignHere } from './syncState'
import { askingFirst } from './askFirst'

/**
 * Das Tor für alles, was dieses Gerät neben dem Abgleich an den Dienst schreibt.
 *
 * DER FEHLER, DEN DAS BEHEBT: meldete sich am selben Gerät ein zweites Konto an,
 * hielt der Abgleich still, die Nebenwege nicht. Sie fragten nur, WER angemeldet
 * ist, nicht, wem gehört, was sie schicken: der Trainingsplan des ersten Kontos
 * stand im Kalender-Abo des zweiten.
 *
 * `store`: Inhalte aus dem Bestand. Er muss dem angemeldeten Konto gehören.
 * `account`: eine Handlung am Konto selbst, ohne Inhalt aus dem Bestand
 * (widerrufen, abbestellen). Das darf auch, wer vor einem fremden Bestand sitzt,
 * aber nicht aus einem Reiter, der noch unter einem anderen Konto offen steht.
 *
 * `new`: wie `account`, aber es entsteht etwas Neues am Konto (Mitteilungen einschalten).
 *
 * Ist das Konto halb gelöscht (`halfDeleted`), geht über `store` und `new` nichts mehr
 * hinauf; widerrufen und abbestellen geht weiter. Für den Aufrufer ist das dasselbe wie
 * `foreign`: von diesem Gerät jetzt nicht.
 *
 * Geschrieben wird nur über `send`: es prüft unmittelbar vor der Anfrage noch
 * einmal, denn dazwischen liegt immer ein Weg zum Server. Welche Aufrufe es
 * gibt, zählt `tests/ausgehend.spec.ts`; ein neuer ohne Tor fällt dort auf.
 *
 * Der Abgleich (`sync.ts`, `healthSync.ts`) prüft seine Bindung selbst (§5).
 */
export type Carries = 'store' | 'account' | 'new'

export interface Outgoing {
  ok: true
  /** Zum Lesen. */
  supabase: SupabaseClient
  userId: string
  /** Schreiben. Passt das Konto nicht mehr, geht nichts hinaus, und es kommt ein Fehler zurück. */
  send<T extends { error: unknown }>(request: (supabase: SupabaseClient) => PromiseLike<T>): Promise<T | Refusal>
}
interface Refusal {
  data: null
  error: Error
}
export type Closed = { ok: false; reason: 'unavailable' | 'not_signed_in' | 'foreign' }

/** Darf das jetzt hinaus, für dieses Konto? Ohne Netz und ohne zu warten beantwortet. */
export function mayLeave(carries: Carries, userId = storedUser()?.id): boolean {
  if (storedUser()?.id !== userId) return false
  const foreign = foreignHere()
  // Im Konto gelöscht, hier noch da: nichts davon geht hinauf, ehe jemand geantwortet hat.
  return carries === 'store' ? foreign == null && askingFirst(userId) !== 'server' : foreign !== 'window'
}

/** Schreiben für dieses Konto, unmittelbar vor jeder Anfrage geprüft. Für Wege, die ihr Konto schon kennen; sonst `outgoing`. */
export function through(carries: Carries, supabase: SupabaseClient, userId: string): Outgoing['send'] {
  return async (request) => (mayLeave(carries, userId) ? request(supabase) : { data: null, error: new Error('foreign') })
}

/** Vor dem ersten Warten rufen: geprüft wird, wem gehört, was jetzt da steht. */
export async function outgoing(carries: Carries): Promise<Outgoing | Closed> {
  if (!mayLeave(carries)) return { ok: false, reason: 'foreign' }
  const supabase = await getSupabase()
  if (!supabase) return { ok: false, reason: 'unavailable' }
  const { data } = await supabase.auth.getUser()
  const userId = data.user?.id
  if (!userId) return { ok: false, reason: 'not_signed_in' }
  if (carries !== 'account' && (await halfDeleted(supabase, data.user))) return { ok: false, reason: 'foreign' }
  return {
    ok: true,
    supabase,
    userId,
    send: through(carries, supabase, userId),
  }
}
