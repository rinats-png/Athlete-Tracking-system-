import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Aufklappbare Karte (17B): Titel und eine Zeile Hinweis sichtbar, das
 * Ausführliche erst nach dem Öffnen. Natives <details>: der Inhalt bleibt im
 * Dokument, die Tastatur und die Seitensuche des Browsers erreichen ihn.
 */
export function Fold({ title, hint, open, defaultOpen = false, onToggle, children, testId, className }: {
  title: ReactNode
  hint?: ReactNode
  /** Wort rechts neben dem Pfeil, etwa «Öffnen». */
  open?: string
  /** Gilt beim Erscheinen; danach entscheidet, wer tippt. */
  defaultOpen?: boolean
  onToggle?: (open: boolean) => void
  children: ReactNode
  testId?: string
  className?: string
}) {
  const [initial] = useState(defaultOpen)
  return (
    <details open={initial} onToggle={onToggle && ((e) => onToggle(e.currentTarget.open))} className={cn('group panel min-w-0', className)} data-testid={testId}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-[18px] py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-[17px] leading-snug font-bold tracking-[-0.015em] text-ink hyphens-auto [overflow-wrap:anywhere]">
            {title}
          </span>
          {hint && <span className="mt-0.5 block text-[13px] leading-snug font-normal text-ink-secondary">{hint}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[14px] font-semibold text-accent-text">
          {open && <span className="group-open:sr-only">{open}</span>}
          <ChevronDown size={18} aria-hidden className="transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <div className="border-t border-line">{children}</div>
    </details>
  )
}
