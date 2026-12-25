import type { SupabaseClient } from '@supabase/supabase-js'
import { setWithReserve } from './session'

/**
 * «Konto löschen» ist unterwegs oder kam ohne klare Antwort zurück.
 *
 * DER FEHLER, DEN DAS BEHEBT: der Dienst hatte gelöscht, die Antwort ging
 * verloren, und beim zweiten Versuch gab es die Sitzung nicht mehr. Das Gerät
 * behielt alles, und neu anmelden konnte sich dafür niemand. Der Vermerk steht
 * vor der Anfrage und fällt erst, wenn feststeht, ob es das Konto noch gibt.
 * Allein aus einer abgelaufenen Sitzung folgt nichts.
 *
 * Nach einer verlorenen Antwort kann die App nie mehr sagen, es sei nichts gelöscht.
 *
 * Zwei Befunde stehen fest und bleiben im Vermerk: `partial` (die Daten sind
 * gelöscht, das Anmeldekonto besteht noch) und `done` (alles gelöscht, das
 * Gerät ist noch nicht geräumt — ging das Fenster zu, räumt der nächste Start).
 */
const KEY = 'kydon.account.deleting.v1'
/** So lange kann eine Anfrage noch in Arbeit sein: dass es das Konto eben noch gab, sagt dann nichts. */
const UNDERWAY = 5 * 60_000

export interface Deletion {
  user: string
  at: number
  partial?: boolean
  done?: boolean
  /** Der Dienst hat das Konto seither gesehen: das Angebot zum Räumen verschwindet, der offene Ausgang bleibt. */
  seen?: boolean
  /** Nach der Löschung hat ein Mensch den Abgleich bewusst wieder eingeschaltet: es wird nicht noch einmal gewarnt. */
  resumed?: boolean
}

export function readDeletion(): Deletion | null {
  try {
    const note = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Deletion> | null
    return typeof note?.user === 'string' ? { user: note.user, at: Number(note.at) || 0, partial: note.partial === true, done: note.done === true, seen: note.seen === true, resumed: note.resumed === true } : null
  } catch {
    return null
  }
}

function write(note: Deletion): void {
  try {
    setWithReserve(KEY, JSON.stringify(note))
  } catch {
    /* Kein Platz: dann bleibt nur die Meldung dieses Versuchs. */
  }
}

/** Vor jeder Anfrage. Was über dieses Konto schon feststeht, bleibt stehen. */
export function noteDeletion(user: string): void {
  const before = readDeletion()
  write({ user, at: Date.now(), partial: before?.user === user && before.partial && !before.resumed })
}
export const notePartial = (user: string): void => write({ user, at: Date.now(), partial: true })
export const noteDeleted = (user: string): void => write({ user, at: Date.now(), done: true })

/** Liegt über dieses Konto eine begonnene Löschung vor, sodass der Serverstand fehlen kann? */
export const deletionOpen = (user: string | undefined): boolean => {
  const note = readDeletion()
  return note != null && note.user === user && !note.done && !note.resumed
}
export function noteResumed(user: string): void {
  const note = readDeletion()
  write({ ...(note?.user === user ? note : { user, at: Date.now() }), resumed: true })
}

/**
 * Sind die Daten dieses Kontos gelöscht, während das Anmeldekonto noch steht? Dann geht nichts Neues hinauf, bis ein
 * Mensch das Konto bewusst weiter nutzt. `user` kommt vom Server (`getUser`): die Sitzung am Gerät weiss es nicht.
 * Mit Migration B sperrt der Server selbst, und der alte Vermerk bleibt auch nach «Konto weiter nutzen» stehen.
 */
export async function halfDeleted(supabase: SupabaseClient, user: { id: string; app_metadata?: Record<string, unknown> } | null | undefined): Promise<boolean> {
  if (user?.app_metadata?.data_deleted !== true) return false
  const note = readDeletion()
  if (note?.user === user.id && note.resumed) return false
  const { serverDeletion } = await import('./serverDeletion')
  return typeof (await serverDeletion(supabase, user.id)) !== 'object'
}

/** Das Konto, von dem niemand weiss, ob es noch besteht. */
export const unclearDeletion = (): string | null => {
  const note = readDeletion()
  return note && !note.partial && !note.done && !note.seen && !note.resumed ? note.user : null
}

/** Es besteht noch: der Dienst hat genau diesen Versuch beantwortet. */
export function accountExists(user: string | undefined): void {
  if (!user || readDeletion()?.user !== user) return
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* Ohne Speicher gibt es keinen Vermerk. */
  }
}
/** Der Dienst kennt das Konto. Das zählt erst, wenn kein Versuch mehr unterwegs sein kann. */
export function accountSeen(user: string): void {
  const note = readDeletion()
  // Nach einer halben Löschung besteht das Konto ohnehin: der Hinweis soll bleiben.
  // Dass es das Konto gibt, sagt nicht, dass die Daten noch da sind: der Vermerk bleibt.
  if (note && note.user === user && !note.partial && !note.done && Math.abs(Date.now() - note.at) > UNDERWAY) write({ ...note, seen: true })
}
