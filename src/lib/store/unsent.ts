import type { StoredData } from './localStore'
import { STORAGE_PREFIX } from './migrateStorage'
import { clearedSince, clearingMark, dropBackup, dropSnapshot, readSnapshot, writeSnapshot, type Recovery } from './backup'
import { printOf, readSyncOwner } from '@/lib/supabase/syncState'
import { LIST_AREAS, listOf } from '@/domain/syncRecords'
import { isBlankPlaceholder } from './placeholder'
import { storedUser } from '@/lib/supabase/session'

/**
 * Ungesendetes, das auf diesem Gerät gesichert wurde, bevor es dort nicht mehr
 * stünde (`domain/unsent.ts`): beim Wechsel des Bestands, oder weil ein anderes
 * Gerät den Athleten gelöscht hat. Dazu Zweitschriften, die niemandem zuzuordnen
 * sind ({@link setAside}). Der Inhalt liegt in IndexedDB, hier steht nur,
 * dass es ihn gibt. Er wird nie abgeglichen: als Datei speichern oder
 * verwerfen entscheidet der Mensch, für den er gesichert wurde.
 */
export interface UnsentCopy {
  at: string
  count: number
  /** Konto, das beim Wechsel angemeldet war. */
  user: string
  /** Fingerabdruck des Kontos, zu dem der Bestand gehört (für die Datei). Leer: das weiss niemand. */
  owner: string
  /** Anderswo gelöscht: wer, und der Fingerabdruck des gesicherten Stands — ein zweiter Anlauf legt nichts doppelt ab. */
  deleted?: { id: string; name: string; print: string }
  /**
   * `store`: der ganze Bestand, beiseitegelegt, weil hier ein anderes Konto begonnen hat.
   * `entered`: eingetragen, während auf dem Gerät der Bestand eines anderen Kontos lag.
   * `gone`: eingetragen für jemanden, der auf einem anderen Gerät schon gelöscht war.
   */
  kind?: 'store' | 'entered' | 'gone'
  /** Für wen die Einträge sind: die ersten Namen, und wie viele Personen es noch sind. */
  who?: { names: string[]; more: number }
}

export const UNSENT_KEY = `${STORAGE_PREFIX}unsent.v1`
const EVENT = 'kydon:unsent'
export const unsentSlot = (at: string) => `unsent:${at}`

