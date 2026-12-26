import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useExtraReady } from '@/features/shared/useExtraReady'
import { useActiveWorkout } from '@/lib/activeWorkout'

const LOCK = 'kydon-workout-writer'
/** So lange darf die Sperre auf sich warten lassen, bis ein anderes Fenster als Schreiber gilt. */
const WAIT_MS = 400

/**
 * Nur ein Fenster schreibt an der laufenden Einheit (Ergänzungspaket K02).
 *
 * Der Zwischenstand liegt unter einem Schlüssel für alle Fenster: zwei offene
 * Trainingsbildschirme überschrieben sich gegenseitig die Sätze, und beide
 * konnten abschliessen. Der Bildschirm der Einheit hält darum eine Sperre des
 * Browsers. Ein weiteres Fenster zeigt ihn gar nicht erst, bis jemand dort
 * ausdrücklich übernimmt — dann liest er den Stand frisch, und das bisherige
 * Fenster gibt ihn ab. Ohne Sperren im Browser gilt das bisherige Verhalten.
 */
export function OneWriter({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [state, setState] = useState<'wait' | 'mine' | 'other'>(() => (navigator.locks ? 'wait' : 'mine'))
  const [claim, setClaim] = useState(0)
  const active = useActiveWorkout()
  const texts = useExtraReady()
  // Einmal verdrängt, bleibt es dabei: sonst startete dieses Fenster nach dem Abschluss dort von selbst eine neue Einheit.
  const [held, setHeld] = useState(false)
  if (state === 'other' && active && !held) setHeld(true)

  useEffect(() => {
    if (!navigator.locks) return
    let alive = true
    let release = () => {}
    const waiting = new AbortController()
    const timer = claim > 0 ? undefined : window.setTimeout(() => {
      waiting.abort()
      if (alive) setState('other')
    }, WAIT_MS)
    navigator.locks
      .request(LOCK, claim > 0 ? { steal: true } : { signal: waiting.signal }, () => {
        window.clearTimeout(timer)
        if (!alive) return
        setState('mine')
        return new Promise<void>((done) => {
          release = done
        })
      })
      .catch(() => {
        // Abgegeben (übernommen) — ein eigener Abbruch zählt nicht.
        if (alive && !waiting.signal.aborted) setState('other')
      })
    return () => {
      alive = false
      window.clearTimeout(timer)
      waiting.abort()
      release()
    }
  }, [claim])

  if (state === 'mine' || (state === 'other' && !active && !held)) return <>{children}</>
  if (state === 'wait' || !texts) return null
  return (
    <div role="status" className="panel mx-auto mt-6 max-w-md p-5 text-center" data-testid="other-window">
      <p className="font-display text-[18px] font-semibold">{t(active ? 'workout.otherWindow.title' : 'workout.otherWindow.ended')}</p>
      {active && <p className="mt-2 text-[14px] text-ink-secondary">{t('workout.otherWindow.body')}</p>}
      {active ? (
        <button type="button" data-testid="other-window-take" onClick={() => { setHeld(false); setState('wait'); setClaim((c) => c + 1) }} className="k-action mt-4 min-h-14 w-full text-[16px] font-semibold">
          {t('workout.otherWindow.take')}
        </button>
      ) : (
        <Link to="/plan" className="mt-3 inline-flex min-h-11 items-center text-[14px] text-accent-text underline underline-offset-2">{t('workout.otherWindow.back')}</Link>
      )}
    </div>
  )
}
