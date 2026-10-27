import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Camera, Check, Minus, Plus, Timer, X } from 'lucide-react'
import { formatClock } from '@/domain/workoutClock'
import { cn } from '@/lib/utils'
import { LAND_BIG, LAND_HIDE, LockButton, LockLayer, Segments } from './Stage'

type Field = 'weightKg' | 'reps' | 'durationS' | 'distanceM' | 'rir' | 'rpe'

/**
 * Kraft im Vollbild (Ansatz A, «Satz läuft»): oben das Bild der Übung, in
 * der Mitte riesig die Wiederholungen (oder Zeit, Strecke) mit −/+, darunter
 * das Gewicht. «Satz fertig» startet die Pause (`RestRing`). Zurück zur
 * Karte (Ansatz C) mit ✕ — beide zeigen denselben Satz.
 *
 * Die Bühne rechnet nichts: Werte, Ziel und «letztes Mal» kommen aus dem
 * Satz-Log (`SetLogger`), Änderungen gehen dorthin zurück.
 */
export function SetStage({ name, order, ofParts, setN, setOf, doneSets, target, kindLabel, image, big, small, step, last, countable, nextName, elapsedS, onValue, onDone, onCamera, onClose }: {
  name: string
  order: number
  ofParts: number
  setN: number
  setOf: number
  doneSets: number
  target: string | null
  kindLabel: string | null
  image: string | null
  big: { field: Field; value: number | null }
  small: { field: Field; value: number | null } | null
  step: Record<Field, number>
  last: string | null
  countable: boolean
  nextName: string | null
  elapsedS: number | null
  onValue: (field: Field, value: number) => void
  onDone: () => void
  onCamera: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [locked, setLocked] = useState(false)
  const unit = (f: Field) => (f === 'weightKg' ? 'kg' : f === 'durationS' ? 's' : f === 'distanceM' ? 'm' : '')
  return (
    <div data-testid="setlog-stage" className="fixed inset-0 z-[60] flex flex-col bg-[#0B100E] pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[#E9EFEB]">
      <div className={cn('relative h-[38dvh] min-h-[220px] shrink-0', LAND_HIDE)}>
        {image && <img src={image} alt="" decoding="async" className="size-full object-cover" />}
        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(11,16,14,.45), rgba(11,16,14,0) 35%, rgba(11,16,14,1))' }} />
        <div className="absolute inset-x-4 top-[max(1rem,env(safe-area-inset-top))] flex items-center justify-between">
          <button type="button" onClick={onClose} aria-label={t('stage.toCard')} data-testid="setlog-stage-close" className="grid size-11 place-items-center rounded-full bg-black/35"><X size={20} aria-hidden /></button>
          {elapsedS != null && <span className="readout inline-flex min-h-9 items-center gap-1 rounded-xl bg-black/35 px-3 font-display text-[18px] font-bold" data-testid="setlog-stage-elapsed"><Timer size={15} aria-hidden />{formatClock(elapsedS)}</span>}
          <LockButton onLock={() => setLocked(true)} />
        </div>
        <div className="absolute inset-x-4 bottom-2">
          <p className="label-tag !text-[#7FE5B5]">{t('workout.focus.exercise', { n: order, of: ofParts })}</p>
          <p className="mt-1 font-display text-[clamp(30px,9vw,42px)] leading-none font-bold uppercase" data-testid="setlog-stage-name">{name}</p>
        </div>
      </div>
      <Segments className={cn('mx-4 mt-2', LAND_HIDE)} total={setOf} done={doneSets} current={setN - 1} />
      <div className="my-auto px-4 text-center">
        <p className="label-tag !text-[#A9B7B0]" data-testid="setlog-stage-set">
          {t('workout.focus.set', { n: setN, of: setOf })}
          {kindLabel && ` · ${kindLabel}`}
          {target && ` · ${t('workout.focus.target', { target })}`}
        </p>
        <div className="mt-2 flex items-center justify-center gap-5">
          <button type="button" aria-label={t('workout.focus.less', { field: t(`setlog.f.${big.field}`) })} onClick={() => onValue(big.field, Math.max(0, (big.value ?? 0) - step[big.field]))} data-testid={`setlog-stage-minus-${big.field}`} className={cn('grid size-16 place-items-center rounded-full bg-white/10', LAND_HIDE)}><Minus size={26} aria-hidden /></button>
          <p className={cn('min-w-[1.2em] font-display tabular-nums text-[clamp(120px,40vw,180px)] leading-[0.85] font-bold', LAND_BIG)} data-testid={`setlog-stage-${big.field}`}>
            {big.value ?? '–'}
            {unit(big.field) && <span className="ml-1 text-[0.25em] text-white/60">{unit(big.field)}</span>}
          </p>
          <button type="button" aria-label={t('workout.focus.more', { field: t(`setlog.f.${big.field}`) })} onClick={() => onValue(big.field, (big.value ?? 0) + step[big.field])} data-testid={`setlog-stage-plus-${big.field}`} className={cn('grid size-16 place-items-center rounded-full bg-white/10', LAND_HIDE)}><Plus size={26} aria-hidden /></button>
        </div>
        {small && (
          <div className={cn('mt-2 flex items-center justify-center gap-3', LAND_HIDE)}>
            <button type="button" aria-label={t('workout.focus.less', { field: t(`setlog.f.${small.field}`) })} onClick={() => onValue(small.field, Math.max(0, (small.value ?? 0) - step[small.field]))} data-testid={`setlog-stage-minus-${small.field}`} className="grid size-10 place-items-center rounded-full bg-white/10"><Minus size={16} aria-hidden /></button>
            <p className="readout font-display text-[38px] leading-none font-bold text-[#F7D99A]" data-testid={`setlog-stage-${small.field}`}>{small.value != null ? `× ${small.value}` : '–'} {unit(small.field)}</p>
            <button type="button" aria-label={t('workout.focus.more', { field: t(`setlog.f.${small.field}`) })} onClick={() => onValue(small.field, (small.value ?? 0) + step[small.field])} data-testid={`setlog-stage-plus-${small.field}`} className="grid size-10 place-items-center rounded-full bg-white/10"><Plus size={16} aria-hidden /></button>
          </div>
        )}
        {last && <p className={cn('mt-2 text-[14px] text-[#A9B7B0]', LAND_HIDE)}>{last}</p>}
      </div>
      <div className="px-4">
        <button type="button" onClick={onDone} data-testid="setlog-stage-done" className="flex min-h-16 w-full items-center justify-center gap-2 rounded-pill bg-[#7FE5B5] text-[19px] font-semibold text-[#08231A]">
          <Check size={22} aria-hidden />{t('workout.focus.done')}
        </button>
        <div className={cn('mt-3 flex min-h-11 items-center justify-between gap-3 text-[14px] text-[#A9B7B0]', LAND_HIDE)}>
          {countable ? <button type="button" onClick={onCamera} data-testid="setlog-stage-camera" className="inline-flex min-h-11 items-center gap-1.5"><Camera size={16} aria-hidden />{t('workout.camera.chip')}</button> : <span />}
          {nextName && <span className="truncate" data-testid="setlog-stage-next">{t('stage.nextExercise', { name: nextName })}</span>}
        </div>
      </div>
      {locked && <LockLayer onUnlock={() => setLocked(false)} />}
    </div>
  )
}
