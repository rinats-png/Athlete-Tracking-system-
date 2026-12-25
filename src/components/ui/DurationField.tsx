import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ValidationIssue } from '@/domain/validation'
import { joinDuration, splitDuration } from '@/domain/numberInput'
import { NumberInput } from './NumberInput'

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
  const [parts, setParts] = useState(() => splitDuration(value))

  // Von aussen gesetzte Werte (z. B. Zurücksetzen) in die Felder spiegeln.
  // Nie während des Tippens umverteilen: 600 Sekunden bleiben 600 Sekunden.
  if (joinDuration(parts.minutes, parts.seconds) !== value) setParts(splitDuration(value))

  const push = (minutes: number | null, seconds: number | null) => {
    setParts({ minutes, seconds })
    onChange(joinDuration(minutes, seconds))
  }

  return (
    <div>
      <label htmlFor={id} className="label-tag">
        {label}
        {required && <span aria-hidden> *</span>}
      </label>
      <div className="mt-1.5 flex items-center gap-2">
        <NumberInput
          id={id}
          placeholder="min"
          value={parts.minutes}
          min={0}
          onValue={(v) => push(v, parts.seconds)}
          className="readout h-11 w-full border border-line bg-surface-sunken px-3 text-[16px] outline-none focus:border-accent"
        />
        <span className="readout text-ink-muted">:</span>
        <NumberInput
          placeholder="sek"
          value={parts.seconds}
          min={0}
          max={59.99}
          step={0.01}
          onValue={(v) => push(parts.minutes, v)}
          className="readout h-11 w-full border border-line bg-surface-sunken px-3 text-[16px] outline-none focus:border-accent"
        />
      </div>
      {errors.length > 0 && (
        <p role="alert" className="mt-1 text-[11px] text-critical">
          {errors.map((issue) => t(issue.messageKey, issue.values)).join(' · ')}
        </p>
      )}
    </div>
  )
}
