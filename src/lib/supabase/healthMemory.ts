import type { StoredData, StoredHealth } from '@/lib/store/localStore'
import { confirmGrants, mergeConsents, recognised, sameConsents, waitsFromFile, wasEverWithdrawn, withoutWithdrawn } from '@/domain/healthConsent'
import { mergeNotes, sameNotes, type ShareNote } from '@/lib/health/shareNotes'
import { localId, rowId } from './healthRowId'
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

/** Unter den Kennungen dieses Bestands (`healthRowId.ts`). */
const renamed = (memories: HealthMemories, name: (id: string) => string): HealthMemories => Object.fromEntries(Object.entries(memories).map(([id, m]) => [name(id), m]))

export function readMemory(userId = storedUser()?.id): HealthMemories {
  try {
    return renamed((JSON.parse((userId && localStorage.getItem(keyOf(userId))) || '{}') as HealthMemories | null) ?? {}, localId)
  } catch {
    return {}
  }
}
function write(userId: string, memories: HealthMemories): void {
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify(renamed(memories, (id) => rowId(id))))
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

/**
 * Vor «Alle Daten löschen»: Ein Widerruf aus einer älteren Fassung steht nur am Bestand und erreichte den Server vielleicht
 * nie. Ohne das hier wäre er mit dem Bestand weg, und der nächste Abgleich holte Zusage und Einträge zurück.
 */
export function rememberWithdrawals(athletes: StoredData['athletes'], userId: string): void {
  for (const a of athletes) {
    const consents = a.health.consents.filter(wasEverWithdrawn)
    if (consents.length > 0) remember(a.id, { consents }, userId)
  }
}

/** Dieses Gerät wechselt den Schlüssel: was ihm als gültig bekannt ist, gilt weiter, ohne dass die anderen nachfragen. */
export function rememberKeyChange(userId: string, key: string): void {
  const all = readMemory(userId)
  write(userId, Object.fromEntries(Object.entries(all).map(([id, m]) => [id, { ...m, key, consents: confirmGrants(m.consents, keyChange(key)) }])))
}
/** Der Zweifel an einer Zusage, die ein Schlüsselwechsel nicht bestätigt hat: für alle Geräte derselbe. */
export const keyChange = (key: string): string => `schluessel:${key.slice(0, 16)}`

/** Was die übrigen Personen dieses Kontos über Einwilligungen wissen (`recognised`). */
export const othersKnow = (memories: HealthMemories, athleteId: string): StoredHealth['consents'][] => Object.entries(memories).flatMap(([id, m]) => (id === athleteId ? [] : [m.consents]))

/**
 * Nach einer Handlung am Bestand. Was sich an Einwilligungen geändert hat, kommt
 * ins Gedächtnis. Und kommt eine Person neu dazu, bringt sie ihre Einwilligungen
 * aus einer Datei mit (`fromFile`): ein Widerruf, den dieses Gerät kennt, gilt
 * sofort, auch wenn er erst später dazukommt. Eine Zusage gilt nur dann ohne
 * Nachfrage, wenn dieses Gerät sie von derselben Person kennt.
 */
export function keepMemory(before: StoredData, after: StoredData): StoredData {
  const old = new Map(before.athletes.map((a) => [a.id, a.health.consents]))
  const changed = (a: StoredData['athletes'][number]) => a.health.consents.length > 0 && old.get(a.id) !== a.health.consents
  if (!after.athletes.some(changed)) return after
  const memories = readMemory()
  const all: HealthMemories = { ...memories }
  for (const { id, health } of after.athletes) all[id] = { ...(memories[id] ?? { shares: [] }), consents: old.has(id) ? health.consents : mergeConsents(health.consents, memories[id]?.consents ?? []) }
  let next = after
  const athletes = after.athletes.map((a) => {
    if (old.has(a.id) && !waitsFromFile(a.health.consents)) return a
    const consents = recognised(all[a.id].consents, othersKnow(all, a.id))
    return sameConsents(consents, a.health.consents) ? a : { ...a, health: withoutWithdrawn({ ...a.health, consents }) }
  })
  if (athletes.some((a, i) => a !== after.athletes[i])) next = { ...after, athletes }
  for (const a of next.athletes.filter(changed)) remember(a.id, { consents: a.health.consents })
  return next
}
