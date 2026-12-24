import { GROUP_DRAFT_PREFIX } from '@/lib/personKeys'

/**
 * Angefangene Werte des Gruppentests, je Station und Tag.
 *
 * Dreissig Werte sind schnell eingetippt und ebenso schnell weg: ein Tipp auf
 * die untere Leiste, ein Wechsel zur Kamera, und der Bildschirm baut sich neu
 * auf. Der Entwurf liegt im Sitzungsspeicher dieses Tabs — er endet mit dem
 * Schliessen und geht beim «Gerät leeren» mit (lib/store/wipeDevice.ts). In
 * den Bestand kommt ein Wert erst mit «Speichern».
 */
type Entries = Record<string, number | null>

const PREFIX = GROUP_DRAFT_PREFIX

/** Schlüssel eines Entwurfs; mit Testtag, damit zwei Testtage eines Datums sich nichts teilen. */
export const draftKeyFor = (slug: string | undefined, day: string | undefined, testDayId?: string | null): string =>
  testDayId ? `${slug}|${day}|${testDayId}` : `${slug}|${day}`

/**
 * Lesen bindet nichts: ein Entwurf wechselt seinen Platz nie von selbst, nur durch eine
 * ausdrückliche Wahl («hierher übernehmen»). Entwürfe ohne Testtag-Kennung heissen «ohne Testtag».
 */
export function readDraft(key: string): Entries {
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(PREFIX + key) ?? '{}')
    if (!raw || typeof raw !== 'object') return {}
    return Object.fromEntries(Object.entries(raw).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1])))
  } catch {
    return {}
  }
}

export function writeDraft(key: string, entries: Entries): void {
  try {
    if (Object.values(entries).every((v) => v == null)) sessionStorage.removeItem(PREFIX + key)
    else sessionStorage.setItem(PREFIX + key, JSON.stringify(entries))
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
    const raw = JSON.parse(sessionStorage.getItem(PREFIX + key + '#meta') ?? '{}') as Partial<DraftMeta> | null
    return { method: typeof raw?.method === 'string' ? raw.method : null, variant: raw?.variant && typeof raw.variant === 'object' ? raw.variant : {} }
  } catch {
    return { method: null, variant: {} }
  }
}

/** Alle Schlüssel dieser Station, unter denen Werte liegen (jedes Datum, jeder Testtag). */
export function draftKeys(slug: string): string[] {
  try {
    return Object.keys(sessionStorage)
      .filter((k) => k.startsWith(`${PREFIX}${slug}|`) && !k.endsWith('#meta'))
      .map((k) => k.slice(PREFIX.length))
      .sort()
  } catch {
    return []
  }
}

/** Alle Entwürfe mit Werten unter diesem Testtag, je Station und Datum. */
export function draftsOfDay(testDayId: string): { key: string; slug: string; day: string }[] {
  try {
    return Object.keys(sessionStorage)
      .filter((k) => k.startsWith(PREFIX) && k.endsWith(`|${testDayId}`))
      .sort()
      .map((k) => {
        const key = k.slice(PREFIX.length)
        const [slug, day] = key.split('|')
        return { key, slug, day }
      })
  } catch {
    return []
  }
}

export function writeMeta(key: string, meta: DraftMeta): void {
  try {
    sessionStorage.setItem(PREFIX + key + '#meta', JSON.stringify(meta))
  } catch {
    // wie oben
  }
}
