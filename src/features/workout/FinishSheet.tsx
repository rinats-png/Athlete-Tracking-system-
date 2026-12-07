import { useState, type ReactNode } from 'react'
import { TIMED_BLOCK_OUTCOMES, type TimedBlockOutcome } from '@/domain/timedBlockResult'
import { useTranslation } from 'react-i18next'
import { Minus, Plus } from 'lucide-react'
import { clampResult, EMPTY_RESULT, RESULT_LIMITS, type WorkoutResult } from '@/domain/workoutResult'
import { cn } from '@/lib/utils'
import { Sheet } from '@/components/ui/Sheet'
import './workout-terra.css'

export type FinishWorkoutResult = { result: WorkoutResult; note: string; outcome?: TimedBlockOutcome }

export type ResultField = 'rounds' | 'repsPerRound' | 'extraReps' | 'distanceM'

/**
 * Abschluss für Uhr, Lauf und Kamera: «Ergebnis eintragen»
 * (docs/vollbild-workout.md). Gemessenes ist vorausgefüllt und als
 * «gemessen» markiert; alles ist korrigierbar und freiwillig — Pflicht bleibt
 * nur die Anstrengung (RPE 1–10), denn die Last im Tagebuch braucht sie.
 * Oder Verwerfen. Die Dauer ist die gemessene; sie steht oben.
 */
