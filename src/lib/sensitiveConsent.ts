/**
 * Einwilligung in den Abgleich gesundheitsnaher Angaben — der Stand auf dem
 * Gerät (Art. 9 Abs. 2 lit. a DSGVO, docs/datenschutz-art9-abgleich.md).
 *
 * MASSGEBLICH IST DER SERVER (`sensitive_consents`). Der Abgleich fragt dort
 * bei jedem Lauf nach (`lib/supabase/sensitiveConsent.ts`) und schickt
 * gesundheitsnahe Angaben nur, wenn dort eine gültige Einwilligung für die
 * aktuelle Fassung steht. Dieser Eintrag hier ist die Gerätekopie — und der
 * Ort für eine Wahl, die den Server noch nicht erreicht hat (`pending`):
 * bei der Registrierung gibt es oft noch keine Sitzung, weil erst die
 * E-Mail bestätigt werden muss.
 *
 * JEDE WAHL GEHÖRT EINEM KONTO. Am selben Gerät melden sich nacheinander
 * mehrere an; eine Wahl, die noch zum Server muss, geht nur in das Konto, das
 * sie getroffen hat, und wartet, bis es wieder angemeldet ist (`syncState.ts`).
 *
 * Ohne Supabase-Import: die Registrierung liegt im Startpaket.
 */
import { setWithReserve, storedUser } from '@/lib/supabase/session'
import { CONSENT_KEY, SENSITIVE_MODE_KEY, adoptOldConsent, consentKey, readSyncOwner, readSyncState, storeIsForeign } from '@/lib/supabase/syncState'

/** Fassung des Einwilligungstexts. Eine neue Fassung gilt als «nicht gefragt». */
export const SENSITIVE_CONSENT_VERSION = '2026-10-13'

export type SensitiveConsentState = 'granted' | 'withdrawn' | 'unset'
export type SensitiveConsentKind = 'self' | 'coach'

export interface SensitiveConsentRecord {
  state: SensitiveConsentState
  kind: SensitiveConsentKind
  /** Die Wahl steht noch nicht auf dem Server. */
  pending: boolean
  ageConfirmed: boolean
  /** Bei einer Wahl aus der Registrierung: für welches Konto sie gilt. */
  email: string | null
  at: string | null
  /**
   * Die Widerrufe, von denen dieses Gerät wusste, als gewählt wurde, wie sie auf dem Server stehen (`withdrawn_at`).
   * Nur sie löst eine Zusage ab, die erst später dort ankommt; jeder andere gilt. Fehlt es, war keiner bekannt.
   */
  knew?: string[]
  /** Eine Zusage von hier galt nicht: dort war widerrufen, und das wusste hier niemand. Der Mensch erfährt es und wählt neu. */
  overruled?: boolean
}

const EVENT = 'kydon:sensitive-consent'

const UNSET: SensitiveConsentRecord = { state: 'unset', kind: 'self', pending: false, ageConfirmed: false, email: null, at: null }

interface Account {
  id: string
  email: string | null
}

function parse(raw: string | null): SensitiveConsentRecord {
  if (!raw) return UNSET
  const v = JSON.parse(raw) as Partial<SensitiveConsentRecord> & { version?: string }
  const kind: SensitiveConsentKind = v.kind === 'coach' ? 'coach' : 'self'
  const base = { kind, pending: v.pending === true, ageConfirmed: v.ageConfirmed === true, email: typeof v.email === 'string' ? v.email : null, at: typeof v.at === 'string' ? v.at : null, ...(Array.isArray(v.knew) ? { knew: v.knew.filter((x) => typeof x === 'string') } : {}) }
  if (v.state === 'withdrawn') return { ...base, state: 'withdrawn', ...(v.overruled === true ? { overruled: true } : {}) }
  // Eine Einwilligung zu einer älteren Fassung gilt nicht mehr.
  if (v.state === 'granted' && v.version === SENSITIVE_CONSENT_VERSION) return { ...base, state: 'granted' }
  return UNSET
}

/**
 * Eine Wahl aus der Registrierung gilt nur für das Konto, für das sie getroffen
 * wurde — nicht für den, der sich danach zufällig anmeldet, und nicht gegen
 * eine Wahl, die das Konto auf diesem Gerät schon getroffen hat.
 */
function adoptRegistration({ id, email }: Account): void {
  const raw = localStorage.getItem(CONSENT_KEY)
  const choice = parse(raw)
  if (!raw || !choice.email || !email) return
  if (choice.email === email.trim().toLowerCase() && localStorage.getItem(consentKey(id)) == null) setWithReserve(consentKey(id), raw)
  localStorage.removeItem(CONSENT_KEY)
}

