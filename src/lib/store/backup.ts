import type { HealthKeys } from '@/lib/health/crypto'
import { parseStoredData, type LoadReport } from './schema'
import { readRaw, type StoredData } from './localStore'
import type { AppliedEntry } from '@/domain/restore'
import { fingerprint } from '@/domain/fingerprint'
import { readOwnership, type Ownership } from '@/lib/supabase/syncState'

/**
 * Zweitschrift des Bestands in IndexedDB.
 *
 * Der `localStorage` ist der Arbeitsspeicher der App: synchron, sofort da,
 * und alle Lesepfade hängen daran. Er hat aber zwei Eigenschaften, die einen
 * Datenverlust ohne Vorwarnung erlauben — Browser räumen ihn unter
 * Speicherdruck weg, und «Websitedaten löschen» trifft ihn zuerst. Für
 * Messreihen, die über Jahre entstehen, ist das zu wenig.
 *
 * Deshalb geht jeder Schreibvorgang zusätzlich in IndexedDB. Gelesen wird von
 * dort nur, wenn der `localStorage` leer zurückkommt, obwohl eine Zweitschrift
 * existiert — dann war es eine Räumung, und der Bestand kehrt zurück.
 *
 * Die laufende Zweitschrift ist bewusst genau ein Datensatz unter einem festen
 * Schlüssel. Kein Verlauf, keine Versionsstände: sie soll den letzten Stand
 * halten, nicht ein zweites Datenmodell werden.
 */

const DB_NAME = 'kydon'
/** Der Name bis September 2026. Wird einmal umgezogen, dann gelöscht. */
const LEGACY_DB_NAME = 'baseline'
const DB_VERSION = 2
const STORE = 'snapshots'
/**
 * Der abgeleitete Schluessel der Gesundheitsschicht. Er liegt hier und nicht
 * im localStorage, weil ein CryptoKey dort nicht ablegbar waere — und weil er
 * als `extractable: false` erzeugt wird: benutzbar, aber nicht auslesbar.
 */
const KEY_STORE = 'healthKeys'
const KEY = 'current'

/** IndexedDB fehlt im privaten Modus mancher Browser und in Testumgebungen. */
function available(): boolean {
  return typeof indexedDB !== 'undefined'
}

function openDb(name: string = DB_NAME): Promise<IDBDatabase | null> {
  if (!available()) return Promise.resolve(null)
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest
    try {
      request = indexedDB.open(name, DB_VERSION)
    } catch {
      resolve(null)
      return
    }
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
      if (!db.objectStoreNames.contains(KEY_STORE)) db.createObjectStore(KEY_STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => resolve(null)
    // Ein blockierter Upgrade darf nicht ewig hängen bleiben.
    request.onblocked = () => resolve(null)
  })
}

function readRecord(db: IDBDatabase): Promise<BackupRecord | null> {
  return new Promise((resolve) => {
    try {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY)
      request.onsuccess = () => {
        const value = request.result as BackupRecord | undefined
        resolve(value && typeof value === 'object' && 'data' in value ? value : null)
      }
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.deleteDatabase(name)
      request.onsuccess = () => resolve()
      request.onerror = () => resolve()
      request.onblocked = () => resolve()
    } catch {
      resolve()
    }
  })
}

/**
 * Umzug der Zweitschrift vom alten Namen «baseline».
 *
 * Läuft nur, wenn die neue Datenbank noch keine Zweitschrift hat — also genau
 * dann, wenn der Umzug etwas zu tun hätte. Ein Öffnen legt eine Datenbank an,
 * die es nicht gab; deshalb wird die alte danach in jedem Fall gelöscht:
 * entweder war sie leer und ist damit nur ein Artefakt des Nachsehens, oder
 * ihr Inhalt liegt jetzt unter dem neuen Namen.
 */
