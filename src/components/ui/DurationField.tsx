import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { joinDuration, splitDuration, type DurationParts } from '@/domain/durationInput'
import type { ValidationIssue } from '@/domain/validation'
import { DecimalInput } from './DecimalInput'
import { FieldHints } from './FieldHints'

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
}: {
  label: string
  value: number | null
  onChange: (seconds: number | null) => void
  required?: boolean
  issues?: ValidationIssue[]
}) {
  const id = useId()
  const { t } = useTranslation()
  const errors = issues.filter((issue) => issue.severity === 'error')
  const hints = issues.filter((issue) => issue.severity === 'warning')
  const [state, setState] = useState({ value, ...splitDuration(value), unclear: false })

  // Von aussen gesetzte Werte (z. B. Zurücksetzen) in die Felder spiegeln.
  if (state.value !== value) setState({ value, ...splitDuration(value), unclear: false })
  const { minutes, seconds } = state

  // Unklare Sekunden («1.234») ergeben keinen Wert, auch nicht aus den Minuten allein.
  const push = (parts: DurationParts, unclear: boolean) => {
    const total = unclear ? null : joinDuration(parts)
    setState({ value: total, ...parts, unclear })
    onChange(total)
  }

  return (
    <div>
      <label htmlFor={id} className="label-tag">
        {label}
        {required && <span aria-hidden> *</span>}
      </label>
      <div
        className="mt-1.5 flex items-center gap-2"
        onBlur={(e) => {
          if (value != null && !e.currentTarget.contains(e.relatedTarget)) setState({ value, ...splitDuration(value), unclear: false })
        }}
      >
        <input
          id={id}
          type="number"
          inputMode="numeric"
          placeholder="min"
          aria-describedby={hints.length > 0 ? `${id}-hint` : undefined}
          value={minutes}
          min={0}
          aria-invalid={Number(minutes) < 0 || undefined}
          onChange={(e) => push({ minutes: e.target.value, seconds }, state.unclear)}
          className="readout h-11 w-full border border-line bg-surface-sunken px-3 text-[16px] outline-none focus:border-accent"
        />
        <span className="readout text-ink-muted">:</span>
        <DecimalInput
          placeholder="sek"
          value={seconds}
          onValue={(s, invalid) => push({ minutes, seconds: s }, invalid === true)}
          className="readout h-11 w-full border border-line bg-surface-sunken px-3 text-[16px] outline-none focus:border-accent"
        />
      </div>
      {errors.length > 0 && (
        <p role="alert" className="mt-1 text-[11px] text-critical">
          {errors.map((issue) => t(issue.messageKey, issue.values)).join(' · ')}
        </p>
      )}
      <FieldHints id={`${id}-hint`} hints={hints} />
    </div>
  )
}
