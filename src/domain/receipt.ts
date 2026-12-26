/**
 * Quittung nach dem Speichern (Ergänzungspaket K01).
 *
 * «Bestätigt» heisst: genau der Stand, der jetzt auf diesem Gerät steht, ist
 * auch der gemeinsame Stand mit dem Konto. `pending` zählt Datensätze, deren
 * Inhalt davon abweicht (`countPending`, Vergleich je Inhalt): eine
 * Bestätigung für einen älteren Stand lässt den neueren darum offen. Gehört der
 * Bestand einem anderen Konto als dem angemeldeten, gilt nichts als bestätigt.
 *
 * Rein: kein Speicher, kein Netz. Der Abgleich selbst bleibt, wo er ist.
 */
export function receiptOf(s: { owner: string | null; foreign: boolean; syncedAt: string | null; halfway: boolean; pending: number; conflicts: number }): 'local' | 'confirmed' {
  return s.owner != null && !s.foreign && s.syncedAt != null && !s.halfway && s.pending === 0 && s.conflicts === 0 ? 'confirmed' : 'local'
}
