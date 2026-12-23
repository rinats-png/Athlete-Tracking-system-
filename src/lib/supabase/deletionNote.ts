import { setWithReserve } from './session'

/**
 * «Konto löschen» ist unterwegs oder kam ohne klare Antwort zurück.
 *
 * DER FEHLER, DEN DAS BEHEBT: der Dienst hatte gelöscht, die Antwort ging
 * verloren, und beim zweiten Versuch gab es die Sitzung nicht mehr. Das Gerät
 * behielt alles, und neu anmelden konnte sich dafür niemand. Der Vermerk steht
 * vor der Anfrage und fällt erst, wenn feststeht, ob es das Konto noch gibt.
 * Allein aus einer abgelaufenen Sitzung folgt nichts.
 */
const KEY = 'kydon.account.deleting.v1'
/** So lange kann eine Anfrage noch in Arbeit sein: dass es das Konto eben noch gab, sagt dann nichts. */
const UNDERWAY = 5 * 60_000

function read(): { user: string; at: number } | null {
  try {
    const note = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { user?: unknown; at?: unknown } | null
    return typeof note?.user === 'string' ? { user: note.user, at: Number(note.at) || 0 } : null
  } catch {
    return null
  }
}
export function noteDeletion(user: string): void {
  try {
    setWithReserve(KEY, JSON.stringify({ user, at: Date.now() }))
  } catch {
    /* Kein Platz: dann bleibt nur die Meldung dieses Versuchs. */
  }
}
/** Das Konto, von dem niemand weiss, ob es noch besteht. */
export const unclearDeletion = (): string | null => read()?.user ?? null

/** Es besteht noch: der Dienst hat genau diesen Versuch beantwortet, oder jemand hat sich eben damit angemeldet. */
export function accountExists(user: string | undefined): void {
  if (!user || unclearDeletion() !== user) return
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* Ohne Speicher gibt es keinen Vermerk. */
  }
}
/** Der Dienst kennt das Konto. Das zählt erst, wenn kein Versuch mehr unterwegs sein kann. */
export function accountSeen(user: string): void {
  const note = read()
  if (note && Math.abs(Date.now() - note.at) > UNDERWAY) accountExists(user)
}
