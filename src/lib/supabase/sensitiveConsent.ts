import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from './client'
import { storedUser } from './session'
import {
  SENSITIVE_CONSENT_VERSION,
  chooseSensitiveConsent,
  readSensitiveConsent,
  writeSensitiveConsent,
  type SensitiveConsentKind,
  type SensitiveConsentRecord,
} from '@/lib/sensitiveConsent'
import type { SensitiveConsentAnswer } from '@/domain/sensitiveData'

/**
 * Einwilligung in den Abgleich gesundheitsnaher Angaben — der Weg zum Server.
 *
 * `resolveSensitiveConsent` läuft am Anfang jedes Abgleichs. Mit gehen
 * gesundheitsnahe Angaben nur bei `granted`: der Server kennt eine gültige
 * Einwilligung für die aktuelle Fassung. Sonst unterscheidet die Antwort, WARUM
 * nicht — nur ein ausdrücklicher Widerruf (`withdrawn`) ist ein Auftrag, sie
 * vom Server zu entfernen. Nie gefragt oder eine neue Fassung (`none`) und
 * keine Auskunft (`null`: Tabelle fehlt, Fehler) sind keiner
 * (`sensitiveRule` in domain/sensitiveData.ts).
 */

interface ConsentRow {
  version: string
  kind: string
  withdrawn_at: string | null
  /** Der Widerruf, für den der eigene Bestand geräumt ist (20261222130000_consent_cleared.sql). Fehlt vor der Migration. */
  cleared_withdrawal?: string | null
}

export interface ConsentState {
  answer: SensitiveConsentAnswer
  /** Der Widerruf, wie er auf dem Server steht. */
  withdrawnAt: string | null
  /**
   * Ob der eigene Bestand für DIESEN Widerruf schon geräumt ist — von welchem
   * Gerät auch immer. `null`: der Server sagt es nicht (noch nie geräumt oder
   * Spalte unbekannt), dann gilt, was dieses Gerät von sich weiss.
   */
  cleared: boolean | null
  /** Ob der Server es sich merken kann. */
  remembers: boolean
}

const state = (answer: SensitiveConsentAnswer): ConsentState => ({ answer, withdrawnAt: null, cleared: null, remembers: false })

/**
 * Die eigene Wahl, die noch zum Server muss. `userId` ist das Konto, für das der
 * Server antwortet: nur dessen Wahl geht hinaus, nie die eines anderen, der
 * dieses Gerät benutzt hat. Deren offener Widerruf wartet auf sein Konto.
 */
export async function pushPending(supabase: SupabaseClient, userId: string, email: string | null): Promise<void> {
  const mine = () => readSensitiveConsent({ id: userId, email })
  const local = mine()
  if (!local.pending || storedUser()?.id !== userId) return
  // Während der Antwort neu gewählt: das ist noch nicht oben und geht als Nächstes hinaus.
  const settle = (next: Partial<SensitiveConsentRecord>) => {
    const now = mine()
    if (now.at !== local.at || now.state !== local.state) return
    const { knew: _knew, overruled: _overruled, ...rest } = local
    writeSensitiveConsent({ ...rest, pending: false, email: null, ...next }, userId)
  }
  const sent = () => settle({})
  if (local.state === 'granted') {
    const table = () => supabase.from('sensitive_consents')
    const choice = { version: SENSITIVE_CONSENT_VERSION, kind: local.kind, granted_at: local.at ?? new Date().toISOString(), withdrawn_at: null, age_confirmed: true }
    /*
     * DER FEHLER, DEN DAS BEHEBT: Eine Zusage, die ohne Netz gegeben wurde, schrieb
     * die Zeile bedingungslos neu. Hatte inzwischen ein anderes Gerät widerrufen,
     * war der Widerruf weg, und die Angaben gingen wieder hoch.
     *
     * Darum gilt sie nur, wo noch nichts steht, wo dort ohnehin eingewilligt ist, oder
     * gegen den Widerruf, von dem der Mensch beim Zustimmen wusste (`knew`). Verglichen
     * wird der Zeitpunkt, den der Server zu diesem Widerruf führt, nicht die Uhr des
     * Geräts. Und geschrieben wird nur gegen genau den gelesenen Stand: ein Widerruf,
     * der dazwischen ankommt, bleibt stehen.
     */
    for (let i = 0; i < 3; i++) {
      const { data: row, error } = await table().select('withdrawn_at').eq('user_id', userId).maybeSingle()
      if (error) return
      const withdrawn = (row as { withdrawn_at: string | null } | null)?.withdrawn_at ?? null
      if (withdrawn && !(local.knew ?? []).some((at) => Date.parse(at) === Date.parse(withdrawn))) {
        settle({ state: 'withdrawn', ageConfirmed: false, at: withdrawn, overruled: true })
        return
      }
      const old = table().update(choice).eq('user_id', userId)
      const wrote = row ? await (withdrawn ? old.eq('withdrawn_at', withdrawn) : old.is('withdrawn_at', null)).select('user_id') : await table().insert({ user_id: userId, ...choice }).select('user_id')
      // Doppelt: die Zeile entstand eben anderswo. Nichts getroffen: der Stand ist inzwischen ein anderer.
      if (wrote.error && (wrote.error as { code?: string }).code !== '23505') return
      if (!wrote.error && (wrote.data?.length ?? 0) > 0) {
        sent()
        return
      }
    }
    return
  }
  if (local.state === 'withdrawn') {
    // Ohne Zeile gibt es nichts zu widerrufen; das Update trifft dann nichts.
    const { error } = await supabase
      .from('sensitive_consents')
      .update({ withdrawn_at: local.at ?? new Date().toISOString() })
      .eq('user_id', userId)
      .is('withdrawn_at', null)
    if (!error) sent()
  }
}