async function migrateLegacyBackup(): Promise<BackupRecord | null> {
  const legacy = await openDb(LEGACY_DB_NAME)
  if (!legacy) return null
  const record = await readRecord(legacy)
  legacy.close()
  if (record) await writeBackup(record.data)
  await deleteDatabase(LEGACY_DB_NAME)
  return record
}

export interface BackupRecord {
  savedAt: string
  data: StoredData
  /** Fehlt in Zweitschriften von vor dem 22.12.2026. */
  ownership?: Ownership
}

/**
 * Zweitschrift schreiben. Schlägt sie fehl, ist das kein Fehler der Sitzung:
 * der `localStorage` trägt den Stand weiter. Der Rückgabewert sagt nur, ob es
 * geklappt hat.
 *
 * `over`: der Text im `localStorage`, den dieser Stand überholt ({@link OVERTAKEN}).
 * `at`: wann der Stand entstand; ein zurückgehaltener ist älter als sein Schreiben.
 */
export async function writeBackup(data: StoredData, over?: string | null, at = Date.now()): Promise<boolean> {
  const db = await openDb()
  if (!db) return false
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      const record: BackupRecord = { savedAt: new Date().toISOString(), data, ownership: readOwnership() }
      const store = tx.objectStore(STORE)
      let written = true
      if (over !== undefined) {
        store.put(record, KEY)
        store.put({ text: fingerprint(over), at } satisfies Overtaken, OVERTAKEN)
      } else {
        const note = store.get(OVERTAKEN)
        note.onsuccess = () => {
          // Ein zurückgehaltener Stand, den inzwischen ein anderes Fenster überholt hat: der neuere bleibt.
          // Der Text allein entscheidet das nicht: Wer eine Eingabe zurücknimmt, speichert ihn von neuem.
          const over = note.result as Overtaken | undefined
          written = over === undefined || over.at < at || over.text !== fingerprint(readRaw())
          if (!written) return
          store.put(record, KEY)
          store.delete(OVERTAKEN)
        }
      }
      tx.oncomplete = () => {
        db.close()
        resolve(written)
      }
      tx.onerror = () => {
        db.close()
        resolve(false)
      }
      tx.onabort = () => {
        db.close()
        resolve(false)
      }
    } catch {
      db.close()
      resolve(false)
    }
  })
}

/**
 * Zweitschrift gedrosselt schreiben (R11.7).
 *
 * Das Ablegen in IndexedDB klont den GANZEN Bestand synchron im Hauptthread:
 * bei einem Bestand an der Speichergrenze (≈ 5 Mio. Zeichen) rund 240 ms bei
 * 4× gedrosselter CPU, zusätzlich zu `JSON.stringify` und `setItem` des
 * `localStorage`. Ein Notizfeld, das je Tastendruck speichert, zahlte das bei
 * jedem Buchstaben.
 *
 * Deshalb: der erste Schreibvorgang geht sofort durch, weitere innerhalb von
 * `BACKUP_THROTTLE_MS` werden zu EINEM nachlaufenden zusammengefasst — mit dem
 * jeweils letzten Stand. Der `localStorage` bleibt davon unberührt und wird
 * weiter bei jeder Änderung synchron geschrieben; er ist der Arbeitsspeicher.
 * Die Zweitschrift hinkt höchstens so lange hinterher und wird beim Verlassen
 * der Seite (pagehide, Tab im Hintergrund) sofort nachgeschrieben.
 */
export const BACKUP_THROTTLE_MS = 1500
let pendingBackup: { data: StoredData; at: number } | null = null
let backupTimer: ReturnType<typeof setTimeout> | null = null
let lastBackupAt = Number.NEGATIVE_INFINITY
let flushHooked = false
/** Die letzte Zweitschrift trägt einen Vermerk ({@link OVERTAKEN}): Der nächste gespeicherte Stand muss ihn sofort löschen. */
let noted = false

