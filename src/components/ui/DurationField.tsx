import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ValidationIssue } from '@/domain/validation'
import { DecimalInput } from './DecimalInput'
import { FieldHints } from './FieldHints'

/** Sekunden auf die Felder verteilen. Erst runden, dann teilen: 119,999 s sind 2:00, nie 1:60. */
function split(value: number | null): { value: number | null; minutes: string; seconds: number | null; badSeconds: boolean } {
  if (value == null) return { value, minutes: '', seconds: null, badSeconds: false }
  const rounded = Math.round(value * 100) / 100
  const m = Math.floor(rounded / 60)
  return { value, minutes: String(m), seconds: Math.round((rounded - m * 60) * 100) / 100, badSeconds: false }
}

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
  const [state, setState] = useState(() => split(value))

  // Von aussen gesetzte Werte (z. B. Zurücksetzen) in die Felder spiegeln.
  if (state.value !== value) setState(split(value))
  const { minutes, seconds } = state

  /*
   * Ungültiges (negativ, keine eindeutige Zahl) ergibt keinen Wert – auch
   * nicht aus dem anderen Feld allein. Getipptes bleibt dann stehen.
   */
  const push = (m: string, s: number | null, badSeconds: boolean) => {
    const bad = badSeconds || Number(m) < 0 || (s != null && s < 0)
    const sum = (Number(m) || 0) * 60 + (s ?? 0)
    const total = !bad && Number.isFinite(sum) && sum > 0 ? sum : null
    setState(total == null ? { value: null, minutes: m, seconds: s, badSeconds } : split(total))
    onChange(total)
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
          aria-invalid={Number(minutes) < 0 || undefined}
          onChange={(e) => push(e.target.value, seconds, state.badSeconds)}
          className="readout h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px] outline-none focus:border-accent"
        />
        <span className="readout text-ink-muted">:</span>
        <DecimalInput
          placeholder="sek"
          value={seconds}
          readOnly={readOnly}
          onValue={(s, invalid) => push(minutes, s, invalid === true)}
          className="readout h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px] outline-none focus:border-accent"
        />
      </div>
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
