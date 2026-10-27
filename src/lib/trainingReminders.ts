/**
 * Ortszeit des Geräts für Trainingstermine (Schema 47).
 *
 * Tag und Uhrzeit eines Termins sind Ortszeit («Wanduhr»); erst hier, am
 * Rand zum Netz und zum Kalender, werden sie zu einem Zeitpunkt. Die
 * Fachlogik (`domain/trainingReminder.ts`) rechnet nur mit Zeichenketten.
 */

const pad = (n: number) => String(n).padStart(2, '0')

/** Jetzt als «YYYY-MM-DDTHH:MM» in Ortszeit. */
export function localNow(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Tag + Uhrzeit (Ortszeit) als Zeitpunkt. */
export function localInstant(day: string, time: string): Date {
  return new Date(`${day}T${time}:00`)
}

/** IANA-Zeitzone des Geräts, wenn bekannt (für die Kalenderdatei). */
export function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined
  } catch {
    return undefined
  }
}

/** Darf diese App gerade lokal benachrichtigen? (Erlaubnis erteilt, Service Worker vorhanden.) */
export function localNotifyState(): 'unsupported' | 'default' | 'denied' | 'granted' {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported'
  return Notification.permission
}

/** Erlaubnis erfragen — nur auf eine ausdrückliche Handlung hin aufrufen. */
export async function askLocalNotify(): Promise<'unsupported' | 'default' | 'denied' | 'granted'> {
  if (localNotifyState() === 'unsupported') return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return localNotifyState()
  }
}

/** Eine Benachrichtigung über den Service Worker zeigen (Tipp öffnet `url`, siehe public/push-sw.js). */
export async function showLocalNotification(title: string, body: string, tag: string, url: string): Promise<void> {
  if (localNotifyState() !== 'granted') return
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) return
  await reg.showNotification(title, { body, tag, icon: '/icon-192.png', badge: '/icon-192.png', data: { url } })
}
