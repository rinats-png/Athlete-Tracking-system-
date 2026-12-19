import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Pause, Play, Square, Timer, X } from 'lucide-react'
import { addSeconds, elapsedS, isDone, pause, QUICK_PRESETS_S, remainingS, resume, startCountdown, startStopwatch, type QuickTimer } from '@/domain/quickTimer'
import { formatClock } from '@/domain/workoutClock'
import { writeQuickTimer } from '@/lib/quickTimer'
import { cueDone, unlockCues } from '@/lib/workoutCues'
import { cn } from '@/lib/utils'
import { KydonArc } from '@/components/kydon/KydonFormen'
import { useTicker } from './useTicker'

/**
 * Timer für überall (Plus-Knopf → Timer): Satzpause, Halten, Stoppuhr — ohne
 * den Bildschirm zu verlassen. Geschlossen bleibt oben rechts eine kleine
 * Anzeige mit der Restzeit; ein Tipp öffnet das Feld wieder. Am Ende Ton und
 * Vibration. Für Runden, Tabata, EMOM und Intervalle führt ein Link zur
 * Rundenuhr. Nachgeladen von der App-Hülle, nur wenn gebraucht.
 */
export default function QuickTimerPanel({ timer, open, onOpen, onClose }: { timer: QuickTimer | null; open: boolean; onOpen: () => void; onClose: () => void }) {
  const { t } = useTranslation()
  const now = useTicker(timer != null && timer.pausedAt == null, 250)
  const done = timer ? isDone(timer, now) : false
  const wasDone = useRef(done)
  useEffect(() => {
    if (done && !wasDone.current) cueDone()
    wasDone.current = done
  }, [done])

  const shown = timer ? (timer.kind === 'countdown' ? remainingS(timer, now) ?? 0 : elapsedS(timer, now)) : 0
  const start = (next: QuickTimer) => {
    unlockCues()
    writeQuickTimer(next)
  }

  if (!open) {
    if (!timer) return null
    return (
      <button type="button" onClick={onOpen} data-testid="quick-timer-pill" className={cn('fixed top-[calc(env(safe-area-inset-top)+4.75rem)] right-3 z-40 inline-flex min-h-11 items-center gap-2 rounded-pill border border-glass-border px-4 text-[15px] font-semibold shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-2)]', done ? 'bg-[var(--k-signal-note)] text-[var(--k-action-ink)]' : 'bg-glass-strong text-ink backdrop-blur')}>
        <Timer size={16} aria-hidden />
        <span className="readout">{done ? t('quickTimer.done') : formatClock(Math.ceil(shown))}</span>
      </button>
    )
  }

  return (
    <div role="dialog" aria-modal="false" aria-label={t('quickTimer.title')} data-testid="quick-timer" className="fixed inset-x-3 bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+0.75rem)] z-[60] mx-auto max-w-md rounded-[var(--radius-hero)] border border-glass-border bg-[var(--k-cover)] p-5 text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-3)] backdrop-blur-xl lg:bottom-6">
      <div className="flex items-center justify-between">
        <p className="text-[17px] font-semibold">{t('quickTimer.title')}</p>
        <button type="button" onClick={onClose} aria-label={t('quickTimer.close')} data-testid="quick-timer-close" className="grid size-11 place-items-center rounded-full"><X size={18} aria-hidden /></button>
      </div>
      {timer ? (
        <>
          {/* Ring nur beim Countdown (Dauer bekannt); die Stoppuhr hat kein Ganzes. */}
          <div className="relative mx-auto grid aspect-square w-[min(56vw,200px)] place-items-center isolate">
            <KydonArc fraction={timer.durationS ? Math.min(1, shown / timer.durationS) : null} variant="timer" dot />
            {!timer.durationS && <span aria-hidden className="absolute inset-[2.8%] rounded-full border-[4px] border-[var(--k-track)]" />}
            <div className="text-center">
              <p className={cn('k-value text-[52px] text-ink', done && 'text-[var(--warning)]')} data-testid="quick-timer-time" aria-live="off">
                {formatClock(Math.ceil(shown))}
              </p>
              <p className="mt-1 text-[13px] text-ink-secondary">{done ? t('quickTimer.done') : timer.kind === 'countdown' ? t('quickTimer.countdown') : t('quickTimer.stopwatch')}</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {timer.kind === 'countdown' ? (
              <>
                <button type="button" onClick={() => writeQuickTimer(addSeconds(timer, -15, Date.now()))} data-testid="quick-timer-minus" className="min-h-12 rounded-pill border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)] text-[15px] font-semibold">−15</button>
                <button type="button" onClick={() => writeQuickTimer(addSeconds(timer, 15, Date.now()))} data-testid="quick-timer-plus" className="min-h-12 rounded-pill border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)] text-[15px] font-semibold">+15</button>
              </>
            ) : <span className="col-span-2" />}
            <button type="button" onClick={() => writeQuickTimer(timer.pausedAt == null ? pause(timer, Date.now()) : resume(timer, Date.now()))} disabled={done} data-testid="quick-timer-pause" aria-label={timer.pausedAt == null ? t('quickTimer.pause') : t('quickTimer.resume')} className="grid min-h-12 place-items-center rounded-pill border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)] disabled:opacity-40">
              {timer.pausedAt == null ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
            </button>
            <button type="button" onClick={() => writeQuickTimer(null)} data-testid="quick-timer-stop" aria-label={t('quickTimer.stop')} className="k-action grid min-h-12 place-items-center"><Square size={16} aria-hidden /></button>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-5 gap-2">
            {QUICK_PRESETS_S.map((s) => (
              <button key={s} type="button" onClick={() => start(startCountdown(s, Date.now()))} data-testid={`quick-timer-${s}`} className="readout min-h-12 rounded-pill border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)] text-[15px] font-semibold tabular-nums">{formatClock(s)}</button>
            ))}
          </div>
          <button type="button" onClick={() => start(startStopwatch(Date.now()))} data-testid="quick-timer-stopwatch" className="mt-2 min-h-12 w-full rounded-pill border border-line text-[15px] text-ink-secondary">{t('quickTimer.stopwatch')}</button>
        </>
      )}
      <Link to="/plan/uhr" onClick={onClose} data-testid="quick-timer-clock" className="mt-3 block text-center text-[13px] text-accent-text underline underline-offset-2">{t('quickTimer.toClock')}</Link>
    </div>
  )
}
