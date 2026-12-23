import { emptyAthlete, emptyData } from '@/lib/store/schema'
import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import type { UnsentCopy } from '@/lib/store/unsent'
import type { KnownRow } from '@/lib/supabase/healthRun'
import { withoutWithdrawnSince } from '@/domain/healthConsent'
import { categoryOf, healthRecords, mergeHealth, sameContent, type HealthRecord } from './sync'

/**
 * Zwei Fassungen desselben Gesundheitseintrags — die reine Logik.
 *
 * DER FEHLER, DEN DAS BEHEBT: änderten zwei Geräte denselben Eintrag, galt die
 * spätere Geräteuhr, und die andere Fassung war weg, ohne dass es jemand erfuhr.
 *
 * Jetzt entscheidet, wer was kannte: hat nur eine Seite seit dem gemeinsamen
 * Stand geändert, gilt sie. Haben beide, bleibt sichtbar, was auf diesem Gerät
 * steht, und die andere Fassung liegt als Sicherung daneben
 * (`lib/store/unsent.ts`), bis der Mensch sie speichert oder verwirft.
 */

/**
 * Dazu, welche Fassungen seit dem gemeinsamen Stand dort gestanden haben können: jede, die dieses Gerät abschickte,
 * und die fremde, die es dabei ersetzen wollte. Kommt die Antwort nicht an, steht dort vielleicht schon die eigene;
 * ohne das hielte es sie für eine fremde. Und es weiss, dass die andere Seite von der hiesigen Fassung noch nichts wissen muss.
 */
export type SentRow = KnownRow & { sent?: string[] }

/**
 * Ob auf dem Server noch steht, was dieses Gerät kannte oder selbst dorthin schrieb. `version`: `updatedAt` im Eintrag
 * dort. `own`: die Zeile kam von diesem Gerät; sonst kann ein anderes in derselben Millisekunde geschrieben haben.
 */
export const knewRow = (last: SentRow, at: string, version: string, own: boolean): boolean => last.at === at || (own && (last.sent?.includes(version) ?? false)) || (last.mine !== '?' && version === last.mine)

/**
 * Wer seit dem gemeinsamen Stand geändert hat. Ohne gemeinsamen Stand weiss es niemand: dann zählen beide. Auch wenn
 * beide dieselbe Zeit tragen: zwei Geräte können im selben Augenblick schreiben, ob es dasselbe ist, sagt der Inhalt.
 */
export function changedBy(last: SentRow | undefined, here: string | null, at: string, there: string, own: boolean): 'here' | 'there' | 'both' {
  if (last && last.mine === here) return 'there'
  return last && knewRow(last, at, there, own) ? 'here' : 'both'
}

/**
 * Dort gelöscht: ob hier eine Fassung steht, die der Löschende nicht kennen musste. Dann bleibt sie.
 * Ohne gemeinsamen Stand gilt die Löschung nur, wenn dort nie etwas anderes gestanden haben kann als das Hiesige.
 */
export function unknownToDeleter(last: SentRow | undefined, here: string | null | undefined): boolean {
  if (!last || last.held || last.mine === '?') return false
  return last.mine !== '' ? last.mine !== here : (last.sent ?? []).some((version) => version !== here)
}

/** Eine Sicherung aus diesem Abgleich. Den Tag nennt nur ihr Inhalt: der geht mit einem Widerruf, diese Zeile nicht. */
export type VersionCopy = UnsentCopy & { health: true }
export const isVersionCopy = (copy: UnsentCopy): copy is VersionCopy => (copy as Partial<VersionCopy>).health === true

const entriesOf = (athlete: StoredAthlete): HealthRecord[] => healthRecords(athlete).filter((record) => record.kind !== 'meta')

/** Ob diese Fassung schon in der Sicherung liegt: ein zweiter Anlauf legt nichts doppelt ab. */
export const holdsVersion = (copy: StoredData, athleteId: string, { entryId, data }: { entryId: string; data: unknown }): boolean =>
  copy.athletes.some((a) => a.id === athleteId && entriesOf(a).some((record) => record.entryId === entryId && sameContent(record.data, data)))

/** Die fremden Fassungen als Bestand: nur diese Einträge und die Einwilligungen, unter denen sie stehen. `null`: nichts Lesbares. */
export function versionsAside(owner: StoredAthlete, rows: { entryId: string; data: unknown }[]): { data: StoredData; count: number } | null {
  const kinds = new Set(rows.map((row) => categoryOf(row.entryId)))
  const blank = emptyAthlete(owner.id)
  const empty: StoredAthlete = { ...blank, name: owner.name, isSelf: owner.isSelf, createdAt: owner.createdAt, health: { ...blank.health, consents: owner.health.consents.filter((c) => kinds.has(c.category)) } }
  const { athlete } = mergeHealth(empty, rows.map((row) => ({ ...row, deleted: false })))
  const count = entriesOf(athlete).length
  return count === 0 ? null : { data: { ...emptyData(), athletes: [athlete], activeAthleteId: owner.id }, count }
}

/** Dieselbe Sicherung ohne, was inzwischen widerrufen ist. `count` 0: es bleibt nichts. */
export function withoutRevoked(copy: StoredData, now: StoredAthlete[]): { data: StoredData; count: number } {
  const known = new Map(now.map((a) => [a.id, a.health]))
  const athletes = copy.athletes.map((a) => {
    const health = known.has(a.id) ? withoutWithdrawnSince(a.health, known.get(a.id)!) : a.health
    return health === a.health ? a : { ...a, health }
  })
  const data = athletes.some((a, i) => a !== copy.athletes[i]) ? { ...copy, athletes } : copy
  return { data, count: data.athletes.reduce((n, a) => n + entriesOf(a).length, 0) }
}
