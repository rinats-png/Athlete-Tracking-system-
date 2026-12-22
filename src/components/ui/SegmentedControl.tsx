import { cn } from '@/lib/utils'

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
      className={cn('inline-flex max-w-full flex-wrap items-stretch gap-0.5 rounded-[26px] border border-glass-border bg-[var(--k-track)] p-1', className)}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            title={option.hint}
            onClick={() => onChange(option.value)}
            className={cn(
              // Aktives Segment in beiden Modi hell mit dunkler Schrift (Vorlage).
              'h-11 min-w-11 rounded-pill px-3.5 text-[14px] font-medium whitespace-nowrap transition-[background-color,color,box-shadow]',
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
