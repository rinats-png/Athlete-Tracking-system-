import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Minus, Plus } from 'lucide-react'
import { useDialogFocus } from '@/components/ui/Sheet'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { clampResult, EMPTY_RESULT, invalidResultFields, RESULT_LIMITS, type WorkoutResult } from '@/domain/workoutResult'
import { cn } from '@/lib/utils'
import { GoneNotice, useGoneNotice } from '@/features/shared/GoneNotice'

export type ResultField = 'rounds' | 'repsPerRound' | 'extraReps' | 'distanceM'
/** Selbst Eingegebenes: bleibt beim Schliessen erhalten (nur im Speicher des Bildschirms). */
export type SheetDraft = { rpe: number | null; note: string; result: Partial<WorkoutResult> }

/**
 * Abschluss für Uhr, Lauf und Kamera: «Ergebnis eintragen»
 * (docs/vollbild-workout.md). Gemessenes ist vorausgefüllt und als
 * «gemessen» markiert; alles ist korrigierbar und freiwillig — Pflicht bleibt
 * nur die Anstrengung (RPE 1–10), denn die Last im Tagebuch braucht sie.
 * Oder Verwerfen. Die Dauer ist die gemessene; sie steht oben.
 */
export function FinishSheet({ onSave, onDiscard, onCancel, title, stats = [], fields = [], initial, measured = [], hint, noteMax = 150, keep }: {
  onSave: (rpe: number, extra: { result: WorkoutResult; note: string }) => void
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
  /** Was vor dem Speichern zu prüfen ist (z. B. Runden ohne Bestätigung). */
  hint?: string | null
  /** Platz für die eigene Notiz, wenn die Einheit schon Angaben mitbringt. */
  noteMax?: number
  /** Ablage beim Aufrufer, damit «Weiter» und Escape nichts verwerfen. */
  keep: { current: SheetDraft | null }
}) {
  const { t } = useTranslation()
  const someoneGone = useGoneNotice()
  const [rpe, setRpe] = useState<number | null>(keep.current?.rpe ?? null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  // Esc schliesst wie «Weiter»: nichts wird beendet oder verworfen.
  const box = useRef<HTMLDivElement>(null)
  // Schon beim Zeichnen gemerkt: die Halten-Taste wird im selben Schritt ersetzt.
  const [from] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null))
  useDialogFocus(box, onCancel, { from, fallback: '[data-testid="clock-finish"], [data-testid="run-finish"]' })
  const [result, setResult] = useState<WorkoutResult>(() => ({ ...clampResult({ ...EMPTY_RESULT, ...initial }), ...keep.current?.result }))
  const [note, setNote] = useState(keep.current?.note ?? '')
  // Nur Geändertes: Unberührtes kommt beim nächsten Öffnen wieder aus der Messung.
  const edits = useRef<Partial<WorkoutResult>>(keep.current?.result ?? {})
  useEffect(() => { keep.current = { rpe, note, result: edits.current } }, [keep, rpe, note, result])
  // Getipptes bleibt stehen, wie es dasteht: Ungültiges wird nicht begrenzt oder
  // gerundet, sondern gemeldet, und bis dahin wird nicht gespeichert.
  const set = (k: ResultField, v: number | null) => {
    edits.current = { ...edits.current, [k]: v }
    setResult((r) => ({ ...r, [k]: v }))
  }
  const invalid = invalidResultFields(result).filter((k) => fields.includes(k as ResultField)) as ResultField[]

  const stepper = (k: Exclude<ResultField, 'distanceM'>) => {
    const v = result[k]
    const base = v == null || Number.isNaN(v) ? 0 : v
    return (
      <div key={k} className="flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-2xl bg-surface-raised px-4 py-2" data-testid={`finish-field-${k}`}>
        <span className="text-[15px]">
          {t(`stage.result.${k}`)}
          {measured.includes(k) && <span className="ml-2 rounded-md bg-accent-quiet px-1.5 py-0.5 text-[12px] font-semibold tracking-wide text-accent-text" data-testid={`finish-measured-${k}`}>{t('stage.result.measured')}</span>}
        </span>
        <span className="ml-auto flex items-center gap-[8px]">
          <button type="button" aria-label={t('stage.result.less', { field: t(`stage.result.${k}`) })} onClick={() => set(k, Math.max(RESULT_LIMITS[k].min, base - 1))} data-testid={`finish-minus-${k}`} className="grid size-[44px] shrink-0 place-items-center rounded-full border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)]"><Minus size={18} aria-hidden /></button>
          <CheckedNumberInput
            whole
            report={false}
            min={RESULT_LIMITS[k].min}
            max={RESULT_LIMITS[k].max}
            value={v}
            placeholder="–"
            onValue={(x) => set(k, x)}
            aria-label={t(`stage.result.${k}`)}
            data-testid={`finish-${k}`}
            className="readout h-11 w-[56px] [appearance:textfield] bg-transparent text-center font-display text-[28px] leading-none font-semibold outline-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          <button type="button" aria-label={t('stage.result.more', { field: t(`stage.result.${k}`) })} onClick={() => set(k, Math.min(RESULT_LIMITS[k].max, base + 1))} data-testid={`finish-plus-${k}`} className="grid size-[44px] shrink-0 place-items-center rounded-full border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)]"><Plus size={18} aria-hidden /></button>
        </span>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-end bg-black/55" role="dialog" aria-modal="true" aria-label={t('stage.result.title')} ref={box} tabIndex={-1}>
      <div className="max-h-[92dvh] w-full overflow-y-auto rounded-t-[var(--radius-hero)] border border-glass-border bg-surface px-5 pt-5 shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-3)] pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink" data-testid="finish-sheet">
        {title && <p className="label-tag">{t('stage.result.eyebrow', { title })}</p>}
        <p className="mt-1 text-[28px] leading-tight font-semibold">{t('stage.result.title')}</p>
        {stats.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {stats.map((s) => (
              <div key={s.label} className="rounded-[var(--radius-md)] border border-glass-border bg-surface-raised px-3 py-2 shadow-[inset_0_1px_0_var(--glass-edge)]" data-testid={s.testId}>
                <p className="label-tag">{s.label}</p>
                <p className="readout font-display text-[24px] leading-none font-semibold">{s.value}</p>
              </div>
            ))}
          </div>
        )}
        {fields.length > 0 && (
          <div className="mt-3 space-y-2">
            {fields.map((k) =>
              k === 'distanceM' ? (
                <label key={k} className="flex min-h-16 items-center justify-between gap-3 rounded-2xl bg-surface-raised px-4 py-2" data-testid="finish-field-distanceM">
                  <span className="text-[15px]">
                    {t('stage.result.distanceM')}
                    {measured.includes(k) && <span className="ml-2 rounded-md bg-accent-quiet px-1.5 py-0.5 text-[12px] font-semibold tracking-wide text-accent-text">{t('stage.result.measured')}</span>}
                  </span>
                  <span className="flex items-baseline gap-1">
                    <CheckedNumberInput
                      report={false}
                      value={result.distanceM != null ? result.distanceM / 1000 : null}
                      placeholder={t('stage.result.optional')}
                      onValue={(x) => set('distanceM', x == null ? null : x * 1000)}
                      data-testid="finish-distanceM"
                      className="readout w-24 [appearance:textfield] bg-transparent text-right font-display text-[26px] leading-none font-semibold outline-none placeholder:text-[15px] placeholder:font-normal [&::-webkit-inner-spin-button]:appearance-none"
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
        {hint && <p className="mt-2 text-[13px] text-ink-secondary" data-testid="finish-hint">{hint}</p>}
        {invalid.map((k) => (
          <p key={k} role="alert" className="mt-2 text-[13px] text-warning" data-testid={`finish-invalid-${k}`}>
            {k === 'distanceM'
              ? t('stage.result.invalidDistance', { field: t(`stage.result.${k}`), min: RESULT_LIMITS[k].min / 1000, max: RESULT_LIMITS[k].max / 1000 })
              : t('stage.result.invalid', { field: t(`stage.result.${k}`), min: RESULT_LIMITS[k].min, max: RESULT_LIMITS[k].max })}
          </p>
        ))}
        <div role="radiogroup" aria-label={t('player.rpe')} className="mt-4">
          <span className="label-tag">{t('player.rpe')} *</span>
          <div className="mt-1.5 grid grid-cols-5 gap-1.5 sm:grid-cols-10">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rpe === n} data-testid={`finish-rpe-${n}`} onClick={() => setRpe(n)} className={cn('min-h-11 rounded-pill border text-[14px]', rpe === n ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <label className="mt-3 block">
          <span className="sr-only">{t('stage.result.note')}</span>
          <textarea value={note} maxLength={noteMax} rows={2} onChange={(e) => setNote(e.target.value)} placeholder={t('stage.result.note')} data-testid="finish-note" className="block w-full rounded-2xl border border-line bg-surface-raised px-4 py-3 text-[15px]" />
        </label>
        {/* Das Vollbild verdeckt den Hinweis über der Seite: hier wird gespeichert, hier muss er stehen. */}
        {someoneGone && <div className="mt-3"><GoneNotice onTop /></div>}
        <button type="button" disabled={rpe == null || invalid.length > 0} onClick={() => rpe != null && invalid.length === 0 && onSave(rpe, { result: clampResult(result), note: note.trim() })} data-testid="finish-save" className="k-action mt-4 min-h-14 w-full text-[17px] font-semibold disabled:opacity-45">{t('workout.save')}</button>
        <div className="mt-2 flex flex-wrap justify-between gap-2">
          <button type="button" onClick={onCancel} data-testid="finish-continue" className="min-h-11 px-2 text-[14px] text-ink-secondary">{t('workout.continue')}</button>
          {confirmDiscard ? (
            <button type="button" onClick={onDiscard} data-testid="finish-discard-confirm" className="min-h-11 px-2 text-[14px] font-semibold text-warning">{t('workout.discardConfirm')}</button>
          ) : (
            <button type="button" onClick={() => setConfirmDiscard(true)} data-testid="finish-discard" className="min-h-11 px-2 text-[14px] text-ink-secondary">{t('workout.discard')}</button>
          )}
        </div>
      </div>
    </div>
  )
}
