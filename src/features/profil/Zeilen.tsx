import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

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
    <Link to={`/verlauf/test/${slug}`} className="-mb-1.5 flex min-h-11 items-center justify-between gap-3 text-[14px] font-medium text-accent-text print:min-h-0">
      <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">{name}</span>
      <ChevronRight size={16} aria-hidden className="shrink-0 text-ink-muted print:hidden" />
    </Link>
  )
}