export function scheduleBackup(data: StoredData): void {
  hookFlush()
  // Gedrosselt nach vergangener Zeit, nicht nach der Uhr: Geht die zurück, wartete die Zweitschrift sonst bis zu einer Stunde.
  const now = performance.now()
  if (noted || (backupTimer == null && now - lastBackupAt >= BACKUP_THROTTLE_MS)) {
    noted = false
    dropPendingBackup()
    lastBackupAt = now
    void writeBackup(data)
    return
  }
  pendingBackup = { data, at: Date.now() }
  if (backupTimer == null) backupTimer = setTimeout(flushBackup, Math.max(0, BACKUP_THROTTLE_MS - (now - lastBackupAt)))
}

/** Einen zurückgehaltenen Stand jetzt schreiben. */
export function flushBackup(): Promise<boolean> {
  if (backupTimer != null) {
    clearTimeout(backupTimer)
    backupTimer = null
  }
  const held = pendingBackup
  if (!held) return Promise.resolve(false)
  pendingBackup = null
  lastBackupAt = performance.now()
  return writeBackup(held.data, undefined, held.at)
}

/**
 * Diesen Stand sofort und ungedrosselt schreiben; ein zurückgehaltener älterer
 * Stand entfällt. Für den Fall, dass der `localStorage` ihn nicht mehr
 * aufnimmt (Quote voll) — dann ist die Zweitschrift die einzige Ablage.
 */
export async function backupNow(data: StoredData): Promise<boolean> {
  dropPendingBackup()
  noted = true
  lastBackupAt = performance.now()
  const ok = await writeBackup(data, readRaw())
  if (ok) openChannel()?.postMessage(null)
  return ok
}

/**
 * Ob die Zweitschrift den neueren Stand trägt.
 *
 * DER FEHLER, DEN DAS BEHEBT (R11.7): Ist die Quote des `localStorage` voll,
 * scheitert jedes Speichern; der alte Stand bleibt dort stehen, der neue
 * landet nur in IndexedDB. Beim nächsten Start galt der `localStorage` als
 * Wahrheit, die Zweitschrift wurde übergangen — und mit dem nächsten
 * Speichern überschrieben. Jede Eingabe nach Erreichen der Grenze ging so
 * beim Neustart verloren.
 *
 * Der Vermerk stand zuerst im `localStorage` und passte dort nicht mehr hinein,
 * wenn der bis aufs letzte Zeichen voll war. Jetzt liegt er neben der
 * Zweitschrift, in derselben Transaktion, und nennt den Fingerabdruck des
 * Textes, den sie überholt hat. Er gilt nur, solange genau der noch dasteht:
 * Gelingt ein späteres Speichern, ist er hinfällig.
 */
const OVERTAKEN = 'overtaken'
interface Overtaken {
  text: string
  at: number
}
/** So stand der Vermerk bis zum 23.12.2026 im `localStorage`. */
const NEWER_KEY = 'kydon.data.backupNewer'

export function clearBackupNewer(): void {
  try {
    localStorage.removeItem(NEWER_KEY)
  } catch {
    /* Ohne Speicher gibt es keine Marke. */
  }
}

/** `raw`: der Text im `localStorage`, bevor beim Laden etwas daran geändert wurde. */
export async function isBackupNewer(raw: string | null): Promise<boolean> {
  try {
    if (localStorage.getItem(NEWER_KEY) != null) return true
  } catch {
    return false
  }
  const over = await readSnapshot<Overtaken>(OVERTAKEN)
  return over != null && over.text === fingerprint(raw)
}

/**
 * Die anderen Fenster erfahren, dass der neueste Stand nur noch in der
 * Zweitschrift steht. Am `localStorage` sehen sie es nicht, denn der ändert
 * sich nicht: Ohne das schriebe das nächste seinen älteren Stand darüber.
 */
const CHANNEL = 'kydon.backup'
let channel: BroadcastChannel | null = null
const openChannel = () => (channel ??= typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL))

export function onBackupNewer(take: () => void): () => void {
  const here = openChannel()
  const heard = () => {
    // Was dieses Fenster noch zurückhält, ist damit überholt. Der Zeitpunkt allein sagt das nicht, wenn die Uhr dazwischen zurückging.
    dropPendingBackup()
    take()
  }
  here?.addEventListener('message', heard)
  return () => here?.removeEventListener('message', heard)
}

