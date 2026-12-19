import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pause, Play } from 'lucide-react'
import { formatClock } from '@/domain/workoutClock'
import { cn } from '@/lib/utils'
import { HoldButton, LAND_BIG, LAND_HIDE, LockLayer, STAGE_BTN, STAGE_HOLD, STAGE_SCENE, StageBackdrop, StageHeader } from './Stage'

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
    <div data-testid="time-stage" data-paused={paused ? 'true' : 'false'} className={STAGE_SCENE}>
      <StageBackdrop image={image} phase={paused ? null : 'work'} />
      <StageHeader onClose={onClose} closeLabel={t('stage.toCard')} closeTestId="time-stage-close" elapsedS={null} onLock={() => setLocked(true)} />
      <p className={cn('mt-2 line-clamp-2 text-center text-[20px] leading-tight font-semibold text-ink', LAND_HIDE)}>{title}</p>
      <div className="my-auto text-center">
        {/* Kein Ring: die Gesamtzeit hat kein Ziel, also kein erfundener Anteil. */}
        <p className="text-[15px] text-ink-secondary">{t('stage.total')}</p>
        <p className={cn('k-value mt-1 text-[clamp(72px,26vw,128px)] text-ink', LAND_BIG)} data-testid="time-stage-total" aria-live="off">{formatClock(elapsedS)}</p>
        {sub && <p className={cn('mt-3 text-[24px] leading-none font-semibold tabular-nums text-accent-text', LAND_HIDE)} data-testid="time-stage-sub">{sub}</p>}
        {paused && <p className="mt-2 text-[16px] font-semibold text-ink-secondary">{t('workout.paused')}</p>}
      </div>
      <div className={LAND_HIDE}>
        <div className="flex justify-center">
          <button type="button" onClick={paused ? onResume : onPause} aria-label={paused ? t('workout.resume') : t('workout.pause')} data-testid="time-stage-pause" className={cn(STAGE_BTN, 'size-24')}>
            {paused ? <Play size={34} aria-hidden /> : <Pause size={34} aria-hidden />}
          </button>
        </div>
        {paused ? (
          <button type="button" onClick={onFinish} data-testid="time-stage-finish" className="k-action mt-4 min-h-14 w-full text-[17px] font-semibold">{t('workout.finish')}</button>
        ) : (
          <HoldButton onDone={onFinish} testId="time-stage-finish-hold" className={STAGE_HOLD}>
            {t('stage.holdToFinish')}
          </HoldButton>
        )}
      </div>
      {locked && <LockLayer onUnlock={() => setLocked(false)} />}
    </div>
  )
}
