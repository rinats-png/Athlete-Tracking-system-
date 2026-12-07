import { getSupabase, isSupabaseConfigured } from './client'
import type { Fact } from '@/domain/askKydon'
import { FACT_ORDER_VERSION, PHRASE_KINDS_ENABLED, sanitizeFacts, validateFactOrder, type PhraseKind } from '../../../supabase/functions/_shared/phrase'
import { aiConsentState, forgetAiConsent } from '@/lib/aiConsent'
import { storedUserId } from './session'

/**
 * Sprachmodell-Texte (docs/ask-kydon.md): optional, nur mit Konto, Pro und
 * Bau-Schalter. Jede Störung führt zur festen Vorlage — nie zu einem Fehler.
 *
 * Der Client ist die letzte Wache: er bereinigt die Fakten vor dem Senden
 * und prüft die Auswahl. Angezeigt werden ausschließlich lokale, gebundene Texte.
 */

export const phraseEnabled = (): boolean => import.meta.env?.VITE_AI_PHRASE === 'on'

const PHRASE_REQUEST_TIMEOUT_MS = 15_000

export type PhraseOutcome = { source: 'model'; text: string; used: number | null; limit: number | null } | { source: 'template'; reason: 'disabled' | 'unavailable' | 'not_entitled' | 'limit_reached' | 'rejected' | 'failed' | 'no_consent' }

export async function phraseFacts(kind: PhraseKind, locale: string, facts: Fact[], renderFact: (fact: Fact) => string): Promise<PhraseOutcome> {
  if (!phraseEnabled()) return { source: 'template', reason: 'disabled' }
  if (!PHRASE_KINDS_ENABLED.includes(kind)) return { source: 'template', reason: 'disabled' }
  if (!isSupabaseConfigured()) return { source: 'template', reason: 'unavailable' }
  // Ohne Einwilligung geht nichts raus — auch kein Versuch, den der Server ablehnen würde.
  const userId = storedUserId()
  const authorized = () => userId != null && storedUserId() === userId && aiConsentState(userId) === 'granted'
  if (!authorized()) return { source: 'template', reason: 'no_consent' }
  // Namen und anderer Freitext gehen nie raus; was übrig bleibt, prüft die gemeinsame Regel.
  const clean = sanitizeFacts(facts.map((f) => ({ key: f.key, params: Object.fromEntries(Object.entries(f.params).filter(([k]) => k !== 'name')) })))
  if (!clean) return { source: 'template', reason: 'rejected' }
  try {
    const supabase = await getSupabase()
    if (!supabase) return { source: 'template', reason: 'unavailable' }
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.access_token || session.user.id !== userId || !authorized()) return { source: 'template', reason: 'no_consent' }
    const { data, error } = await supabase.functions.invoke('phrase', {
      headers: { Authorization: `Bearer ${session.access_token}` },
      body: { kind, locale, facts: clean, responseVersion: FACT_ORDER_VERSION },
      timeout: PHRASE_REQUEST_TIMEOUT_MS,
    })
    if (!authorized()) return { source: 'template', reason: 'no_consent' }
    if (error) {
      const context = (error as { context?: Response }).context
      const status = context?.status
      if (status === 403) {
        const code = await context?.json().then((b: { error?: string }) => b?.error).catch(() => undefined)
        if (code === 'no_consent') {
          // Der Server kennt keine gültige Einwilligung: beim nächsten Tipp neu fragen.
          if (userId) forgetAiConsent(userId)
          return { source: 'template', reason: 'no_consent' }
        }
        if (code === 'kind_disabled') return { source: 'template', reason: 'disabled' }
        return { source: 'template', reason: 'not_entitled' }
      }
      return { source: 'template', reason: status === 429 ? 'limit_reached' : 'failed' }
    }
    const order = validateFactOrder(data?.selection, clean)
    if (!order) return { source: 'template', reason: 'rejected' }
    const lines = order.map((index) => renderFact(facts[index]).trim())
    if (lines.some((line) => line.length === 0)) return { source: 'template', reason: 'rejected' }
    const text = lines.join(' ')
    return { source: 'model', text, used: typeof data?.used === 'number' ? data.used : null, limit: typeof data?.limit === 'number' ? data.limit : null }
  } catch {
    return { source: 'template', reason: 'failed' }
  }
}
