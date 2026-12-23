import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Wie steht es um das Konto, während oder nachdem es gelöscht wird?
 *
 * Gefragt wird immer der Server (`getUser`), nie die gespeicherte Sitzung: die
 * weiss nichts davon, was ein anderes Gerät inzwischen ausgelöst hat.
 *
 * `data_deleted` setzt `delete-account`, sobald die Daten weg sind und das
 * Anmeldekonto womöglich noch steht. `app_metadata` schreibt nur der Server.
 */
type MarkedUser = { app_metadata?: Record<string, unknown> } | null | undefined

export const isDataDeleted = (user: MarkedUser): boolean => user?.app_metadata?.data_deleted === true

export type AccountState = 'active' | 'data_deleted' | 'gone' | 'unknown'

export async function accountState(supabase: SupabaseClient): Promise<AccountState> {
  try {
    const { data, error } = await supabase.auth.getUser()
    if (data.user) return isDataDeleted(data.user) ? 'data_deleted' : 'active'
    return (error as { code?: string } | null)?.code === 'user_not_found' ? 'gone' : 'unknown'
  } catch {
    return 'unknown'
  }
}

/** Darf für dieses Konto noch etwas hochgeladen werden? Ohne Antwort: nein. */
export async function mayUpload(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await supabase.auth.getUser()
  return data.user?.id === userId && !isDataDeleted(data.user)
}
