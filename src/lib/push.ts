import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'
import { outgoing } from '@/lib/supabase/outgoing'
import { storedUser } from '@/lib/supabase/session'

/**
 * Push-Benachrichtigungen (Web Push).
 *
 * Das Gerät meldet sich beim Push-Dienst seines Browsers an und hinterlegt
 * die Adresse in `push_subscriptions`. Verschickt wird nur über die Edge
 * Function `push` — für fällige Nachmessungen, Nachrichten des Admins und
 * Nachrichten eines verbundenen Trainers.
 *
 * Für fällige Nachmessungen erfährt der Server NUR das nächste
 * Fälligkeitsdatum. Welcher Test, welche Werte: bleibt auf dem Gerät.
 *
 * Auf dem iPhone geht Web Push nur aus der installierten App (Home-Bildschirm),
 * nicht aus Safari heraus.
 *
 * PUSH GEHÖRT DEM KONTO, DAS ES EINGESCHALTET HAT. Die Anmeldung beim Browser
 * gehört dagegen dem Gerät. Blieb sie nach dem Abmelden stehen, erschienen die
 * Nachrichten des ersten Kontos vor den Augen des zweiten, und das zweite
 * konnte Push nicht einschalten: am Server gehörte die Adresse schon jemandem.
 * Darum endet sie mit dem Abmelden ({@link leavePush}).
 */

/** Öffentlicher VAPID-Schlüssel. Öffentlich und darf es sein; der private liegt im Vault. */
export const VAPID_PUBLIC_KEY =
  'BBDbagV03QOENKN_AuBJCLjsKoHsCHsRHStHjjCO_tZ3TzmVJfO4Y6hiXVh69eE_nPh_6hV_sOYMA1RuA4pHoFc'

/** Themen, die jedes Gerät einzeln ein- und ausschalten kann (wie in supabase/functions/_shared/push.ts). */
export const PUSH_TOPICS = ['due', 'agenda', 'release', 'activity', 'weekly', 'plan'] as const
export type PushTopic = (typeof PUSH_TOPICS)[number]
/** Vorgabe ohne Angabe: Montagsbrief und Hinweis auf Pläne vom Trainer sind Angebote und bleiben aus, bis jemand sie einschaltet. */
export const DEFAULT_PUSH_TOPICS: readonly PushTopic[] = ['due', 'agenda', 'release', 'activity']

/** Wer Push hier eingeschaltet hat, und die Adresse. Vor Dezember 2026 stand da nur «on». */
const FLAG_KEY = 'kydon.push.v1'
/** Steht da, solange der Browser noch abzumelden ist. Übersteht auch das Leeren des Geräts. */
export const PUSH_LEAVING_KEY = 'kydon.push.leaving.v1'
/** Je Konto: was am Server noch zu löschen ist, und ob Push wieder anzubieten ist. */
const LEFT_KEY = 'kydon.push.left.v1:'
/** Ereignis, sobald Push eingeschaltet wurde — dann wird das Datum gemeldet. */
export const PUSH_CHANGED = 'kydon-push-changed'

export type PushState = 'unsupported' | 'needs_install' | 'signed_out' | 'denied' | 'off' | 'on' | 'unavailable'

function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  )
}

export function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

interface Flag {
  /** Fehlt bei Einträgen von früher. */
  user?: string
  endpoint?: string
}
interface Left {
  /** Die Adresse, deren Zeile am Server noch steht. */
  endpoint?: string
  offer: boolean
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    if (raw === 'on') return {} as T
    const value = JSON.parse(raw ?? 'null') as unknown
    return value && typeof value === 'object' ? (value as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: Flag | Left | true | null): void {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value))
    else localStorage.removeItem(key)
  } catch {
    /* ohne Speicher gilt Push als aus */
  }
}

const readLeft = (user: string) => read<Left>(LEFT_KEY + user)
const writeLeft = (user: string, left: Left) => write(LEFT_KEY + user, left.endpoint || left.offer ? left : null)
const isLeaving = (): boolean => {
  try {
    return localStorage.getItem(PUSH_LEAVING_KEY) != null
  } catch {
    return false
  }
}
const changed = () => window.dispatchEvent(new Event(PUSH_CHANGED))

/** Nur die lokale Merkung — schnell, ohne Netz. Was ein anderes Konto hier eingeschaltet hat, zählt nicht. */
export function pushFlag(): boolean {
  const on = read<Flag>(FLAG_KEY)
  return on != null && (!on.user || on.user === storedUser()?.id)
}

