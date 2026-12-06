import { cn } from '@/lib/utils'
import { Check } from 'lucide-react'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  /** Erscheint als title-Attribut — erklärt die Bedeutung des Modus. */
  hint?: string
}

/**
 * Der Umschalter, der im Dashboard über der Normierung des Radar-Charts sitzt.
 * Als echte Radiogruppe umgesetzt, damit Tastatur und Screenreader ihn als
 * eine Auswahl und nicht als mehrere Schalter lesen.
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
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('inline-flex max-w-full flex-wrap items-stretch gap-1 rounded-soft border border-line-strong bg-surface p-1', className)}
      onKeyDown={(event) => {
        const index = options.findIndex((option) => option.value === value)
        const direction = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
        if (direction == null || options.length === 0) return
        event.preventDefault()
        const next = (index + direction + options.length) % options.length
        onChange(options[next].value)
        event.currentTarget.querySelectorAll('button')[next]?.focus()
      }}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            title={option.hint}
            onClick={() => onChange(option.value)}
            className={cn(
              'kydon-button min-h-11 gap-1 px-2 py-1 text-[13px] transition-colors duration-[var(--motion-control)]',
              selected
                ? 'bg-accent text-accent-ink'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            {selected && <Check size={14} className="shrink-0" aria-hidden />}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
