import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pause, Play } from 'lucide-react'
import { formatClock } from '@/domain/workoutClock'
import { cn } from '@/lib/utils'
import { HoldButton, LAND_HIDE, STAGE_CONTROL, STAGE_END, STAGE_FRAME, STAGE_PRIMARY, STAGE_READOUT, LockLayer, StageBackdrop, StageHeader } from './Stage'

/**
 * Zeit-Vollbild (docs/training-starten.md, «Arten und Einstellungen»): für
 * Mobilität, Technik, Erholung und für Rad, Rudern, Schwimmen. Hauptzahl ist
 * die Gesamtzeit — darum steht sie hier groß in der Mitte statt klein oben;
 * darunter höchstens eine Nebenzahl (der Zielwert). Bedienelemente: ✕ (zur
 * Karte), Sperre, Pause/Weiter, Beenden (gedrückt halten, pausiert ein Tipp).
 */
export function TimeStage({ title, image, elapsedS, paused, sub, onPause, onResume, onFinish, onClose }: {
  title: string
  image: string
  elapsedS: number
  paused: boolean
  /** Nebenzahl, z. B. «Ziel 210 W». */
  sub: string | null
  onPause: () => void
  onResume: () => void
  onFinish: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [locked, setLocked] = useState(false)
  return (
    <div data-testid="time-stage" data-paused={paused ? 'true' : 'false'} className={STAGE_FRAME}>
      <StageBackdrop image={image} />
      <StageHeader onClose={onClose} closeLabel={t('stage.toCard')} closeTestId="time-stage-close" elapsedS={null} onLock={() => setLocked(true)} locked={locked} />
      <p className={cn('mt-2 line-clamp-2 text-center font-display text-[22px] leading-tight font-bold text-ink-secondary', LAND_HIDE)}>{title}</p>
      <div className="terra-stage-center">
        <p className="terra-stage-phase">{t('stage.total')}</p>
        <p className={cn(STAGE_READOUT, formatClock(elapsedS).length > 5 && 'terra-stage-readout--long')} data-testid="time-stage-total" aria-live="off">{formatClock(elapsedS)}</p>
        {sub && <p className={cn('mt-2 font-display text-[28px] leading-none font-bold text-energy', LAND_HIDE)} data-testid="time-stage-sub">{sub}</p>}
        {paused && <p className="mt-2 text-[16px] font-semibold">{t('workout.paused')}</p>}
      </div>
      <div className={cn('terra-stage-footer', LAND_HIDE)} inert={locked}>
        <div className="terra-stage-transport">
          <button type="button" onClick={paused ? onResume : onPause} aria-label={paused ? t('workout.resume') : t('workout.pause')} data-testid="time-stage-pause" className={STAGE_CONTROL} data-primary-control="true">
            {paused ? <Play size={23} aria-hidden /> : <Pause size={23} aria-hidden />}
          </button>
        </div>
        {paused ? (
          <button type="button" onClick={onFinish} data-testid="time-stage-finish" className={STAGE_PRIMARY}>{t('workout.finish')}</button>
        ) : (
          <HoldButton onDone={onFinish} testId="time-stage-finish-hold" className={STAGE_END}>
            {t('stage.holdToFinish')}
          </HoldButton>
        )}
      </div>
      {locked && <LockLayer onUnlock={() => setLocked(false)} />}
    </div>
  )
}
