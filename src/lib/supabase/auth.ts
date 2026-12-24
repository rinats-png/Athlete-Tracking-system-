import { serverDeletion } from './serverDeletion'
import { CLIENT_INFO, getSupabase, isSupabaseConfigured, supabaseConfig, stopRuns } from './client'
import { meansSignedOut } from './authError'
import { accountExists, accountSeen, noteDeleted, noteDeletion, notePartial, readDeletion } from './deletionNote'
import { setSyncEnabled } from './syncPreference'
import { mayLeave } from './outgoing'
import { AUTH_KEY, hasStoredSession, leaveSession, sessionStorageAdapter, storedToken, storedUser } from './session'
import { noteFailure, noteSuccess, remainingDelayMs } from './throttle'
import { trackEvent } from '@/lib/analytics'
import { clearBillingState } from '@/lib/billing'
import { clearCoachStatus } from '@/lib/coachStatus'
import { leavePush, pushRowGone } from '@/lib/pushDevice'

/**
 * Anmeldung gegen das Projekt.
 *
 * OHNE KONTO KEIN ZUGANG. Die App lässt erst herein, wenn eine Anmeldung
 * besteht; mit ihr gleicht das Gerät von selbst mit dem Konto ab
 * (`features/shared/useAutoSync`), bis jemand das im Profil ausschaltet.
 * Die Datenschutzerklärung beschreibt genau das.
 *
 * WAS SICH NICHT ÄNDERT: gemessen wird zuerst auf dem Gerät. Ist die
 * Anmeldung einmal da, startet die App auch ohne Netz — eine fehlende
 * Verbindung ist kein Fehlerzustand, sondern der Normalfall in einer Halle
 * ohne Empfang. Abgeglichen wird, sobald das Netz zurück ist.
 *
 * DAS PASSWORT wird an Supabase übergeben und dort als Hash abgelegt. Es
 * landet weder im lokalen Speicher noch im Bestand; die einzige Kopie in
 * dieser App ist das Eingabefeld, und das vergisst sie mit dem Absenden.
 */

export interface AuthUser {
  id: string
  email: string
}

export interface AuthOutcome {
  ok: boolean
  user: AuthUser | null
  /**
   * Warum es nicht ging — als Kennung, nicht als fertiger Satz: die
   * Formulierung gehört in die Sprachdatei, nicht in die Datenschicht.
   */
  reason:
    | null
    | 'not_configured'
    | 'offline'
    | 'invalid_credentials'
    | 'email_taken'
    | 'weak_password'
    | 'needs_confirmation'
    | 'too_many_attempts'
    | 'storage_full'
    | 'unknown'
  /** Nur bei `too_many_attempts`: wie lange noch. */
  retryInMs?: number
}

/** Mindestlänge des Passworts. Strenger als die Vorgabe des Dienstes (6). */
export const MIN_PASSWORD_LENGTH = 8

const asUser = (raw: { id: string; email?: string | null } | null | undefined): AuthUser | null =>
  raw ? { id: raw.id, email: raw.email ?? '' } : null

/**
 * Fehler des Dienstes auf die eigenen Kennungen abbilden.
 *
 * Bewusst über den Text und nicht nur über den Code: Supabase liefert für
 * mehrere Fälle 400, und die Unterscheidung steckt in der Meldung. Was hier
 * nicht erkannt wird, landet als `unknown` — ein falsch einsortierter Fehler
 * wäre schlimmer als ein unspezifischer.
 */
function classify(message: string, status?: number): AuthOutcome['reason'] {
  const m = message.toLowerCase()
  if (m.includes('already registered') || m.includes('already been registered')) return 'email_taken'
  if (m.includes('password') && (m.includes('short') || m.includes('least'))) return 'weak_password'
  if (m.includes('invalid login') || m.includes('invalid credentials')) return 'invalid_credentials'
  if (m.includes('email not confirmed')) return 'needs_confirmation'
  if (m.includes('failed to fetch') || m.includes('network')) return 'offline'
  if (status === 400 || status === 401) return 'invalid_credentials'
  return 'unknown'
}

