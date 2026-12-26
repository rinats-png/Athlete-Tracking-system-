import { SENSITIVE_CONSENT_VERSION } from '../src/lib/sensitiveConsent'

/**
 * Die Funktionen aus supabase/migrations/20261224130000_health_delete_withdraw.sql, nachgestellt über
 * Tabellen im Speicher. Nur so weit, wie die App sie braucht; das Echte prüft tests/real/sofortkorrektur.
 */
type Zeile = Record<string, any>

/**
 * Die Einwilligung in gesundheitsnahe Angaben (domain/sensitiveData.ts), ohne die der Abgleich sie herausfiltert.
 * Diese Fälle prüfen den Weg der Daten, nicht den Filter; den prüft tests/sensitiveConsent.spec.ts.
 */
export const eingewilligt = (ich: string): Zeile[] =>
  [...new Set([ich, 'a', 'b', 'c', 'chef', 'trainer', 'inhaber'])].map((user_id) => ({ user_id, version: SENSITIVE_CONSENT_VERSION, kind: 'self', withdrawn_at: null }))
interface Server {
  ich: string
  pool?: string | null
  tabellen: Record<string, Zeile[]>
  /** Ein Server, auf dem die Migration noch nicht eingespielt ist. */
  ohneFunktionen?: boolean
  /** Kein Netz: Jeder Aufruf scheitert. */
  ohneNetz?: boolean
  nachweis?: Zeile[]
  widerrufe?: Zeile[]
}

export async function rpc(s: Server, name = 'my_pool_owner', p: Zeile = {}): Promise<{ data: any; error: any }> {
  if (s.ohneNetz) return { data: null, error: { message: 'Failed to fetch' } }
  if (name === 'my_pool_owner') return { data: s.pool ?? s.ich, error: null }
  if (s.ohneFunktionen) return { data: null, error: { code: 'PGRST202', message: 'nicht gefunden' } }
  const ok = (rest: Zeile) => ({ data: { status: 'ok', ...rest }, error: null })
  const jetzt = () => new Date().toISOString()
  const nachweis = (s.nachweis ??= [])
  const widerrufe = (s.widerrufe ??= [])
  const wer = p.p_athlete_id ?? ''
  const mein = (z: Zeile) => z.owner_id === s.ich && (wer === '' || z.athlete_id === wer)
  const nehme = (t: string, weg: (z: Zeile) => boolean) => {
    const alle = s.tabellen[t] ?? []
    s.tabellen[t] = alle.filter((z) => !weg(z))
    return alle.length - s.tabellen[t].length
  }
  if (name === 'my_health_state') return { data: { persons: [], withdrawals: widerrufe.filter((w) => w.owner_id === s.ich), deletions: nachweis.filter((n) => n.owner_id === s.ich) }, error: null }
  if (name === 'delete_health_entries') {
    if (!wer || p.p_entries.length > 500) return { data: null, error: { code: '22023' } }
    let deleted = 0
    for (const e of p.p_entries) {
      const z = s.tabellen.health_entries.find((x) => mein(x) && x.entry_id === e.id)
      if (!z || z.erased) continue
      Object.assign(z, { payload: e.payload ?? 'v1.', erased: true, device_id: '', deleted_at: z.deleted_at ?? jetzt(), updated_at: jetzt() })
      deleted += 1
    }
    const shares = p.p_share == null ? 0 : nehme('health_shares', (z) => mein(z) && z.category === p.p_share)
    nachweis.push({ owner_id: s.ich, athlete_id: wer, reason: p.p_reason, entries: deleted, shares })
    return ok({ deleted, shares })
  }
  if (name === 'reopen_health_entries') return ok({ reopened: nehme('health_entries', (z) => mein(z) && z.erased && p.p_ids.includes(z.entry_id)) })
  if (name === 'withdraw_health') {
    const entries = nehme('health_entries', mein)
    const shares = nehme('health_shares', mein)
    const at = jetzt()
    s.widerrufe = [...widerrufe.filter((w) => w.owner_id !== s.ich || w.athlete_id !== wer), { owner_id: s.ich, athlete_id: wer, withdrawn_at: at, lifted_at: null }]
    nachweis.push({ owner_id: s.ich, athlete_id: wer, reason: 'withdrawn', entries, shares })
    return ok({ withdrawn_at: at, entries, shares, remaining: 0 })
  }
  if (name === 'allow_health') {
    const w = widerrufe.find((x) => x.owner_id === s.ich && x.athlete_id === wer && !x.lifted_at)
    if (!w) return { data: { status: 'same' }, error: null }
    if (w.withdrawn_at !== p.p_seen) return { data: { status: 'withdrawn', withdrawn_at: w.withdrawn_at }, error: null }
    w.lifted_at = jetzt()
    return ok({})
  }
  return { data: null, error: { code: 'PGRST202', message: name } }
}
