import { KEY, OWN, dropPendingBackup, isRecord, isSlot, readSlots, readSnapshot, recoverFromBackup, withSnapshots, type BackupRecord } from './backup'
import { STORAGE_KEY, readRaw, type StoredData } from './localStore'
import { STORAGE_PREFIX } from './migrateStorage'
import { PARKED_KEY, accountOf, allKeys, parkedSlot } from './place'
import { isDemoStore } from './demoStore'
import { DEMO_ATHLETE, isUntouched } from './placeholder'
import { parseStoredData } from './schema'
import { ladeDemo } from '@/data/demo'
import { keepUnsent, setAside } from './unsent'
import { entriesIn } from '@/domain/unsent'
import { WORKOUT_KEY } from '@/lib/activeWorkout'
import { BASE_KEY, EPOCH_KEY, MOVED as DONE, MOVING_KEY, occupant, printOf, readEpoch, readOwnership, renewEpoch } from '@/lib/supabase/syncState'
import { holdReserve, setWithReserve, storedUser } from '@/lib/supabase/session'

/**
 * Der Platz eines Kontos auf diesem Gerät und der Wechsel dorthin (`place.ts`).
 *
 * Beiseite kommt der Bestand als Ganzes und wie er ist: der Text, was der
 * Abgleich über ihn weiss, die laufende Einheit, Abgewiesenes, die Zweitschrift
 * und die Stände vor einer Wiederherstellung. So ist für das Konto nach der
 * Rückkehr nur Zeit vergangen: Was noch nicht gesendet war, geht jetzt hinaus,
 * und was hier gelöscht war, kommt nicht zurück.
 *
 * Geschützt heisst: die App zeigt es keinem anderen Konto und sendet es unter
 * keinem anderen. Verschlüsselt ist es nicht.
 */
export interface Place {
  at: string
  /** Aus dem Gerätespeicher, Schlüssel für Schlüssel. */
  keys: Record<string, string>
  /** Aus IndexedDB. */
  slots: [string, unknown][]
}
/** Der Wechsel, soweit IndexedDB ihn schon kennt: das Übrige geht daraus immer wieder von vorn. */
interface Moving {
  at: string
  from: string | null
  to: string
  keys: Record<string, string>
}
const MOVING = 'moving'
/** Die laufende Zweitschrift, ihr Vermerk und die Stände vor einer Wiederherstellung. */
const isRunning = (slot: string): boolean => isSlot(slot) || slot === 'overtaken' || slot.startsWith('restore:')

/**
 * Was dem Gerät, der Anmeldung oder allen Konten zusammen gehört und bleibt.
 * ALLES ÜBRIGE GEHT MIT DEM BESTAND, auch ein Schlüssel, den es hier noch nicht
 * gibt: Eine vergessene Vorliebe steht nach dem Wechsel auf Anfang, eine
 * vergessene Eingabe läse der Nächste.
 */
const STAYS = [
  'auth', 'account', 'billing', 'coachStatus', 'autoUpgrade', // die Anmeldung
  'device', 'locale', 'theme', 'intro', 'navSound', 'whatsnew', 'camera', 'notify', 'analytics', // das Gerät
  'devicecheck', 'deviceprotocol', 'pruefmodus', 'pose',
  'clearing', 'push', 'reserve', 'moving', 'parked', // was noch zu Ende zu bringen ist
  'unowned', // wer schon gefragt wurde (`place.ts`)
  'unsent', 'workout.reports', // nennt je Eintrag sein Konto
]
export function goesWithStore(key: string): boolean {
  if (!key.startsWith(STORAGE_PREFIX) || accountOf(key)) return false
  const name = key.slice(STORAGE_PREFIX.length)
  return !STAYS.some((s) => name === s || name.startsWith(`${s}.`))
}
const storeKeys = (): string[] => allKeys().filter(goesWithStore)

/**
 * Dem angemeldeten Konto seinen Platz einräumen. `false`: es ging nicht, und es
 * ist nichts verändert.
 */
export const settlePlace = (): Promise<boolean> => onePlace(settle)

/** Immer nur ein Fenster räumt um. */
export async function onePlace<T>(run: () => Promise<T>): Promise<T> {
  dropPendingBackup()
  return navigator.locks ? navigator.locks.request('kydon.place', run) : run()
}
/** Erst zu Ende, was beim letzten Mal unterbrochen wurde, auch wenn der Browser den Vermerk seither geräumt hat. */
export async function resume(): Promise<boolean> {
  return !(localStorage.getItem(MOVING_KEY) != null || (readRaw() == null && (await readSnapshot(MOVING)) != null)) || finishMove()
}
/** Nur innerhalb von {@link onePlace}. */
export async function settle(): Promise<boolean> {
  if (!(await resume())) return false
  const user = storedUser()?.id
  if (!user) return true
  const from = occupant()
  if (from === user) return true
  return from != null || (await waiting(user)) ? move(from, user) : true
}

