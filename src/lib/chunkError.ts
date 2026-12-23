/** Meldungen der Browser, wenn ein nachgeladenes Modul nicht ankommt. */
const CHUNK_FEHLER = [
  'Failed to fetch dynamically imported module', // Chromium
  'error loading dynamically imported module', // Firefox
  'Importing a module script failed', // Safari
  'Unable to preload CSS', // Vite, Stilblatt eines Teilpakets
]

export function isChunkLoadError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '')
  return CHUNK_FEHLER.some((m) => text.includes(m))
}
