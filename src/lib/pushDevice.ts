import { getSupabase } from '@/lib/supabase/client'
import { outgoing } from '@/lib/supabase/outgoing'
import { setWithReserve, storedUser } from '@/lib/supabase/session'

/**
 * Push auf diesem Gerät: was beim Start, beim Abmelden und für die Termine nötig
 * ist. Ein- und Ausschalten, Themen und Versand stehen in `push.ts` und werden
 * erst dort geladen, wo jemand sie bedient; dort steht auch, wem Push gehört.
 */

/** Wer Push hier eingeschaltet hat, und die Adresse. Vor Dezember 2026 stand da nur «on». */
export const FLAG_KEY = 'kydon.push.v1'

/** Steht da, solange der Browser noch abzumelden ist. Übersteht auch das Leeren des Geräts. */
export const PUSH_LEAVING_KEY = 'kydon.push.leaving.v1'

/** Je Konto: was am Server noch zu löschen ist, und ob Push wieder anzubieten ist. */
const LEFT_KEY = 'kydon.push.left.v1:'

/** Ereignis, sobald Push eingeschaltet wurde — dann wird das Datum gemeldet. */
export const PUSH_CHANGED = 'kydon-push-changed'

export function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export interface Flag {
  /** Fehlt bei Einträgen von früher. */
  user?: string
  endpoint?: string
}

interface Left {
  /** Die Adresse, deren Zeile am Server noch steht. */
  endpoint?: string
  offer: boolean
}

export function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    if (raw === 'on') return {} as T
    const value = JSON.parse(raw ?? 'null') as unknown
    return value && typeof value === 'object' ? (value as T) : null
  } catch {
    return null
  }
}

export function write(key: string, value: Flag | Left | true | null): void {
  try {
    if (value) setWithReserve(key, JSON.stringify(value))
    else localStorage.removeItem(key)
  } catch {
    /* ohne Speicher gilt Push als aus */
  }
}

export const readLeft = (user: string) => read<Left>(LEFT_KEY + user)

export const writeLeft = (user: string, left: Left) => write(LEFT_KEY + user, left.endpoint || left.offer ? left : null)

const isLeaving = (): boolean => {
  try {
    return localStorage.getItem(PUSH_LEAVING_KEY) != null
  } catch {
    return false
  }
}

export const changed = () => window.dispatchEvent(new Event(PUSH_CHANGED))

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
