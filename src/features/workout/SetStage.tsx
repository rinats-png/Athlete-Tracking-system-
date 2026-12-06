import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { LAND_HIDE, LockLayer, Segments, StageHeader, STAGE_CONTROL, STAGE_FRAME, STAGE_PRIMARY } from './Stage'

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
    <div data-testid="setlog-stage" className={cn(STAGE_FRAME, 'terra-set-stage')}>
      <StageHeader onClose={onClose} closeLabel={t('stage.toCard')} closeTestId="setlog-stage-close" elapsedS={elapsedS} totalTestId="setlog-stage-elapsed" onLock={() => setLocked(true)} locked={locked} />
      <div className={cn('terra-set-context', LAND_HIDE)}>
        <img src={image} alt="" decoding="async" data-testid="setlog-stage-image" />
        <div className="min-w-0">
          <p className="text-[13px] text-ink-secondary">{t('workout.focus.exercise', { n: order, of: ofParts })}</p>
          <h2 className="mt-1 line-clamp-2" data-testid="setlog-stage-name">{name}</h2>
        </div>
      </div>
      <Segments className={cn('my-3', LAND_HIDE)} total={setOf} done={doneSets} current={setN - 1} />
      <div className="terra-set-parameters mineral-surface" inert={locked}>
        <div className="w-full">
          <div className="terra-stage-context" data-testid="setlog-stage-set">
            <span className="font-semibold text-ink">{t('workout.focus.set', { n: setN, of: setOf })}</span>
            {kindLabel && <span>{kindLabel}</span>}
          </div>
          {target && <p className="mt-1 text-start text-[13px] text-ink-secondary">{t('workout.focus.target', { target })}</p>}
        </div>
        <div className="terra-set-values">
          <button type="button" aria-label={t('workout.focus.less', { field: t(`setlog.f.${active.field}`) })} onClick={() => onValue(active.field, Math.max(0, (active.value ?? 0) - step[active.field]))} data-testid={`setlog-stage-minus-${active.field}`} className={STAGE_CONTROL}><Minus size={22} aria-hidden /></button>
          <div className="min-w-0">
            <p className={cn('readout terra-set-readout', onSmall && 'text-ink-secondary')} data-testid={`setlog-stage-${big.field}`}>
              {big.value ?? '–'}
              {unit(big.field) && <span className="ml-1 text-[.24em] text-ink-secondary">{unit(big.field)}</span>}
            </p>
            <p className="text-[13px] text-ink-secondary">{t(`setlog.f.${big.field}`)}</p>
          </div>
          <button type="button" aria-label={t('workout.focus.more', { field: t(`setlog.f.${active.field}`) })} onClick={() => onValue(active.field, (active.value ?? 0) + step[active.field])} data-testid={`setlog-stage-plus-${active.field}`} className={STAGE_CONTROL}><Plus size={22} aria-hidden /></button>
        </div>
        {small && (
          <button type="button" onClick={() => setOnSmall(!onSmall)} aria-pressed={onSmall} aria-label={t('workout.focus.adjust', { field: t(`setlog.f.${small.field}`) })} data-testid={`setlog-stage-${small.field}`} className={cn(STAGE_CONTROL, 'readout terra-set-weight mt-1 text-[21px] tabular-nums')}>
            {small.value != null ? small.value : '–'}
            <span className="text-[14px] font-normal text-ink-secondary">{unit(small.field) || t(`setlog.f.${small.field}`)}</span>
          </button>
        )}
        {last && <p className={cn('text-[13px] text-ink-secondary', LAND_HIDE)}>{last}</p>}
      </div>
      <div className="terra-stage-footer" inert={locked}>
        {nextName && <p className={cn('text-center text-[14px] text-ink-secondary', LAND_HIDE)} data-testid="setlog-stage-next">{t('stage.nextExercise', { name: nextName })}</p>}
        <button type="button" onClick={(event) => { if (event.detail <= 1) { setOnSmall(false); onDone() } }} data-testid="setlog-stage-done" className={STAGE_PRIMARY}>
          <Check size={22} aria-hidden />{t('workout.focus.done')}
        </button>
      </div>
      {locked && <LockLayer onUnlock={() => setLocked(false)} />}
    </div>
  )
}
