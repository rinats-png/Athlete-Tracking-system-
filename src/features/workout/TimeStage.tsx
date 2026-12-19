import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pause, Play } from 'lucide-react'
import { formatClock } from '@/domain/workoutClock'
import { cn } from '@/lib/utils'
import { HoldButton, LAND_BIG, LAND_HIDE, LockLayer, StageBackdrop, StageHeader } from './Stage'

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
    <div data-testid="time-stage" data-paused={paused ? 'true' : 'false'} className="fixed inset-0 z-[60] isolate flex flex-col bg-[#0B100E] px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[#E9EFEB]">
      <StageBackdrop image={image} tint="rgba(12,30,24,.9)" />
      <StageHeader onClose={onClose} closeLabel={t('stage.toCard')} closeTestId="time-stage-close" elapsedS={null} onLock={() => setLocked(true)} />
      <p className={cn('mt-2 line-clamp-2 text-center font-display text-[22px] leading-tight font-semibold text-[#C8F3DF]', LAND_HIDE)}>{title}</p>
      <div className="my-auto text-center">
        <p className="label-tag !text-[#F7D99A]">{t('stage.total')}</p>
        <p className={cn('font-display text-[clamp(100px,36vw,240px)] leading-[0.9] font-semibold tracking-tight tabular-nums', LAND_BIG)} data-testid="time-stage-total" aria-live="off">{formatClock(elapsedS)}</p>
        {sub && <p className={cn('mt-2 font-display text-[28px] leading-none font-semibold text-[#F7D99A]', LAND_HIDE)} data-testid="time-stage-sub">{sub}</p>}
        {paused && <p className="mt-2 text-[16px] font-semibold">{t('workout.paused')}</p>}
      </div>
      <div className={LAND_HIDE}>
        <div className="flex justify-center">
          <button type="button" onClick={paused ? onResume : onPause} aria-label={paused ? t('workout.resume') : t('workout.pause')} data-testid="time-stage-pause" className="grid size-24 place-items-center rounded-full bg-[#E9EFEB] text-[#0B100E]">
            {paused ? <Play size={34} aria-hidden /> : <Pause size={34} aria-hidden />}
          </button>
        </div>
        {paused ? (
          <button type="button" onClick={onFinish} data-testid="time-stage-finish" className="mt-4 min-h-14 w-full rounded-pill bg-[#7FE5B5] text-[17px] font-semibold text-[#08231A]">{t('workout.finish')}</button>
        ) : (
          <HoldButton onDone={onFinish} testId="time-stage-finish-hold" className="mt-4 min-h-12 w-full rounded-pill border border-white/25 text-[15px] text-[#C8F3DF]">
            {t('stage.holdToFinish')}
          </HoldButton>
        )}
      </div>
      {locked && <LockLayer onUnlock={() => setLocked(false)} />}
    </div>
  )
}