export async function signUp(params: {
  email: string
  password: string
  displayName: string
  role: 'athlete' | 'coach'
  /** «Beides»: Trainerkonto, das auch sich selbst testet. */
  selfTesting?: boolean
  planId: string | null
}): Promise<AuthOutcome> {
  if (!isSupabaseConfigured()) return { ok: false, user: null, reason: 'not_configured' }
  if (params.password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, user: null, reason: 'weak_password' }
  }
  const supabase = await getSupabase()
  if (!supabase) return { ok: false, user: null, reason: 'offline' }

  const { data, error } = await supabase.auth.signUp({
    email: params.email,
    password: params.password,
    options: {
      // Rolle, Name und Stufe gehen als Metadaten mit: der Auslöser in der
      // Datenbank legt daraus die Kontozeile an, ohne dass die App einen
      // zweiten Schreibvorgang braucht, der scheitern könnte.
      data: {
        display_name: params.displayName.slice(0, 120),
        role: params.role,
        self_testing: params.selfTesting === true,
        plan_id: params.planId ?? '',
      },
    },
  })
  if (error) {
    const reason = classify(error.message, error.status)
    // ACCOUNT ENUMERATION, und was hier wirklich möglich ist:
    //
    // «Zu dieser E-Mail gibt es schon ein Konto» ist eine Auskunft über einen
    // fremden Menschen an jemanden, der sie nicht haben soll. Deshalb geht
    // sie hier nicht mehr an den Bildschirm, sondern läuft in dieselbe
    // Antwort wie ein erfolgreicher Versuch: «sieh in dein Postfach». Wer
    // das Konto wirklich hat, bekommt vom Dienst eine Mail und weiss dann
    // Bescheid; wer nur probiert, erfährt nichts.
    //
    // WAS DAS NICHT LEISTET, und das gehört dazu: Die Unterscheidung steckt
    // in der ANTWORT DES DIENSTES. Wer den Netzwerkverkehr mitliest — und
    // wer enumeriert, tut genau das — sieht sie weiterhin. Diese Zeile
    // nimmt die Auskunft aus der Oberfläche, nicht aus der Leitung. Die
    // wirksame Massnahme ist die Bestätigungspflicht per E-Mail beim Dienst
    // selbst; sie steht in `docs/sicherheit.md` als einzurichtender Punkt.
    if (reason === 'email_taken') {
      return { ok: false, user: null, reason: 'needs_confirmation' }
    }
    return { ok: false, user: null, reason }
  }

  // Ohne Sitzung ist die Bestätigungsmail unterwegs. Das ist kein Fehler,
  // sondern der normale Weg — und der Bildschirm muss es sagen, sonst wartet
  // jemand vor einem Formular, das schon alles getan hat.
  // Beide Ausgänge sind eine Registrierung; die Rolle sagt, ob Athlet oder
  // Trainer — nie die Adresse.
  trackEvent('signup', { role: params.role, confirmationPending: !data.session })
  if (!data.session) return { ok: false, user: asUser(data.user), reason: 'needs_confirmation' }
  return { ok: true, user: asUser(data.user), reason: null }
}

/**
 * Anmelden.
 *
 * Vor dem Versuch steht die Bremse: nach drei Fehlversuchen wächst die
 * Wartezeit. Sie wirkt gegen das Durchprobieren VON HAND an einem fremden
 * Gerät — nicht gegen ein Skript, das diese Seite nie lädt. Die Begrenzung,
 * die auch gegen ein Skript wirkt, gehört zum Dienst und ist dort
 * einzustellen; `docs/sicherheit.md` sagt das an derselben Stelle noch
 * einmal, damit diese Bremse nicht für mehr gehalten wird, als sie ist.
 */
export async function signIn(email: string, password: string): Promise<AuthOutcome> {
  if (!isSupabaseConfigured()) return { ok: false, user: null, reason: 'not_configured' }
  const wait = remainingDelayMs()
  if (wait > 0) return { ok: false, user: null, reason: 'too_many_attempts', retryInMs: wait }

  const supabase = await getSupabase()
  if (!supabase) return { ok: false, user: null, reason: 'offline' }

  // Der Client legt die Sitzung selbst ab und wirft, wenn sie nicht hineinpasst.
  const answer = await supabase.auth.signInWithPassword({ email, password }).catch(() => null)
  if (!answer) return { ok: false, user: null, reason: 'storage_full' }
  const { data, error } = answer
  if (error) {
    const reason = classify(error.message, error.status)
    // Nur ein abgelehntes Passwort zählt. Ein Funkloch ist kein Fehlversuch,
    // und wer im Zug die Verbindung verliert, soll sich danach nicht erst
    // eine Minute lang gedulden müssen.
    if (reason === 'invalid_credentials') noteFailure()
    return { ok: false, user: null, reason }
  }
  noteSuccess()
  // Sich anmelden zu können heisst nicht, dass die Daten noch da sind: der Vermerk bleibt.
  if (data.user) accountSeen(data.user.id)
  trackEvent('login')
  return { ok: true, user: asUser(data.user), reason: null }
}

