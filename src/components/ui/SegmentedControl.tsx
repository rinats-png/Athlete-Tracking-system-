import { useId, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  /** Erscheint als title-Attribut — erklärt die Bedeutung des Modus. */
  hint?: string
}

/** Pfeiltasten, Pos1 und Ende innerhalb einer Auswahl; `null` = andere Taste. */
function naechster(key: string, at: number, count: number): number | null {
  if (key === 'ArrowRight' || key === 'ArrowDown') return (at + 1) % count
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (at - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

/*
 * Bahn 44 px mit sichtbarem Segment von 36 px wie im Kit. Die Taste selbst
 * füllt die ganze Höhe der Bahn, das Segment zeichnet ::before mit 4 px
 * Abstand: so bleibt das Ziel 44 px gross, ohne dass die Bahn höher wird.
 */
const bahn = 'flex w-full flex-wrap items-stretch rounded-[22px] bg-[var(--segment-track)]'
const segment = (on: boolean) =>
  cn(
    // Mindestens 44 px breit: der leere Streifen hält auch «1M» offen. Ein Wort, das allein nicht in die Bahn passt, bricht an der Wortgrenze um.
    "relative isolate min-h-11 min-w-fit flex-1 basis-0 px-3 py-2 text-[0.78125rem] leading-[1.3] transition-colors before:absolute before:inset-1 before:-z-10 before:rounded-pill before:content-[''] after:block after:h-0 after:w-5 after:content-[''] lg:text-[0.875rem]",
    on
      ? 'font-bold text-[color:var(--segment-on-ink)] before:bg-[var(--segment-on)] before:shadow-[0_1px_6px_rgb(25_55_33/0.07)] forced-colors:before:border-2 forced-colors:before:border-[CanvasText]'
      : 'font-[570] text-ink-secondary hover:text-ink',
  )

/**
 * Der Umschalter der Marke 17B: helle Bahn, Segment in Kartenfarbe. Auf dem Telefon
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
    const next = naechster(event.key, at, options.length)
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
      className={cn(bahn, 'sm:w-fit sm:max-w-full', className)}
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
            className={segment(selected)}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Reiter (Entwicklung, Ziele, Vergleich): gleiche Gestalt wie der Umschalter,
 * aber mit eigener Tafel je Reiter. Pfeiltasten wechseln, die Tafel ist mit
 * ihrem Reiter verbunden. Genau eine Tafel ist eingehängt; ihr Inhalt kommt
 * aus `children(value)`.
 */
export function Tabs<T extends string>({ tabs, value, onChange, label, children, className, panelClassName, testId }: {
  tabs: { value: T; label: string }[]
  value: T
  onChange: (next: T) => void
  /** Name der Reiterleiste für Vorlesehilfen. */
  label: string
  children: (value: T) => ReactNode
  className?: string
  panelClassName?: string
  testId?: string
}) {
  const id = useId()
  const at = Math.max(0, tabs.findIndex((tab) => tab.value === value))
  const active = tabs[at]
  return (
    <div className={className} data-testid={testId}>
      <div
        role="tablist"
        aria-label={label}
        className={bahn}
        onKeyDown={(event) => {
          const next = naechster(event.key, at, tabs.length)
          if (next == null) return
          event.preventDefault()
          onChange(tabs[next].value)
          event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus()
        }}
      >
        {tabs.map((tab, i) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            id={`${id}-${tab.value}`}
            aria-selected={i === at}
            aria-controls={i === at ? `${id}-tafel` : undefined}
            tabIndex={i === at ? 0 : -1}
            data-testid={testId && `${testId}-${tab.value}`}
            onClick={() => onChange(tab.value)}
            className={segment(i === at)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-tafel`} aria-labelledby={`${id}-${active.value}`} className={cn('mt-3', panelClassName)}>
        {children(active.value)}
      </div>
    </div>
  )
}
