import type { HealthKeys } from '@/lib/health/crypto'
import { CURRENT_SCHEMA_VERSION, parseStoredData, type LoadReport } from './schema'
import { readRaw, STORAGE_KEY, type StoredData } from './localStore'
import type { AppliedEntry } from '@/domain/restore'
import { fingerprint } from '@/domain/fingerprint'
import { goneKey, withoutGone } from '@/domain/gone'
import { foreignHere, readEpoch, readOwnership, readSyncOwner, renewEpoch, type Ownership } from '@/lib/supabase/syncState'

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
/**
 * So hiess die Zweitschrift bis zum 23.12.2026 in jeder Fassung der App.
 *
 * DER FEHLER, DEN DAS BEHEBT: Lief in einem zweiten Fenster noch eine ältere
 * Fassung, schrieb sie ihren Arbeitsstand über `localStorage` UND Zweitschrift.
 * War das neuere Fenster schon zu, stand eine Messung von dort nirgends mehr.
 * Jetzt hat jede Bestandsfassung ihre eigene ({@link OWN}); die unter dem alten
 * Schlüssel wird weiter gelesen.
 *
 * Der alte Schlüssel ist ausserdem das Zeichen, dass niemand geräumt hat: Eine
 * ältere Fassung löscht beim Leeren des Geräts nur ihn. Fehlt er, gilt keine der
 * übrigen. Darum legt {@link writeBackup} dort einen leeren Platzhalter ab, den
 * ältere Fassungen übergehen.
 */
const KEY = 'current'
const OWN = `${KEY}:${CURRENT_SCHEMA_VERSION}`
/** Die Bestandsfassung einer Zweitschrift; `null`: etwas anderes. */
const slotVersion = (key: IDBValidKey): number | null => (key === KEY ? 0 : /^current:\d+$/.test(String(key)) ? Number(String(key).slice(KEY.length + 1)) : null)
export const isSlot = (key: IDBValidKey) => slotVersion(key) !== null
const isRecord = (value: unknown): value is BackupRecord => value != null && typeof value === 'object' && 'data' in value
/** Die jüngste Zweitschrift unter diesen Ablagen, gleich welcher Fassung. Ohne den alten Schlüssel hat jemand geräumt: dann keine. */
export function youngest(slots: [IDBValidKey, unknown][]): BackupRecord | undefined {
  if (!slots.some(([key]) => key === KEY)) return undefined
  return slots.reduce<BackupRecord | undefined>((best, [key, value]) => (isSlot(key) && isRecord(value) && (!best || value.savedAt > best.savedAt) ? value : best), undefined)
}
/** Alle laufenden Zweitschriften mit ihren Schlüsseln, in einer offenen Transaktion. */
export function readSlots(store: IDBObjectStore, take: (slots: [IDBValidKey, unknown][]) => void): void {
  const keys = store.getAllKeys(IDBKeyRange.bound(KEY, `${KEY}:~`))
  const values = store.getAll(IDBKeyRange.bound(KEY, `${KEY}:~`))
  values.onsuccess = () => take(keys.result.map((key, i) => [key, values.result[i] as unknown]))
}
/**
 * Mit dem Platzwechsel (`parkedStore.ts`) wechselt der Räumungsstand; der
 * Bestand ist derselbe geblieben. Die eigene Zweitschrift zieht mit, sonst
 * gälte sie danach als fremd ({@link ownStand}).
 */
export function carryEpoch(store: IDBObjectStore, before: string | undefined): void {
  const value = store.get(OWN)
  value.onsuccess = () => {
    if (before && isRecord(value.result) && value.result.epoch === before) store.put({ ...value.result, epoch: readEpoch() }, OWN)
  }
}
/**
 * Was hier gelöscht ist, geht auch aus den Zweitschriften der übrigen Fassungen.
 * Sie selbst bleiben: Ein Fenster mit älterer Fassung braucht seine noch.
 *
 * DER FEHLER, DEN DAS BEHEBT: Nach dem Aktualisieren schreibt niemand mehr die
 * der vorigen Fassung. Wer danach eine Person löschte, deren Name und Angaben
 * standen dort weiter.
 */
