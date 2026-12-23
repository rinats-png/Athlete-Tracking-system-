import { useSyncExternalStore } from 'react'
import { localDay } from '@/domain/diary'

/**
 * Der heutige Ortstag, für alle Ansichten derselbe. Er wird neu gelesen, wenn
 * die App wieder sichtbar wird, und sonst alle fünf Sekunden: eine über
 * Mitternacht offene Seite zeigt den neuen Tag, statt auf den alten zu schreiben.
 */
let current = localDay()
const listeners = new Set<() => void>()
let stop: (() => void) | null = null

export function refreshToday(): void {
  const now = localDay()
  if (now === current) return
  current = now
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (!stop) {
    const timer = window.setInterval(refreshToday, 5000)
    document.addEventListener('visibilitychange', refreshToday)
    window.addEventListener('focus', refreshToday)
    stop = () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshToday)
      window.removeEventListener('focus', refreshToday)
    }
  }
  refreshToday()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      stop?.()
      stop = null
    }
  }
}

export function useToday(): string {
  return useSyncExternalStore(subscribe, () => current)
}