/**
 * Abmelden.
 *
 * Die Freischaltungen und der Zählstand der Trainerstufe gehören zum KONTO,
 * nicht zum Gerät: sie gehen mit. Blieben sie liegen, erbte das nächste Konto
 * auf diesem Gerät die Stufe des vorigen, bis sein eigener Stand vom Server
 * kommt — und schlüge dieser erste Abruf fehl, bliebe es dabei. Der Bestand
 * (Messwerte) bleibt dagegen liegen; das regelt die Besitzermarke des
 * Abgleichs (`kydon.sync.user`), nicht diese Funktion.
 *
 * Push endet mit: sonst läse der Nächste an diesem Gerät die Nachrichten des
 * vorigen Kontos. Darauf gewartet wird nicht (`lib/push.ts`).
 */
export async function signOut(): Promise<void> {
  trackEvent('logout')
  leavePushRow(leavePush())
  clearBillingState()
  clearCoachStatus()
  leaveSession()
  const supabase = await getSupabase()
  // Ohne Netz versucht es der Client lange und behält die Sitzung danach: der Dienst hat sie ja nicht beendet.
  // Von diesem Gerät geht sie trotzdem; dort läuft sie ab.
  await Promise.race([supabase?.auth.signOut().catch(() => undefined), new Promise((done) => setTimeout(done, SIGN_OUT_PATIENCE_MS))])
  if (hasStoredSession()) sessionStorageAdapter.removeItem(AUTH_KEY)
}
const SIGN_OUT_PATIENCE_MS = 4_000

/**
 * Die Push-Adresse dieses Geräts am Server löschen, nebenher und mit der
 * Sitzung, die gerade endet: über den Client ginge es nicht mehr, der hat sie
 * dann schon abgelegt. `keepalive` lässt die Anfrage das Neuladen überstehen.
 * Kommt sie nicht an, holt es die nächste Anmeldung dieses Kontos nach.
 */
function leavePushRow(row: ReturnType<typeof leavePush>): void {
  const config = supabaseConfig()
  if (!row || !config || storedUser()?.id !== row.user) return
  const headers = { ...CLIENT_INFO, apikey: config.publishableKey, authorization: `Bearer ${storedToken() ?? ''}` }
  void fetch(`${config.url}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(row.endpoint)}`, { method: 'DELETE', headers, keepalive: true })
    .then((answer) => answer.ok && pushRowGone(row.user, row.endpoint))
    .catch(() => undefined)
}

/**
 * Die laufende Sitzung, oder `null`. Wirft nie. Ist der Dienst nicht zu
 * erreichen, gilt die gespeicherte Sitzung: kein Netz heisst nicht abgemeldet.
 */
export async function currentUser(): Promise<AuthUser | null> {
  try {
    const supabase = await getSupabase()
    if (!supabase) return null
    const { data, error } = await supabase.auth.getUser()
    if (data.user) accountSeen(data.user.id)
    if (data.user || meansSignedOut(error)) return asUser(data.user)
    return storedUser()
  } catch {
    return null
  }
}

/**
 * Passwort zurücksetzen — der Dienst schickt die Mail, die App nicht.
 *
 * Was die Oberfläche dazu sagen darf (R12.1a): Bis hierher meldete der Knopf
 * «Nachricht unterwegs» auch bei leerem Adressfeld und ohne Netz — beides war
 * nicht wahr. Jetzt unterscheidet die Antwort genau drei Fälle, die nichts
 * über ein Konto verraten: keine Adresse, kein Netz, zu viele Anfragen. Alles
 * andere, was der Dienst zurückgibt, bekommt dieselbe Antwort wie ein Erfolg —
 * sonst liesse sich über dieses Formular herausfinden, wer registriert ist.
 */
