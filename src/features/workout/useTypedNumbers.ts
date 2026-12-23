import { useState } from 'react'

/**
 * Getippte Zahlen einer Vorgabe (Uhr, Lauf). Nur ganze Zahlen gehen in die Vorgabe; was noch nicht
 * passt oder leer ist, bleibt im Feld stehen und hält den Start auf (`open`).
 */
export function useTypedNumbers<K extends string>(apply: (key: K, value: number) => void) {
  const [typed, setTyped] = useState<Partial<Record<K, number | null>>>({})
  return {
    shown: (key: K, value: number): number | null => (key in typed ? (typed[key] ?? null) : value),
    type: (key: K, value: number | null) => {
      setTyped((s) => ({ ...s, [key]: value }))
      if (value != null && Number.isInteger(value)) apply(key, value)
    },
    open: Object.values(typed).some((v) => !Number.isInteger(v)),
    reset: () => setTyped({}),
  }
}