/** Alle Sicherungen auf dem Gerät, gleich für wen. */
export function copiesHere(): UnsentCopy[] {
  try {
    const list = JSON.parse(localStorage.getItem(UNSENT_KEY) ?? '[]') as UnsentCopy[]
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

/** Vorgabe: wer angemeldet ist — auch, wenn der Bestand einem anderen Konto gehört. */
export function readUnsent(user: string | null = storedUser()?.id ?? readSyncOwner()): UnsentCopy[] {
  return user == null ? [] : copiesHere().filter((c) => c.user === user)
}

function writeList(change: (list: UnsentCopy[]) => UnsentCopy[]): boolean {
  try {
    localStorage.setItem(UNSENT_KEY, JSON.stringify(change(copiesHere())))
    window.dispatchEvent(new Event(EVENT))
    return true
  } catch {
    return false
  }
}

/** Drei Namen genügen zum Wiedererkennen. */
function whoIn(data: StoredData): UnsentCopy['who'] {
  const names = data.athletes.map((a) => (a.name || a.profile.firstName || '').trim()).filter(Boolean)
  return names.length > 0 ? { names: names.slice(0, 3), more: Math.max(0, data.athletes.length - 3) } : undefined
}

/** Erst der Inhalt, dann der Eintrag. `false`: nicht gesichert — dann darf der Bestand nicht geräumt werden. */
export async function keepUnsent(copy: UnsentCopy, data: StoredData): Promise<boolean> {
  const slot = unsentSlot(copy.at)
  const mark = clearingMark()
  if (!(await writeSnapshot(slot, data))) return false
  // Währenddessen geräumt: dann gehört auch das weg, was eben noch hineinkam.
  if (clearedSince(mark, slot)) {
    await dropSnapshot(slot)
    return false
  }
  return writeList((list) => [...list.filter((c) => c.at !== copy.at), { ...copy, who: whoIn(data) }])
}

export const unsentData = (at: string): Promise<StoredData | null> => readSnapshot<StoredData>(unsentSlot(at))

export async function dropUnsent(at: string): Promise<void> {
  await dropSnapshot(unsentSlot(at))
  writeList((list) => list.filter((c) => c.at !== at))
}

/** Mit «alles löschen» geht der Inhalt (`clearBackup`) — dann auch die Einträge dazu, ausser den genannten. */
export function forgetUnsent(keep: (copy: Pick<UnsentCopy, 'user'>) => boolean = () => false): void {
  writeList((list) => list.filter(keep))
  writeEntering(readEntering().filter((e) => keep(e.copy)))
}

/**
 * Was gerade eingetragen wurde und noch nicht in seiner Sicherung liegt.
 *
 * DER FEHLER, DEN DAS BEHEBT: die Sicherung liegt in IndexedDB, und dorthin ist
 * es immer ein Umweg. Lud jemand gleich nach dem Speichern neu, war die Eingabe
 * weg. Hier steht sie sofort und so lange, bis die Sicherung sie hat; der nächste
 * Start führt es zu Ende (`foreignKeep.ts`).
 */
export interface Entering {
  id: string
  /** Die Sicherung, in die es gehört. */
  copy: Omit<UnsentCopy, 'count'>
  more: StoredData
  /** In welchem Reiter und wann: ein anderer mischt sich nicht ein, solange dieser vielleicht noch dran ist. */
  tab: string
  since: number
}
export const ENTERING_KEY = `${STORAGE_PREFIX}unsent.entering.v1`
export function readEntering(): Entering[] {
  try {
    const list = JSON.parse(localStorage.getItem(ENTERING_KEY) ?? '[]') as unknown
    return Array.isArray(list) ? (list as Entering[]) : []
  } catch {
    return []
  }
}
export function writeEntering(list: Entering[]): void {
  try {
    if (list.length > 0) localStorage.setItem(ENTERING_KEY, JSON.stringify(list))
    else localStorage.removeItem(ENTERING_KEY)
  } catch {
    /* Kein Platz: dann bleibt der Umweg über IndexedDB allein. */
  }
}

export function onUnsentChange(listener: () => void): () => void {
  window.addEventListener(EVENT, listener)
  return () => window.removeEventListener(EVENT, listener)
}

/**
 * Eine Zweitschrift, die nicht zu dem gehört, der hier arbeitet, oder deren
 * Besitzer niemand kennt: nicht übernehmen — der nächste Abgleich trüge sie in
 * ein fremdes Konto —, aber auch nicht vom nächsten Speichern überschreiben
 * lassen. Sie liegt danach als eigene Sicherung bereit.
 */
export async function setAside({ data, savedAt, ownership }: Recovery): Promise<void> {
  const user = ownership?.user ?? storedUser()?.id
  if (!user) return
  // Ohne gemeinsamen Stand zählt alles; ein leerer Bestand ist nicht der Rede wert.
  // Gezählt wird hier und nicht mit `domain/unsent.ts`: der Baustein liesse auf das Netz warten, und
  // bis dahin überschriebe der Bestand des neuen Kontos die Zweitschrift.
  const count = data.testDays.length + data.athletes.reduce((n, a) => (isBlankPlaceholder(a) ? n : n + 1 + LIST_AREAS.reduce((m, area) => m + listOf(a, area).length, 0)), 0)
  const owner = ownership?.user ? printOf(ownership.pool ?? ownership.user) : ''
  if (count === 0 || (await keepUnsent({ at: savedAt, count, user, owner }, data))) await dropBackup(savedAt)
}
