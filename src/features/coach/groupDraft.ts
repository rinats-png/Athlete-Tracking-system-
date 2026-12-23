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

const PREFIX = 'kydon.draft.group.'

/** Schlüssel eines Entwurfs; mit Testtag, damit zwei Testtage eines Datums sich nichts teilen. */
export const draftKeyFor = (slug: string | undefined, day: string | undefined, testDayId?: string | null): string =>
  testDayId ? `${slug}|${day}|${testDayId}` : `${slug}|${day}`

/**
 * Entwürfe ohne Testtag-Kennung gehen an den ersten Testtag, der sie liest —
 * Werte und Verfahren zusammen, und nur, wenn er selbst noch nichts davon hat.
 */
function claim(key: string): void {
  const parts = key.split('|')
  if (parts.length < 3 || ['', '#meta'].some((s) => sessionStorage.getItem(PREFIX + key + s) != null)) return
  for (const suffix of ['', '#meta']) {
    const old = PREFIX + parts.slice(0, 2).join('|') + suffix
    const value = sessionStorage.getItem(old)
    if (value == null) continue
    sessionStorage.setItem(PREFIX + key + suffix, value)
    sessionStorage.removeItem(old)
  }
}

export function readDraft(key: string): Entries {
  try {
    claim(key)
    return peekDraft(key)
  } catch {
    return {}
  }
}

/** Nur nachsehen, ohne einen Entwurf ohne Testtag-Kennung an diesen Schlüssel zu binden. */
export function peekDraft(key: string): Entries {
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
    claim(key)
    return peekMeta(key)
  } catch {
    return { method: null, variant: {} }
  }
}

/** Wie `peekDraft`: nur nachsehen. */
export function peekMeta(key: string): DraftMeta {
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

export function writeMeta(key: string, meta: DraftMeta): void {
  try {
    sessionStorage.setItem(PREFIX + key + '#meta', JSON.stringify(meta))
  } catch {
    // wie oben
  }
}
