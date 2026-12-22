import type { StoredAthlete } from '@/lib/store/localStore'
import { decryptJson, encryptJson, opaqueId, type HealthKeys } from './crypto'
import { healthRecords, isWithdrawnEntry } from './sync'

/** Was der Widerruf von der Tabelle braucht; `null`/`false` heisst: der Server hat nicht mitgemacht. */
export interface HealthTable {
  /** Kennungen aller nicht gelöschten Zeilen eines Athleten, gleich wie alt. */
  liveIds: (athleteId: string) => Promise<string[] | null>
  payloads: (athleteId: string, ids: string[]) => Promise<{ id: string; payload: string }[] | null>
  /** Zeile als gelöscht vermerken und ihren Inhalt ersetzen. */
  bury: (athleteId: string, id: string, payload: string) => Promise<boolean>
}

const PAGE = 20

/**
 * Widerruf auf dem Server: jede Zeile einer widerrufenen Kategorie wird
 * geleert und als gelöscht vermerkt.
 *
 * Ausgelöst wird das nur vom Vermerk des Widerrufs, nie davon, dass lokal
 * etwas fehlt: ein leeres Gerät darf nichts löschen. Der allgemeine Abgleich
 * sieht nur Zeilen seit dem letzten Mal; hier zählen alle. Zurück kommt die
 * Zahl der Zeilen oder `null`, wenn der Server nicht mitgemacht hat.
 */
export async function purgeWithdrawn(athlete: StoredAthlete, key: HealthKeys, table: HealthTable): Promise<number | null> {
  if (!athlete.health.consents.some((c) => c.withdrawnAt != null)) return 0
  const live = await table.liveIds(athlete.id)
  if (!live) return null
  // Was hier noch liegt, ist nicht widerrufen und muss nicht geöffnet werden.
  const mine = new Set(await Promise.all(healthRecords(athlete).map((r) => opaqueId(key, r.entryId))))
  const unknown = live.filter((id) => !mine.has(id))
  let buried = 0
  for (let i = 0; i < unknown.length; i += PAGE) {
    const rows = await table.payloads(athlete.id, unknown.slice(i, i + PAGE))
    if (!rows) return null
    for (const row of rows) {
      const entryId = ((await decryptJson(key, row.payload)) as { e?: unknown } | null)?.e
      if (typeof entryId !== 'string' || !isWithdrawnEntry(athlete.health, entryId)) continue
      const empty = await encryptJson(key, { e: entryId, d: null })
      if (!empty || !(await table.bury(athlete.id, row.id, empty))) return null
      buried += 1
    }
  }
  return buried
}