function clearGone(store: IDBObjectStore, data: StoredData): void {
  readSlots(store, (slots) => {
    for (const [key, record] of slots) {
      if (key === OWN || !isSlot(key) || !isRecord(record)) continue
      const left = withoutGone(record.data, data)
      if (left === record.data) continue
      if (left) store.put({ ...record, data: left }, key)
      else if (key === KEY) store.put({}, KEY)
      else store.delete(key)
    }
  })
}
/** Für welche Löschungen {@link clearGone} schon lief: Es liest jede Zweitschrift ganz, also nicht bei jedem Buchstaben. */
let clearedGone = ''
/** Was für ein Konto wartet, das gerade nicht hier arbeitet; dahinter seine Kennung (`place.ts`). */
export const PARKED = 'parked:'

/**
 * Was hier noch zu räumen ist.
 *
 * DER FEHLER, DEN DAS BEHEBT: beim Leeren des Geräts war der `localStorage`
 * leer, IndexedDB noch nicht. Ging das Fenster in diesem Augenblick zu, blieben
 * Zweitschrift, Sicherungen und Gesundheitsschlüssel liegen, und der nächste
 * Start holte den Bestand zurück. Darum steht der Vermerk, bevor etwas gelöscht
 * wird, und fällt erst, wenn es weg ist; bis dahin liest hier niemand.
 */
export interface Clearing {
  /** Nur diese Ablagen. */
  only?: string[]
  /** Alle bis auf diese. */
  except?: string[]
  /** Dabei bleibt, was für andere Konten wartet (`place.ts`): nur der Platz dieses Kontos geht. */
  places?: string
  /** Dazu die Gesundheitsschlüssel: alle, oder der eines Kontos. */
  keys?: true | string
}
export const CLEARING_KEY = 'kydon.clearing.v1'
type Noted = Clearing & { id: string }

function readClearings(): Noted[] {
  try {
    const list = JSON.parse(localStorage.getItem(CLEARING_KEY) ?? '[]') as unknown
    return Array.isArray(list) ? (list as Noted[]) : []
  } catch {
    return []
  }
}

/** Vormerken, sofort und ohne zu warten. `false`: kein Platz. */
export function noteClearing(what: Clearing): boolean {
  try {
    localStorage.setItem(CLEARING_KEY, JSON.stringify([...readClearings(), { ...what, id: `${Date.now()}-${Math.random()}` }]))
    return true
  } catch {
    return false
  }
}

export const clearingOpen = (): boolean => readClearings().length > 0

/** Zu Ende räumen, was vorgemerkt ist: nach dem Vormerken und bei jedem Start. */
export async function finishClearing(): Promise<void> {
  if (!clearingOpen()) return
  if (available()) (await openDb())?.close()
  // Ohne IndexedDB liegt dort auch nichts.
  else localStorage.removeItem(CLEARING_KEY)
}

async function clearIn(db: IDBDatabase): Promise<boolean> {
  const due = await new Promise<Noted[] | null>((resolve) => {
    try {
      let list: Noted[] = []
      const tx = db.transaction([STORE, KEY_STORE], 'readwrite')
      tx.oncomplete = () => resolve(list)
      tx.onerror = () => resolve(null)
      tx.onabort = () => resolve(null)
      const store = tx.objectStore(STORE)
      const all = store.getAllKeys()
      all.onsuccess = () => {
        // Erst hier gelesen: hat ein anderes Fenster schon geräumt, steht vielleicht Neues da.
        list = readClearings()
        for (const { only, except, places, keys } of list) {
          const goes = (slot: string) => (only ? only.includes(slot) : except && !except.includes(slot) && !(places != null && slot.startsWith(PARKED) && slot !== PARKED + places))
          for (const key of all.result) if (goes(String(key))) store.delete(key)
          if (keys === true) tx.objectStore(KEY_STORE).clear()
          else if (keys) {
            tx.objectStore(KEY_STORE).delete(keys)
            // Ein gelöschtes Konto hinterlässt keine Zweitschrift, auch keine aus einer älteren Fassung, die niemanden nennt.
            dropSlots(store, (record, key) => (record.ownership?.user ? record.ownership.user === keys : key !== OWN))
          }
        }
      }
    } catch {
      resolve(null)
    }
  })
  if (!due) return false
  // Ein Gerät zu leeren heisst auch: nichts unter dem alten Namen zurücklassen.
  if (due.some((c) => c.except)) await deleteDatabase(LEGACY_DB_NAME)
  const done = new Set(due.map((c) => c.id))
  const rest = readClearings().filter((c) => !done.has(c.id))
  if (rest.length > 0) localStorage.setItem(CLEARING_KEY, JSON.stringify(rest))
  else localStorage.removeItem(CLEARING_KEY)
  return true
}

