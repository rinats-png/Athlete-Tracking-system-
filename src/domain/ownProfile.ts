import type { StoredAthlete, StoredData } from '@/lib/store/localStore'

/**
 * Das eigene Profil eines Kontos, getrennt vom Teambestand
 * (docs/sprint/ROLLE-BEIDES-ENTWURF.md).
 *
 * Seine Kennung beginnt mit `own-`. Daran erkennt es jede Stelle, ohne auf
 * Namen oder Rolle zu sehen; der Server nimmt sie im Teambestand nicht an und
 * im persönlichen Bestand keine andere (20261222130000_personal_profile.sql).
 */

const OWN_ID = /^own-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export const isOwnId = (id: string): boolean => OWN_ID.test(id)

export function ownIdFrom(uuid: string): string {
  const id = `own-${uuid.toLowerCase()}`
  if (!isOwnId(id)) throw new Error('keine gültige Kennung')
  return id
}

/** Athleten umbenennen, samt allem, was im Bestand auf sie zeigt. */
export function renameAthletes(store: StoredData, renamed: ReadonlyMap<string, string>): StoredData {
  if (renamed.size === 0) return store
  const of = (id: string) => renamed.get(id) ?? id
  return {
    ...store,
    activeAthleteId: of(store.activeAthleteId),
    athletes: store.athletes.map((a) => (renamed.has(a.id) ? { ...a, id: of(a.id) } : a)),
    testDays: store.testDays.map((d) => ({ ...d, athleteIds: d.athleteIds.map(of), absentIds: d.absentIds.map(of), skipped: d.skipped.map((x) => ({ ...x, athleteId: of(x.athleteId) })) })),
  }
}

/** Welcher Abgleichslauf für einen Athleten zuständig ist. */
export const spaceOf = (id: string): 'own' | 'pool' => (isOwnId(id) ? 'own' : 'pool')

type Candidate = Pick<StoredAthlete, 'id' | 'isSelf' | 'createdAt' | 'archived' | 'results' | 'diary'>

export interface SeparationInput {
  athletes: readonly Candidate[]
  /** Ob der Bestand auf dem Gerät der eigene ist, nicht der eines fremden Teams. */
  ownPool: boolean
  /** Führt ein Team, tritt gerade einem bei oder testet sich selbst («Beides»). */
  needed: boolean
}

export type SeparationStep =
  | { kind: 'none' }
  /** Im Bestand eines fremden Teams: nie etwas übernehmen, nur leer beginnen. */
  | { kind: 'startEmpty' }
  /** Immer fragen, auch bei einem einzigen Vorschlag. `suggested` steht zuoberst. */
  | { kind: 'ask'; suggested: string[]; others: string[] }

/**
 * Was vor der Trennung zu tun ist. Verschoben wird hier nichts, und keine
 * Antwort heisst «einfach übernehmen»: wer ein Profil ist, sagt die Person.
 */
export function separationStep({ athletes, ownPool, needed }: SeparationInput): SeparationStep {
  if (!needed || athletes.some((a) => isOwnId(a.id))) return { kind: 'none' }
  if (!ownPool) return { kind: 'startEmpty' }
  const filled = athletes.filter((a) => a.results.length > 0 || a.diary.length > 0)
  if (filled.length === 0) return { kind: 'startEmpty' }
  const oldest = (list: readonly Candidate[]) => [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((a) => a.id)
  return { kind: 'ask', suggested: oldest(filled.filter((a) => a.isSelf)), others: oldest(filled.filter((a) => !a.isSelf)) }
}

/**
 * Darf ein zweites Gerät sein lokales Profil still auf die neue Kennung
 * umbenennen? Nur, wenn es wirklich dieselbe Person ist: `athlete-1` heisst
 * auch das Profil eines fremden Inhabers.
 */
export function movedLocally(
  athletes: readonly Pick<StoredAthlete, 'id' | 'createdAt'>[],
  moved: readonly { athleteId: string; createdAt: string; movedTo: string }[],
  ownPool: boolean,
): Map<string, string> {
  const out = new Map<string, string>()
  if (!ownPool) return out
  for (const m of moved) {
    const here = athletes.find((a) => a.id === m.athleteId)
    if (!here || here.createdAt !== m.createdAt || athletes.some((a) => a.id === m.movedTo) || !isOwnId(m.movedTo)) continue
    out.set(m.athleteId, m.movedTo)
  }
  return out
}
