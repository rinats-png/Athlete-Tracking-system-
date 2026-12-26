/**
 * Wem gehört der Bestand auf diesem Gerät, und darf er in dieses Konto? Rein.
 *
 * Der Bestand bleibt beim Abmelden liegen. Wer sich danach anmeldet, ist
 * nicht unbedingt derselbe Mensch. Übertragen wird deshalb nur, wenn die
 * Zugehörigkeit belegt ist; im Zweifel bleibt alles auf dem Gerät.
 */
export interface StoreOwner {
  id: string
  /** Falsch: gehört diesem Konto, aber ein anderes war seither hier angemeldet und kann etwas eingetragen haben. */
  proven: boolean
}

export type StoreVerdict =
  /** Belegt: darf ins Ziel (oder wird beim Wechsel durch dessen Bestand ersetzt). */
  | 'own'
  /** Nichts spricht dagegen, nichts belegt es: der Mensch muss es sagen. */
  | 'unknown'
  /** Gehört zu einem anderen Konto. Keine Rückfrage, die das umgehen könnte. */
  | 'foreign'
  /** Rest eines Teams, in dem gerade nicht gearbeitet wird. */
  | 'team'

export function judgeStore(input: {
  /** Angemeldetes Konto. */
  me: string
  /** Konto, in das übertragen würde: das eigene oder das des Teaminhabers. */
  target: string
  /** Gegen welches Konto dieser Bestand zuletzt abgeglichen wurde. */
  synced: string | null
  /** Vermerk, dass der Bestand aus einem Team stammt. */
  team: string | null
  owner: StoreOwner | null
  /** Unberührter Bestand: Es gibt nichts zu schützen. */
  blank: boolean
  /** Aus einer Datei eingelesen und noch nicht bestätigt: Der Stand des Abgleichs belegt dann nichts. */
  imported?: boolean
}): StoreVerdict {
  const { me, target, synced, team, owner, blank } = input
  if (blank) return 'own'
  const open = input.imported === true || (owner?.id === me && !owner.proven)
  // Ein Team-Bestand geht dorthin zurück, woher er kam. Der eigene Bestand des
  // Inhabers zählt nicht dazu: Den gleicht nur der Inhaber selbst ab.
  if (target !== me && (synced ?? team) === target) return open ? 'unknown' : 'own'
  const leaving = synced != null && synced !== me && team === synced
  if (owner && owner.id !== me && !(leaving && owner.id === team)) return 'foreign'
  if (team && team !== me && team !== synced) return 'team'
  // Zuletzt gegen ein anderes Konto abgeglichen: nur beim Verlassen eines
  // Teams bekannt, dass der Bestand ersetzt werden darf.
  if (synced && synced !== me) return leaving || owner?.proven ? 'own' : 'foreign'
  if (open) return 'unknown'
  if (synced === me || owner?.proven) return 'own'
  return 'unknown'
}

/**
 * Genügt die Bestätigung des angemeldeten Menschen? Nur wo etwas für ihn
 * spricht: Der Bestand war belegt seiner, oder er hat ihn selbst eingelesen.
 * Über einen Bestand ohne jeden Vermerk weiss KYDON nichts; ein Klick machte
 * ihn sonst zum Bestand dessen, der zufällig gerade angemeldet ist.
 */
export function mayClaim(me: string, verdict: StoreVerdict, owner: StoreOwner | null, importedBy: string | null): boolean {
  return verdict === 'unknown' && (owner?.id === me || importedBy === me || importedBy === IMPORT_OPEN)
}

/** Eingelesen in der laufenden Anmeldung: Seither hat niemand das Konto gewechselt. */
export const IMPORT_OPEN = '1'
