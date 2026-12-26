import type { HeldPlace } from '@/domain/keepSetAside'
import { CURRENT_SCHEMA_VERSION } from './schema'
import type { SetAside } from './salvage'

/**
 * Was beim Laden aus dem Bestand genommen wurde, liegt hier — nicht gelöscht.
 *
 * Solange die Ablage nicht gelingt (Speicher voll), darf der Bestand nicht
 * überschrieben werden: `saveData` fragt vorher `flushQuarantine`.
 */
export const QUARANTINE_KEY = 'kydon.quarantine.v1'

export interface Quarantined extends SetAside {
  at: string
  /** Eigenes, während auf dem Gerät ein Team-Bestand liegt: gehört zu keinem der Athleten hier. */
  parked?: boolean
}

let pending: SetAside[] = []

export function readQuarantine(): Quarantined[] {
  try {
    const list = JSON.parse(localStorage.getItem(QUARANTINE_KEY) ?? '[]')
    return Array.isArray(list) ? list.map(readable) : []
  } catch {
    return []
  }
}

/**
 * Die Fassung davor legte Art und Kennung («<Athlet>/<Eintrag>») ab, ohne
 * Stelle. Beides steht darin; so greifen Löschen und Widerruf auch dort.
 */
function readable(e: Quarantined & { savedAt?: string }): Quarantined {
  if (!e || typeof e !== 'object' || typeof e.path === 'string') return e
  const owner = String(e.id ?? '').split('/')[0]
  const outside = !owner || owner === '-'
  return { ...e, at: e.savedAt ?? '', athleteId: outside ? null : owner, path: outside ? String(e.kind) : e.kind === 'athlete' ? 'athletes.0' : `athletes.0.${e.kind}` }
}

const identity = (e: SetAside) => JSON.stringify([e.athleteId, e.path, e.raw])

export function flushQuarantine(): boolean {
  if (pending.length === 0) return true
  try {
    const list = readQuarantine()
    const known = new Set(list.map(identity))
    for (const entry of pending) {
      if (!known.has(identity(entry))) list.push({ ...entry, at: new Date().toISOString() })
      known.add(identity(entry))
    }
    localStorage.setItem(QUARANTINE_KEY, JSON.stringify(list))
    pending = []
    return true
  } catch {
    return false
  }
}

export function setAsideEntries(entries: SetAside[] | undefined): boolean {
  if (entries?.length) pending = pending.concat(entries)
  return flushQuarantine()
}

/** Hält den jetzigen Stand der Ablage fest; der Rückgabewert stellt ihn wieder her. */
export function snapshotQuarantine(): () => void {
  const before = pending
  const stored = JSON.stringify(readQuarantine())
  return () => {
    pending = before
    try {
      if (stored === '[]') localStorage.removeItem(QUARANTINE_KEY)
      else localStorage.setItem(QUARANTINE_KEY, stored)
    } catch {
      /* Der frühere Stand war kleiner; ohne Speicher gibt es nichts zurückzustellen. */
    }
  }
}

/** Schreibt die Ablage neu; `change` gibt je Eintrag den neuen zurück, oder null zum Entfernen. */
function rewrite(change: (e: Quarantined) => Quarantined | null): void {
  const run = <E extends SetAside>(list: E[]) => list.map((e) => change(e as unknown as Quarantined) as unknown as E).filter((e) => e != null)
  pending = run(pending)
  try {
    const rest = run(readQuarantine())
    if (rest.length) localStorage.setItem(QUARANTINE_KEY, JSON.stringify(rest))
    else localStorage.removeItem(QUARANTINE_KEY)
  } catch {
    /* Ohne Speicher gibt es nichts zu räumen. */
  }
}

/** Ein gelöschter Athlet nimmt auch das Beiseitegelegte mit. Ohne Kennung: alles ausser Geparktem. */
export function dropQuarantine(athleteId?: string): void {
  rewrite((e) => (e.parked || (athleteId != null && e.athleteId !== athleteId) ? e : null))
}

/** Alles löschen heisst alles, auch Geparktes. */
export function clearQuarantine(): void {
  rewrite(() => null)
}

/** Eigenes zurückstellen, solange ein Team-Bestand auf dem Gerät liegt — und danach wieder gelten lassen. */
export function parkQuarantine(parked: boolean): void {
  flushQuarantine()
  rewrite((e) => ({ ...e, parked }))
}

/** Der Widerruf löscht auch, was von der Kategorie beiseiteliegt. */
export function dropQuarantinedHealth(athleteId: string, list: string): void {
  const inList = new RegExp(`^athletes\\.\\d+\\.health\\.${list}(\\.|$)`)
  rewrite((e) => {
    if (e.athleteId !== athleteId || e.parked) return e
    if (inList.test(e.path)) return null
    const raw = e.raw as Record<string, unknown> | null
    if (/^athletes\.\d+\.health$/.test(e.path) && raw && typeof raw === 'object' && list in raw) return { ...e, raw: { ...raw, [list]: [] } }
    return e
  })
}

const entriesOf = (athleteId: string) => readQuarantine().filter((e) => e.athleteId === athleteId && !e.parked)

export const heldFor = (athleteId: string): HeldPlace[] => entriesOf(athleteId)

/** Liegt ein Einwilligungsstand beiseite, zu dem es hier noch keinen neuen gibt? */
export function heldConsent(athleteId: string, current: { category: string }[]): boolean {
  return entriesOf(athleteId).some((e) => {
    if (!/^athletes\.\d+\.health(\.consents(\.\d+)?)?$/.test(e.path)) return false
    const category = (e.raw as { category?: unknown } | null)?.category
    return typeof category === 'string' ? !current.some((c) => c.category === category) : current.length === 0
  })
}

/** Kennungen beiseitegelegter Einträge: ihr Fehlen ist keine Löschung. */
export function quarantinedIds(athleteId: string): Set<string> {
  const ids = new Set<string>()
  const add = (raw: unknown) => {
    if (Array.isArray(raw)) return raw.forEach(add)
    const id = (raw as { id?: unknown } | null)?.id
    if (typeof id === 'string') ids.add(id)
  }
  for (const entry of entriesOf(athleteId)) add(entry.raw)
  return ids
}

/** Die Quarantäne als Datei, lesbar ohne die App. */
export function exportQuarantine(appVersion = __APP_VERSION__): string {
  return JSON.stringify(
    {
      format: 'KYDON_QUARANTINE',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      appVersion,
      createdAt: new Date().toISOString(),
      entries: readQuarantine(),
    },
    null,
    2,
  )
}