export function FinishSheet({ onSave, onDiscard, onCancel, title, stats = [], fields = [], initial, measured = [], scoring, details }: {
  onSave: (rpe: number, extra: FinishWorkoutResult) => boolean | void
  onDiscard: () => void
  onCancel: () => void
  /** Name der Einheit über der Überschrift. */
  title?: string
  /** Gemessene Eckdaten (Dauer, Arbeit, Puls …), nur Anzeige. */
  stats?: { label: string; value: string; testId?: string }[]
  /** Welche Ergebnisfelder diese Art abfragt. */
  fields?: ResultField[]
  initial?: Partial<WorkoutResult>
  /** Vorausgefüllte Felder, die aus einer Messung stammen. */
  measured?: ResultField[]
  scoring?: { capReached: boolean }
  details?: ReactNode
}) {
  const { t } = useTranslation()
  const [rpe, setRpe] = useState<number | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [result, setResult] = useState<WorkoutResult>(() => clampResult({ ...EMPTY_RESULT, ...initial }))
  const [note, setNote] = useState('')
  const [outcome, setOutcome] = useState<TimedBlockOutcome>('unscored')
  const allowedOutcomes = TIMED_BLOCK_OUTCOMES.filter((value) => scoring?.capReached
    ? value === 'unscored' || value === 'capped' || value === 'dnf'
    : value !== 'capped')
  const set = (k: ResultField, v: number | null) => setResult((r) => clampResult({ ...r, [k]: v }))

  const stepper = (k: Exclude<ResultField, 'distanceM'>) => {
    const v = result[k]
    return (
      <div key={k} className="terra-workout-result-row" data-testid={`finish-field-${k}`}>
        <span className="min-w-0 text-[15px]">
          {t(`stage.result.${k}`)}
          {measured.includes(k) && <span className="ml-2 rounded-md bg-accent-quiet px-1.5 py-0.5 text-[10.5px] font-semibold tracking-wide text-accent-text uppercase" data-testid={`finish-measured-${k}`}>{t('stage.result.measured')}</span>}
        </span>
        <span className="flex min-w-0 items-center gap-1">
          <button type="button" aria-label={t('stage.result.less', { field: t(`stage.result.${k}`) })} onClick={() => set(k, Math.max(RESULT_LIMITS[k].min, (v ?? 0) - 1))} data-testid={`finish-minus-${k}`} className="terra-stage-control shrink-0 px-0"><Minus size={18} aria-hidden /></button>
          <input
            type="number"
            inputMode="numeric"
            min={RESULT_LIMITS[k].min}
            max={RESULT_LIMITS[k].max}
            value={v ?? ''}
            placeholder="–"
            onChange={(e) => set(k, e.target.value === '' ? null : Number(e.target.value))}
            aria-label={t(`stage.result.${k}`)}
            data-testid={`finish-${k}`}
            className="readout min-h-11 w-12 [appearance:textfield] rounded-lg border border-line bg-surface text-center text-[20px] font-semibold [&::-webkit-inner-spin-button]:appearance-none"
          />
          <button type="button" aria-label={t('stage.result.more', { field: t(`stage.result.${k}`) })} onClick={() => set(k, Math.min(RESULT_LIMITS[k].max, (v ?? 0) + 1))} data-testid={`finish-plus-${k}`} className="terra-stage-control shrink-0 px-0"><Plus size={18} aria-hidden /></button>
        </span>
      </div>
    )
  }

  return (
    <Sheet open onClose={onCancel} title={t('stage.result.title')} className="mineral-surface terra-workout-result" testId="finish-sheet">
        {title && <p className="label-tag">{t('stage.result.eyebrow', { title })}</p>}
        {stats.length > 0 && (
          <div className="terra-workout-facts mt-3">
            {stats.map((s) => (
              <div key={s.label} className="rounded-lg border border-line px-3 py-2" data-testid={s.testId}>
                <p className="label-tag">{s.label}</p>
                <p className="readout mt-1 text-[24px] leading-none font-semibold">{s.value}</p>
              </div>
            ))}
          </div>
        )}
        {fields.length > 0 && (
          <div className="mt-3 space-y-2">
            {fields.map((k) =>
              k === 'distanceM' ? (
                <label key={k} className="terra-workout-result-row" data-testid="finish-field-distanceM">
                  <span className="text-[15px]">
                    {t('stage.result.distanceM')}
                    {measured.includes(k) && <span className="ml-2 rounded-md bg-accent-quiet px-1.5 py-0.5 text-[10.5px] font-semibold tracking-wide text-accent-text uppercase">{t('stage.result.measured')}</span>}
                  </span>
                  <span className="flex items-baseline gap-1">
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={1000}
                      step={0.01}
                      value={result.distanceM != null ? result.distanceM / 1000 : ''}
                      placeholder={t('stage.result.optional')}
                      onChange={(e) => set('distanceM', e.target.value === '' ? null : Number(e.target.value) * 1000)}
                      data-testid="finish-distanceM"
                      className="readout min-h-11 w-24 [appearance:textfield] rounded-lg border border-line bg-surface px-2 text-right text-[20px] font-semibold placeholder:text-[15px] placeholder:font-normal [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-[14px] text-ink-secondary">km</span>
                  </span>
                </label>
              ) : (
                stepper(k)
              ),
            )}
          </div>
        )}
        {details}
        {scoring && <label className="mt-4 block">
          <span className="label-tag">{t('atmosphereWorkout.scoreType')}</span>
          <select value={outcome} onChange={(e) => {
            const selected = allowedOutcomes.find((value) => value === e.target.value)
            if (selected) setOutcome(selected)
          }} data-testid="finish-outcome" className="mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-base">
            {allowedOutcomes.map((value) => <option key={value} value={value}>{t(`atmosphereWorkout.outcome.${value}`)}</option>)}
          </select>
        </label>}
        <div role="radiogroup" aria-label={t('player.rpe')} className="mt-4">
          <span className="label-tag">{t('player.rpe')} *</span>
          <div className="mt-1.5 grid grid-cols-5 gap-1">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rpe === n} data-testid={`finish-rpe-${n}`} onClick={() => setRpe(n)} className={cn('readout min-h-11 rounded-lg border text-[15px]', rpe === n ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <label className="mt-3 block">
          <span className="sr-only">{t('stage.result.note')}</span>
          <textarea value={note} maxLength={150} rows={2} onChange={(e) => setNote(e.target.value)} placeholder={t('stage.result.note')} data-testid="finish-note" className="block w-full rounded-2xl border border-line bg-surface-raised px-4 py-3 text-[15px]" />
        </label>
        {saveError && <p role="alert" className="mt-3 text-sm font-semibold text-warning">{t('atmosphereWorkout.saveError')}</p>}
        <button type="button" disabled={rpe == null} onClick={() => {
          if (rpe != null) setSaveError(onSave(rpe, { result, note: note.trim(), outcome: scoring ? outcome : undefined }) === false)
        }} data-testid="finish-save" className="terra-stage-primary mt-4">{t('workout.save')}</button>
        <div className="mt-2 flex justify-between gap-2">
          <button type="button" onClick={onCancel} data-testid="finish-continue" className="min-h-11 px-2 text-[14px] text-ink-secondary">{t('workout.continue')}</button>
          {confirmDiscard ? (
            <button type="button" onClick={onDiscard} data-testid="finish-discard-confirm" className="min-h-11 px-2 text-[14px] font-semibold text-warning">{t('workout.discardConfirm')}</button>
          ) : (
            <button type="button" onClick={() => setConfirmDiscard(true)} data-testid="finish-discard" className="min-h-11 px-2 text-[14px] text-ink-secondary">{t('workout.discard')}</button>
          )}
        </div>
    </Sheet>
  )
}
