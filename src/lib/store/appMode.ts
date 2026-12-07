export type AppMode = 'own' | 'demo'

const MODE_KEY = 'kydon.mode'

export function readMode(): AppMode | null {
  try {
    const value = localStorage.getItem(MODE_KEY)
    // «guest» ist der frühere Name des eigenen Bestands.
    if (value === 'own' || value === 'guest') return 'own'
    return value === 'demo' ? 'demo' : null
  } catch {
    return null
  }
}

export function writeMode(mode: AppMode | null) {
  try {
    if (mode) localStorage.setItem(MODE_KEY, mode)
    else localStorage.removeItem(MODE_KEY)
  } catch {
    /* Ohne Speicher gilt der Modus nur für diese Sitzung. */
  }
}
