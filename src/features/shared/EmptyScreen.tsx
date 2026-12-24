import { Link } from 'react-router-dom'
import { ArrowRight, CalendarPlus } from 'lucide-react'
import type { ReactNode } from 'react'
import { ScreenHeader } from '@/features/shared/ScreenHeader'

/**
 * Leere Ansicht im Stil der Vorlage: Seitenkopf, eine ruhige Karte, die sagt,
 * was gilt, und genau eine Haupttaste in Daumennähe. Der grosse Ring von
 * `EmptyState` bleibt für Flächen ohne eigenen Seitenkopf.
 */
export function EmptyScreen({ eyebrow, title, body, to, go, icon, top, children }: {
  eyebrow: string
  title: string
  body: string
  to: string
  go: string
  icon?: ReactNode
  /** Über der Karte, z. B. der leere Monat. */
  top?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="mx-auto w-full max-w-[720px]">
      <ScreenHeader eyebrow={eyebrow} title={title} />
      {top}
      <div className="panel flex items-start gap-3 p-4">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-quiet text-accent-text [&_svg]:size-5">{icon ?? <CalendarPlus />}</span>
        <p className="min-w-0 self-center text-[15px] leading-snug text-ink-secondary">{body}</p>
      </div>
      <Link to={to} className="k-action mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-pill px-6 py-2 text-center text-[15px] font-semibold">
        {go}
        <ArrowRight size={18} aria-hidden className="shrink-0" />
      </Link>
      {children}
    </div>
  )
}