/**
 * Zurückgehaltenen Stand verwerfen — vor dem Löschen der Zweitschrift, und
 * wenn ein anderer Tab alles gelöscht hat (sonst schriebe der Zeitgeber
 * dieses Tabs den gelöschten Bestand zurück in die Zweitschrift).
 */
export function dropPendingBackup(): void {
  if (backupTimer != null) clearTimeout(backupTimer)
  backupTimer = null
  pendingBackup = null
}

function hookFlush(): void {
  if (flushHooked || typeof window === 'undefined') return
  flushHooked = true
  window.addEventListener('pagehide', () => void flushBackup())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushBackup()
  })
}

export async function readBackup(): Promise<BackupRecord | null> {
  const db = await openDb()
  if (!db) return null
  const record = await readRecord(db)
  db.close()
  if (record) return record
  // Nichts unter dem neuen Namen — vielleicht liegt es noch unter dem alten.
  return migrateLegacyBackup()
}

export async function clearBackup(): Promise<void> {
  // Ein noch ausstehender Stand darf das Löschen nicht überleben.
  dropPendingBackup()
  clearBackupNewer()
  const db = await openDb()
  if (!db) return
  try {
    const tx = db.transaction(STORE, 'readwrite')
    // Alles, auch die Sicherungen vor einer Wiederherstellung.
    tx.objectStore(STORE).clear()
    tx.oncomplete = () => db.close()
  } catch {
    db.close()
  }
  // Ein Gerät zu leeren heisst auch: nichts unter dem alten Namen zurücklassen.
  await deleteDatabase(LEGACY_DB_NAME)
}

/**
 * Sicherungen vor einer Wiederherstellung: der Bestand davor und was
 * zurückgespielt wurde. Die letzten drei bleiben; mit «alles löschen», dem
 * Räumen des Geräts und einem Bestandswechsel gehen sie.
 */
export interface RestorePoint {
  at: string
  before: StoredData
  applied: AppliedEntry[]
}

const POINT_PREFIX = 'restore:'
const POINTS_KEEP = 3

async function points<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore, done: (value: T) => void) => void, failed: T): Promise<T> {
  const db = await openDb()
  if (!db) return failed
  try {
    return await new Promise<T>((resolve) => {
      let result = failed
      const tx = db.transaction(STORE, mode)
      tx.oncomplete = () => resolve(result)
      tx.onerror = () => resolve(failed)
      tx.onabort = () => resolve(failed)
      work(tx.objectStore(STORE), (value) => (result = value))
    })
  } catch {
    return failed
  } finally {
    db.close()
  }
}

const isPoint = (key: IDBValidKey) => String(key).startsWith(POINT_PREFIX)

export function writeRestorePoint(point: RestorePoint): Promise<boolean> {
  return points('readwrite', (store, done) => {
    store.put(point, POINT_PREFIX + point.at)
    const keys = store.getAllKeys()
    keys.onsuccess = () => {
      for (const key of keys.result.filter(isPoint).sort().slice(0, -POINTS_KEEP)) store.delete(key)
      done(true)
    }
  }, false)
}

/** Die jüngste Sicherung vor einer Wiederherstellung. */
export function lastRestorePoint(): Promise<RestorePoint | null> {
  return points<RestorePoint | null>('readonly', (store, done) => {
    const keys = store.getAllKeys()
    keys.onsuccess = () => {
      const last = keys.result.filter(isPoint).sort().pop()
      if (last === undefined) return
      const value = store.get(last)
      value.onsuccess = () => done(value.result as RestorePoint)
    }
  }, null)
}

export function dropRestorePoint(at: string): Promise<boolean> {
  return points('readwrite', (store, done) => {
    store.delete(POINT_PREFIX + at)
    done(true)
  }, false)
}