/** IndexedDB fehlt im privaten Modus mancher Browser und in Testumgebungen. */
function available(): boolean {
  return typeof indexedDB !== 'undefined'
}

/** Der einzige Eingang zur Zweitschrift: was noch zu räumen ist, geht zuerst ({@link noteClearing}). */
async function openDb(): Promise<IDBDatabase | null> {
  const db = await openNamed(DB_NAME)
  if (!db || !clearingOpen() || (await clearIn(db))) return db
  db.close()
  return null
}

function openNamed(name: string): Promise<IDBDatabase | null> {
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

/** Zweitschriften entfernen, auf die `goes` zutrifft. */
function dropSlots(store: IDBObjectStore, goes: (record: BackupRecord, key: IDBValidKey) => boolean): void {
  const keys = store.getAllKeys()
  keys.onsuccess = () => {
    for (const key of keys.result.filter(isSlot)) {
      const value = store.get(key)
      value.onsuccess = () => {
        if (!isRecord(value.result) || !goes(value.result, key)) return
        // Der Platzhalter bleibt: Die übrigen gelten weiter.
        if (key === KEY) store.put({}, KEY)
        else store.delete(key)
      }
    }
  }
}

/** Die jüngste Zweitschrift, die diese Fassung lesen kann. */
function readRecord(db: IDBDatabase): Promise<BackupRecord | null> {
  return new Promise((resolve) => {
    try {
      let latest: BackupRecord | null = null
      const tx = db.transaction(STORE, 'readonly')
      const store = tx.objectStore(STORE)
      const keys = store.getAllKeys()
      keys.onsuccess = () => {
        if (!keys.result.includes(KEY)) return
        for (const key of keys.result) {
          const version = slotVersion(key)
          if (version === null || version > CURRENT_SCHEMA_VERSION) continue
          const value = store.get(key)
          value.onsuccess = () => {
            if (isRecord(value.result) && (!latest || value.result.savedAt > latest.savedAt)) latest = value.result
          }
        }
      }
      tx.oncomplete = () => resolve(latest)
      tx.onerror = () => resolve(null)
      tx.onabort = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

/**
 * Der letzte Stand, den diese Fassung hier gespeichert hat — für den Start,
 * wenn im `localStorage` der einer älteren steht. `null`, wenn er nicht
 * nachweislich zum selben Bestand desselben Kontos gehört: Der Räumungsstand
 * (`readEpoch`) wechselt, sobald jemand den Bestand ersetzt oder das Gerät leert.
 */
export async function ownStand(): Promise<StoredData | null> {
  const owner = readSyncOwner()
  const epoch = readEpoch()
  if (!owner || !epoch) return null
  const record = await withSnapshots<BackupRecord | null>('readonly', (store, done) => {
    const sign = store.getKey(KEY)
    sign.onsuccess = () => {
      if (sign.result === undefined) return
      const value = store.get(OWN)
      value.onsuccess = () => done(isRecord(value.result) ? value.result : null)
    }
  }, null)
  const pool = readOwnership().pool
  if (!record || record.epoch !== epoch || record.ownership?.user !== owner || (pool != null && record.ownership.pool != null && record.ownership.pool !== pool)) return null
  return parseStoredData(record.data).data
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
  const legacy = await openNamed(LEGACY_DB_NAME)
  if (!legacy) return null
  const record = await readRecord(legacy)
  legacy.close()
  // Umziehen heisst nicht zuordnen: wem dieser Stand gehört, hat ihm niemand mitgegeben.
  if (record) await writeBackup(record.data, { ownership: record.ownership })
  await deleteDatabase(LEGACY_DB_NAME)
  return record
}

export interface BackupRecord {
  savedAt: string
  data: StoredData
  /** Fehlt in Zweitschriften von vor dem 22.12.2026. */
  ownership?: Ownership
  /** Der Räumungsstand, unter dem er entstand ({@link ownStand}). */
  epoch?: string | null
}

/**
 * Ob auf dem Gerät später noch der Bestand liegt, der jetzt da ist.
 *
 * DER FEHLER, DEN DAS BEHEBT: ein zweites Fenster legte eben seine Zweitschrift
 * ab, als hier das Gerät geleert oder das Konto gelöscht wurde. Antwortete
 * IndexedDB ihm erst danach, lag der gelöschte Bestand wieder da. Ebenso, wenn
 * es erst danach anfing: Sein zurückgehaltener Stand kann vor der Nachricht
 * dran sein, dass geräumt wurde. Darum zählt, ob dieses Fenster hier je einen
 * Bestand gesehen hat, nicht nur, ob beim Anfangen einer da war.
 */
const storeHere = (): boolean => {
  try {
    return localStorage.getItem(STORAGE_KEY) != null
  } catch {
    return true
  }
}
let seenStore = storeHere()
function sameStore(): () => boolean {
  const here = storeHere
  const had = (seenStore ||= here())
  const owner = readSyncOwner()
  // Wechselt hier gerade das Konto, liegt der Bestand schon auf seinem Platz (`parkedStore.ts`).
  return () => foreignHere() !== 'window' && (!had || here()) && (owner == null || readSyncOwner() === owner)
}

/**
 * Zweitschrift schreiben. Schlägt sie fehl, ist das kein Fehler der Sitzung:
 * der `localStorage` trägt den Stand weiter. Der Rückgabewert sagt nur, ob es
 * geklappt hat.
 *
 * `ownership`: wem der Stand gehört; ohne Angabe dem, dem der Bestand jetzt gehört.
 * `over`: der Text im `localStorage`, den dieser Stand überholt ({@link OVERTAKEN}).
 * `known`: der Vermerk, den dieses Fenster kannte, als der Stand entstand.
 * `yielding`: trägt die Zweitschrift einen neueren Stand als der `localStorage`, bleibt sie.
 */
export async function writeBackup(data: StoredData, how: { ownership?: Ownership; over?: string | null; known?: string; yielding?: true } = {}): Promise<boolean> {
  const ownership = 'ownership' in how ? how.ownership : readOwnership()
  const { over, known } = how
  const gone = `${ownerKey(ownership)}/${goneKey(data)}`
  const stillHere = sameStore()
  // Nur, wo ein Bestand mit Besitzer liegt: Auf einem eben geleerten Gerät entsteht nichts Neues.
  const epoch = readEpoch() ?? (readRaw() != null && readSyncOwner() != null ? renewEpoch() : null)
  const db = await openDb()
  if (!db) return false
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      const record: BackupRecord = { savedAt: new Date().toISOString(), data, ownership, epoch }
      const store = tx.objectStore(STORE)
      let written = false
      const note = store.get(OVERTAKEN)
      note.onsuccess = () => {
        // Erst wenn die Transaktion läuft: räumt gerade ein anderes Fenster, kommt sie nach seiner.
        if (!stillHere()) return
        const before = note.result as Overtaken | undefined
        // Die Zweitschrift einer neueren Fassung überschreibt diese nie: Am `localStorage`, der voll ist, sieht man sie nicht.
        if (isNewer(before)) return newerFound()
        if (over !== undefined) store.put({ text: fingerprint(over), id: known!, version: CURRENT_SCHEMA_VERSION } satisfies Overtaken, OVERTAKEN)
        else {
          // Ein zurückgehaltener Stand, den inzwischen ein anderes Fenster überholt hat: der neuere bleibt.
          // Der Text allein entscheidet das nicht: Wer eine Eingabe zurücknimmt, speichert ihn von neuem. Die
          // Uhr auch nicht, sie kann zurückgehen. Wer zurücknimmt, kannte den Vermerk; der Zurückgehaltene nicht.
          if (before !== undefined && before.text === fingerprint(readRaw()) && (how.yielding || before.id !== known)) return
          store.delete(OVERTAKEN)
        }
        store.put(record, OWN)
        const sign = store.getKey(KEY)
        sign.onsuccess = () => {
          if (sign.result !== undefined) return
          // Eine ältere Fassung hat geräumt: Was von früher noch daneben liegt, geht jetzt auch.
          dropSlots(store, (_, key) => key !== OWN)
          store.put({}, KEY)
        }
        // Gehört das Gerät jetzt einem anderen Bestand, geht, was vom vorigen noch unter älteren Schlüsseln steht.
        if (ownership?.user && ownerKey(ownership) !== keptOwner) {
          dropSlots(store, (r, key) => key !== OWN && r.ownership?.user != null && (r.ownership.user !== ownership.user || (r.ownership.pool != null && ownership.pool != null && r.ownership.pool !== ownership.pool)))
        }
        if (gone !== clearedGone) clearGone(store, data)
        written = true
      }
      tx.oncomplete = () => {
        db.close()
        if (written) {
          keptOwner = ownerKey(ownership)
          clearedGone = gone
        }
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
let pendingBackup: { data: StoredData; known: string | undefined } | null = null
let backupTimer: ReturnType<typeof setTimeout> | null = null
let lastBackupAt = Number.NEGATIVE_INFINITY
let flushHooked = false
/** Die letzte Zweitschrift trägt einen Vermerk ({@link OVERTAKEN}): Der nächste gespeicherte Stand muss ihn sofort löschen. */
let noted = false
/** Der letzte Vermerk, den dieses Fenster gesetzt oder gelesen hat. */
let known: string | undefined

export function scheduleBackup(data: StoredData): void {
  hookFlush()
  // Gedrosselt nach vergangener Zeit, nicht nach der Uhr: Geht die zurück, wartete die Zweitschrift sonst bis zu einer Stunde.
  const now = performance.now()
  if (noted || (backupTimer == null && now - lastBackupAt >= BACKUP_THROTTLE_MS)) {
    noted = false
    dropPendingBackup()
    lastBackupAt = now
    void writeBackup(data, { known })
    return
  }
  pendingBackup = { data, known }
  if (backupTimer == null) backupTimer = setTimeout(flushBackup, Math.max(0, BACKUP_THROTTLE_MS - (now - lastBackupAt)))
}

/** Mit welcher Zugehörigkeit diese Sitzung die Zweitschrift zuletzt geschrieben hat. */
let keptOwner: string | null = null
const ownerKey = (o: Ownership | undefined): string | null => (o ? JSON.stringify([o.user, o.pool, o.lastSyncedAt != null]) : null)

/** Weiss die Zweitschrift noch nicht, wem der Bestand jetzt gehört? Ein zurückgehaltener Stand nimmt es ohnehin mit. */
export const backupOwnerStale = (): boolean => pendingBackup == null && ownerKey(readOwnership()) !== keptOwner

/**
 * Die Zweitschrift nachführen, wenn sich nur geändert hat, wem der Bestand
 * gehört. Sonst trüge sie nach dem ersten Abgleich weiter keinen Besitzer oder
 * den falschen Bestand — geschrieben wird sie ja nur, wenn sich Daten ändern.
 *
 * An der Drosselung vorbei: zählte es dort mit, wartete die erste Eingabe nach
 * dem Start auf ihre Sicherung.
 */
export function backupOwner(data: StoredData): void {
  const key = ownerKey(readOwnership())
  keptOwner = key
  void writeBackup(data, { yielding: true }).then((ok) => {
    if (!ok && keptOwner === key) keptOwner = null
  })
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
  return writeBackup(held.data, { known: held.known })
}

/**
 * Diesen Stand sofort und ungedrosselt schreiben; ein zurückgehaltener älterer
 * Stand entfällt. Für den Fall, dass der `localStorage` ihn nicht mehr
 * aufnimmt (Quote voll) — dann ist die Zweitschrift die einzige Ablage.
 */
export async function backupNow(data: StoredData): Promise<boolean> {
  dropPendingBackup()
  noted = true
  known = `${Date.now()}-${Math.random()}`
  lastBackupAt = performance.now()
  const ok = await writeBackup(data, { over: readRaw(), known })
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
  id: string
  /** Die Bestandsfassung der App, die ihn geschrieben hat. */
  version: number
}
const isNewer = (note: Overtaken | null | undefined): boolean => (note?.version ?? 0) > CURRENT_SCHEMA_VERSION
/** Hat eine neuere Fassung der App zuletzt nur noch in die Zweitschrift schreiben können? */
export const isBackupFromNewerVersion = async (): Promise<boolean> => isNewer(await readSnapshot<Overtaken>(OVERTAKEN))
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
  if (over == null || over.text !== fingerprint(raw)) return false
  known = over.id
  noted = true
  return true
}

/**
 * Die anderen Fenster erfahren, dass der neueste Stand nur noch in der
 * Zweitschrift steht. Am `localStorage` sehen sie es nicht, denn der ändert
 * sich nicht: Ohne das schriebe das nächste seinen älteren Stand darüber.
 */
const CHANNEL = 'kydon.backup'
let channel: BroadcastChannel | null = null
let newerFound = (): void => {}
const openChannel = () => (channel ??= typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL))

export function onBackupNewer(take: () => void): () => void {
  const here = openChannel()
  const heard = () => {
    // Was dieses Fenster noch zurückhält, ist damit überholt.
    dropPendingBackup()
    take()
  }
  here?.addEventListener('message', heard)
  // Auch wer die Nachricht nicht bekam, merkt es beim nächsten Schreiben.
  newerFound = take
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

/** Alles dieses Kontos, auch die Sicherungen vor einer Wiederherstellung. `except`: die Ablagen anderer. */
export function clearBackup(user: string | null, except: string[]): Promise<void> {
  // Ein noch ausstehender Stand darf das Löschen nicht überleben.
  dropPendingBackup()
  clearBackupNewer()
  noteClearing({ except, places: user ?? '' })
  return finishClearing()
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

/** `failed`: ohne IndexedDB, oder die Transaktion kam nicht zustande. */
export async function withSnapshots<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore, done: (value: T) => void) => void, failed: T): Promise<T> {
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
  return withSnapshots('readwrite', (store, done) => {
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
  return withSnapshots<RestorePoint | null>('readonly', (store, done) => {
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
  return withSnapshots('readwrite', (store, done) => {
    store.delete(POINT_PREFIX + at)
    done(true)
  }, false)
}

export function clearRestorePoints(): Promise<boolean> {
  return withSnapshots('readwrite', (store, done) => {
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
  return withSnapshots('readwrite', (store, done) => {
    store.put(value, key)
    done(true)
  }, false)
}

export function readSnapshot<T>(key: string): Promise<T | null> {
  return withSnapshots<T | null>('readonly', (store, done) => {
    const value = store.get(key)
    value.onsuccess = () => done((value.result as T | undefined) ?? null)
  }, null)
}

export function dropSnapshot(key: string): Promise<boolean> {
  return withSnapshots('readwrite', (store, done) => {
    // «Die Zweitschrift» meint die jeder Fassung.
    if (key === KEY) store.delete(IDBKeyRange.bound(`${KEY}:`, `${KEY}:~`))
    store.delete(key)
    done(true)
  }, false)
}

/** Alle Ablagen durchgehen, auch die Zweitschriften jeder Fassung; geschrieben wird, was `change` anders zurückgibt. */
export function changeSnapshots(change: (value: unknown) => unknown): Promise<boolean> {
  return withSnapshots('readwrite', (store, done) => {
    const keys = store.getAllKeys()
    keys.onsuccess = () => {
      for (const key of keys.result) {
        const value = store.get(key)
        value.onsuccess = () => {
          const record = isSlot(key) && isRecord(value.result) ? value.result : null
          const data = record && change(record.data)
          const next = !record ? change(value.result) : data === record.data ? record : { ...record, data }
          if (next !== value.result) store.put(next, key)
        }
      }
      done(true)
    }
  }, false)
}

/** Die laufende Zweitschrift entfernen — nur, wenn es noch die mit diesem Zeitpunkt ist. */
export function dropBackup(savedAt: string): Promise<boolean> {
  return withSnapshots('readwrite', (store, done) => {
    dropSlots(store, (record) => record.savedAt === savedAt)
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
