import { type AthletePlanId, type CoachTierId, TERMIN_PASS_IM_VERKAUF } from '@/data/pricing'
import { isSupabaseConfigured, getSupabase } from '@/lib/supabase/client'
import { trackEvent } from '@/lib/analytics'
import { KEY, type CheckoutInterval, type CheckoutOutcome, type CheckoutRefusal } from './billing'

/** Teil von `billing.ts`, den der Start nicht braucht. Von dort weitergereicht. */

export function clearBillingState(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nichts zu räumen */
  }
}

/** Den Fehlercode aus dem Körper einer abgelehnten Edge-Function-Antwort lesen. */
async function errorCode(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response }).context
  try {
    return ((await ctx?.json()) as { error?: string } | undefined)?.error ?? ''
  } catch {
    return ''
  }
}

/**
 * Kam die Anfrage gar nicht beim Server an? `functions.invoke` WIRFT bei einem
 * Netzfehler nicht, sondern gibt einen `FunctionsFetchError` zurück — ohne
 * Status. Bis R12 landete das bei «Die Kasse konnte nicht geöffnet werden»,
 * und die vorhandene Auskunft «Keine Verbindung» erschien nie (R12.1a, Z03).
 */
function isFetchFailure(error: unknown): boolean {
  return (error as { name?: string } | null)?.name === 'FunctionsFetchError'
}

/** Eine Kasse anlegen und ihre Adresse holen. Das Weiterleiten macht der Bildschirm. */
export async function startCheckout(
  plan: AthletePlanId | CoachTierId,
  interval: CheckoutInterval,
): Promise<CheckoutOutcome | { ok: false; reason: CheckoutRefusal }> {
  // Der Termin-Pass ist nicht im Verkauf (D04): kein Kassenaufruf, auch nicht aus einem alten Bildschirm.
  if (plan === 'termin' && !TERMIN_PASS_IM_VERKAUF) return { ok: false, reason: 'unavailable' }
  if (!isSupabaseConfigured()) return { ok: false, reason: 'not_configured' }
  const supabase = await getSupabase()
  if (!supabase) return { ok: false, reason: 'offline' }
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return { ok: false, reason: 'not_signed_in' }
  trackEvent('checkout_started', { plan, interval })
  try {
    const { data, error } = await supabase.functions.invoke('create-checkout', { method: 'POST', body: { plan, interval } })
    if (error) {
      if (isFetchFailure(error)) return { ok: false, reason: 'offline' }
      const status = (error as { context?: { status?: number } }).context?.status
      if (status === 409) {
        const code = await errorCode(error)
        if (code === 'already_owned' || code === 'use_change_plan') return { ok: false, reason: code }
      }
      return { ok: false, reason: status === 401 ? 'not_signed_in' : status === 404 || status === 400 ? 'unavailable' : 'failed' }
    }
    const url = (data as { url?: unknown } | null)?.url
    return typeof url === 'string' && url.startsWith('https://') ? { ok: true, url } : { ok: false, reason: 'failed' }
  } catch {
    return { ok: false, reason: 'offline' }
  }
}

/** Die Adresse des Kundenportals (kündigen, Rechnungen, Zahlungsmittel). */
export async function openBillingPortal(): Promise<CheckoutOutcome> {
  if (!isSupabaseConfigured()) return { ok: false, reason: 'not_configured' }
  const supabase = await getSupabase()
  if (!supabase) return { ok: false, reason: 'offline' }
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return { ok: false, reason: 'not_signed_in' }
  try {
    const { data, error } = await supabase.functions.invoke('billing-portal', { method: 'POST' })
    if (error) {
      if (isFetchFailure(error)) return { ok: false, reason: 'offline' }
      const status = (error as { context?: { status?: number } }).context?.status
      return { ok: false, reason: status === 401 ? 'not_signed_in' : status === 404 ? 'unavailable' : 'failed' }
    }
    const url = (data as { url?: unknown } | null)?.url
    return typeof url === 'string' && url.startsWith('https://') ? { ok: true, url } : { ok: false, reason: 'failed' }
  } catch {
    return { ok: false, reason: 'offline' }
  }
}
