import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { LAND_BIG, LAND_HIDE, LockLayer, Segments, StageHeader } from './Stage'

type Field = 'weightKg' | 'reps' | 'durationS' | 'distanceM' | 'rir' | 'rpe'

/**
 * Kraft im Vollbild (Ansatz A, «Satz läuft»): oben das Bild der Übung, in
 * der Mitte riesig die Wiederholungen (oder Zeit, Strecke), darunter das
 * Gewicht. «Satz fertig» startet die Pause (`RestRing`). Zurück zur Karte
 * (Ansatz C) mit ✕ — beide zeigen denselben Satz.
 *
 * REDUZIERT (docs/training-starten.md, A5/A6): Gesamtzeit oben mittig, eine
 * Hauptzahl, eine Nebenzahl, höchstens sechs Bedienelemente (✕, Sperre, −,
 * +, Nebenzahl, «Satz fertig»). Ein Tipp auf die Nebenzahl lässt −/+ sie
 * statt der Hauptzahl verstellen. Kamera, Scheibenrechner und Verlauf stehen
 * in der Karte. Name höchstens zwei Zeilen; im Supersatz nur die aktuelle Übung.
 *
 * Die Bühne rechnet nichts: Werte, Ziel und «letztes Mal» kommen aus dem
 * Satz-Log (`SetLogger`), Änderungen gehen dorthin zurück.
 */
export function SetStage({ name, order, ofParts, setN, setOf, doneSets, target, kindLabel, image, big, small, step, last, nextName, elapsedS, onValue, onDone, onClose }: {
  name: string
  order: number
  ofParts: number
  setN: number
  setOf: number
  doneSets: number
  target: string | null
  kindLabel: string | null
  /** Bild der aktuellen Übung oder ein neutrales Sportbild — nie eine andere Übung (A7). */
  image: string
  big: { field: Field; value: number | null }
  small: { field: Field; value: number | null } | null
  step: Record<Field, number>
  last: string | null
  nextName: string | null
  elapsedS: number | null
  onValue: (field: Field, value: number) => void
  onDone: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [locked, setLocked] = useState(false)
  const [onSmall, setOnSmall] = useState(false)
  const unit = (f: Field) => (f === 'weightKg' ? 'kg' : f === 'durationS' ? 's' : f === 'distanceM' ? 'm' : '')
  // Welche Zahl −/+ verstellen: die Hauptzahl, nach Tipp auf die Nebenzahl diese.
  const active = onSmall && small ? small : big
  return (
    <div data-testid="setlog-stage" className="fixed inset-0 z-[60] flex flex-col bg-[#0B100E] pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[#E9EFEB]">
      <div className={cn('relative h-[34dvh] min-h-[200px] shrink-0', LAND_HIDE)}>
        <img src={image} alt="" decoding="async" className="size-full object-cover" data-testid="setlog-stage-image" />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(11,16,14,.45), rgba(11,16,14,0) 35%, rgba(11,16,14,1))' }} />
        <div className="absolute inset-x-4 bottom-2">
          <p className="label-tag !text-[#7FE5B5]">{t('workout.focus.exercise', { n: order, of: ofParts })}</p>
          <p className="mt-1 line-clamp-2 font-display text-[clamp(26px,8vw,38px)] leading-[1.02] font-bold uppercase" data-testid="setlog-stage-name">{name}</p>
        </div>
      </div>
      {/* Kopf über dem Bild (A5): ✕, Gesamtzeit oben mittig, Sperre — auch im Querformat. */}
      <div className="absolute inset-x-4 top-[max(1rem,env(safe-area-inset-top))]">
        <StageHeader onClose={onClose} closeLabel={t('stage.toCard')} closeTestId="setlog-stage-close" elapsedS={elapsedS} totalTestId="setlog-stage-elapsed" onLock={() => setLocked(true)} />
      </div>
      <Segments className={cn('mx-4 mt-2', LAND_HIDE)} total={setOf} done={doneSets} current={setN - 1} />
      <div className="my-auto px-4 text-center">
        <p className="label-tag !text-[#A9B7B0]" data-testid="setlog-stage-set">
          {t('workout.focus.set', { n: setN, of: setOf })}
          {kindLabel && ` · ${kindLabel}`}
          {target && ` · ${t('workout.focus.target', { target })}`}
        </p>
        <div className="mt-2 flex items-center justify-center gap-5">
          <button type="button" aria-label={t('workout.focus.less', { field: t(`setlog.f.${active.field}`) })} onClick={() => onValue(active.field, Math.max(0, (active.value ?? 0) - step[active.field]))} data-testid={`setlog-stage-minus-${active.field}`} className={cn('grid size-16 place-items-center rounded-full bg-white/10', LAND_HIDE)}><Minus size={26} aria-hidden /></button>
          <p className={cn('min-w-[1.2em] font-display tabular-nums text-[clamp(110px,38vw,170px)] leading-[0.85] font-bold', onSmall && small && 'opacity-60', LAND_BIG)} data-testid={`setlog-stage-${big.field}`}>
            {big.value ?? '–'}
            {unit(big.field) && <span className="ml-1 text-[0.25em] text-white/60">{unit(big.field)}</span>}
          </p>
          <button type="button" aria-label={t('workout.focus.more', { field: t(`setlog.f.${active.field}`) })} onClick={() => onValue(active.field, (active.value ?? 0) + step[active.field])} data-testid={`setlog-stage-plus-${active.field}`} className={cn('grid size-16 place-items-center rounded-full bg-white/10', LAND_HIDE)}><Plus size={26} aria-hidden /></button>
        </div>
        {small && (
          <button type="button" onClick={() => setOnSmall(!onSmall)} aria-pressed={onSmall} aria-label={t('workout.focus.adjust', { field: t(`setlog.f.${small.field}`) })} data-testid={`setlog-stage-${small.field}`} className={cn('readout mx-auto mt-3 inline-flex min-h-12 items-baseline gap-1 rounded-2xl px-4 font-display text-[38px] leading-none font-bold text-[#F7D99A]', onSmall ? 'bg-white/15 ring-2 ring-[#F7D99A]' : 'bg-white/[0.06]', LAND_HIDE)}>
            {small.value != null ? small.value : '–'}
            <span className="text-[16px] font-normal text-white/70">{unit(small.field) || t(`setlog.f.${small.field}`)}</span>
          </button>
        )}
        {last && <p className={cn('mt-2 text-[14px] text-[#A9B7B0]', LAND_HIDE)}>{last}</p>}
      </div>
      <div className="px-4">
        <button type="button" onClick={() => { setOnSmall(false); onDone() }} data-testid="setlog-stage-done" className="flex min-h-16 w-full items-center justify-center gap-2 rounded-pill bg-[#7FE5B5] text-[19px] font-semibold text-[#08231A]">
          <Check size={22} aria-hidden />{t('workout.focus.done')}
        </button>
        {nextName && <p className={cn('mt-3 truncate text-center text-[14px] text-[#A9B7B0]', LAND_HIDE)} data-testid="setlog-stage-next">{t('stage.nextExercise', { name: nextName })}</p>}
      </div>
      {locked && <LockLayer onUnlock={() => setLocked(false)} />}
    </div>
  )
}
