import { judgeStore, type StoreOwner, type StoreVerdict } from '@/domain/storeOwner'
import { recoverFromBackup } from './backup'
import { loadData, type StoredData } from './localStore'
import { emptyAthlete, parseAthlete } from './schema'
import { OWNER_KEY, markTeamStore, teamOfStore } from './teamOrigin'

/** Der Vermerk, zu welchem Konto der Bestand gehört. Die Regel steht in domain/storeOwner.ts. */

export function readOwner(): StoreOwner | null {
  try {
    const value = JSON.parse(localStorage.getItem(OWNER_KEY) ?? 'null') as Partial<StoreOwner> | null
    return typeof value?.id === 'string' && value.id ? { id: value.id, proven: value.proven === true } : null
  } catch {
    return null
  }
}

export function markOwner(id: string, proven: boolean): void {
  try {
    localStorage.setItem(OWNER_KEY, JSON.stringify({ id, proven }))
  } catch {
    /* Ohne Speicher bleibt auch kein Bestand liegen. */
  }
}

/** Unberührt: genau das, was ein frisches Gerät trägt. Strenger als `isBlankPlaceholder`. */
export function isUntouched(store: StoredData): boolean {
  // Durch dieselbe Prüfung, damit die Reihenfolge der Felder nicht zählt.
  const plain = (a: unknown) => JSON.stringify({ ...parseAthlete(a), createdAt: '' })
  return (
    store.testDays.length === 0 &&
    store.athletes.length > 0 &&
    store.athletes.every((a) => plain(a) === plain(emptyAthlete(a.id)))
  )
}

export function verdictFor(me: string, target: string, synced: string | null, blank: boolean): StoreVerdict {
  return judgeStore({ me, target, synced, team: teamOfStore(), owner: readOwner(), blank })
}

/**
 * Nach dem Anmelden. Was auf einem unberührten Gerät ab jetzt entsteht,
 * gehört zu diesem Konto. Lag schon etwas da, wird nur vermerkt, wer da war:
 * ein weiteres Konto bekommt den Bestand dann nicht, und dieses wird gefragt.
 */
export async function noteSignedIn(me: string, synced: string | null): Promise<void> {
  const loaded = loadData()
  // Ein geräumter Speicher kommt gleich aus der Zweitschrift zurück.
  const untouched = loaded.absent ? (await recoverFromBackup()) == null : isUntouched(loaded.data)
  if (untouched) {
    markOwner(me, true)
    markTeamStore(null)
  } else noteSignedOut(me, synced)
}

/** Beim Abmelden: der Stand des Abgleichs verschwindet, dieser Vermerk bleibt. */
export function noteSignedOut(me: string, synced: string | null): void {
  const foreignPool = synced != null && synced !== me
  if (!readOwner()) markOwner(foreignPool && teamOfStore() !== synced ? synced : me, synced === me)
}

/** Für jeden Weg, der eigene Angaben dieses Bestands im Namen des Kontos weitergibt. */
export const isProvenOwn = (me: string, synced: string | null): boolean => verdictFor(me, me, synced, false) === 'own'
