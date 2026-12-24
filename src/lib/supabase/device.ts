/**
 * Kennung dieses Geräts, beim ersten Abgleich angelegt, gleich welchem. Sie sagt,
 * welche Zeilen auf dem Server von hier stammen. Leer nur ohne Speicher; dann
 * gilt keine Zeile als eigene.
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
