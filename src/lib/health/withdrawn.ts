import type { StoredAthlete } from '@/lib/store/localStore'
import { decryptJson, encryptJson, opaqueId, type HealthKeys } from './crypto'
import { wasEverWithdrawn } from '@/domain/healthConsent'
import { categoryOf, deletedEntries, healthRecords, recordStanding } from './sync'

/** Was der Widerruf von der Tabelle braucht; `null`/`false` heisst: der Server hat nicht mitgemacht. */
export interface HealthTable {
  /** Kennungen aller nicht gelöschten Zeilen eines Athleten, gleich wie alt. */
  liveIds: (athleteId: string) => Promise<string[] | null>
  payloads: (athleteId: string, ids: string[]) => Promise<{ id: string; payload: string }[] | null>
  /**
   * Zeile als gelöscht vermerken und ihren Inhalt ersetzen. `seenOnly`: nur in der Fassung, die dieses Gerät gelesen
   * hat. Wer löscht, meint, was er vor sich hatte; ein Widerruf trifft jede.
   */
  bury: (athleteId: string, id: string, payload: string, seenOnly: boolean) => Promise<boolean>
  /** Die Löschung galt einer anderen Fassung dieser Zeile (`supabase/healthRun.ts`). Ein Widerruf trifft jede. */
  spared?: (id: string) => boolean
}

const PAGE = 20

/**
 * Widerruf und einzelne Löschung auf dem Server: jede Zeile, die unter einen
 * Widerruf fällt, und jede hier gelöschte wird geleert und als gelöscht
 * vermerkt. Ein Widerruf zählt auch nach einer neuen Einwilligung: was unter der
 * alten erfasst wurde, bleibt weg. Was unklar ist, bleibt stehen.
 *
 * Ausgelöst wird das nur vom Vermerk des Widerrufs und von den Löschmarken,
 * nie davon, dass lokal etwas fehlt: ein leeres Gerät darf nichts löschen.
 * Zurück kommt die Zahl der Zeilen oder `null`, wenn der Server nicht
 * mitgemacht hat.
 */
export async function purgeWithdrawn(athlete: StoredAthlete, key: HealthKeys, table: HealthTable): Promise<number | null> {
  const deleted = deletedEntries(athlete)
  const withdrawn = athlete.health.consents.some(wasEverWithdrawn)
  if (!withdrawn && deleted.size === 0) return 0
  const live = await table.liveIds(athlete.id)
  if (!live) return null
  // Was hier noch liegt, ist nicht widerrufen und muss nicht geöffnet werden.
  const mine = new Set(await Promise.all(healthRecords(athlete).map((r) => opaqueId(key, r.entryId))))
  const gone = live.filter((id) => !mine.has(id))
  let buried = 0
  const bury = async (id: string, entryId: string, seenOnly: boolean) => {
    const empty = await encryptJson(key, { e: entryId, d: null })
    if (!empty || !(await table.bury(athlete.id, id, empty, seenOnly))) return false
    buried += 1
    return true
  }
  const marked = new Map<string, string>()
  if (gone.length > 0) for (const entryId of deleted.keys()) {
    const id = await opaqueId(key, entryId)
    if (id && !table.spared?.(id)) marked.set(id, entryId)
  }
  // Auch ein Widerruf hinterlässt hier Löschmarken. Was von beiden es war, sagt die Zeile selbst: Nur der Widerruf trifft jede Fassung.
  const revoked = new Set(athlete.health.consents.filter(wasEverWithdrawn).map((c) => c.category))
  const plain = (id: string) => marked.has(id) && !revoked.has(categoryOf(marked.get(id)!)!)
  for (const id of gone) if (plain(id) && !(await bury(id, marked.get(id)!, true))) return null
  // Was sonst noch da ist, kann von einem anderen Gerät stammen: erst öffnen, dann entscheiden.
  const unknown = withdrawn ? gone.filter((id) => !plain(id)) : []
  for (let i = 0; i < unknown.length; i += PAGE) {
    const rows = await table.payloads(athlete.id, unknown.slice(i, i + PAGE))
    if (!rows) return null
    for (const row of rows) {
      const { e, d } = ((await decryptJson(key, row.payload)) ?? {}) as { e?: unknown; d?: unknown }
      const ended = typeof e === 'string' && recordStanding(athlete.health, e, d) === 'ended'
      if (!ended && !marked.has(row.id)) continue
      if (!(await bury(row.id, ended ? e : marked.get(row.id)!, !ended))) return null
    }
  }
  return buried
}
