import { IMPORT_OPEN, judgeStore, type StoreOwner, type StoreVerdict } from '@/domain/storeOwner'
import { recoverFromBackup } from './backup'
import { loadData, type StoredData } from './localStore'
import { dropReplaced } from './replacedCopy'
import { emptyAthlete, parseAthlete } from './schema'
import { OWNER_KEY, SYNC_USER_KEY, importedBy, markImported, markTeamStore, teamOfStore } from './teamOrigin'

/** Der Vermerk, zu welchem Konto der Bestand gehört. Die Regel steht in domain/storeOwner.ts. */

export function readOwner(): StoreOwner | null {
  try {
    const value = JSON.parse(localStorage.getItem(OWNER_KEY) ?? 'null') as Partial<StoreOwner> | null
    if (typeof value?.id === 'string' && value.id) return { id: value.id, proven: value.proven === true }
    // Bestände der Fassung davor: Sie glich nur mit diesem Konto ab und hielt jedes andere an.
    const synced = localStorage.getItem(SYNC_USER_KEY)
    return synced ? { id: synced, proven: true } : null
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
  if (proven) markImported(null)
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
  return judgeStore({ me, target, synced, team: teamOfStore(), owner: readOwner(), blank, imported: importedBy() != null })
}

/**
 * Nach dem Anmelden. Was auf einem unberührten Gerät ab jetzt entsteht,
 * gehört zu diesem Konto. Lag schon etwas von einem anderen Konto da, bleibt
 * es dessen Bestand; es wird aber gefragt, bevor er wieder hinausgeht: Der
 * Vermerk gilt dem Bestand, nicht dem einzelnen Eintrag.
 */
export async function noteSignedIn(me: string, synced: string | null): Promise<void> {
  // Kontowechsel: Die Kopien des vorigen Kontos gehen.
  dropReplaced((c) => c.owner === me)
  const loaded = loadData()
  // Aus einer neueren Fassung: Hier unlesbar, aber nicht leer. Nichts ändern.
  if (loaded.report.fromNewerVersion) return
  // Ein geräumter Speicher kommt gleich aus der Zweitschrift zurück.
  const untouched = loaded.absent ? (await recoverFromBackup()) == null : isUntouched(loaded.data)
  if (untouched) {
    markOwner(me, true)
    markTeamStore(null)
    return
  }
  // Wer eingelesen hat, steht nur fest, wenn derselbe Mensch zurückkommt.
  if (importedBy() === IMPORT_OPEN && synced !== me) markImported(synced ?? '-')
  const owner = readOwner()
  if (owner && owner.id !== me) markOwner(owner.id, false)
  else noteSignedOut(me, synced)
}

/**
 * Beim Abmelden: der Stand des Abgleichs verschwindet, dieser Vermerk bleibt.
 * Vermerkt wird nur, was belegt ist. Wer bloss angemeldet war, wird nicht zum
 * Eigentümer eines Bestands, der schon dalag.
 */
export function noteSignedOut(me: string, synced: string | null): void {
  if (importedBy() === IMPORT_OPEN) markImported(me)
  if (readOwner() || synced == null || importedBy()) return
  if (synced === me) markOwner(me, true)
  else if (teamOfStore() !== synced) markOwner(synced, false)
}

/**
 * Für jeden Weg, der eigene Angaben dieses Bestands im Namen des Kontos
 * weitergibt. Ein Team-Bestand ist nie der eigene, auch wenn er beim Abgleich
 * ersetzt werden dürfte.
 */
export const isProvenOwn = (me: string, synced: string | null): boolean => (synced == null || synced === me) && verdictFor(me, me, synced, false) === 'own'
