import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Minus, Pause, Play, Plus, Undo2 } from 'lucide-react'
import { formatClock } from '@/domain/workoutClock'
import { cn } from '@/lib/utils'
import { LAND_HIDE, LockLayer, StageHeader, STAGE_CONTROL, STAGE_FRAME, STAGE_PRIMARY, STAGE_READOUT } from './Stage'

/** Pause und Vorschau auf den nächsten Satz. Der Satzlogger hält die Zeit. */
export function RestRing({
  leftS, totalS, next, nextImage = null, elapsedS = null, paused, onAdjust, onPause, onSkip, onClose, onUndo,
}: {
  leftS: number
  totalS: number
  next: string | null
  nextImage?: string | null
  elapsedS?: number | null
  paused: boolean
  onAdjust: (deltaS: number) => void
  onPause: () => void
  onSkip: () => void
  onClose: () => void
  onUndo?: () => void
}) {
  const { t } = useTranslation()
  const [locked, setLocked] = useState(false)
  const radius = 44
  const circumference = 2 * Math.PI * radius
  const fraction = totalS > 0 ? Math.min(1, Math.max(0, leftS / totalS)) : 0
  return (
    <div role="dialog" aria-modal="false" aria-label={t('workout.rest.title')} data-testid="setlog-rest" data-phase="rest" className={cn(STAGE_FRAME, 'terra-rest-stage')}>
      <StageHeader onClose={onClose} closeLabel={t('workout.minimize')} closeTestId="rest-minimize" elapsedS={elapsedS} totalTestId="rest-elapsed" onLock={() => setLocked(true)} locked={locked} />
      <div className="terra-stage-center">
        <p className="terra-stage-phase">{paused ? t('workout.paused') : t('workout.rest.title')}</p>
        <div className="terra-rest-dial">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--line)" strokeWidth="3" />
            <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--energy)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - fraction)} />
          </svg>
          <div className="relative">
            <p className={STAGE_READOUT} data-testid="rest-clock" aria-live="off">{formatClock(leftS)}</p>
            <p className="mt-1 text-[14px] text-ink-secondary">{t('workout.rest.of', { total: formatClock(totalS) })}</p>
          </div>
        </div>
        {next && (
          <div className={cn('flex w-full max-w-sm items-center gap-3 rounded-xl border border-line bg-surface p-3 text-start', LAND_HIDE)}>
            {nextImage && <img src={nextImage} alt="" decoding="async" className="size-12 shrink-0 rounded-lg object-cover" />}
            <div className="min-w-0">
              <p className="text-[12px] text-ink-secondary">{t('workout.rest.next')}</p>
              <p className="mt-0.5 text-[16px] leading-tight font-semibold" data-testid="rest-next">{next}</p>
            </div>
          </div>
        )}
      </div>
      <div className="terra-stage-footer" inert={locked}>
        <div className="terra-stage-transport">
          <button type="button" onClick={() => onAdjust(-15)} aria-label="−15 s" data-testid="rest-minus" className={STAGE_CONTROL}><Minus size={17} aria-hidden />15 s</button>
          <button type="button" onClick={onPause} data-testid="rest-pause" className={STAGE_CONTROL}>
            {paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}
            {t(paused ? 'workout.resume' : 'workout.pause')}
          </button>
          <button type="button" onClick={() => onAdjust(15)} aria-label="+15 s" data-testid="rest-plus" className={STAGE_CONTROL}><Plus size={17} aria-hidden />15 s</button>
        </div>
        {onUndo && (
          <button type="button" onClick={onUndo} data-testid="rest-undo-set" className="inline-flex min-h-11 items-center justify-center gap-2 text-[14px] text-ink-secondary underline underline-offset-4">
            <Undo2 size={16} aria-hidden />{t('setlog.undo')}
          </button>
        )}
        <button type="button" onClick={onSkip} data-testid="setlog-rest-skip" className={STAGE_PRIMARY}>{t('workout.rest.skip')}</button>
      </div>
      {locked && <LockLayer onUnlock={() => setLocked(false)} />}
    </div>
  )
}
