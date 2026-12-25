import { useId, useState, type InputHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { readNumber } from '@/domain/numberInput'

/**
 * Zahlenfeld, das Komma und Punkt versteht. Ersetzt jedes `type="number"`:
 * dort fiel ein Komma je nach Browser still weg, aus «7,5» wurde 75.
 *
 * Die Eingabe bleibt stehen, wie sie getippt ist. Nach aussen geht nur eine
 * eindeutige Zahl, sonst `null` — bei `whole` auch für 7,5. `strict` ist für
 * Felder, die ohne weitere Prüfung speichern: dort geht auch nichts ausserhalb
 * von `min` und `max` hinaus.
 */
export function NumberInput({
  value,
  onValue,
  whole = false,
  strict = false,
  ...rest
}: {
  value: number | null | undefined
  onValue: (value: number | null) => void
  whole?: boolean
  strict?: boolean
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'inputMode'>) {
  const { t, i18n } = useTranslation()
  const id = useId()
  const outer = value ?? null
  const show = (v: number | null) => (v == null || !Number.isFinite(v) ? '' : String(v))
  const [state, setState] = useState({ text: show(outer), seen: outer, sent: outer, left: false })
  // Von aussen geändert: dann gilt der Wert von aussen. Eigenes Tippen lässt den Text stehen.
  if (!Object.is(state.seen, outer)) setState({ text: Object.is(state.sent, outer) ? state.text : show(outer), seen: outer, sent: outer, left: false })

  const min = rest.min != null && rest.min !== '' ? Number(rest.min) : null
  const max = rest.max != null && rest.max !== '' ? Number(rest.max) : null
  // Schritte von eins und mehr: ein Feld ohne Nachkommastellen, auch wenn 7,5 dort gerundet wird.
  const coarse = whole || Number(rest.step) >= 1
  const parsed = readNumber(state.text, coarse)
  const notWhole = whole && parsed != null && !Number.isInteger(parsed)
  const outside = parsed != null && ((min != null && parsed < min) || (max != null && parsed > max))

  const problem =
    parsed == null
      ? rest.required && state.left ? t('validation.required') : null
      : Number.isNaN(parsed)
        ? t('validation.notANumber', { example: coarse ? '10' : (7.5).toLocaleString(i18n.resolvedLanguage) })
        : notWhole
          ? t('validation.integer')
          : strict && state.left && outside
            ? t(min != null && parsed < min ? 'validation.min' : 'validation.max', { min, max, unit: '' }).trim()
            : null

  const type = (text: string) => {
    const next = readNumber(text, coarse)
    const unfit = next == null || Number.isNaN(next) || (whole && !Number.isInteger(next)) || (strict && ((min != null && next < min) || (max != null && next > max)))
    const sent = unfit ? null : next
    setState((s) => ({ ...s, text, sent, left: false }))
    onValue(sent)
  }

  return (
    <>
      <input
        {...rest}
        type="text"
        // Für Bildschirmleser bleibt es ein Zahlenfeld wie vorher.
        role="spinbutton"
        inputMode={whole ? 'numeric' : 'decimal'}
        autoComplete="off"
        value={state.text}
        aria-valuenow={parsed != null && Number.isFinite(parsed) ? parsed : undefined}
        aria-valuemin={min ?? undefined}
        aria-valuemax={max ?? undefined}
        aria-invalid={problem != null || outside || rest['aria-invalid'] || undefined}
        aria-describedby={[rest['aria-describedby'], problem && id].filter(Boolean).join(' ') || undefined}
        onChange={(e) => type(e.target.value)}
        onKeyDown={(e) => {
          rest.onKeyDown?.(e)
          if ((e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || Number.isNaN(parsed)) return
          e.preventDefault()
          const step = Number(rest.step) > 0 ? Number(rest.step) : 1
          const next = Math.round(((parsed ?? 0) + (e.key === 'ArrowUp' ? step : -step)) * 1000) / 1000
          type(String(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, next))))
        }}
        onBlur={(e) => {
          setState((s) => ({ ...s, left: true }))
          rest.onBlur?.(e)
        }}
      />
      {problem != null && (
        <span id={id} role="alert" className="mt-1 block text-[12px] text-critical">
          {problem}
        </span>
      )}
    </>
  )
}
