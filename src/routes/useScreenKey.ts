import { useRef } from 'react'
import { nextSeat, type Seat } from './screenKey'

/** Schlüssel des Bildschirms im Rahmen und die Meldung, dass jemand darauf etwas angetippt oder eingetippt hat. */
export function useScreenKey(pathname: string, role: 'solo' | 'coach', person: string, yielded: string | null, renamed: Record<string, string>): { key: string; touch: () => void } {
  const seat = useRef<Seat | null>(null)
  const touched = useRef(false)
  const next = nextSeat(seat.current, { pathname, role, person, yielded, renamed, touched: touched.current })
  if (next.key !== seat.current?.key || next.pathname !== seat.current.pathname) touched.current = false
  seat.current = next
  return { key: next.key, touch: useRef(() => { touched.current = true }).current }
}
