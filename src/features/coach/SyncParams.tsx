import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Die Wahl auf dem Bildschirm (Station, Person, Test, Tag) in die Adresse
 * schreiben, ohne neuen Verlaufseintrag: nach «Zurück», Neuladen oder dem
 * Kiosk steht wieder dasselbe da — sonst landet der nächste Wert still beim
 * falschen Test.
 */
export function SyncParams({ values }: { values: Record<string, string | null> }) {
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    if (next.toString() !== params.toString()) setParams(next, { replace: true, preventScrollReset: true })
  })
  return null
}
