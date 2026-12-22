/**
 * Kennung dieses Geräts: erkennt die eigenen Zeilen wieder, wenn die Antwort
 * auf einen Schreibvorgang verloren ging.
 * Der Abgleich des Dokuments und der der Gesundheitsschicht teilen sie sich.
 */
export function deviceId(): string {
  try {
    const key = 'kydon.device'
    let id = localStorage.getItem(key)
    if (!id) {
      id = Math.random().toString(36).slice(2, 10)
      localStorage.setItem(key, id)
    }
    return id
  } catch {
    return ''
  }
}
