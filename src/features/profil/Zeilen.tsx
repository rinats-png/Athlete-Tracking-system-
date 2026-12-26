import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronRight } from 'lucide-react'

/** Kopf einer Profilachse: Nummer aus dem Netz, Name, rechts die Aussage als Etikett. */
export function AxisHead({ index, name, state }: { index: number; name: string; state: string }) {
  return (
    <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <span className="flex min-w-0 items-baseline gap-2 text-[15px] leading-snug font-semibold">
        <span className="text-[13px] font-medium text-ink-secondary tabular-nums">{index}.</span>
        <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">{name}</span>
      </span>
      <span className="rounded-pill bg-surface-sunken px-2.5 py-0.5 text-[12px] text-ink-secondary">{state}</span>
    </p>
  )
}

/** Testname als Zeile zum Verlauf. */
export function TestLink({ slug, name }: { slug: string; name: string }) {
  return (
    <Link to={`/verlauf/test/${slug}`} className="relative z-[1] -mb-1.5 flex min-h-11 items-center justify-between gap-3 text-[14px] font-medium text-accent-text print:min-h-0">
      <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">{name}</span>
      <ChevronRight size={16} aria-hidden className="shrink-0 text-ink-muted print:hidden" />
    </Link>
  )
}

/**
 * Aufklappbare Fläche für Vertiefung. Ein echtes `details`: der Inhalt steht
 * auch zugeklappt im Dokument, für die Suche der Seite und Vorlesegeräte.
 */
export function Fold({ title, sub, defaultOpen = false, testId, children }: { title: string; sub?: ReactNode; defaultOpen?: boolean; testId?: string; children: ReactNode }) {
  return (
    <details className="panel group min-w-0" open={defaultOpen} data-testid={testId}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 hyphens-auto [overflow-wrap:anywhere]">
          <span className="block text-[16px] leading-snug font-semibold tracking-[-0.01em] text-ink">{title}</span>
          {sub && <span className="mt-0.5 block text-[13px] leading-snug text-ink-secondary">{sub}</span>}
        </span>
        <ChevronDown size={18} aria-hidden className="shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      {children}
    </details>
  )
}
