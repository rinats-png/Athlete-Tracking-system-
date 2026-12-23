import { storedUser } from '@/lib/supabase/session'
import { readSyncOwner } from '@/lib/supabase/syncState'

/**
 * Welches Konto gerade an diesem Gerät arbeitet, ohne Netz. Ist die Sitzung
 * vom Dienst beendet (die App läuft dann weiter), gilt das Konto, dem der
 * Bestand gehört.
 */
export const deviceAccount = (): string | null => storedUser()?.id ?? readSyncOwner()

/** Gehört ein an ein Konto gebundener Gerätewert dem angemeldeten? Ohne Bindung: ja. */
export const mine = (owner: string | null | undefined): boolean => !owner || owner === deviceAccount()
