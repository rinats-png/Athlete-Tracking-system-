import { useTranslation } from 'react-i18next'
import { Timer } from 'lucide-react'
import { formatClock } from '@/domain/workoutClock'
import { cn } from '@/lib/utils'
import { LAND_BIG, LAND_HIDE } from './Stage'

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
  const r = 45
  const c = 2 * Math.PI * r
  const frac = totalS > 0 ? Math.min(1, Math.max(0, leftS / totalS)) : 0
  return (
    <div role="dialog" aria-modal="false" aria-label={t('workout.rest.title')} data-testid="setlog-rest" className="fixed inset-0 z-[70] flex flex-col items-center bg-[#0B100E] px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[#E9EFEB]">
      <div className={cn('flex w-full max-w-md items-center justify-between', LAND_HIDE)}>
        <span className="size-11" />
        <p className="label-tag !text-[#7FE5B5]">{t('workout.rest.title')}</p>
        {elapsedS != null ? (
          <span className="readout inline-flex min-h-9 items-center gap-1 rounded-xl bg-white/10 px-3 font-display text-[18px] font-bold" data-testid="rest-elapsed"><Timer size={15} aria-hidden />{formatClock(elapsedS)}</span>
        ) : <span className="size-11" />}
      </div>
      <div className="relative my-auto grid size-[min(330px,82vw,62vh)] place-items-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="4.5" />
          <circle cx="50" cy="50" r={r} fill="none" stroke="#7FE5B5" strokeWidth="4.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} />
        </svg>
        <div className="text-center">
          <p className={cn('font-display text-[clamp(90px,30vw,140px)] leading-none font-bold tabular-nums', LAND_BIG)} data-testid="rest-clock" aria-live="off">{formatClock(leftS)}</p>
          <p className="mt-1 text-[14px] text-[#A9B7B0]">{t('workout.rest.of', { total: formatClock(totalS) })}</p>
        </div>
      </div>
      <div className={cn('flex gap-3', LAND_HIDE)}>
        <button type="button" onClick={() => onAdjust(-15)} data-testid="rest-minus" className="grid size-16 place-items-center rounded-full bg-white/10 text-[15px] font-semibold">−15</button>
        <button type="button" onClick={() => onAdjust(15)} data-testid="rest-plus" className="grid size-16 place-items-center rounded-full bg-white/10 text-[15px] font-semibold">+15</button>
      </div>
      {next && (
        <div className={cn('mt-5 flex w-full max-w-md items-center gap-3 rounded-2xl bg-white/[0.07] p-3', LAND_HIDE)}>
          {nextImage && <img src={nextImage} alt="" decoding="async" className="size-16 shrink-0 rounded-xl object-cover" />}
          <div className="min-w-0">
            <p className="label-tag !text-[#7FE5B5]">{t('workout.rest.next')}</p>
            <p className="mt-0.5 font-display text-[22px] leading-tight font-bold" data-testid="rest-next">{next}</p>
          </div>
        </div>
      )}
      <p className={cn('mt-3 text-[12.5px] text-[#A9B7B0]', LAND_HIDE)}>{t('workout.rest.sound')}</p>
      <button type="button" onClick={onSkip} data-testid="setlog-rest-skip" className="mt-4 min-h-16 w-full max-w-md rounded-pill bg-[#7FE5B5] text-[18px] font-semibold text-[#08231A]">
        {t('workout.rest.skip')}
      </button>
    </div>
  )
}
