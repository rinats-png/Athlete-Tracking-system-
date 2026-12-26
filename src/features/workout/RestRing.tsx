import type { MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { formatClock } from '@/domain/workoutClock'
import { cn } from '@/lib/utils'
import { LAND_BIG, LAND_HIDE, STAGE_BTN, STAGE_SCENE, StageNext, StagePortal, StageRing, StageTotal } from './Stage'

/**
 * Satzpause als Ring (Mockup «Pause als Ring», Vollbild-Ansatz A): aus dem
 * Augenwinkel lesbar, ±15 s, der nächste Satz mit Bild als Vorschau, ein
 * grosser Knopf zum Weitermachen. Oben die Laufzeit der Einheit. Deckt den
 * Bildschirm ab, bleibt aber ein Dialog ohne Fokusfalle: die Knöpfe sind die
 * einzigen Bedienelemente. Im Querformat nur Ring und Zahl.
 *
 * GESTALT (R6): derselbe Ring mit Glasscheibe wie im Satz; −15 und +15 sitzen
 * in den freien unteren Ecken des Ringfelds. Der Bogen ist der echte Anteil
 * der verbleibenden Pause (übrig / gesamt), die Endmarke folgt dem Wert.
 * Über ein Portal an `document.body` (siehe Stage.tsx).
 */
export function RestRing({ leftS, totalS, next, nextImage = null, elapsedS = null, onAdjust, onSkip }: {
  leftS: number
  totalS: number
  next: string | null
  /** Bild der nächsten Übung (Vorschau). */
  nextImage?: string | null
  /** Laufzeit der Einheit, wenn bekannt. */
  elapsedS?: number | null
  onAdjust: (deltaS: number) => void
  /** Mit dem Ereignis: der zweite Tipp eines Doppeltipps landet hier und überspringt nichts. */
  onSkip: (e: MouseEvent) => void
}) {
  const { t } = useTranslation()
  const frac = totalS > 0 ? Math.min(1, Math.max(0, leftS / totalS)) : null
  return (
    <StagePortal>
    <div role="dialog" aria-modal="true" aria-label={t('workout.rest.title')} data-testid="setlog-rest" className={cn(STAGE_SCENE, 'z-[70] items-center pb-[max(1.5rem,env(safe-area-inset-bottom))]')}>
      {/* Gesamtzeit oben mittig (A5), an derselben Stelle wie im Satz-Vollbild. */}
      <div className="flex h-11 w-full max-w-md shrink-0 items-center justify-center">
        {elapsedS != null && <StageTotal seconds={elapsedS} testId="rest-elapsed" />}
      </div>
      {/* Ring: Anteil der verbleibenden Pause; ±15 in den Ecken des Ringfelds. */}
      <StageRing
        fraction={frac}
        className="kt-ring-lg my-auto shrink-0"
        controls={<>
          <button type="button" onClick={() => onAdjust(-15)} data-testid="rest-minus" className={cn(STAGE_BTN, 'kt-at-start size-14 text-[15px] font-semibold', LAND_HIDE)}>−15</button>
          <button type="button" onClick={() => onAdjust(15)} data-testid="rest-plus" className={cn(STAGE_BTN, 'kt-at-end size-14 text-[15px] font-semibold', LAND_HIDE)}>+15</button>
        </>}
      >
        <p className={cn('text-[15px] font-medium text-ink-secondary', LAND_HIDE)}>{t('workout.rest.title')}</p>
        <p className={cn('k-value mt-1 text-ink', LAND_BIG)} data-testid="rest-clock" aria-live="off">{formatClock(leftS)}</p>
        <p className="mt-1 text-[15px] text-ink-secondary">{t('workout.rest.of', { total: formatClock(totalS) })}</p>
      </StageRing>
      {next && <StageNext label={t('workout.rest.next')} name={next} image={nextImage} nameTestId="rest-next" className={cn('mt-5 w-full max-w-md shrink-0', LAND_HIDE)} />}
      <p className={cn('mt-3 shrink-0 text-center text-[13px] text-ink-secondary', LAND_HIDE)}>{t('workout.rest.sound')}</p>
      <button type="button" onClick={onSkip} data-testid="setlog-rest-skip" className="k-action mt-4 min-h-16 w-full max-w-md shrink-0 text-[18px] font-semibold">
        {t('workout.rest.skip')}
      </button>
    </div>
    </StagePortal>
  )
}
