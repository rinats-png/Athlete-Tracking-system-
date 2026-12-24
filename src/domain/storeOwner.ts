/**
 * Wem gehört der Bestand auf diesem Gerät, und darf er in dieses Konto? Rein.
 *
 * Der Bestand bleibt beim Abmelden liegen. Wer sich danach anmeldet, ist
 * nicht unbedingt derselbe Mensch. Übertragen wird deshalb nur, wenn die
 * Zugehörigkeit belegt ist; im Zweifel bleibt alles auf dem Gerät.
 */
export interface StoreOwner {
  id: string
  /** Falsch: dieses Konto war zuletzt angemeldet, der Bestand lag aber schon da. */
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
}): StoreVerdict {
  const { me, target, synced, team, owner, blank } = input
  if (blank) return 'own'
  // Ein Team-Bestand geht dorthin zurück, woher er kam.
  if (target !== me && (synced ?? team ?? owner?.id) === target) return 'own'
  const leaving = synced != null && synced !== me && team === synced
  if (owner && owner.id !== me && !(leaving && owner.id === team)) return 'foreign'
  if (team && team !== me && team !== synced) return 'team'
  // Zuletzt gegen ein anderes Konto abgeglichen: nur beim Verlassen eines
  // Teams bekannt, dass der Bestand ersetzt werden darf.
  if (synced && synced !== me) return leaving || owner?.proven ? 'own' : 'foreign'
  if (synced === me || owner?.proven) return 'own'
  return 'unknown'
}