/** Was der Browser für diese App angemeldet hat. Ohne Erlaubnis nichts, und dann auch nicht fragen (F05). */
async function subscriptionHere(): Promise<PushSubscription | null> {
  if (!pushSupported() || Notification.permission !== 'granted') return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

/**
 * Push auf diesem Gerät verlassen: beim Abmelden, beim Leeren und wenn ein
 * anderes Konto hier sitzt.
 *
 * Kehrt sofort zurück und wirft nie: das Abmelden wartet nicht auf den Browser.
 * Was nicht mehr fertig wird, steht vermerkt und geht beim nächsten Start zu
 * Ende. Zurück kommt, was am Server noch steht. `of`: nur, wenn es diesem
 * Konto gehört.
 */
export function leavePush(of?: string): { user: string; endpoint: string } | null {
  const on = read<Flag>(FLAG_KEY)
  if (!on || (of && on.user && on.user !== of)) return null
  const user = on.user ?? storedUser()?.id
  write(FLAG_KEY, null)
  write(PUSH_LEAVING_KEY, true)
  if (user) writeLeft(user, { endpoint: on.endpoint, offer: true })
  void finishLeaving()
  return user && on.endpoint ? { user, endpoint: on.endpoint } : null
}

/** Den Browser abmelden, falls es noch aussteht: gleich nach dem Verlassen und bei jedem Start. */
export async function finishLeaving(): Promise<void> {
  if (!isLeaving()) return
  try {
    const subscription = await subscriptionHere()
    // Inzwischen hat es jemand wieder eingeschaltet: dessen Anmeldung bleibt.
    if (!isLeaving()) return
    await subscription?.unsubscribe()
    if (subscription && (await subscriptionHere())) return
    write(PUSH_LEAVING_KEY, null)
  } catch {
    /* Der Vermerk bleibt stehen, der nächste Start versucht es wieder. */
  }
}

/** Die Zeile am Server ist weg. */
export function pushRowGone(user: string, endpoint: string): void {
  const left = readLeft(user)
  if (left?.endpoint === endpoint) writeLeft(user, { offer: left.offer })
}

/**
 * Nach der Anmeldung in Ordnung bringen, was vom vorigen Mal da ist: Push eines
 * anderen Kontos beenden, die eigene alte Adresse am Server löschen, und bei
 * einem Eintrag von früher nachsehen, wem er gehört.
 */
export async function settlePush(): Promise<void> {
  const me = storedUser()?.id
  const on = read<Flag>(FLAG_KEY)
  if (me && on?.user && on.user !== me) leavePush()
  await finishLeaving()
  if (!me) return
  const left = readLeft(me)?.endpoint
  if (left) {
    const out = await outgoing('account')
    if (!out.ok || out.userId !== me) return
    const { error } = await out.send((supabase) => supabase.from('push_subscriptions').delete().eq('endpoint', left))
    if (!error) pushRowGone(me, left)
  }
  if (!on || on.user) return
  const subscription = await subscriptionHere()
  const supabase = subscription && (await getSupabase())
  if (!supabase) return
  const { data, error } = await supabase.from('push_subscriptions').select('endpoint').eq('endpoint', subscription.endpoint).maybeSingle()
  // Solange der Server nicht antwortet, bleibt es, wie es war.
  if (error || storedUser()?.id !== me || !read<Flag>(FLAG_KEY)) return
  // Fremde Zeilen zeigt der Server nicht: dann hat es ein anderes Konto eingeschaltet.
  if (!data) leavePush()
  else write(FLAG_KEY, { user: me, endpoint: subscription.endpoint })
  changed()
}

/** Hat das Abmelden Push für dieses Konto ausgeschaltet? Dann bietet die App es wieder an. */
export function pushOffered(): boolean {
  const user = storedUser()?.id
  return user != null && !pushFlag() && readLeft(user)?.offer === true && pushSupported() && Notification.permission !== 'denied'
}

/** Angebot beantwortet: eingeschaltet oder nicht gewollt. */
export function dropPushOffer(): void {
  const user = storedUser()?.id
  if (user) writeLeft(user, { endpoint: readLeft(user)?.endpoint, offer: false })
  changed()
}

async function currentUserId(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null
  const supabase = await getSupabase()
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id ?? null
}

export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return isIos() && !isStandalone() ? 'needs_install' : 'unsupported'
  if (!(await currentUserId())) return 'signed_out'
  if (Notification.permission === 'denied') return 'denied'
  // Ohne lokale Merkung ist Push in jedem Fall aus: dann den Browser gar nicht
  // erst fragen — in WebKit kann schon diese Abfrage die Seite festsetzen (F05).
  if (!pushFlag()) return 'off'
  // Die Abfrage beim Browser kann scheitern (Firefox) oder nie antworten:
  // dann ehrlich «nicht verfügbar», statt ohne Zustand stehen zu bleiben.
  let timer: ReturnType<typeof setTimeout> | undefined
  const query = async (): Promise<PushState> => {
    const registration = await navigator.serviceWorker.getRegistration()
    const subscription = await registration?.pushManager.getSubscription()
    return subscription ? 'on' : 'off'
  }
  const timeout = new Promise<PushState>((resolve) => { timer = setTimeout(() => resolve('unavailable'), STATE_TIMEOUT_MS) })
  return Promise.race([query(), timeout]).catch((): PushState => 'unavailable').finally(() => clearTimeout(timer))
}