/** Wem die Zweitschrift gehört, wenn der Gerätespeicher geräumt wurde. */
const backupOwner = (record: BackupRecord | undefined): string | null => record?.ownership?.user ?? null
async function waiting(user: string): Promise<boolean> {
  return withSnapshots<boolean>('readonly', (store, done) => {
    const slot = store.getKey(parkedSlot(user))
    readSlots(store, (slots) => {
      const other = backupOwner(youngest(slots))
      done(slot.result !== undefined || (readRaw() == null && other != null && other !== user))
    })
  }, false)
}

async function move(from: string | null, to: string): Promise<boolean> {
  if (from == null && !(await keepOrphan(to))) return false
  try {
    setWithReserve(MOVING_KEY, to)
  } catch {
    return false
  }
  const at = new Date().toISOString()
  const keys = Object.fromEntries(storeKeys().map((key) => [key, localStorage.getItem(key) ?? '']))
  // Kennt niemand den Besitzer, stellte das alles schon das neue Konto ein, bis auf den Bestand ({@link keepOrphan}).
  const { [STORAGE_KEY]: _orphan, ...already } = from ? {} : keys
  // Alles in einem Zug: danach liegt beides sicher, der bisherige Bestand und was das neue Konto hatte.
  const moved = await withSnapshots<boolean>('readwrite', (store, done) => {
    const slots: [string, unknown][] = []
    const swap = () => {
      const arriving = store.get(parkedSlot(to))
      arriving.onsuccess = () => {
        const place = arriving.result as Place | undefined
        const owner = from ?? backupOwner(youngest(slots))
        if (owner !== to) for (const [slot] of slots) store.delete(slot)
        for (const [slot, value] of place?.slots ?? []) store.put(value, slot)
        store.put({ at, from: owner, to, keys: { ...already, ...place?.keys } } satisfies Moving, MOVING)
        store.delete(parkedSlot(to))
        done(true)
        if (!owner || owner === to) return
        // Liegt dort schon etwas, brach ein Wechsel ab: der Bestand steht noch hier, seine Zweitschrift nur noch dort.
        const earlier = store.get(parkedSlot(owner))
        earlier.onsuccess = () => {
          const before = earlier.result as Place | undefined
          const rest = (before?.slots ?? []).filter(([slot]) => !slots.some(([s]) => s === slot))
          store.put({ at, keys: from ? keys : (before?.keys ?? {}), slots: [...rest, ...slots] } satisfies Place, parkedSlot(owner))
        }
      }
    }
    const all = store.getAllKeys()
    all.onsuccess = () => {
      const running = all.result.map(String).filter(isRunning)
      if (running.length === 0) return swap()
      running.forEach((slot, i) => {
        const value = store.get(slot)
        value.onsuccess = () => {
          slots.push([slot, value.result])
          if (i === running.length - 1) swap()
        }
      })
    }
  }, false)
  if (moved) return finishMove()
  localStorage.removeItem(MOVING_KEY)
  return false
}

/** Der Gerätespeicher zum schon erledigten Teil in IndexedDB. Beliebig oft: jedes Mal kommt dasselbe heraus. */
async function finishMove(): Promise<boolean> {
  const found = await withSnapshots<{ moving?: Moving; current?: BackupRecord } | null>('readonly', (store, done) => {
    const moving = store.get(MOVING)
    readSlots(store, (slots) => done({ moving: moving.result as Moving | undefined, current: youngest(slots) }))
  }, null)
  if (!found) return false
  const { moving, current } = found
  // Schon zu Ende und seither weitergearbeitet: dann ist nur noch der Vermerk wegzuräumen.
  const over = moving && (localStorage.getItem(MOVING_KEY) === DONE || (backupOwner(current) === moving.to && current!.savedAt > moving.at))
  if (moving && !over) {
    const { from, to, keys } = moving
    // Was ohne Besitz des Bestands neben ihm geschrieben wurde, ist neuer als das, was hier wartete.
    for (const key of BESIDE) {
      const beside = localStorage.getItem(`${key}:${to}`)
      if (beside != null) keys[key] = beside
    }
    for (const key of [...storeKeys(), ...BESIDE.map((k) => `${k}:${to}`)]) localStorage.removeItem(key)
    // Der gemeinsame Stand zuletzt: neben dem Bestand ist er der grösste, und nur er bildet sich von neuem.
    const order = Object.keys(keys).sort((a, b) => Number(a === BASE_KEY) - Number(b === BASE_KEY) || keys[a].length - keys[b].length)
    const left = order.filter((key) => !put(key, keys[key]))
    if (left.includes(STORAGE_KEY) && !(await keepAsBackup(keys))) return false
    renewEpoch()
    if (from) put(`${PARKED_KEY}:${from}`, moving.at)
    localStorage.removeItem(`${PARKED_KEY}:${to}`)
    put(MOVING_KEY, DONE)
    holdReserve()
  }
  const cleared = !moving || (await withSnapshots<boolean>('readwrite', (store, done) => {
    carryEpoch(store, moving.keys[EPOCH_KEY])
    store.delete(MOVING)
    done(true)
  }, false))
  if (!cleared) return true
  localStorage.removeItem(MOVING_KEY)
  return true
}

