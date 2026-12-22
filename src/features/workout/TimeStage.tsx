import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pause, Play } from 'lucide-react'
import { formatClock } from '@/domain/workoutClock'
import { cn } from '@/lib/utils'
import { HoldButton, LAND_BIG, LAND_HIDE, LockLayer, STAGE_BTN, STAGE_HOLD, STAGE_SCENE, STAGE_COL, StageBackdrop, StageHeader, StagePortal, StageRing } from './Stage'

/**
 * Zeit-Vollbild (docs/training-starten.md, «Arten und Einstellungen»): für
 * Mobilität, Technik, Erholung und für Rad, Rudern, Schwimmen. Hauptzahl ist
 * die Gesamtzeit — darum steht sie hier groß in der Mitte statt klein oben;
 * darunter höchstens eine Nebenzahl (der Zielwert). Bedienelemente: ✕ (zur
 * Karte), Sperre, Pause/Weiter, Beenden (gedrückt halten, pausiert ein Tipp).
 *
 * OFFENE ZEITMESSUNG (R6): Es gibt kein Ganzes, also auch keinen Bogen und
 * keine Spur. Die Zeit steht auf einer ruhigen runden Glasscheibe
 * (`StageRing` mit `fraction` null) — Gestalt ohne Fortschrittsaussage. Die
 * Pausentaste sitzt am unteren Rand der Scheibe wie in der Vorlage.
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
    <StagePortal label={title} onEscape={locked ? undefined : onClose}>
    <div data-testid="time-stage" data-paused={paused ? 'true' : 'false'} className={STAGE_SCENE}>
      <StageBackdrop image={image} phase={paused ? null : 'work'} />
      <StageHeader onClose={onClose} closeLabel={t('stage.toCard')} closeTestId="time-stage-close" elapsedS={null} onLock={() => setLocked(true)} />
      <p className={cn('mt-2 line-clamp-2 text-center text-[clamp(18px,5vw,21px)] leading-tight font-semibold text-ink hyphens-auto [overflow-wrap:break-word]', LAND_HIDE)} title={title}>{title}</p>
      {/* Kein Bogen: die Gesamtzeit hat kein Ziel, also kein erfundener Anteil — nur die Glasscheibe. */}
      <StageRing
        fraction={null}
        className="kt-ring-lg kt-ring-lift my-auto shrink-0"
        controls={
          <button type="button" onClick={paused ? onResume : onPause} aria-label={paused ? t('workout.resume') : t('workout.pause')} data-testid="time-stage-pause" className={cn(STAGE_BTN, 'kt-at-bottom size-[4.5rem]', LAND_HIDE)}>
            {paused ? <Play size={30} fill="currentColor" aria-hidden /> : <Pause size={30} fill="currentColor" aria-hidden />}
          </button>
        }
      >
        <p className="text-[15px] font-medium text-ink-secondary">{t('stage.total')}</p>
        <p className={cn('k-value mt-1 text-ink', LAND_BIG)} data-testid="time-stage-total" aria-live="off">{formatClock(elapsedS)}</p>
        {sub && <p className={cn('mt-2 text-[22px] leading-none font-semibold tabular-nums text-accent-text', LAND_HIDE)} data-testid="time-stage-sub">{sub}</p>}
        {paused && <p className="mt-2 text-[15px] font-semibold text-ink-secondary">{t('workout.paused')}</p>}
      </StageRing>
      <div className={cn('shrink-0', STAGE_COL, LAND_HIDE)}>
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
    </StagePortal>
  )
}
