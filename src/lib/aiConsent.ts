import { writeGrant } from '@/lib/supabase/consentGrant'
import { outgoing } from '@/lib/supabase/outgoing'
import { setWithReserve, storedUser } from '@/lib/supabase/session'
import { AI_CONSENT_KEY, adoptOldAiConsent, aiConsentKey, readSyncOwner, tabAccount } from '@/lib/supabase/syncState'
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
 *
 * JE KONTO EIN EINTRAG: am selben Gerät wählt nicht immer derselbe Mensch. Ein
 * Widerruf, der auf Netz wartet, wartet auf SEIN Konto; vorher traf er das
 * nächste, das sich hier anmeldete, und das eigene blieb eingewilligt.
 *
 * Eine Zusage überschreibt keinen Widerruf, von dem dieses Gerät nichts wusste
 * (`lib/supabase/consentGrant.ts`); dann gilt er auch hier, und es wird neu gefragt.
 */

export type AiConsentState = 'granted' | 'withdrawn' | 'unset'

interface Choice {
  state?: string
  version?: string
  at?: string
  serverPending?: boolean
  /** Die Widerrufe, von denen dieses Gerät weiss, wie der Server sie führt (`withdrawn_at`). */
  knew?: string[]
}

const listeners = new Set<(s: AiConsentState) => void>()

/** Wer vor diesem Reiter sitzt — auch, wenn die Sitzung gerade verloren ist. */
const me = (): string | null => tabAccount() ?? storedUser()?.id ?? readSyncOwner()

function choiceOf(user: string | null): Choice | null {
  try {
    // Der Eintrag ohne Konto stammt aus einer älteren Fassung; er gehört dem Besitzer des Bestands.
    if (user == null || user === (readSyncOwner() ?? user)) {
      const old = user == null || localStorage.getItem(aiConsentKey(user)) == null ? localStorage.getItem(AI_CONSENT_KEY) : null
      if (old) return JSON.parse(old) as Choice
    }
    return user == null ? null : (JSON.parse(localStorage.getItem(aiConsentKey(user)) ?? 'null') as Choice | null)
  } catch {
    return null
  }
}

export function aiConsentState(): AiConsentState {
  const v = choiceOf(me())
  if (v?.state === 'withdrawn') return 'withdrawn'
  return v?.state === 'granted' && v.version === AI_CONSENT_VERSION ? 'granted' : 'unset'
}

const knewOf = (user: string | null): string[] => {
  const knew = choiceOf(user)?.knew
  return Array.isArray(knew) ? knew.filter((x) => typeof x === 'string') : []
}

function remember(user: string | null, state: AiConsentState, serverPending = false, extra: Pick<Choice, 'knew'> = {}) {
  try {
    adoptOldAiConsent()
    const key = user == null ? AI_CONSENT_KEY : aiConsentKey(user)
    // Zuerst weg: Passt der Widerruf nicht mehr hinein, darf die Einwilligung davor nicht stehen bleiben.
    if (state !== 'granted') localStorage.removeItem(key)
    if (state !== 'unset') setWithReserve(key, JSON.stringify({ state, version: AI_CONSENT_VERSION, at: new Date().toISOString(), serverPending, ...extra }))
  } catch {
    /* ohne Speicher wird beim nächsten Mal wieder gefragt */
  }
  if (user === me()) for (const l of listeners) l(state)
}

export function onAiConsentChange(listener: (s: AiConsentState) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Einwilligen. Erst wenn der Server den Nachweis gespeichert hat, gilt sie —
 * eine Einwilligung, die nur im Browser steht, liesse sich nicht belegen.
 * `withdrawn`: dort war widerrufen, und das wusste hier niemand. Jetzt schon; die nächste Zusage gilt.
 */
export async function grantAiConsent(ageConfirmed: boolean): Promise<boolean | 'withdrawn'> {
  if (!ageConfirmed) return false
  try {
    const out = await outgoing('account')
    if (!out.ok) return false
    const before = choiceOf(out.userId)?.at
    const done = await writeGrant(out.send, 'ai_consents', out.userId, { version: AI_CONSENT_VERSION, granted_at: new Date().toISOString(), age_confirmed: true }, knewOf(out.userId))
    // Während der Antwort neu gewählt, etwa in einem anderen Fenster: das gilt.
    if (done.result === 'failed' || choiceOf(out.userId)?.at !== before) return false
    if (done.result === 'withdrawn') {
      remember(out.userId, 'withdrawn', false, { knew: [done.at] })
      return 'withdrawn'
    }
    remember(out.userId, 'granted')
    return true
  } catch {
    return false
  }
}

/**
 * Widerrufen (Art. 7 Abs. 3 DSGVO). Auf dem Gerät gilt der Widerruf sofort,
 * auch ohne Verbindung; der Server bekommt ihn, sobald er erreichbar ist und
 * dieses Konto angemeldet ist.
 * Rückgabe: ob er auch auf dem Server steht.
 */
export async function withdrawAiConsent(): Promise<boolean> {
  const user = me()
  remember(user, 'withdrawn', true, { knew: knewOf(user) })
  return user != null && deliverWithdrawal(user)
}

async function deliverWithdrawal(user: string): Promise<boolean> {
  const at = choiceOf(user)?.at
  const knew = knewOf(user)
  try {
    const out = await outgoing('account')
    if (!out.ok || out.userId !== user) return false
    const { data, error } = await out.send((supabase) => supabase.from('ai_consents').update({ withdrawn_at: new Date().toISOString() }).eq('user_id', user).is('withdrawn_at', null).select('withdrawn_at'))
    if (error) return false
    // Nichts getroffen: Dort war schon widerrufen. Auch davon weiss dieses Gerät jetzt; misslingt das Lesen, fragt die nächste Zusage einmal mehr.
    const there = (data as { withdrawn_at: string | null }[])[0] ?? (await out.send((supabase) => supabase.from('ai_consents').select('withdrawn_at').eq('user_id', user).maybeSingle())).data
    // Während der Antwort neu gewählt: das gilt.
    if (choiceOf(user)?.at === at) remember(user, 'withdrawn', false, { knew: there?.withdrawn_at ? [...knew, there.withdrawn_at].slice(-20) : knew })
    return true
  } catch {
    return false
  }
}

/** Ein Widerruf, der den Server noch nicht erreicht hat, wird nachgetragen, sobald das Konto angemeldet ist, das ihn erteilt hat. */
export async function retryPendingWithdrawal(): Promise<void> {
  const user = storedUser()?.id
  const order = user ? choiceOf(user) : null
  if (user && order?.state === 'withdrawn' && order.serverPending === true) await deliverWithdrawal(user)
}

/** Der Server kennt keine gültige Einwilligung (neue Fassung, anderes Gerät): neu fragen. */
export function forgetAiConsent(): void {
  if (aiConsentState() === 'granted') remember(me(), 'unset')
}
