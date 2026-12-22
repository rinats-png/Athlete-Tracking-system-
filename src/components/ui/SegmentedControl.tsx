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
      className={cn('flex w-full flex-wrap items-stretch gap-0.5 rounded-[26px] bg-[var(--segment-track)] p-1 sm:w-fit sm:max-w-full', className)}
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
              'h-11 min-w-fit flex-1 basis-0 rounded-pill px-3.5 text-[14px] font-medium whitespace-nowrap transition-[background-color,color,box-shadow]',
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
