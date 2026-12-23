const newId = () => Math.random().toString(36).slice(2, 10) || 'x'
let sessionId: string | null = null

/**
 * Kennung dieses Geräts: erkennt die eigenen Zeilen wieder, wenn die Antwort
 * auf einen Schreibvorgang verloren ging.
 * Der Abgleich des Dokuments und der der Gesundheitsschicht teilen sie sich.
 *
 * Nie leer: ohne Gerätespeicher gilt eine Kennung für diese Sitzung. Mit einer
 * leeren hielten sich alle solchen Geräte für dasselbe.
 */
export function deviceId(): string {
  try {
    const key = 'kydon.device'
    let id = localStorage.getItem(key)
    if (!id) {
      id = sessionId ??= newId()
      localStorage.setItem(key, id)
    }
    return id
  } catch {
    return (sessionId ??= newId())
  }
}
