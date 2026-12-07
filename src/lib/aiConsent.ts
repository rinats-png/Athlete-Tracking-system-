import { getSupabase } from '@/lib/supabase/client'
import { storedUserId } from '@/lib/supabase/session'
import { AI_CONSENT_VERSION } from '../../supabase/functions/_shared/phrase'

/**
 * Einwilligung in die Formulierung durch ein Sprachmodell (docs/ki-einwilligung.md).
 *
 * MASSGEBLICH IST DER SERVER: die Edge Function `phrase` prüft
 * `ai_consents`, bevor sie etwas an den Anbieter schickt. Der Eintrag hier
 * auf dem Gerät ist nur der schnelle Weg, die Frage nicht bei jedem Tipp zu
 * stellen — und die sichere Seite beim Widerruf: wer widerruft, für den geht
 * ab sofort nichts mehr raus, auch wenn der Server gerade nicht erreichbar ist.
 *
 * Eine neue Fassung des Textes (AI_CONSENT_VERSION) gilt als «nicht gefragt».
 */

const key = (accountId: string) => `kydon.ai.consent.v1.${accountId}`

export type AiConsentState = 'granted' | 'withdrawn' | 'unset'
type ConsentRecord = { state: AiConsentState; version: string; at: string; serverPending: boolean }

const listeners = new Set<(s: AiConsentState) => void>()
const sessionRecords = new Map<string, ConsentRecord | null>()

function consentRecord(accountId: string): ConsentRecord | null {
  if (sessionRecords.has(accountId)) return sessionRecords.get(accountId) ?? null
  try {
    const raw = localStorage.getItem(key(accountId))
    return raw ? JSON.parse(raw) as ConsentRecord | null : null
  } catch {
    return null
  }
}

export function aiConsentState(accountId = storedUserId()): AiConsentState {
  const record = accountId == null ? null : consentRecord(accountId)
  if (record?.state === 'withdrawn') return 'withdrawn'
  return record?.state === 'granted' && record.version === AI_CONSENT_VERSION ? 'granted' : 'unset'
}

function remember(accountId: string, state: AiConsentState, serverPending = false, at = new Date().toISOString()) {
  const record = state === 'unset' ? null : { state, version: AI_CONSENT_VERSION, at, serverPending }
  try {
    if (record == null) localStorage.removeItem(key(accountId))
    else localStorage.setItem(key(accountId), JSON.stringify(record))
    sessionRecords.delete(accountId)
  } catch {
    sessionRecords.set(accountId, record)
  }
  if (storedUserId() === accountId) for (const l of listeners) l(state)
}

export function onAiConsentChange(listener: (s: AiConsentState) => void): () => void {
  const onStorage = ({ key: changed }: StorageEvent) => {
    const accountId = storedUserId()
    if (!changed || changed === 'kydon.auth' || (accountId && changed === key(accountId))) listener(aiConsentState(accountId))
  }
  listeners.add(listener)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/**
 * Einwilligen. Erst wenn der Server den Nachweis gespeichert hat, gilt sie —
 * eine Einwilligung, die nur im Browser steht, liesse sich nicht belegen.
 */
export async function grantAiConsent(ageConfirmed: boolean): Promise<boolean> {
  const userId = storedUserId()
  if (!ageConfirmed || !userId) return false
  const at = new Date().toISOString()
  const laterWithdrawal = () => {
    const record = consentRecord(userId)
    return record?.state === 'withdrawn' && record.at >= at ? record : null
  }
  try {
    const supabase = await getSupabase()
    if (!supabase) return false
    const { data: auth } = await supabase.auth.getUser()
    if (auth.user?.id !== userId || storedUserId() !== userId || laterWithdrawal()) return false
    const { error } = await supabase.from('ai_consents').upsert(
      { user_id: userId, version: AI_CONSENT_VERSION, granted_at: at, withdrawn_at: null, age_confirmed: true },
      { onConflict: 'user_id' },
    )
    if (error) return false
    const revoked = laterWithdrawal()
    if (revoked) {
      remember(userId, 'withdrawn', true, revoked.at)
      void sendWithdrawal(userId, revoked.at)
      return false
    }
    remember(userId, 'granted', false, at)
    return storedUserId() === userId
  } catch {
    return false
  }
}

/**
 * Widerrufen (Art. 7 Abs. 3 DSGVO). Auf dem Gerät gilt der Widerruf sofort,
 * auch ohne Verbindung; der Server bekommt ihn, sobald er erreichbar ist.
 * Rückgabe: ob er auch auf dem Server steht.
 */
export async function withdrawAiConsent(): Promise<boolean> {
  const userId = storedUserId()
  if (!userId) return false
  const at = new Date().toISOString()
  remember(userId, 'withdrawn', true, at)
  return sendWithdrawal(userId, at)
}

const withdrawing = (userId: string, at: string) => {
  const record = consentRecord(userId)
  return record?.state === 'withdrawn' && record.serverPending && record.at === at
}

async function sendWithdrawal(userId: string, at: string): Promise<boolean> {
  try {
    const supabase = await getSupabase()
    if (!supabase) return false
    const { data: auth } = await supabase.auth.getUser()
    if (auth.user?.id !== userId || storedUserId() !== userId || !withdrawing(userId, at)) return false
    const { error } = await supabase.from('ai_consents').update({ withdrawn_at: at })
      .eq('user_id', userId).is('withdrawn_at', null).lte('granted_at', at)
    if (error) return false
    if (withdrawing(userId, at)) remember(userId, 'withdrawn', false, at)
    return true
  } catch {
    return false
  }
}

/** Ein Widerruf, der den Server noch nicht erreicht hat, wird nachgetragen. */
export async function retryPendingWithdrawal(): Promise<void> {
  const userId = storedUserId()
  const record = userId == null ? null : consentRecord(userId)
  if (userId && record?.state === 'withdrawn' && record.serverPending) await sendWithdrawal(userId, record.at)
}

/** Der Server kennt keine gültige Einwilligung (neue Fassung, anderes Gerät): neu fragen. */
export function forgetAiConsent(userId: string): void {
  if (storedUserId() === userId && aiConsentState(userId) === 'granted') remember(userId, 'unset')
}
