import { tabAccount } from '@/lib/supabase/syncState'

/**
 * Angefangene Werte des Gruppentests, je Station und Tag.
 *
 * Dreissig Werte sind schnell eingetippt und ebenso schnell weg: ein Tipp auf
 * die untere Leiste, ein Wechsel zur Kamera, und der Bildschirm baut sich neu
 * auf. Der Entwurf liegt im Sitzungsspeicher dieses Tabs — er endet mit dem
 * Schliessen und geht beim «Gerät leeren» mit (lib/store/wipeDevice.ts). In
 * den Bestand kommt ein Wert erst mit «Speichern».
 *
 * Je Konto: meldet sich im selben Reiter jemand anderes an, beginnt die Station
 * dort leer, auch ohne das Messverfahren des vorigen.
 */
type Entries = Record<string, number | null>

const PREFIX = 'kydon.draft.group.'
const slot = (key: string) => `${PREFIX}${tabAccount() ?? ''}|${key}`

/** Bis zur Fassung davor stand kein Konto dabei. Wer mitten am Testtag die neue lädt, findet seine Werte wieder; danach ist der alte Platz leer. */
function stored(key: string, part = ''): string | null {
  const old = sessionStorage.getItem(PREFIX + key + part)
  if (old != null) {
    if (sessionStorage.getItem(slot(key) + part) == null) sessionStorage.setItem(slot(key) + part, old)
    sessionStorage.removeItem(PREFIX + key + part)
  }
  return sessionStorage.getItem(slot(key) + part)
}

/** Schlüssel eines Entwurfs; mit Testtag, damit zwei Testtage eines Datums sich nichts teilen. */
export const draftKeyFor = (slug: string | undefined, day: string | undefined, testDayId?: string | null): string =>
  testDayId ? `${slug}|${day}|${testDayId}` : `${slug}|${day}`

/**
 * Lesen bindet nichts: ein Entwurf wechselt seinen Platz nie von selbst, nur durch eine
 * ausdrückliche Wahl («hierher übernehmen»). Entwürfe ohne Testtag-Kennung heissen «ohne Testtag».
 */
export function readDraft(key: string): Entries {
  try {
    const raw: unknown = JSON.parse(stored(key) ?? '{}')
    if (!raw || typeof raw !== 'object') return {}
    return Object.fromEntries(Object.entries(raw).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1])))
  } catch {
    return {}
  }
}

export function writeDraft(key: string, entries: Entries): void {
  try {
    if (Object.values(entries).every((v) => v == null)) sessionStorage.removeItem(slot(key))
    else sessionStorage.setItem(slot(key), JSON.stringify(entries))
  } catch {
    // Ohne Sitzungsspeicher gilt das bisherige Verhalten: nur im Bildschirm.
  }
}

/** Den Entwurf einer Person setzen oder (null) entfernen; die übrigen bleiben. */
export function writeDraftEntry(key: string, id: string, value: number | null): void {
  writeDraft(key, { ...readDraft(key), [id]: value })
}

/** Messverfahren und Variante gehören zu den Werten: ohne sie stünden sie nach dem Neuladen ohne Angabe im Bestand. */
export interface DraftMeta {
  method: string | null
  variant: Record<string, number | null>
}

export function readMeta(key: string): DraftMeta {
  try {
    const raw = JSON.parse(stored(key, '#meta') ?? '{}') as Partial<DraftMeta> | null
    return { method: typeof raw?.method === 'string' ? raw.method : null, variant: raw?.variant && typeof raw.variant === 'object' ? raw.variant : {} }
  } catch {
    return { method: null, variant: {} }
  }
}

/** Alle Schlüssel dieses Kontos, unter denen Werte liegen (jede Station, jedes Datum, jeder Testtag). */
function ownKeys(): string[] {
  try {
    const own = `${PREFIX}${tabAccount() ?? ''}|`
    const keys = Object.keys(sessionStorage)
      .filter((k) => k.startsWith(PREFIX) && !k.endsWith('#meta'))
      // Entwürfe ohne Konto (Fassung davor) zählen mit; gelesen werden sie ins Konto übernommen.
      .map((k) => (k.startsWith(own) ? k.slice(own.length) : k.slice(PREFIX.length)))
      .filter((k) => /^[^|]*\|\d{4}-/.test(k))
    return [...new Set(keys)].sort()
  } catch {
    return []
  }
}

export function draftKeys(slug: string): string[] {
  return ownKeys().filter((k) => k.startsWith(`${slug}|`))
}

/** Alle Entwürfe dieses Kontos unter diesem Testtag, je Station und Datum. */
export function draftsOfDay(testDayId: string): { key: string; slug: string; day: string }[] {
  return ownKeys()
    .filter((k) => k.endsWith(`|${testDayId}`))
    .map((key) => {
      const [slug, day] = key.split('|')
      return { key, slug, day }
    })
}

export function writeMeta(key: string, meta: DraftMeta): void {
  try {
    sessionStorage.setItem(`${slot(key)}#meta`, JSON.stringify(meta))
  } catch {
    // wie oben
  }
}