export type PasswordResetOutcome = { ok: true } | { ok: false; reason: 'invalid_email' | 'offline' | 'not_configured' | 'too_many_requests' }

/** Grob, mit Absicht: ob überhaupt eine Adresse dasteht, nicht ob sie zustellbar ist. */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

export async function requestPasswordReset(email: string): Promise<PasswordResetOutcome> {
  const address = email.trim()
  if (!looksLikeEmail(address)) return { ok: false, reason: 'invalid_email' }
  if (!isSupabaseConfigured()) return { ok: false, reason: 'not_configured' }
  const supabase = await getSupabase()
  if (!supabase) return { ok: false, reason: 'offline' }
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: typeof window === 'undefined' ? undefined : `${window.location.origin}/profil`,
    })
    if (!error) return { ok: true }
    if (error.status === 429) return { ok: false, reason: 'too_many_requests' }
    if (!error.status || classify(error.message, error.status) === 'offline') return { ok: false, reason: 'offline' }
    return { ok: true }
  } catch {
    return { ok: false, reason: 'offline' }
  }
}

/**
 * Das Konto endgültig löschen.
 *
 * Läuft über eine Edge Function, weil der Auth-Eintrag nur mit dem
 * Dienstschlüssel fällt und der nie ins Frontend gehört (§41). Der Browser
 * schickt seine Sitzung mit und sonst NICHTS: welche Kennung gelöscht wird,
 * bestimmt der Server aus dem geprüften Token. Eine Kennung im Anfragekörper
 * gäbe es hier nicht zu setzen, und die Funktion läse sie auch nicht.
 *
 * WICHTIG ZUR REIHENFOLGE AUF DIESER SEITE: Erst wenn der Server bestätigt
 * hat, wird lokal geräumt. Andersherum stünde jemand ohne seine Daten da,
 * dessen Konto noch existiert — und ohne den Export, den er vielleicht noch
 * gebraucht hätte.
 */
/**
 * `unclear`: die Anfrage ging hinaus, aber niemand weiss, ob es das Konto noch gibt.
 * `partial`: die Daten sind gelöscht, das Anmeldekonto besteht noch.
 * `billing`: ein Abo liess sich nicht sicher beenden, deshalb wurde nicht gelöscht.
 * `team`: das Konto leitet ein Team mit weiteren Mitgliedern.
 * `uncertain…`: dieser Versuch hat nicht gelöscht, ein früherer ohne Antwort vielleicht schon.
 */
export type DeleteAccountOutcome =
  | { ok: true }
  | { ok: false; reason: 'not_configured' | 'offline' | 'unauthorized' | 'failed' | 'billing' | 'team' | 'partial' | 'partialBilling' | 'unclear' | 'uncertain' | 'uncertainBilling'; subscriptionsEnded?: boolean }
/** Antworten, nach denen es das Konto sicher noch gibt (`delete-account`). */
const NOT_DELETED = new Set(['delete_failed', 'billing_cancel_failed', 'server_misconfigured', 'team_has_members'])

/**
 * Unter der Sperre des Abgleichs: ein laufender Abgleich dieses Geräts ist vorher fertig, keiner läuft dazwischen.
 * Hängt er länger als 10 Sekunden, wird trotzdem gelöscht. Andere Geräte hält erst der Server an.
 */
export async function deleteAccount(): Promise<DeleteAccountOutcome> {
  const sync = await import('./sync').catch(() => null)
  return sync ? sync.lockForDeletion(deleteUnderLock, 10_000) : { ok: false, reason: 'offline' }
}

async function deleteUnderLock(): Promise<DeleteAccountOutcome> {
  // Ein Nein kann kommen, nachdem Abos schon beendet sind: das muss dabeistehen.
  let subscriptionsEnded = false
  const outcome = await attemptDeletion(() => (subscriptionsEnded = true))
  return outcome.ok || !subscriptionsEnded ? outcome : { ...outcome, subscriptionsEnded }
}

