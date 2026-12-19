import { useTranslation } from 'react-i18next'
import { formatClock } from '@/domain/workoutClock'
import { cn } from '@/lib/utils'
import { LAND_BIG, LAND_HIDE, StageTotal } from './Stage'
import { KydonArc } from '@/components/kydon/KydonFormen'

/**
 * Satzpause als Ring (Mockup «Pause als Ring», Vollbild-Ansatz A): aus dem
 * Augenwinkel lesbar, ±15 s, der nächste Satz mit Bild als Vorschau, ein
 * grosser Knopf zum Weitermachen. Oben die Laufzeit der Einheit. Deckt den
 * Bildschirm ab, bleibt aber ein Dialog ohne Fokusfalle: die Knöpfe sind die
 * einzigen Bedienelemente. Im Querformat nur Ring und Zahl.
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
  onSkip: () => void
}) {
  const { t } = useTranslation()
  const frac = totalS > 0 ? Math.min(1, Math.max(0, leftS / totalS)) : null
  return (
    <div role="dialog" aria-modal="false" aria-label={t('workout.rest.title')} data-testid="setlog-rest" className="k-scene fixed inset-0 z-[70] flex flex-col items-center px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {/* Gesamtzeit oben mittig (A5), an derselben Stelle wie im Satz-Vollbild. */}
      <div className="flex h-11 w-full max-w-md items-center justify-center">
        {elapsedS != null && <StageTotal seconds={elapsedS} testId="rest-elapsed" />}
      </div>
      {/* Freier Ring: Anteil der verbleibenden Pause, Endpunkt folgt dem Wert. */}
      <div className="k-stage-ring my-auto">
        <KydonArc fraction={frac} variant="timer" dot />
        <div className="text-center">
          <p className={cn('text-[15px] text-ink-secondary', LAND_HIDE)}>{t('workout.rest.title')}</p>
          <p className={cn('k-value mt-1 text-ink', LAND_BIG)} data-testid="rest-clock" aria-live="off">{formatClock(leftS)}</p>
          <p className="mt-1 text-[15px] text-ink-secondary">{t('workout.rest.of', { total: formatClock(totalS) })}</p>
        </div>
      </div>
      <div className={cn('flex gap-3', LAND_HIDE)}>
        <button type="button" onClick={() => onAdjust(-15)} data-testid="rest-minus" className="grid size-16 place-items-center rounded-full border border-glass-border bg-glass-strong text-[15px] font-semibold text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-1)]">−15</button>
        <button type="button" onClick={() => onAdjust(15)} data-testid="rest-plus" className="grid size-16 place-items-center rounded-full border border-glass-border bg-glass-strong text-[15px] font-semibold text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-1)]">+15</button>
      </div>
      {next && (
        <div className={cn('k-glass mt-5 flex w-full max-w-md items-center gap-3 p-3', LAND_HIDE)}>
          {nextImage && <img src={nextImage} alt="" decoding="async" className="size-16 shrink-0 rounded-[var(--radius-sm)] object-cover" />}
          <div className="min-w-0">
            <p className="text-[13px] text-ink-secondary">{t('workout.rest.next')}</p>
            <p className="mt-0.5 text-[18px] leading-snug font-semibold text-ink" data-testid="rest-next">{next}</p>
          </div>
        </div>
      )}
      <p className={cn('mt-3 text-[13px] text-ink-secondary', LAND_HIDE)}>{t('workout.rest.sound')}</p>
      <button type="button" onClick={onSkip} data-testid="setlog-rest-skip" className="k-action mt-4 min-h-16 w-full max-w-md text-[18px] font-semibold">
        {t('workout.rest.skip')}
      </button>
    </div>
  )
}
