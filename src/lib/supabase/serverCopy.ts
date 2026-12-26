import { outgoing } from './outgoing'
import { SyncHeld, withSyncLock } from './sync'
import { setSyncEnabled } from './syncPreference'
import { teamGoalsEnabled } from './teamGoals'
import { forgetSharedState, readSyncState, writeSyncState } from './syncState'

/**
 * «SERVERSTAND LÖSCHEN», getrennt vom Ausschalten: Ausschalten beendet die
 * Übertragung, dies entfernt, was schon dort liegt. Das Konto bleibt, dieses
 * Gerät behält alles, und der Abgleich ist danach aus: Sonst lüde der nächste
 * Lauf den Bestand gleich wieder hoch.
 *
 * Nur der eigene Bestand, und nicht, solange ein Team damit arbeitet: Dort
 * stehen auch die Eintragungen anderer. Ein zweites Gerät, das noch abgleicht,
 * hält ein geleertes Konto nicht für «dort gelöscht» (`wiped` in `sync.ts`): Es
 * behält alles und fragt, ehe es seinen Stand wieder hochlädt (`askFirst.ts`).
 */
export async function dropServerCopy(): Promise<'ok' | 'team' | 'failed'> {
  try {
    return await withSyncLock(async () => {
      const out = await outgoing('store')
      if (!out.ok) return 'failed'
      const { supabase, userId } = out
      const { data: pool, error: unsure } = await supabase.rpc('my_pool_owner')
      if (unsure) return 'failed'
      if (typeof pool === 'string' && pool !== userId) return 'team'
      const { data: members, error: unknown } = await supabase.from('team_members').select('user_id')
      if (unknown) return 'failed'
      if ((members ?? []).some((m) => m.user_id !== userId)) return 'team'
      // Teamziele: eigene Teilnahmen (samt Wochenwerten) und selbst angelegte Ziele. Nur wo es sie gibt (Bau-Schalter).
      const teamGoalRows: [string, string][] = teamGoalsEnabled() ? [['team_goal_members', 'user_id'], ['team_goals', 'coach_id']] : []
      for (const [table, column] of [...teamGoalRows, ['shared_checkins', 'owner_id'], ['athlete_series', 'owner_id'], ['athlete_documents', 'owner_id']]) {
        const { error } = await out.send((db) => db.from(table).delete().eq(column, userId))
        if (error) return 'failed'
        // Nachgesehen, nicht geglaubt.
        const { data: left, error: unread } = await supabase.from(table).select(column).eq(column, userId).limit(1)
        if (unread || (left ?? []).length > 0) return 'failed'
      }
      setSyncEnabled(false)
      forgetSharedState()
      // Was hier gelöscht war, steht dort nicht mehr. Dieser Stand sagt nichts mehr aus.
      writeSyncState({ ...readSyncState(), lastSyncedAt: null, deleted: {}, halfway: false })
      return 'ok'
    })
  } catch (error) {
    if (error instanceof SyncHeld) return 'failed'
    throw error
  }
}