export function clearRestorePoints(): Promise<boolean> {
  return points('readwrite', (store, done) => {
    const keys = store.getAllKeys()
    keys.onsuccess = () => {
      for (const key of keys.result.filter(isPoint)) store.delete(key)
      done(true)
    }
  }, false)
}

// Einzelne Ablagen unter eigenem Schlüssel (`unsent.ts`). Sie überdauern einen
// Bestandswechsel und gehen mit «alles löschen» und dem Räumen des Geräts.
export function writeSnapshot(key: string, value: unknown): Promise<boolean> {
  return points('readwrite', (store, done) => {
    store.put(value, key)
    done(true)
  }, false)
}

export function readSnapshot<T>(key: string): Promise<T | null> {
  return points<T | null>('readonly', (store, done) => {
    const value = store.get(key)
    value.onsuccess = () => done((value.result as T | undefined) ?? null)
  }, null)
}

export function dropSnapshot(key: string): Promise<boolean> {
  return points('readwrite', (store, done) => {
    store.delete(key)
    done(true)
  }, false)
}

export interface Recovery {
  data: StoredData
  report: LoadReport
  savedAt: string
  ownership: Ownership | null
}

/**
 * Wiederherstellung nach einer Räumung.
 *
 * Aufgerufen wird das nur, wenn der `localStorage` nichts hergab. Die
 * Zweitschrift durchläuft dieselbe Prüfung und Migration wie eine Importdatei —
 * sie kann aus einer älteren Fassung der App stammen, und ungeprüft
 * zurückzuschreiben hiesse, das Schema zu umgehen.
 */
export async function recoverFromBackup(): Promise<Recovery | null> {
  const record = await readBackup()
  if (!record) return null
  const { data, report } = parseStoredData(record.data)
  if (!data) return null
  return { data, report, savedAt: record.savedAt, ownership: record.ownership ?? null }
}

// =============================================================================
// Schluessel der Gesundheitsschicht
// =============================================================================
//
// Der Schluessel entsteht aus einer Phrase, die der Mensch verwahrt
// (src/lib/health/crypto.ts). Damit er nicht bei jedem Start neu eingetippt
// werden muss, liegt er hier — je Konto einer, und beim Abmelden oder
// Geraeteleeren ist er weg.
//
// WAS DAS SCHUETZT UND WAS NICHT: Er ist nicht auslesbar, auch nicht vom
// eigenen Code. Wer das entsperrte Geraet in die Hand bekommt, kann die
// Daten trotzdem sehen — dagegen hilft nur die Geraetesperre. Geschuetzt ist
// der Weg ueber den Server: dort liegt nur Chiffrat.

export async function putHealthKey(userId: string, key: HealthKeys): Promise<boolean> {
  const db = await openDb()
  if (!db) return false
  try {
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(KEY_STORE, 'readwrite')
      tx.oncomplete = () => resolve(true)
      tx.onerror = () => resolve(false)
      tx.onabort = () => resolve(false)
      tx.objectStore(KEY_STORE).put(key, userId)
    })
  } catch {
    return false
  } finally {
    db.close()
  }
}

export async function getHealthKey(userId: string): Promise<HealthKeys | null> {
  const db = await openDb()
  if (!db) return null
  try {
    return await new Promise<HealthKeys | null>((resolve) => {
      try {
        const request = db.transaction(KEY_STORE, 'readonly').objectStore(KEY_STORE).get(userId)
        request.onsuccess = () => resolve((request.result as HealthKeys | undefined) ?? null)
        request.onerror = () => resolve(null)
      } catch {
        resolve(null)
      }
    })
  } finally {
    db.close()
  }
}

export async function clearHealthKeys(): Promise<void> {
  const db = await openDb()
  if (!db) return
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(KEY_STORE, 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
      tx.onabort = () => resolve()
      tx.objectStore(KEY_STORE).clear()
    })
  } catch {
    /* Ohne IndexedDB gibt es nichts zu raeumen. */
  } finally {
    db.close()
  }
}
