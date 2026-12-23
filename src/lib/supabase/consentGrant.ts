import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Eine Zusage zum Server schreiben, ohne einen Widerruf zu überschreiben, von dem
 * der Mensch nichts wusste. Für `sensitive_consents` und `ai_consents`: je Konto
 * eine Zeile, `withdrawn_at` leer heisst eingewilligt.
 *
 * DER FEHLER, DEN DAS BEHEBT: Die Zeile wurde bedingungslos neu geschrieben. Hatte
 * inzwischen ein anderes Gerät widerrufen, war der Widerruf weg, und die Angaben
 * gingen wieder hoch.
 *
 * Darum gilt eine Zusage nur, wo noch nichts steht, wo dort ohnehin eingewilligt ist,
 * oder gegen einen Widerruf, von dem dieses Gerät beim Zustimmen wusste (`knew`).
 * Verglichen wird der Zeitpunkt, den der Server zu diesem Widerruf führt, nicht die Uhr
 * des Geräts. Und geschrieben wird nur gegen genau den gelesenen Stand: ein Widerruf,
 * der dazwischen ankommt, bleibt stehen.
 *
 * `send` ist das Tor (`outgoing.ts`): Es prüft vor jeder Anfrage, ob noch dasselbe Konto angemeldet ist.
 */
export type GrantOutcome = { result: 'granted' } | { result: 'withdrawn'; at: string } | { result: 'failed' }

export type Send = <T extends { error: unknown }>(request: (supabase: SupabaseClient) => PromiseLike<T>) => PromiseLike<T | { data: null; error: unknown }>

export async function writeGrant(send: Send, table: 'sensitive_consents' | 'ai_consents', userId: string, grant: Record<string, string | boolean>, knew: readonly string[]): Promise<GrantOutcome> {
  const choice = { ...grant, withdrawn_at: null }
  for (let i = 0; i < 3; i++) {
    const { data: row, error } = await send((db) => db.from(table).select('withdrawn_at').eq('user_id', userId).maybeSingle())
    if (error) return { result: 'failed' }
    const at = (row as { withdrawn_at: string | null } | null)?.withdrawn_at ?? null
    if (at && !knew.some((k) => Date.parse(k) === Date.parse(at))) return { result: 'withdrawn', at }
    const wrote = await send((db) => {
      if (!row) return db.from(table).insert({ user_id: userId, ...choice }).select('user_id')
      const old = db.from(table).update(choice).eq('user_id', userId)
      return (at ? old.eq('withdrawn_at', at) : old.is('withdrawn_at', null)).select('user_id')
    })
    // Doppelt: die Zeile entstand eben anderswo. Nichts getroffen: der Stand ist inzwischen ein anderer. Beides: neu lesen.
    if (wrote.error && (wrote.error as { code?: string }).code !== '23505') return { result: 'failed' }
    if (!wrote.error && (wrote.data?.length ?? 0) > 0) return { result: 'granted' }
  }
  return { result: 'failed' }
}