async function attemptDeletion(noteEnded: () => void): Promise<DeleteAccountOutcome> {
  if (!isSupabaseConfigured()) return { ok: false, reason: 'not_configured' }
  // Dieser Reiter zeigt noch ein anderes Konto: gelöscht würde das inzwischen angemeldete.
  if (!mayLeave('account')) return { ok: false, reason: 'unauthorized' }
  const supabase = await getSupabase()
  if (!supabase || navigator.onLine === false) return { ok: false, reason: 'offline' }

  const user = storedUser()?.id
  const before = readDeletion()
  const earlier = before != null && before.user === user
  const done = (): DeleteAccountOutcome => {
    if (user) noteDeleted(user)
    return { ok: true }
  }
  /** Ein früherer Versuch endete ohne Antwort: ob er die Daten gelöscht hat, weiss niemand. */
  const open = earlier && !before.partial && !before.done
  // Niemand weiss, was auf dem Server steht: ein Abgleich leerte sonst dieses Gerät oder lüde Gelöschtes wieder hoch.
  const unsure = (reason: 'unclear' | 'uncertain' | 'uncertainBilling' = 'unclear'): DeleteAccountOutcome => {
    setSyncEnabled(false)
    return { ok: false, reason }
  }
  // Vor der Anfrage: geht das Fenster zu, bevor die Antwort da ist, weiss es sonst niemand mehr.
  if (user) noteDeletion(user)
  // Was von diesem Gerät noch unterwegs ist (ein hängender Lauf), schreibt ab jetzt nichts mehr.
  stopRuns()
  try {
    // Ohne Grenze bliebe der Knopf bei einer hängenden Antwort für immer gesperrt.
    const { data, error } = await supabase.functions.invoke('delete-account', { method: 'POST', timeout: 60_000 })
    if (!error && (data as { ok?: boolean } | null)?.ok === true) return done()
    // Reisst die Verbindung ab, WIRFT `functions.invoke` nicht, sondern gibt einen `FunctionsFetchError`
    // zurück (R12.1a, K05). Ob die Anfrage noch ankam, ist damit nicht gesagt: der Vermerk bleibt,
    // und die Meldung sagt genau das — nicht «keine Verbindung» und nie «nichts entfernt».
    const answer = (error as { context?: unknown } | null)?.context
    if (!(answer instanceof Response)) return unsure()
    // Ein 401 heisst: die Sitzung trägt nicht mehr. Dieser Versuch hat nichts gelöscht, ein früherer vielleicht schon.
    if (answer.status === 401) {
      // Nach einem unklaren Versuch: kennt der Anmeldedienst das Konto nicht mehr, hat jener gelöscht.
      if (earlier) {
        const { data: now, error: gone } = await supabase.auth.getUser()
        if (gone?.code === 'user_not_found') return done()
        if (!now?.user) return unsure()
      }
      if (!earlier) accountExists(user)
      return { ok: false, reason: 'unauthorized' }
    }
    const body = (await answer.json().catch(() => null)) as { error?: string; billing?: string; subscriptions_ended?: boolean } | null
    const said = body?.error
    // Die Daten sind gelöscht, ein Abo liess sich danach nicht beenden: Die nächste Rechnung kommt sonst trotzdem.
    const unpaid = said === 'billing_cancel_failed' || body?.billing === 'cancel_failed'
    if (body?.subscriptions_ended === true) noteEnded()
    // Was schon feststeht, nimmt ein späteres Nein nicht zurück: die Daten bleiben gelöscht.
    if (said === 'auth_delete_failed' || (earlier && before.partial && (NOT_DELETED.has(said ?? '') || answer.status < 500))) {
      if (user) notePartial(user)
      // Sonst lädt der automatische Abgleich das eben Gelöschte wieder hoch.
      setSyncEnabled(false)
      return { ok: false, reason: unpaid ? 'partialBilling' : 'partial' }
    }
    if (!NOT_DELETED.has(said ?? '') && answer.status >= 500) return unsure()
    // Vor jeder Meldung «nicht gelöscht»: hat ein früherer Versuch (auch von einem anderen Gerät) die Daten gelöscht?
    if (said !== 'team_has_members') {
      const { data: now } = await supabase.auth.getUser()
      const seen = now?.user ? await serverDeletion(supabase, now.user.id) : 'unavailable'
      if (typeof seen === 'object' ? seen.fresh : now?.user?.app_metadata?.data_deleted === true) {
        if (user) notePartial(user)
        setSyncEnabled(false)
        return { ok: false, reason: unpaid ? 'partialBilling' : 'partial' }
      }
      if (!now?.user) return unsure(said === 'billing_cancel_failed' ? 'uncertainBilling' : 'uncertain')
    }
    // Ein Team mit Mitgliedern gibt es nach einer Löschung nicht mehr: diese Meldung behauptet nichts Falsches.
    if (open && said !== 'team_has_members') return unsure(said === 'billing_cancel_failed' ? 'uncertainBilling' : 'uncertain')
    if (!open) accountExists(user)
    return { ok: false, reason: said === 'billing_cancel_failed' ? 'billing' : said === 'team_has_members' ? 'team' : 'failed' }
  } catch {
    return user ? unsure() : { ok: false, reason: 'offline' }
  }
}

