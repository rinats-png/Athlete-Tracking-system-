import { PARKED, readSlots, readSnapshot, recoverFromBackup, withSnapshots, youngest, type BackupRecord } from './backup'
import { STORAGE_KEY, readRaw, type StoredData } from './localStore'
import { isSomeones, onePlace, resume, settle, type Place } from './parkedStore'
import { PARKED_KEY, accountOf, allKeys, noteAsked, parkedSlot, wasAsked } from './place'
import { parseStoredData } from './schema'
import { keepUnsent } from './unsent'
import { entriesIn } from '@/domain/unsent'
import { WORKOUT_KEY } from '@/lib/activeWorkout'
import { OWNER_KEY, QUARANTINE_KEY, claimStore, isUnowned, newUnowned, occupant, printOf, noteUnownedAs, releaseUnowned } from '@/lib/supabase/syncState'
import { storedUser } from '@/lib/supabase/session'

/**
 * Ein Bestand, der kein Konto nennt, und wem er gehört.
 *
 * Er entsteht, wenn sich jemand in der bis Dezember 2026 ausgelieferten Fassung
 * abgemeldet hat, bevor diese kam (`noteUnowned` in `place.ts`), oder wenn nach
 * einer Räumung nur eine Zweitschrift ohne Besitzer übrig ist. Das weiss nur der
 * Mensch, der sich anmeldet. Bis er antwortet, steht statt eines Kontos eine
 * Kennung daneben, die niemandem gehört: gezeigt und gesendet wird nichts.
 *
 * «Nein» legt ihn beiseite wie den Bestand jedes anderen Kontos
 * (`parkedStore.ts`), unter dieser Kennung. Gelöscht wird nichts, und jede neue
 * Anmeldung wird wieder gefragt.
 */

const parse = (raw: string): StoredData | null => {
  try {
    return parseStoredData(JSON.parse(raw)).data
  } catch {
    return null
  }
}

/**
 * Antwortet IndexedDB überhaupt? Auch ein Fehler ist eine Antwort.
 *
 * DER FEHLER, DEN DAS BEHEBT: Kam nie eine, wartete der Platzwechsel für immer,
 * und die Seite blieb leer.
 */
const backupAnswers = (): Promise<boolean> =>
  Promise.race([withSnapshots('readonly', (_, done) => done(true), true), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 6000))])

/** Lohnt die Frage? Nicht bei einem leeren Bestand und nicht bei reinen Beispieldaten. Was sich nicht lesen lässt, zählt. */
async function worthAsking(): Promise<boolean> {
  if (localStorage.getItem(WORKOUT_KEY) != null || localStorage.getItem(QUARANTINE_KEY) != null) return true
  const raw = readRaw()
  const data = raw == null ? (await recoverFromBackup())?.data : parse(raw)
  if (!data) return raw != null
  return isSomeones(data)
}

/** Der nächste Bestand, nach dem dieses Konto noch nicht gefragt wurde. */
async function next(user: string): Promise<string | null> {
  if (occupant() == null && readRaw() == null) {
    // Der Browser hat den Gerätespeicher geräumt, und auch die Zweitschrift kennt kein Konto.
    const recovery = await recoverFromBackup()
    if (recovery && !recovery.ownership?.user && (await worthAsking())) noteUnownedAs(newUnowned())
  }
  const here = occupant()
  if (here && isUnowned(here)) {
    if (!(await worthAsking())) releaseUnowned()
    else if (!wasAsked(user, here)) return here
  }
  const parked = await withSnapshots<string[] | null>('readonly', (store, done) => {
    const keys = store.getAllKeys()
    keys.onsuccess = () => done(keys.result.map(String).filter((key) => key.startsWith(PARKED)).map((key) => key.slice(PARKED.length)).filter(isUnowned))
  }, null)
  if (!parked) return null
  // Schloss die Seite mitten in der Antwort, steht der Vermerk noch, der Bestand nicht mehr.
  for (const key of allKeys()) if (key.startsWith(`${PARKED_KEY}:`) && isUnowned(accountOf(key)) && !parked.includes(accountOf(key)!)) localStorage.removeItem(key)
  return parked.find((id) => !wasAsked(user, id)) ?? null
}

