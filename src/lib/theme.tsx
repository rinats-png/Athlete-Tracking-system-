import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

export type ThemePreference = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'kydon.theme'

interface ThemeContextValue {
  preference: ThemePreference
  /** Was gerade tatsächlich gerendert wird — auch bei 'system' aufgelöst. */
  resolved: 'light' | 'dark'
  setPreference: (next: ThemePreference) => void
  toggle: () => void
  reduceMotion: boolean
  setReduceMotion: (enabled: boolean) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function readStored(): ThemePreference {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function readReducedMotion(): boolean {
  try {
    return localStorage.getItem('kydon.reduceMotion') === 'on'
  } catch {
    return false
  }
}

/** Für gemalte oder mit JavaScript gesteuerte Darstellungen. CSS prüft beide Quellen direkt. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && (
    document.documentElement.dataset.reducedMotion === 'true' ||
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  )
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readStored)
  const [systemDark, setSystemDark] = useState(systemPrefersDark)
  const [reduceMotion, setReduceMotion] = useState(readReducedMotion)
  const resolved = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.systemTheme = systemDark ? 'dark' : 'light'
    if (preference === 'system') {
      root.removeAttribute('data-theme')
    } else {
      root.setAttribute('data-theme', preference)
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
      getComputedStyle(root).getPropertyValue('--plane').trim())
    try {
      if (preference === 'system') localStorage.removeItem(STORAGE_KEY)
      else localStorage.setItem(STORAGE_KEY, preference)
    } catch {
      /* Speicher nicht verfügbar — Auswahl gilt dann nur für diese Sitzung. */
    }
  }, [preference, systemDark])

  useEffect(() => {
    if (reduceMotion) document.documentElement.dataset.reducedMotion = 'true'
    else delete document.documentElement.dataset.reducedMotion
    try {
      if (reduceMotion) localStorage.setItem('kydon.reduceMotion', 'on')
      else localStorage.removeItem('kydon.reduceMotion')
    } catch { /* Die Einstellung bleibt in dieser Sitzung wirksam. */ }
  }, [reduceMotion])

  const setPreference = useCallback((next: ThemePreference) => setPreferenceState(next), [])
  const toggle = useCallback(
    () => setPreferenceState(resolved === 'dark' ? 'light' : 'dark'),
    [resolved],
  )

  const value = useMemo(
    () => ({ preference, resolved, setPreference, toggle, reduceMotion, setReduceMotion }),
    [preference, resolved, setPreference, toggle, reduceMotion],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme muss innerhalb von <ThemeProvider> benutzt werden')
  return context
}
