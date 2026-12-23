import type { KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  /** Erscheint als title-Attribut — erklärt die Bedeutung des Modus. */
  hint?: string
}

/**
 * Der Umschalter der Vorschau 17B: helle Bahn, weißes Segment. Auf dem Telefon
 * über die ganze Breite mit gleich breiten Segmenten; passen die Wörter einer
 * Sprache nicht nebeneinander, bricht die Bahn in eine zweite Zeile um.
 * Als echte Radiogruppe umgesetzt, damit Tastatur und Screenreader ihn als
 * eine Auswahl und nicht als mehrere Schalter lesen: ein Tab-Halt für die
 * Gruppe, die Pfeiltasten wechseln die Auswahl.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: SegmentedOption<T>[]
  value: T
  onChange: (next: T) => void
  label: string
  className?: string
}) {
  const current = options.findIndex((option) => option.value === value)
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = Math.max(0, current)
    const next =
      event.key === 'ArrowRight' || event.key === 'ArrowDown' ? (at + 1) % options.length
      : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? (at - 1 + options.length) % options.length
      : event.key === 'Home' ? 0
      : event.key === 'End' ? options.length - 1
      : null
    if (next == null) return
    event.preventDefault()
    onChange(options[next].value)
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus()
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn('flex w-full flex-wrap items-stretch gap-0.5 rounded-[26px] bg-[var(--segment-track)] p-1 sm:w-fit sm:max-w-full', className)}
    >
      {options.map((option, index) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={index === Math.max(0, current) ? 0 : -1}
            title={option.hint}
            onClick={() => onChange(option.value)}
            className={cn(
              // Aktives Segment in beiden Modi hell mit dunkler Schrift (Vorlage).
              // Mindestens 44 px breit: der leere Streifen hält auch «1M» bei px-2 offen. Ein Wort, das allein nicht in die Bahn passt, bricht an der Wortgrenze um.
              "min-h-11 min-w-fit flex-1 basis-0 rounded-pill px-3.5 text-[14px] font-medium transition-[background-color,color,box-shadow] after:block after:h-0 after:w-7 after:content-['']",
              selected
                ? 'bg-[var(--segment-on)] text-[var(--segment-on-ink)] font-semibold shadow-[0_2px_8px_rgb(0_0_0/0.10)]'
                : 'text-ink-secondary hover:text-ink',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
