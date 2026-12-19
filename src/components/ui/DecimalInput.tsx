import { useState, type InputHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { toAppLocale } from '@/i18n/locales'
import { formatInputNumber, parseInputNumber } from '@/lib/format'

/**
 * Dezimaleingabe, die Komma und Punkt versteht.
 *
 * `type="number"` taugt dafür nicht: Chromium zeigt «92.5» auch bei
 * deutscher Sprache, und ein getipptes «92,5» kommt als 925 an — das Komma
 * fällt still weg. Hier bleibt das Feld ein Textfeld mit Zifferntastatur
 * (`inputMode="decimal"`, Rolle «spinbutton» wie zuvor), angezeigt wird im Format der App-Sprache
 * («92,5» auf Deutsch, «92.5» auf Englisch), angenommen wird beides.
 *
 * Solange getippt wird, bleibt der Text genau so stehen («92,» darf kurz
 * stehen bleiben); nur wenn der Wert von außen kommt (Plus/Minus, Vorschlag,
 * Begrenzung), wird das Feld neu geschrieben.
 */
export function DecimalInput({
  value,
  onValue,
  ...rest
}: {
  value: number | null | undefined
  onValue: (value: number | null) => void
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'inputMode'>) {
  const { i18n } = useTranslation()
  const locale = toAppLocale(i18n.resolvedLanguage)
  const current = value ?? null
  const [text, setText] = useState(() => formatInputNumber(current, locale))
  const [seen, setSeen] = useState<{ value: number | null; locale: string }>({ value: current, locale })

  if (seen.value !== current || seen.locale !== locale) {
    // Abgeleiteter Zustand im Render statt Effekt: kein Flackern über einen
    // zweiten Durchlauf. Eigenes Tippen ändert den Text nicht noch einmal.
    setSeen({ value: current, locale })
    if (seen.locale !== locale || parseInputNumber(text) !== current) setText(formatInputNumber(current, locale))
  }

  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      // Für Bildschirmleser bleibt es ein Zahlenfeld wie vorher mit type="number".
      role="spinbutton"
      aria-valuenow={current ?? undefined}
      aria-valuemin={rest.min != null ? Number(rest.min) : undefined}
      aria-valuemax={rest.max != null ? Number(rest.max) : undefined}
      value={text}
      onChange={(e) => {
        const raw = e.target.value
        if (!/^-?[\d.,\s]*$/.test(raw)) return
        setText(raw)
        onValue(parseInputNumber(raw))
      }}
    />
  )
}
