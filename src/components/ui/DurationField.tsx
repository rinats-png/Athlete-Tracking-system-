import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { joinDuration, splitDuration, type DurationParts } from '@/domain/durationInput'
import type { ValidationIssue } from '@/domain/validation'
import { toAppLocale } from '@/i18n/locales'
import { formatInputNumber } from '@/lib/format'
import { DecimalInput } from './DecimalInput'
import { FieldHints } from './FieldHints'

/** Ein Wert von aussen, auf beide Felder verteilt. `left`: der Fokus hat das Zeitfeld verlassen. */
const shownAs = (value: number | null) => ({ value, ...splitDuration(value), unclear: { minutes: false, seconds: false }, left: false })

/**
 * Zeiteingabe in Minuten und Sekunden.
 *
 * Ein einzelnes Sekundenfeld wäre für eine 2000-m-Zeit unbrauchbar — niemand
 * denkt in 402 Sekunden, sondern in 6:42. Nach aussen bleibt der Wert
 * Sekunden, damit Speicher und Rechnung eine Einheit haben.
 *
 * Während des Tippens bleiben beide Felder, wie getippt; erst wenn der Fokus
 * das ganze Zeitfeld verlässt, werden 75 Sekunden zu 1:15 (gleicher Wert).
 */
export function DurationField({
  label,
  value,
  onChange,
  required = false,
  issues = [],
  readOnly = false,
  note,
}: {
  label: string
  value: number | null
  onChange: (seconds: number | null) => void
  required?: boolean
  issues?: ValidationIssue[]
  readOnly?: boolean
  note?: string
}) {
  const id = useId()
  const { t, i18n } = useTranslation()
  const errors = issues.filter((issue) => issue.severity === 'error')
  const hints = issues.filter((issue) => issue.severity === 'warning')
  const [state, setState] = useState(() => shownAs(value))

  // Von aussen gesetzte Werte (z. B. Zurücksetzen) in die Felder spiegeln.
  if (state.value !== value) setState(shownAs(value))
  const { minutes, seconds, unclear, left } = state

  // Unklares («1.234», «+») ergibt keinen Wert, auch nicht aus dem anderen Feld allein.
  const push = (parts: Partial<DurationParts>, nextUnclear: Partial<typeof unclear>) => {
    const next = { minutes, seconds, ...parts }
    const now = { ...unclear, ...nextUnclear }
    const total = now.minutes || now.seconds ? null : joinDuration(next)
    setState({ value: total, ...next, unclear: now, left: false })
    onChange(total)
  }

  // Erst nach dem Verlassen melden: Ein angefangenes «-» ist noch kein Fehler.
  const negative = (minutes ?? 0) < 0 || (seconds ?? 0) < 0
  const problem = !left
    ? null
    : unclear.minutes || unclear.seconds
      ? t('validation.notANumber', { example: formatInputNumber(1.5, toAppLocale(i18n.resolvedLanguage)) })
      : negative
        ? t('validation.min', { min: 0, unit: (minutes ?? 0) < 0 ? 'min' : 's' })
        : null
  const describedBy = [problem && `${id}-problem`, hints.length > 0 && `${id}-hint`].filter(Boolean).join(' ') || undefined

  return (
    <div>
      <label htmlFor={id} className="label-tag">
        {label}
        {required && <span aria-hidden> *</span>}
      </label>
      <div
        className="mt-1.5 flex items-center gap-2"
        onBlur={(e) => {
          if (e.currentTarget.contains(e.relatedTarget)) return
          setState(value != null ? shownAs(value) : { ...state, left: true })
        }}
      >
        <DecimalInput
          id={id}
          placeholder="min"
          min={0}
          value={minutes}
          readOnly={readOnly}
          aria-invalid={(left && unclear.minutes) || undefined}
          aria-describedby={describedBy}
          onValue={(m, invalid) => push({ minutes: m }, { minutes: invalid === true })}
          className="readout h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px] outline-none focus:border-accent"
        />
        <span className="readout text-ink-muted">:</span>
        <DecimalInput
          placeholder="sek"
          min={0}
          value={seconds}
          readOnly={readOnly}
          aria-invalid={(left && unclear.seconds) || undefined}
          aria-describedby={problem ? `${id}-problem` : undefined}
          onValue={(s, invalid) => push({ seconds: s }, { seconds: invalid === true })}
          className="readout h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px] outline-none focus:border-accent"
        />
      </div>
      {problem && (
        <p id={`${id}-problem`} role="alert" className="mt-1 text-[12px] text-critical">
          {problem}
        </p>
      )}
      {errors.length > 0 && (
        <p role="alert" className="mt-1 text-[12px] text-critical">
          {errors.map((issue) => t(issue.messageKey, issue.values)).join(' · ')}
        </p>
      )}
      {note && <p className="mt-1 text-[12px] text-ink-muted">{note}</p>}
      <FieldHints id={`${id}-hint`} hints={hints} />
    </div>
  )
}
