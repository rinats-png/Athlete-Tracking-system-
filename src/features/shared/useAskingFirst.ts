import { useEffect, useState } from 'react'
import { askingFirst, onAskFirst, type AskFirst } from '@/lib/supabase/askFirst'

/** Die offene Frage nach einer Löschung, oder `null`. */
export function useAskingFirst(): AskFirst | null {
  const [asking, setAsking] = useState(() => askingFirst())
  useEffect(() => {
    const look = () => setAsking(askingFirst())
    look()
    return onAskFirst(look)
  }, [])
  return asking
}
