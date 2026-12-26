import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { useExtraReady } from '@/features/shared/useExtraReady'
import type { ActiveWorkout } from '@/domain/activeWorkout'
import { WORKOUT_KEY, readActiveWorkout, useActiveWorkout } from '@/lib/activeWorkout'

const LOCK = 'kydon-workout-writer'
/** So lange darf die Sperre auf sich warten lassen, bis ein anderes Fenster als Schreiber gilt. */
const WAIT_MS = 400
/** Vorsprung für das Fenster, in dem die Einheit eben begonnen hat. */
const GIVE_WAY_MS = 300

/**
 * Nur ein Fenster schreibt an der laufenden Einheit (Ergänzungspaket K02).
 *
 * Der Zwischenstand liegt unter einem Schlüssel für alle Fenster: zwei offene
 * Trainingsbildschirme überschrieben sich gegenseitig die Sätze, und beide
 * konnten abschliessen. Wer eine laufende Einheit zeigt, hält darum eine Sperre
 * des Browsers; ein Fenster ohne Einheit hält nichts. Ein weiteres Fenster zeigt
 * den Bildschirm nicht, bis jemand dort übernimmt oder das schreibende schliesst
 * — beides Mal liest es den Stand frisch. Ohne Sperren im Browser gilt das
 * bisherige Verhalten.
 */
export function OneWriter({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const active = useActiveWorkout()
  // Nur der Bildschirm der laufenden Einheit schreibt an ihr: die Uhr im zweiten
  // Fenster bleibt neben einem laufenden Plan bedienbar (und dort die Schutzsperre sichtbar).
  const { pathname } = useLocation()
  const here = (w?: { path: string } | null) => w != null && w.path.split('?')[0] === pathname
  // Läuft eine Uhr aus einer Einheit heraus, gehört auch deren Bildschirm dazu.
  const shows = (w: ActiveWorkout | null) => here(w) || here(w?.parent)
  const running = shows(active)
  // `wait`: beim Öffnen läuft schon eine Einheit — erst zeigen, wenn die Sperre da ist.
  const [state, setState] = useState<'idle' | 'wait' | 'mine' | 'other'>(() => (!navigator.locks ? 'mine' : shows(readActiveWorkout()) ? 'wait' : 'idle'))
  const [claim, setClaim] = useState(0)
  const texts = useExtraReady()
  // Verdrängt oder zu spät: sonst startete dieses Fenster nach dem Abschluss dort von selbst eine neue Einheit.
  const [held, setHeld] = useState(false)
  if (state === 'other' && running && !held) setHeld(true)
  const steal = useRef(false)
  const elsewhere = useRef(false)

  useEffect(() => {
    const noted = (e: StorageEvent) => {
      if (e.key?.startsWith(WORKOUT_KEY)) elsewhere.current = true
    }
    window.addEventListener('storage', noted)
    return () => window.removeEventListener('storage', noted)
  }, [])

  useEffect(() => {
    if (!navigator.locks) return
    if (!running) {
      elsewhere.current = false
      setState('idle')
      return
    }
    let alive = true
    let release = () => {}
    const waiting = new AbortController()
    const queued = new AbortController()
    const hold = () => new Promise<void>((done) => {
      release = done
    })
    /** Schreibt ein anderes Fenster: anstellen. Schliesst es, geht es hier weiter. */
    const queue = () => {
      if (!alive) return
      setState('other')
      navigator.locks
        .request(LOCK, { signal: queued.signal }, () => {
          if (!alive || !readActiveWorkout()) return
          setHeld(false)
          setState('mine')
          return hold()
        })
        // Von dort wieder übernommen.
        .catch(() => { if (alive && !queued.signal.aborted) queue() })
    }
    const take = steal.current
    steal.current = false
    let timer: number | undefined
    const ask = () => {
      if (!take) timer = window.setTimeout(() => { waiting.abort(); queue() }, WAIT_MS)
      navigator.locks
        .request(LOCK, take ? { steal: true } : { signal: waiting.signal }, () => {
          window.clearTimeout(timer)
          if (!alive) return
          setState('mine')
          return hold()
        })
        .catch(() => {
          // Abgegeben (übernommen) — ein eigener Abbruch zählt nicht.
          if (!waiting.signal.aborted) queue()
        })
    }
    const delay = !take && elsewhere.current ? window.setTimeout(ask, GIVE_WAY_MS) : undefined
    if (delay === undefined) ask()
    return () => {
      alive = false
      window.clearTimeout(timer)
      window.clearTimeout(delay)
      waiting.abort()
      queued.abort()
      release()
    }
  }, [claim, running])

  if (!held && !(state === 'wait' && running)) return <>{children}</>
  if (!held || !texts) return null
  return (
    <div role="status" className="panel mx-auto mt-6 max-w-md p-5 text-center" data-testid="other-window">
      <p className="font-display text-[18px] font-semibold">{t(active ? 'workout.otherWindow.title' : 'workout.otherWindow.ended')}</p>
      {active && <p className="mt-2 text-[14px] text-ink-secondary">{t('workout.otherWindow.body')}</p>}
      {active ? (
        <button type="button" data-testid="other-window-take" onClick={() => { steal.current = true; setHeld(false); setState('wait'); setClaim((c) => c + 1) }} className="k-action mt-4 min-h-14 w-full text-[16px] font-semibold">
          {t('workout.otherWindow.take')}
        </button>
      ) : (
        <Link to="/plan" className="mt-3 inline-flex min-h-11 items-center text-[14px] text-accent-text underline underline-offset-2">{t('workout.otherWindow.back')}</Link>
      )}
    </div>
  )
}