/** Vor dem ersten Lesen: `null`, wenn der Bestand hier jetzt dem Konto gehört, das arbeitet; sonst, wonach zu fragen ist. */
export const arrive = (): Promise<string | null> =>
  onePlace(async () => {
    // Danach geschieht hier nichts mehr: Die App ist dann schon offen, der fremde Bestand bleibt zu.
    if (!(await backupAnswers())) return null
    const user = storedUser()?.id
    const ask = user && (await resume()) ? await next(user) : null
    if (!ask) await settle()
    return ask
  })

/** `false`: es ging nicht, und nichts ist gelöscht. */
export const answer = (id: string, mine: boolean): Promise<boolean> =>
  onePlace(async () => {
    const user = storedUser()?.id
    if (!user) return false
    // Liess er sich nicht beiseitelegen, bleibt er liegen und zu (`foreignStore.ts`).
    if (!mine) {
      noteAsked(user, id)
      return true
    }
    if (!(await backupAnswers())) return false
    if (occupant() === id) return takeHere(user, id)
    const place = await readSnapshot<Place>(parkedSlot(id))
    // Schon in einem anderen Fenster beantwortet.
    if (!place) return true
    return occupant() === user || (await readSnapshot(parkedSlot(user))) != null ? takeAsCopy(user, id, place) : takeParked(user, id, place)
  })

const owned = (record: BackupRecord, user: string): BackupRecord =>
  record.ownership?.user ? record : { ...record, ownership: { user, pool: null, lastSyncedAt: null } }

/** Er liegt noch, wo ihn die frühere Fassung liess. */
async function takeHere(user: string, id: string): Promise<boolean> {
  if ((await readSnapshot(parkedSlot(user))) != null) {
    // Das Konto hat hier schon einen eigenen: Der gilt, und dieser kommt als Sicherung dazu (`keepOrphan`).
    releaseUnowned()
    if (await settle()) return true
    noteUnownedAs(id)
    return false
  }
  if (readRaw() == null) {
    const signed = await withSnapshots<boolean>('readwrite', (store, done) => {
      readSlots(store, (slots) => {
        const record = youngest(slots)
        const key = slots.find(([, value]) => value === record)?.[0]
        if (record && key != null) store.put(owned(record, user), key)
        done(true)
      })
    }, false)
    if (!signed) return false
    releaseUnowned()
    return true
  }
  releaseUnowned()
  claimStore(user)
  return true
}

/** Er liegt beiseite, und das Konto hat hier noch keinen: Er wird seiner. */
async function takeParked(user: string, id: string, place: Place): Promise<boolean> {
  const { [OWNER_KEY]: _nobody, ...keys } = place.keys
  const slots = place.slots.map(([key, value]): [string, unknown] => [key, value != null && typeof value === 'object' && 'data' in value && key.startsWith('current') ? owned(value as BackupRecord, user) : value])
  const moved = await withSnapshots<boolean>('readwrite', (store, done) => {
    store.put({ ...place, keys, slots } satisfies Place, parkedSlot(user))
    store.delete(parkedSlot(id))
    done(true)
  }, false)
  if (!moved) return false
  localStorage.removeItem(`${PARKED_KEY}:${id}`)
  if (!(await settle())) return false
  if (readRaw() != null) claimStore(user)
  return true
}

/** Das Konto hat hier schon einen eigenen Bestand: Der bleibt, und dieser kommt als Sicherung dazu. */
async function takeAsCopy(user: string, id: string, place: Place): Promise<boolean> {
  const raw = place.keys[STORAGE_KEY]
  const record = youngest(place.slots)
  const data = raw ? parse(raw) : record ? parseStoredData(record.data).data : null
  if (!data || !(await keepUnsent({ at: new Date().toISOString(), count: entriesIn(data), user, owner: printOf(user), kind: 'store' }, data))) return false
  try {
    for (const key of [WORKOUT_KEY, QUARANTINE_KEY]) if (occupant() === user && place.keys[key] != null && localStorage.getItem(key) == null) localStorage.setItem(key, place.keys[key])
  } catch {
    return false
  }
  const dropped = await withSnapshots<boolean>('readwrite', (store, done) => {
    store.delete(parkedSlot(id))
    done(true)
  }, false)
  if (dropped) localStorage.removeItem(`${PARKED_KEY}:${id}`)
  return dropped
}