export async function resolveSensitiveConsent(supabase: SupabaseClient, userId: string, email: string | null): Promise<ConsentState> {
  try {
    await pushPending(supabase, userId, email)
    // Eine Wahl, die noch nicht oben ist: zurückgehalten wird sofort, geräumt erst, wenn der Server
    // den Widerruf kennt — vorher könnte sich niemand merken, für welchen geräumt ist.
    if (readSensitiveConsent({ id: userId, email }).pending) return state('none')

    // Alle Spalten: eine, die der Server noch nicht kennt, wäre sonst ein Fehler.
    const { data, error } = await supabase.from('sensitive_consents').select('*').eq('user_id', userId).maybeSingle()
    if (error) return state(null)
    const row = data as ConsentRow | null
    const valid = row != null && row.version === SENSITIVE_CONSENT_VERSION && row.withdrawn_at == null
    const kind: SensitiveConsentKind = row?.kind === 'coach' ? 'coach' : 'self'
    const local = readSensitiveConsent({ id: userId, email })
    // Während der Antwort neu gewählt: die Antwort ist überholt.
    if (local.pending) return state('none')
    // Der Server ist die Wahrheit — auch für eine Wahl, die ein anderes Gerät getroffen hat.
    if (valid) {
      if (local.state !== 'granted') writeSensitiveConsent({ state: 'granted', kind, pending: false, ageConfirmed: true, email: null, at: local.at }, userId)
    } else if (row?.withdrawn_at) {
      // Der Zeitpunkt des Servers gilt, auch wenn hier schon widerrufen war: an ihm erkennt eine spätere Zusage, was sie ablöst.
      if (local.state !== 'withdrawn' || local.at !== row.withdrawn_at) writeSensitiveConsent({ state: 'withdrawn', kind, pending: false, ageConfirmed: false, email: null, at: row.withdrawn_at, ...(local.overruled ? { overruled: true } : {}) }, userId)
    } else if (local.state === 'granted') {
      // Auf dem Server steht keine (gültige) Einwilligung mehr — etwa eine neue Fassung.
      writeSensitiveConsent({ ...local, state: 'unset', pending: false }, userId)
    }
    if (valid) return state('granted')
    if (!row?.withdrawn_at) return state(local.state === 'withdrawn' ? 'withdrawn' : 'none')
    const cleared = row.cleared_withdrawal
    return { answer: 'withdrawn', withdrawnAt: row.withdrawn_at, cleared: cleared == null ? null : Date.parse(cleared) === Date.parse(row.withdrawn_at), remembers: cleared !== undefined }
  } catch {
    return state(null)
  }
}

/** Festhalten, dass der eigene Bestand für diesen Widerruf geräumt ist. `false`: der nächste Lauf räumt noch einmal. */
export async function markCleared(supabase: SupabaseClient, userId: string, consent: ConsentState): Promise<boolean> {
  if (!consent.remembers || !consent.withdrawnAt) return true
  // Nur für den Widerruf, der geräumt wurde: kam inzwischen ein neuer, gilt der.
  // Dann trifft der Vermerk keine Zeile — auch das ist kein Erfolg.
  const { data, error } = await supabase
    .from('sensitive_consents')
    .update({ cleared_withdrawal: consent.withdrawnAt })
    .eq('user_id', userId)
    .eq('withdrawn_at', consent.withdrawnAt)
    .select('user_id')
    .maybeSingle()
  return !error && data != null
}

/**
 * Im Profil einwilligen oder widerrufen. Die Wahl gilt auf dem Gerät sofort
 * (ein Widerruf hält ab sofort alles zurück); der Server bekommt sie jetzt
 * oder beim nächsten Abgleich. Rückgabe: ob sie schon auf dem Server steht.
 */
export async function setSensitiveConsent(granted: boolean, kind: SensitiveConsentKind, ageConfirmed: boolean): Promise<boolean> {
  chooseSensitiveConsent({ granted, kind, ageConfirmed })
  try {
    const supabase = await getSupabase()
    if (!supabase) return false
    const { data } = await supabase.auth.getUser()
    if (!data.user?.id) return false
    await pushPending(supabase, data.user.id, data.user.email ?? null)
    return !readSensitiveConsent().pending
  } catch {
    return false
  }
}