const STATE_TIMEOUT_MS = 4000

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(padded)
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

/**
 * Einschalten. Nur auf eine ausdrückliche Handlung hin aufrufen — ein
 * ungefragter Berechtigungsdialog wird weggeklickt und bleibt dann verweigert.
 */
export async function enablePush(locale: string): Promise<PushState> {
  if (!pushSupported()) return isIos() && !isStandalone() ? 'needs_install' : 'unsupported'
  const userId = await currentUserId()
  if (!userId) return 'signed_out'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off'

  const registration = await navigator.serviceWorker.ready
  // Was hier von einem anderen Konto angemeldet ist, lässt sich nicht übernehmen: am Server gehört die Adresse ihm.
  if (read<Flag>(FLAG_KEY) && read<Flag>(FLAG_KEY)?.user !== userId) leavePush()
  const before = await registration.pushManager.getSubscription()
  if (before && !pushFlag()) await before.unsubscribe()
  write(PUSH_LEAVING_KEY, null)
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    }))
  const json = subscription.toJSON()
  const out = await outgoing('account')
  if (!out.ok || out.userId !== userId || !json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return 'off'
  const row = {
    user_id: userId,
    endpoint: json.endpoint,
    p256dh: json.keys.p256dh,
    auth: json.keys.auth,
    locale: locale.slice(0, 2),
  }
  const { error } = await out.send((supabase) => supabase.from('push_subscriptions').upsert(row, { onConflict: 'endpoint' }))
  if (error) return 'off'
  write(FLAG_KEY, { user: userId, endpoint: json.endpoint })
  // Gibt der Browser dieselbe Adresse noch einmal aus, ist die Zeile wieder richtig.
  pushRowGone(userId, json.endpoint)
  dropPushOffer()
  return 'on'
}

export async function disablePush(): Promise<PushState> {
  const out = await outgoing('account')
  write(FLAG_KEY, null)
  if (!pushSupported()) return 'unsupported'
  const registration = await navigator.serviceWorker.getRegistration()
  const subscription = await registration?.pushManager.getSubscription()
  if (subscription) {
    if (out.ok) await out.send((supabase) => supabase.from('push_subscriptions').delete().eq('endpoint', subscription.endpoint))
    await subscription.unsubscribe().catch(() => false)
  }
  if (out.ok) {
    await out.send((supabase) => supabase.from('push_due').delete().eq('user_id', out.userId))
    await out.send((supabase) => supabase.from('push_agenda').delete().eq('user_id', out.userId))
    await out.send((supabase) => supabase.from('push_training').delete().eq('user_id', out.userId))
  }
  return 'off'
}

/**
 * Das nächste Fälligkeitsdatum an den Server melden (oder löschen).
 * Gemeldet wird 9 Uhr Ortszeit am Tag der Fälligkeit.
 */
export async function syncPushDue(dueOn: string | null): Promise<void> {
  if (!pushFlag()) return
  const out = await outgoing('store')
  if (!out.ok) return
  const { supabase, userId } = out
  if (!dueOn) {
    await out.send((db) => db.from('push_due').delete().eq('user_id', userId))
    return
  }
  const dueAt = new Date(`${dueOn}T09:00:00`).toISOString()
  const { data } = await supabase.from('push_due').select('due_at').eq('user_id', userId).maybeSingle()
  if (data && new Date(data.due_at).toISOString() === dueAt) return
  await out.send((db) => db.from('push_due').upsert({ user_id: userId, due_at: dueAt, sent_for: null }))
}

/**
 * Einen Termin an den Server melden (oder löschen): Wettkampf am Vortag,
 * Testtermin am Tag, jeweils 9 Uhr Ortszeit. Nur das Datum geht raus.
 */
export async function syncPushAgenda(kind: 'competition' | 'assessment', notifyOn: string | null): Promise<void> {
  if (!pushFlag()) return
  const out = await outgoing('store')
  if (!out.ok) return
  const { supabase, userId } = out
  if (!notifyOn) {
    await out.send((db) => db.from('push_agenda').delete().eq('user_id', userId).eq('kind', kind))
    return
  }
  const dueAt = new Date(`${notifyOn}T09:00:00`).toISOString()
  const { data } = await supabase.from('push_agenda').select('due_at').eq('user_id', userId).eq('kind', kind).maybeSingle()
  if (data && new Date(data.due_at).toISOString() === dueAt) return
  await out.send((db) => db.from('push_agenda').upsert({ user_id: userId, kind, due_at: dueAt, sent_for: null }))
}