/** Die Wahl des angemeldeten Kontos; ohne Anmeldung die des Kontos, dem der Bestand gehört. */
export function readSensitiveConsent(account: Account | null = storedUser()): SensitiveConsentRecord {
  try {
    adoptOldConsent()
    if (account) adoptRegistration(account)
    const id = account?.id ?? readSyncOwner()
    return id ? parse(localStorage.getItem(consentKey(id))) : UNSET
  } catch {
    return UNSET
  }
}

/** `userId` `null`: aus der Registrierung, das Konto gibt es noch nicht. */
export function writeSensitiveConsent(record: SensitiveConsentRecord, userId: string | null): void {
  const key = userId ? consentKey(userId) : CONSENT_KEY
  try {
    // Zuerst weg: Passt der Widerruf nicht mehr hinein, darf die Einwilligung davor nicht stehen bleiben.
    if (record.state !== 'granted') localStorage.removeItem(key)
    if (record.state !== 'unset') setWithReserve(key, JSON.stringify({ ...record, version: SENSITIVE_CONSENT_VERSION }))
  } catch {
    /* Ohne Speicher gilt die Wahl nicht — ohne Einwilligung bleibt alles Sensible auf dem Gerät. */
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT))
}

/** Registriert ohne Haken: eine frühere Wahl aus einer Registrierung fällt weg, die der Konten am Gerät bleibt. */
export function dropRegistrationConsent(): void {
  adoptOldConsent()
  writeSensitiveConsent(UNSET, null)
}

/**
 * Eine Wahl festhalten, die noch zum Server muss. Einwilligen setzt die
 * Altersbestätigung voraus (16 Jahre, Art. 8 DSGVO) — ohne sie gilt nichts.
 */
export function chooseSensitiveConsent(choice: {
  granted: boolean
  kind: SensitiveConsentKind
  ageConfirmed: boolean
  /** Nur bei der Registrierung; sonst gilt die Wahl für das angemeldete Konto. */
  email?: string | null
}): SensitiveConsentRecord {
  adoptOldConsent()
  const granted = choice.granted && choice.ageConfirmed
  // Aus der Registrierung weiss die Wahl von nichts: Wer ein Konto anlegt, sieht nicht, was darin schon steht.
  const before = choice.email ? UNSET : readSensitiveConsent()
  const knew = [...(before.pending ? (before.knew ?? []) : []), ...(before.state === 'withdrawn' && before.at ? [before.at] : [])].slice(-20)
  const record: SensitiveConsentRecord = {
    state: granted ? 'granted' : 'withdrawn',
    kind: choice.kind,
    pending: true,
    ageConfirmed: granted,
    email: choice.email?.trim().toLowerCase() || null,
    at: new Date().toISOString(),
    ...(knew.length > 0 ? { knew } : {}),
  }
  writeSensitiveConsent(record, record.email ? null : (storedUser()?.id ?? readSyncOwner()))
  return record
}

export function onSensitiveConsentChange(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(EVENT, listener)
  return () => window.removeEventListener(EVENT, listener)
}

/**
 * Ob dieses Gerät gesundheitsnahe Angaben im eigenen Bestand auf dem Server
 * hinterlassen haben kann: `with` seit dem ersten Lauf mit Einwilligung,
 * `without`, sobald nach einem Widerruf dort nichts mehr von ihm steht. Ob der
 * Bestand als Ganzes geräumt ist, sagt der Server (`cleared_withdrawal`); nur
 * wo er es nicht weiss, gilt dieser Eintrag.
 */
export function readSensitiveMode(): 'with' | 'without' | null {
  try {
    const v = localStorage.getItem(SENSITIVE_MODE_KEY)
    return v === 'with' || v === 'without' ? v : null
  } catch {
    return null
  }
}

export function writeSensitiveMode(mode: 'with' | 'without'): void {
  const before = readSensitiveMode()
  try {
    setWithReserve(SENSITIVE_MODE_KEY, mode)
  } catch {
    /* Dann räumt der nächste Abgleich eben noch einmal. */
  }
  if (before !== mode && typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT))
}

/**
 * Widerrufen, aber noch nicht bestätigt, dass im Konto nichts mehr steht.
 * Solange darf nirgends «alles abgeglichen» stehen. `team`: dieses Gerät
 * arbeitet im Bestand eines Teams; der eigene wird erst danach geräumt.
 * Gehört der Bestand auf dem Gerät einem anderen Konto, gleicht es für das
 * angemeldete nichts ab: dann gibt es hier auch nichts anzukündigen.
 */
export function removalOpen(): null | 'own' | 'team' {
  if (storeIsForeign() || readSensitiveConsent().state !== 'withdrawn') return null
  const mode = readSensitiveMode()
  const { pool } = readSyncState()
  if (pool != null && pool !== readSyncOwner()) return mode === 'with' ? 'team' : null
  return mode === 'without' ? null : 'own'
}
