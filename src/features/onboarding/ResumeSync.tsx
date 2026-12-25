import { useAutoSync } from '@/features/shared/useAutoSync'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isBlankPlaceholder } from '@/lib/store/placeholder'
import { readSyncState } from '@/lib/supabase/syncState'

/**
 * Holt einen unterbrochenen Bestandswechsel nach, oder nach «Alle Daten löschen» auf Wunsch die Kopie aus dem Konto.
 *
 * Beim Wechsel (Beitritt zu einem Team, Austritt) räumt das Gerät zuerst und
 * holt dann. Wird die App dazwischen geschlossen, liegt nur der leere
 * Platzhalter da, und der führt in den Einstieg. Dort läuft kein Abgleich (er
 * gehört der `AppShell`): Der Mensch stünde vor «Schritt 1 von 6», obwohl alles
 * im Konto liegt. Nur wo der Wechsel vermerkt und noch nichts eingetragen ist;
 * wer ohne Netz weitermacht, dem kommt nichts dazwischen.
 */
export function ResumeSync() {
  const { mode, store } = useAppData()
  const { pool, lastSyncedAt } = readSyncState()
  return mode !== 'demo' && pool != null && lastSyncedAt == null && store.athletes.every(isBlankPlaceholder) ? <Resume /> : null
}

function Resume() {
  useAutoSync()
  return null
}
