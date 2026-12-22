import type { StoredData, StoredHealth } from '@/lib/store/localStore'
import { confirmGrants, mergeConsents, recognised, sameConsents } from '@/domain/healthConsent'
import { mergeNotes, sameNotes, type ShareNote } from '@/lib/health/shareNotes'
import { mayLeave } from './outgoing'
import { storedUser } from './session'

/**
 * Was dieses Gerät über Einwilligungen und Widerrufe weiss, je Konto und Person,
 * neben dem Bestand.
 *
 * WOZU NEBEN DEM BESTAND: der kann durch eine Sicherung ersetzt, die Person
 * gelöscht und wieder geholt, der Serverstand mit einer neuen Phrase geleert
 * sein. Ein Widerruf muss all das überstehen. Darum wächst diese Liste nur und
 * verfällt nicht; sie geht mit dem Räumen des Geräts oder dem Konto
 * (`lib/store/wipeDevice.ts`). Angaben stehen keine darin.
 */
const KEY = 'kydon.health.memory.v1'
const keyOf = (userId: string) => `${KEY}:${userId}`

export interface HealthMemory {
  consents: StoredHealth['consents']
  shares: ShareNote[]
  /** Mit welchem Schlüssel zuletzt abgeglichen: die Kennung von `meta` unter ihm. */
  key?: string
}
export type HealthMemories = Record<string, HealthMemory>

export function readMemory(userId = storedUser()?.id): HealthMemories {
  try {
    return (JSON.parse((userId && localStorage.getItem(keyOf(userId))) || '{}') as HealthMemories | null) ?? {}
  } catch {
    return {}
  }
}
function write(userId: string, memories: HealthMemories): void {
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify(memories))
  } catch {
    /* Kein Platz: der Bestand und der Server tragen dasselbe. */
  }
}

/** Dazunehmen, was dieses Gerät erfahren hat. Vor dem Bestand eines anderen Kontos nichts: es gehört nicht diesem. */
export function remember(athleteId: string, news: Partial<HealthMemory>, userId = storedUser()?.id): void {
  if (!userId || !mayLeave('store', userId)) return
  const all = readMemory(userId)
  const old = all[athleteId] ?? { consents: [], shares: [] }
  const next = { ...old, ...(news.key ? { key: news.key } : {}), consents: mergeConsents(old.consents, news.consents ?? []), shares: mergeNotes(old.shares, news.shares) }
  if (all[athleteId] && next.key === old.key && sameConsents(next.consents, old.consents) && sameNotes(next.shares, old.shares)) return
  write(userId, { ...all, [athleteId]: next })
}

/** Dieses Gerät wechselt den Schlüssel: was ihm als gültig bekannt ist, gilt weiter, ohne dass die anderen nachfragen. */
export function rememberKeyChange(userId: string, key: string): void {
  const all = readMemory(userId)
  write(userId, Object.fromEntries(Object.entries(all).map(([id, m]) => [id, { ...m, key, consents: confirmGrants(m.consents, keyChange(key)) }])))
}
/** Der Zweifel an einer Zusage, die ein Schlüsselwechsel nicht bestätigt hat: für alle Geräte derselbe. */
export const keyChange = (key: string): string => `schluessel:${key.slice(0, 16)}`

/**
 * Nach einer Handlung am Bestand. Was sich an Einwilligungen geändert hat, kommt
 * ins Gedächtnis. Und kommt eine Person neu dazu, bringt sie ihre Einwilligungen
 * aus einer Datei mit (`fromFile`): was dieses Gerät von ihnen schon weiss, gilt,
 * eine bekannte Zusage ohne Nachfrage, ein bekannter Widerruf sofort.
 */
export function keepMemory(before: StoredData, after: StoredData): StoredData {
  const old = new Map(before.athletes.map((a) => [a.id, a.health.consents]))
  const changed = after.athletes.filter((a) => a.health.consents.length > 0 && old.get(a.id) !== a.health.consents)
  if (changed.length === 0) return after
  let next = after
  if (changed.some((a) => !old.has(a.id))) {
    const memories = readMemory()
    const known = [...old.values(), ...Object.values(memories).map((m) => m.consents)]
    const own = (a: StoredData['athletes'][number]) => ({ ...a.health, consents: mergeConsents(a.health.consents, memories[a.id]?.consents ?? []) })
    next = { ...after, athletes: after.athletes.map((a) => (old.has(a.id) || a.health.consents.length === 0 ? a : { ...a, health: recognised(own(a), known) })) }
  }
  for (const { id } of changed) remember(id, { consents: next.athletes.find((a) => a.id === id)!.health.consents })
  return next
}
