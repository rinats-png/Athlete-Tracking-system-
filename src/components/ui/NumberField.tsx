import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { ValidationIssue } from '@/domain/validation'
import { toAppLocale } from '@/i18n/locales'
import { formatInputNumber } from '@/lib/format'
import { DecimalInput } from './DecimalInput'
import { FieldHints } from './FieldHints'

/**
 * Zahleneingabe für Messwerte.
 *
 * `inputMode="decimal"` blendet auf dem Telefon die Zifferntastatur ein — bei
 * Werteingabe in der Halle der Unterschied zwischen zwei und sechs Tipps.
 * Die Höhe von 44 px ist die Untergrenze für zuverlässiges Treffen.
 */
export function NumberField({
  label,
  unit,
  value,
  onChange,
  min,
  max,
  step,
  whole,
  required = false,
  issues = [],
  className,
  readOnly = false,
  note,
}: {
  label: string
  unit?: string
  value: number | null
  onChange: (value: number | null) => void
  min?: number
  max?: number
  /** Schritt für Pfeil hoch/runter (Standard 1). */
  step?: number
  /** Feld ohne Nachkommastellen: «10.000» ist dort keine eindeutige Zahl. */
  whole?: boolean
  required?: boolean
  /** Meldungen zu genau diesem Feld. */
  issues?: ValidationIssue[]
  className?: string
  readOnly?: boolean
  /** Ein Satz unter dem Feld, etwa woher der Wert kommt. */
  note?: string
}) {
  const id = useId()
  const { t, i18n } = useTranslation()
  // Unlesbares («100kg», «1'5») gilt nach aussen als leer und muss deshalb hier sichtbar gemeldet werden.
  const [unreadable, setUnreadable] = useState(false)
  const unclear = unreadable && value == null
  const errorId = `${id}-error`
  const errors = issues.filter((issue) => issue.severity === 'error')
  const hints = issues.filter((issue) => issue.severity === 'warning')

  return (
    <div className={className}>
      <label htmlFor={id} className="label-tag">
        {label}
        {required && <span aria-hidden> *</span>}
      </label>
      <div
        className={cn(
          'field-box mt-1.5 flex items-center rounded-[14px] border bg-surface-raised focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-[var(--focus)]',
        )}
        // Roter Rahmen erst bei einem eingetragenen Wert: ein noch leeres
        // Pflichtfeld meldet sich durch den Text darunter, nicht als Fehler.
        data-invalid={(errors.length > 0 && value != null) || unclear || undefined}
      >
        <DecimalInput
          id={id}
          value={value}
          min={min}
          max={max}
          step={step}
          whole={whole}
          required={required}
          aria-invalid={errors.length > 0 || unclear || undefined}
          aria-describedby={[(errors.length > 0 || unclear) && errorId, hints.length > 0 && `${id}-hint`].filter(Boolean).join(' ') || undefined}
          onValue={(v, invalid) => {
            setUnreadable(invalid === true)
            onChange(v)
          }}
          readOnly={readOnly}
          className={cn(
            'readout h-12 w-full min-w-0 bg-transparent px-3.5 text-[16px] outline-none!',
            // 16 px verhindert den Auto-Zoom von iOS Safari beim Fokus.
          )}
        />
        {unit && <span className="px-3 text-[12px] text-ink-muted">{unit}</span>}
      </div>
      {errors.length > 0 || unclear ? (
        // role="alert" statt stiller roter Rahmen: Farbe allein erreicht
        // niemanden, der die Seite vorgelesen bekommt.
        <p id={errorId} role="alert" className="mt-1 text-[12px] text-critical" data-testid={unclear ? 'number-hint' : undefined}>
          {unclear
            ? t('validation.notANumber', { example: formatInputNumber(whole ? 10 : 7.5, toAppLocale(i18n.resolvedLanguage)) })
            : errors.map((issue) => t(issue.messageKey, issue.values)).join(' · ')}
        </p>
      ) : (
        (min != null || max != null) && (
          <p className="mt-1 text-[12px] text-ink-muted">
            {min ?? '—'} – {max ?? '—'} {unit}
          </p>
        )
      )}
      {note && <p className="mt-1 text-[12px] text-ink-muted">{note}</p>}
      <FieldHints id={`${id}-hint`} hints={hints} />
    </div>
  )
}