/**
 * Erinnerungen an Trainingstermine an den Server melden (Schema 47,
 * Migration 20261027110000_push_training.sql). Es gehen NUR Zeitpunkte
 * raus — keine Einheit, kein Plan, kein Inhalt; höchstens 20 in den nächsten
 * 14 Tagen. Die Liste ersetzt die bisherige; leer löscht alles. Gesendet wird
 * mit dem Thema «Termine» (`agenda`).
 */
export async function syncPushTraining(instants: Date[]): Promise<boolean> {
  if (!pushFlag()) return false
  const out = await outgoing('store')
  if (!out.ok) return false
  const { userId } = out
  const wanted = [...new Set(instants.filter((d) => !Number.isNaN(d.getTime())).map((d) => d.toISOString()))].sort().slice(0, 20)
  const { error: delError } = await out.send((db) => db.from('push_training').delete().eq('user_id', userId))
  if (delError) return false
  if (wanted.length === 0) return true
  const { error } = await out.send((db) => db.from('push_training').insert(wanted.map((due_at) => ({ user_id: userId, due_at }))))
  return !error
}

/** Die Themen dieses Geräts. Ohne Abonnement: alle (Vorgabe). */
export async function readTopics(): Promise<PushTopic[]> {
  const supabase = await getSupabase()
  const registration = await navigator.serviceWorker?.getRegistration()
  const subscription = await registration?.pushManager.getSubscription()
  if (!supabase || !subscription) return [...DEFAULT_PUSH_TOPICS]
  const { data } = await supabase.from('push_subscriptions').select('topics').eq('endpoint', subscription.endpoint).maybeSingle()
  const topics = (data?.topics as string[] | undefined) ?? [...DEFAULT_PUSH_TOPICS]
  return PUSH_TOPICS.filter((t) => topics.includes(t))
}

export async function saveTopics(topics: PushTopic[]): Promise<boolean> {
  const out = await outgoing('account')
  const registration = await navigator.serviceWorker?.getRegistration()
  const subscription = await registration?.pushManager.getSubscription()
  if (!out.ok || !subscription) return false
  const { error } = await out.send((supabase) => supabase.from('push_subscriptions').update({ topics }).eq('endpoint', subscription.endpoint))
  return !error
}

/** Darf mein Trainer bei Aktivität benachrichtigt werden? Vorgabe ja. */
export async function readNotifyCoach(): Promise<boolean> {
  const supabase = await getSupabase()
  const userId = await currentUserId()
  if (!supabase || !userId) return true
  const { data } = await supabase.from('push_prefs').select('notify_coach').eq('user_id', userId).maybeSingle()
  return data?.notify_coach ?? true
}

export async function saveNotifyCoach(on: boolean): Promise<boolean> {
  const out = await outgoing('account')
  if (!out.ok) return false
  const { error } = await out.send((supabase) => supabase.from('push_prefs').upsert({ user_id: out.userId, notify_coach: on }))
  return !error
}

type SendResult = { ok: boolean; status: number; sent?: number; recipients?: number; skipped?: string }

async function invoke(body: Record<string, unknown>): Promise<SendResult> {
  const out = await outgoing('account')
  if (!out.ok) return { ok: false, status: 0 }
  const { data, error } = await out.send((supabase) => supabase.functions.invoke('push', { body }))
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status ?? 0
    return { ok: false, status }
  }
  return { ok: true, status: 200, ...(data as object) }
}

export const sendTestPush = () => invoke({ action: 'test' })
export const sendBroadcast = (title: string, body: string) => invoke({ action: 'broadcast', title, body })
/** Eine neue App-Fassung ankündigen (nur Admin; jede Kennung wird höchstens einmal verschickt). */
export const sendRelease = (releaseId: string) => invoke({ action: 'release', releaseId })
export const sendCoachPush = (athleteIds: string[], body: string) => invoke({ action: 'coach', athleteIds, body })

export interface LinkedAthlete {
  athlete_id: string
  display_name: string | null
  has_push: boolean
}

export async function myLinkedAthletes(): Promise<LinkedAthlete[]> {
  const supabase = await getSupabase()
  if (!supabase || !(await currentUserId())) return []
  const { data, error } = await supabase.rpc('push_my_athletes')
  return error ? [] : ((data as LinkedAthlete[]) ?? [])
}
