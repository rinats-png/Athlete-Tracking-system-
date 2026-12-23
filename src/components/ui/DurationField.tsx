import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ValidationIssue } from '@/domain/validation'
import { DecimalInput } from './DecimalInput'
import { FieldHints } from './FieldHints'

/**
 * Zeiteingabe in Minuten und Sekunden.
 *
 * Ein einzelnes Sekundenfeld wäre für eine 2000-m-Zeit unbrauchbar — niemand
 * denkt in 402 Sekunden, sondern in 6:42. Nach aussen bleibt der Wert
 * Sekunden, damit Speicher und Rechnung eine Einheit haben.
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
  const { t } = useTranslation()
  const errors = issues.filter((issue) => issue.severity === 'error')
  const hints = issues.filter((issue) => issue.severity === 'warning')
  const [minutes, setMinutes] = useState('')

  // Von aussen gesetzte Werte (z. B. Zurücksetzen) in die Felder spiegeln.
  useEffect(() => {
    setMinutes(value == null ? '' : String(Math.floor(value / 60)))
  }, [value])
  const seconds = value == null ? null : Math.round((value % 60) * 100) / 100

  const push = (m: string, s: number | null) => {
    if (m === '' && s == null) return onChange(null)
    const total = (Number(m) || 0) * 60 + (s ?? 0)
    onChange(Number.isFinite(total) && total > 0 ? total : null)
  }

  return (
    <div>
      <label htmlFor={id} className="label-tag">
        {label}
        {required && <span aria-hidden> *</span>}
      </label>
      <div className="mt-1.5 flex items-center gap-2">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          placeholder="min"
          aria-describedby={hints.length > 0 ? `${id}-hint` : undefined}
          value={minutes}
          min={0}
          readOnly={readOnly}
          onChange={(e) => {
            setMinutes(e.target.value)
            push(e.target.value, seconds)
          }}
          className="readout h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px] outline-none focus:border-accent"
        />
        <span className="readout text-ink-muted">:</span>
        <DecimalInput
          placeholder="sek"
          value={seconds}
          readOnly={readOnly}
          onValue={(s) => push(minutes, s)}
          className="readout h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px] outline-none focus:border-accent"
        />
      </div>
      {errors.length > 0 && (
        <p role="alert" className="mt-1 text-[11px] text-critical">
          {errors.map((issue) => t(issue.messageKey, issue.values)).join(' · ')}
        </p>
      )}
      {note && <p className="mt-1 text-[11px] text-ink-muted">{note}</p>}
      <FieldHints id={`${id}-hint`} hints={hints} />
    </div>
  )
}