/**
 * Vor einem automatischen Abgleich: Hat ein anderes Gerät die Daten dieses Kontos gelöscht, ohne dass das
 * Anmeldekonto fiel? Dann gliche dieses Gerät gegen einen leeren Stand ab: es leerte sich und schriebe Neues
 * wieder hinauf. Beim ersten Mal geht der Abgleich aus; wer ihn danach selbst wieder einschaltet, darf das.
 */
export async function deletedElsewhere(): Promise<boolean> {
  try {
    const supabase = await getSupabase()
    const user = (await supabase?.auth.getUser())?.data.user
    if (!supabase || user?.app_metadata?.data_deleted !== true) return false
    // Mit dem Zeitpunkt (Migration B) muss der Abgleich nicht ausgehen: er vergisst den gemeinsamen Stand.
    if (typeof (await serverDeletion(supabase, user.id)) === 'object') return false
    const note = readDeletion()
    if (note?.user === user.id && (note.partial || note.resumed)) return false
    notePartial(user.id)
    setSyncEnabled(false)
    return true
  } catch {
    return false
  }
}

/**
 * PASSWORT ZURÜCKSETZEN, ZWEITER TEIL: der Rücksprung aus der Mail. Erkannt
 * wird er in `session.ts` (`recoveryLinkOf`, ohne den Client zu laden); hier
 * wird die Sitzung übernommen und das neue Passwort gesetzt.
 */
export type RecoveryStart = { ok: true; email: string } | { ok: false; reason: 'expired' | 'offline' | 'not_configured' }

/**
 * Die Wiederherstellungssitzung aus dem Anker übernehmen. Das tut supabase-js
 * beim Anlegen des Clients selbst (`detectSessionInUrl`); hier wird nur
 * abgewartet und gefragt, ob eine Sitzung entstanden ist.
 */
export async function startRecovery(): Promise<RecoveryStart> {
  if (!isSupabaseConfigured()) return { ok: false, reason: 'not_configured' }
  const supabase = await getSupabase()
  if (!supabase) return { ok: false, reason: 'offline' }
  try {
    const { data } = await supabase.auth.getSession()
    const user = data.session?.user
    return user ? { ok: true, email: user.email ?? '' } : { ok: false, reason: 'expired' }
  } catch {
    return { ok: false, reason: 'offline' }
  }
}

export type NewPasswordOutcome = { ok: true } | { ok: false; reason: 'weak_password' | 'same_password' | 'expired' | 'offline' | 'unknown' }

/** Das neue Passwort setzen — nur mit der Wiederherstellungssitzung von oben. */
export async function setNewPassword(password: string): Promise<NewPasswordOutcome> {
  if (password.length < MIN_PASSWORD_LENGTH) return { ok: false, reason: 'weak_password' }
  const supabase = await getSupabase()
  if (!supabase) return { ok: false, reason: 'offline' }
  try {
    const { error } = await supabase.auth.updateUser({ password })
    if (!error) {
      noteSuccess()
      return { ok: true }
    }
    const m = error.message.toLowerCase()
    if (m.includes('different from the old')) return { ok: false, reason: 'same_password' }
    if (m.includes('session') || error.status === 401 || error.status === 403) return { ok: false, reason: 'expired' }
    const reason = classify(error.message, error.status)
    return { ok: false, reason: reason === 'weak_password' || reason === 'offline' ? reason : 'unknown' }
  } catch {
    return { ok: false, reason: 'offline' }
  }
}
