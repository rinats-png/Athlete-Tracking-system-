import { useId, useState, type InputHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { toAppLocale } from '@/i18n/locales'
import { formatInputNumber } from '@/lib/format'
import { DecimalInput } from './DecimalInput'

/**
 * Zahlenfeld, das am Feld sagt, was nicht passt. Ersetzt jedes `type="number"`: dort fiel ein
 * Komma je nach Browser still weg, aus «7,5» wurde 75 (Wächter: tests/ganzzahlfelder.spec.ts).
 *
 * Die Eingabe bleibt stehen, wie sie getippt ist, und wird nie gerundet. Gemeldet wird nach aussen
 * genau das, was dasteht: `null` für leer, `NaN` für Unlesbares und bei `whole` auch 7.5.
 * Wer speichert, prüft deshalb selbst (`Number.isInteger`).
 *
 * `strict` ist für Felder, die beim Tippen sofort speichern: nach aussen geht nur ein Wert, der
 * passt und zwischen `min` und `max` liegt, sonst `null`. Die Grenze wird nach dem Verlassen genannt.
 * `limits` nennt sie auch ohne `strict`, wo die Maske den Wert selbst aufhält.
 */
export function CheckedNumberInput({
  value,
  onValue,
  whole = false,
  strict = false,
  limits = strict,
  report = true,
  unit = '',
  ...rest
}: {
  value: number | null | undefined
  onValue: (value: number | null) => void
  whole?: boolean
  strict?: boolean
  limits?: boolean
  /** `false`, wenn das umgebende Feld schon eine eigene Meldung zeigt. */
  report?: boolean
  /** Einheit in der Meldung zur Grenze. */
  unit?: string
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'inputMode'>) {
  const { t, i18n } = useTranslation()
  const id = useId()
  const outer = value ?? null
  // `sent` ging zuletzt nach aussen, `shown` steht im Feld. Weicht der Wert von aussen ab, gilt er.
  const [state, setState] = useState({ sent: outer, shown: outer, left: false })
  if (!Object.is(state.sent, outer)) setState({ sent: outer, shown: outer, left: false })
  const { shown, left } = state

  const min = rest.min != null && rest.min !== '' ? Number(rest.min) : null
  const max = rest.max != null && rest.max !== '' ? Number(rest.max) : null
  const fits = (v: number) => (!whole || Number.isInteger(v)) && !Number.isNaN(v) && (min == null || v >= min) && (max == null || v <= max)

  const problem =
    shown == null
      ? rest.required ? t('validation.required') : null
      : Number.isNaN(shown)
        ? t('validation.notANumber', { example: formatInputNumber(whole ? 10 : 7.5, toAppLocale(i18n.resolvedLanguage)) })
        : whole && !Number.isInteger(shown)
          ? t('validation.integer')
          : limits && left && min != null && shown < min
            ? t('validation.min', { min, unit }).trim()
            : limits && left && max != null && shown > max
              ? t('validation.max', { max, unit }).trim()
              : null
  const visible = report && problem != null

  return (
    <>
      <DecimalInput
        {...rest}
        whole={whole}
        value={shown == null || Number.isNaN(shown) ? null : shown}
        data-refused={(strict && shown != null && !fits(shown)) || undefined}
        aria-invalid={problem != null || rest['aria-invalid']}
        aria-describedby={[rest['aria-describedby'], visible && id].filter(Boolean).join(' ') || undefined}
        onValue={(v, invalid) => {
          const typed = invalid ? NaN : v
          const sent = strict && typed != null && !fits(typed) ? null : typed
          setState({ sent, shown: typed, left: false })
          onValue(sent)
        }}
        onBlur={(e) => {
          setState((s) => ({ ...s, left: true }))
          rest.onBlur?.(e)
        }}
      />
      {visible && (
        <span id={id} role="alert" className="mt-1 block text-[12px] text-critical">
          {problem}
        </span>
      )}
    </>
  )
}
