import { useId, useState, type InputHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { toAppLocale } from '@/i18n/locales'
import { formatInputNumber, readInputNumber, stepInputNumber } from '@/lib/format'

/**
 * Dezimaleingabe, die Komma und Punkt versteht.
 *
 * `type="number"` taugt dafür nicht: Chromium zeigt «92.5» auch bei
 * deutscher Sprache, und ein getipptes «92,5» kommt als 925 an — das Komma
 * fällt still weg. Hier bleibt das Feld ein Textfeld mit Zifferntastatur
 * (`inputMode="decimal"`, Rolle «spinbutton» wie zuvor), angezeigt wird im Format der App-Sprache
 * («92,5» auf Deutsch, «92.5» auf Englisch), angenommen wird beides.
 *
 * Nie still umdeuten (R10): «92 5», «1.234,5» oder auf Deutsch «1.234»
 * (Tausenderpunkt?) gelten als ungültig — das Feld bleibt stehen, wird rot
 * markiert (`aria-invalid`, Hinweis für Bildschirmleser) und meldet `null`,
 * bis eine eindeutige Zahl dasteht. Getippte Buchstaben werden wie bei
 * `type="number"` nicht angenommen; eingefügter Text bleibt sichtbar stehen,
 * damit man sieht, was nicht passt.
 *
 * Pfeil hoch/runter zählen um `step` (Standard 1) in den Grenzen `min`/`max`.
 * Getippte Werte außerhalb der Grenzen werden nicht still begrenzt, sondern
 * markiert; die Meldung dazu gibt das umgebende Feld.
 *
 * Solange getippt wird, bleibt der Text genau so stehen («92,» darf kurz
 * stehen bleiben, beim Verlassen wird daraus «92»); nur wenn der Wert von
 * außen kommt (Plus/Minus, Vorschlag, Begrenzung), wird das Feld neu geschrieben.
 */
export function DecimalInput({
  value,
  onValue,
  whole = false,
  ...rest
}: {
  value: number | null | undefined
  /** `invalid`: es steht Text da, der keine eindeutige Zahl ist, auch «+» oder «-» allein (nicht dasselbe wie leer). */
  onValue: (value: number | null, invalid?: boolean) => void
  /** Ganze Zahlen erwartet: Zifferntastatur ohne Komma. Geprüft und gemeldet wird in `CheckedNumberInput`. */
  whole?: boolean
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'inputMode'>) {
  const { t, i18n } = useTranslation()
  const locale = toAppLocale(i18n.resolvedLanguage)
  const hintId = useId()
  const current = value ?? null
  const [text, setText] = useState(() => formatInputNumber(current, locale))
  const [seen, setSeen] = useState<{ value: number | null; locale: string }>({ value: current, locale })

  if (seen.value !== current || seen.locale !== locale) {
    // Abgeleiteter Zustand im Render statt Effekt: kein Flackern über einen
    // zweiten Durchlauf. Eigenes Tippen ändert den Text nicht noch einmal.
    setSeen({ value: current, locale })
    if (seen.locale !== locale || readInputNumber(text, locale).value !== current) setText(formatInputNumber(current, locale))
  }

  const min = rest.min != null && rest.min !== '' ? Number(rest.min) : undefined
  const max = rest.max != null && rest.max !== '' ? Number(rest.max) : undefined
  const step = rest.step != null && rest.step !== 'any' && Number(rest.step) > 0 ? Number(rest.step) : 1
  const read = readInputNumber(text, locale)
  const outOfRange = read.value != null && ((min != null && read.value < min) || (max != null && read.value > max))
  const invalid = read.state === 'invalid'
  const outerInvalid = rest['aria-invalid'] === true || rest['aria-invalid'] === 'true'
  const describedBy = [rest['aria-describedby'], invalid ? hintId : undefined].filter(Boolean).join(' ') || undefined

  const commit = (next: number) => {
    setText(formatInputNumber(next, locale))
    onValue(next)
  }

  return (
    <>
      <input
        {...rest}
        type="text"
        inputMode={whole ? 'numeric' : 'decimal'}
        autoComplete="off"
        // Für Bildschirmleser bleibt es ein Zahlenfeld wie vorher mit type="number".
        role="spinbutton"
        aria-valuenow={read.value ?? current ?? undefined}
        aria-valuetext={read.value != null ? formatInputNumber(read.value, locale) : undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-invalid={invalid || outOfRange || outerInvalid || undefined}
        aria-describedby={describedBy}
        data-number-state={invalid ? 'invalid' : outOfRange ? 'range' : read.state}
        title={invalid ? t('validation.notANumber', { example: formatInputNumber(whole ? 10 : 92.5, locale) }) : rest.title}
        value={text}
        onChange={(e) => {
          const raw = e.target.value
          // Tippen: fremde Zeichen nicht annehmen. Einfügen: stehen lassen und markieren.
          const pasted = (e.nativeEvent as InputEvent).inputType === 'insertFromPaste'
          if (!pasted && !/^[-+]?[\d.,\s\u00a0]*$/.test(raw)) return
          setText(raw)
          const next = readInputNumber(raw, locale)
          onValue(next.value, next.value == null && next.state !== 'empty')
        }}
        onKeyDown={(e) => {
          rest.onKeyDown?.(e)
          if (e.defaultPrevented || rest.readOnly || rest.disabled) return
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
          e.preventDefault()
          // Bei ungültigem Text nicht raten: erst korrigieren.
          if (invalid) return
          commit(stepInputNumber(read.value ?? current, e.key === 'ArrowUp' ? 1 : -1, step, min, max))
        }}
        onBlur={(e) => {
          rest.onBlur?.(e)
          // «92,» wird beim Verlassen zu «92»; Ungültiges bleibt sichtbar stehen.
          if (read.state === 'partial' && read.value != null) setText(formatInputNumber(read.value, locale))
        }}
      />
      {invalid && (
        <span id={hintId} className="sr-only">
          {t('validation.notANumber', { example: formatInputNumber(whole ? 10 : 92.5, locale) })}
        </span>
      )}
    </>
  )
}
