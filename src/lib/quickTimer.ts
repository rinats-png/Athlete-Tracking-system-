import { useEffect, useState } from 'react'
import { parseQuickTimer, type QuickTimer } from '@/domain/quickTimer'

/**
 * Der Timer für überall auf diesem Gerät. Eigener Schlüssel, kein Abgleich —
 * ein Notizzettel wie die laufende Einheit (`lib/activeWorkout.ts`).
 * `openQuickTimer()` öffnet das Feld von jedem Bildschirm aus.
 */
const KEY = 'kydon.timer.v1'
const EVENT = 'kydon:quick-timer'
const OPEN = 'kydon:quick-timer-open'

export function readQuickTimer(): QuickTimer | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? parseQuickTimer(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function writeQuickTimer(t: QuickTimer | null): void {
  try {
    if (t) localStorage.setItem(KEY, JSON.stringify(t))
    else localStorage.removeItem(KEY)
  } catch {
    // Ohne Speicher läuft der Timer nur bis zum Neuladen.
  }
  window.dispatchEvent(new Event(EVENT))
}

export function useQuickTimer(): QuickTimer | null {
  const [t, setT] = useState(readQuickTimer)
  useEffect(() => {
    const fn = () => setT(readQuickTimer())
    const storage = (e: StorageEvent) => e.key === KEY && fn()
    window.addEventListener(EVENT, fn)
    window.addEventListener('storage', storage)
    return () => {
      window.removeEventListener(EVENT, fn)
      window.removeEventListener('storage', storage)
    }
  }, [])
  return t
}

export const openQuickTimer = (): void => {
  window.dispatchEvent(new Event(OPEN))
}

export function useQuickTimerOpen(): [boolean, (v: boolean) => void] {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const fn = () => setOpen(true)
    window.addEventListener(OPEN, fn)
    return () => window.removeEventListener(OPEN, fn)
  }, [])
  return [open, setOpen]
}