/** Die laufende Einheit steht unter der Kennung, solange der Bestand einem anderen gehört (`activeWorkout.ts`). */
const BESIDE = [WORKOUT_KEY]

function put(key: string, value: string): boolean {
  try {
    // Der freigehaltene Platz ist für Kleines da.
    if (value.length < 2_000) setWithReserve(key, value)
    else localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

/** Der Bestand passt nicht mehr in den Gerätespeicher: dann holt ihn der Start aus der Zweitschrift. */
function keepAsBackup(keys: Record<string, string>): Promise<boolean> {
  return withSnapshots<boolean>('readwrite', (store, done) => {
    const newer = store.get('overtaken')
    newer.onsuccess = () => {
      // Sie trug schon den neueren Stand.
      if (newer.result === undefined) store.put({ savedAt: new Date().toISOString(), data: JSON.parse(keys[STORAGE_KEY]), ownership: readOwnership() } satisfies BackupRecord, 'current')
      done(true)
    }
  }, false)
}

/** Die jüngste Zweitschrift unter diesen Ablagen, gleich welcher Fassung. Ohne den alten Schlüssel hat jemand geräumt: dann keine. */
export function youngest(slots: [IDBValidKey, unknown][]): BackupRecord | undefined {
  if (!slots.some(([key]) => key === KEY)) return undefined
  return slots.reduce<BackupRecord | undefined>((best, [key, value]) => (isSlot(key) && isRecord(value) && (!best || value.savedAt > best.savedAt) ? value : best), undefined)
}
/**
 * Mit dem Platzwechsel (`parkedStore.ts`) wechselt der Räumungsstand; der
 * Bestand ist derselbe geblieben. Die eigene Zweitschrift zieht mit, sonst
 * gälte sie danach als fremd (`ownStand`).
 */
export function carryEpoch(store: IDBObjectStore, before: string | undefined): void {
  const value = store.get(OWN)
  value.onsuccess = () => {
    if (before && isRecord(value.result) && value.result.epoch === before) store.put({ ...value.result, epoch: readEpoch() }, OWN)
  }
}
/** Steht hier etwas, das jemandem gehört? Ein leerer Bestand und reine Beispieldaten nicht. */
export async function isSomeones(data: StoredData): Promise<boolean> {
  if (isUntouched(data)) return false
  if (!data.athletes.every((a) => a.id === DEMO_ATHLETE)) return true
  // Lassen sich die Beispieldaten nicht laden, zählt er als eigener: lieber einmal zu viel gefragt.
  return ladeDemo().then((m) => !isDemoStore(data, m.buildDemoData()), () => true)
}

/**
 * Ein Bestand ohne Besitzer, während für das angemeldete Konto schon einer
 * wartet: Er bekäme ihn auch sonst (`claimStore`), nur gibt es den Platz dafür
 * nicht mehr. Also liegt er als Sicherung daneben.
 */
async function keepOrphan(user: string): Promise<boolean> {
  const raw = readRaw()
  if (raw == null) {
    const recovery = await recoverFromBackup()
    return !recovery || recovery.ownership?.user != null || setAside(recovery)
  }
  let data
  try {
    data = parseStoredData(JSON.parse(raw)).data
  } catch {
    return false
  }
  if (!data) return false
  if (!(await isSomeones(data))) return true
  return keepUnsent({ at: new Date().toISOString(), count: entriesIn(data), user, owner: printOf(user), kind: 'store' }, data)
}
