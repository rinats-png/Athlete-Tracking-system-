import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ChevronDown, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isTestImageUrl, NEUTRAL_IMAGE, pictureProps } from '@/data/exerciseImages'

/**
 * Bausteine des ruhigen Designs (docs/design-ruhig.md): Listen sind Zeilen
 * mit EINEM Wert rechts; was mehr erklärt, klappt auf.
 */

const rowClass = 'flex min-h-14 w-full items-center gap-3 py-3 text-left'

/** Kleines Bild oder Symbol links in einer Zeile. */
export function RowThumb({ image, children }: { image?: string | null; children?: ReactNode }) {
  // Testbilder in Grün gestimmt wie die Hauptkarten; Freisteller bleiben, wie sie sind.
  if (image && isTestImageUrl(image)) return <span className="k-testbild-grund h-[46px] w-[57px] shrink-0 rounded-[14px] min-[360px]:h-[53px] min-[360px]:w-[66px]"><img {...pictureProps(image, 66)} alt="" loading="lazy" decoding="async" className="k-testbild size-full object-cover" /></span>
  if (image && image !== NEUTRAL_IMAGE) return <img {...pictureProps(image, 66)} alt="" loading="lazy" decoding="async" className="h-[46px] w-[57px] shrink-0 rounded-[14px] bg-surface-sunken object-cover min-[360px]:h-[53px] min-[360px]:w-[66px]" />
  return <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-quiet text-accent-text [&_svg]:size-5">{children ?? <Activity aria-hidden />}</span>
}

function RowBody({ title, sub, value, lead, chevron }: { title: ReactNode; sub?: ReactNode; value?: ReactNode; lead?: ReactNode; chevron: ReactNode }) {
  return (
    <>
      {lead}
      <span className="min-w-0 flex-1">
        {/* Kein truncate (R6): Testnamen sind die Aussage der Zeile und brechen um, statt bei 390 px mit «…» zu enden. */}
        <span className="block text-[16px] leading-snug font-semibold tracking-[-0.01em] text-ink hyphens-auto [hyphenate-limit-chars:16] [overflow-wrap:anywhere]">{title}</span>
        {sub && <span className="mt-0.5 block text-[13px] leading-snug text-ink-secondary">{sub}</span>}
      </span>
      {value != null && <span className="shrink-0 text-right text-[14px] text-ink-secondary">{value}</span>}
      {chevron}
    </>
  )
}

/** Eine Zeile, die irgendwohin führt (Link) oder etwas tut (Knopf). */
export function Row({ to, onClick, title, sub, value, lead, testId, className }: {
  to?: string
  onClick?: () => void
  title: ReactNode
  sub?: ReactNode
  value?: ReactNode
  lead?: ReactNode
  testId?: string
  className?: string
}) {
  const chevron = to || onClick ? <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-muted" /> : null
  const body = <RowBody title={title} sub={sub} value={value} lead={lead} chevron={chevron} />
  if (to) return <Link to={to} data-testid={testId} className={cn(rowClass, className)}>{body}</Link>
  if (onClick) return <button type="button" onClick={onClick} data-testid={testId} className={cn(rowClass, className)}>{body}</button>
  return <div data-testid={testId} className={cn(rowClass, className)}>{body}</div>
}

/**
 * Zeilen, getrennt durch feine Linien. Standard: in einer Karte (Einstellungen,
 * Kennwerte). `flat`: ohne Karte direkt auf dem Grund — die Bildlisten der
 * Vorschau 17B (Einzeltests, letzte Ergebnisse).
 */
export function RowGroup({ title, children, className, testId, action, flat = false }: { flat?: boolean; title?: string; children: ReactNode; className?: string; testId?: string; action?: ReactNode }) {
  return (
    <section className={cn('min-w-0', className)} data-testid={testId}>
      {(title || action) && (
        <div className={cn('mb-2 flex items-baseline justify-between gap-3', !flat && 'mt-1')}>
          {title && <h2 className="section-title">{title}</h2>}
          {action}
        </div>
      )}
      <div className={cn('divide-y divide-line', flat ? 'border-b border-line' : 'panel px-4')}>{children}</div>
    </section>
  )
}

/** Aufklappfeld: Titel (und Wert) sichtbar, Inhalt erst nach Antippen. */
export function Disclosure({ title, sub, value, lead, children, defaultOpen = false, testId }: {
  title: ReactNode
  sub?: ReactNode
  value?: ReactNode
  lead?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  testId?: string
}) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <div data-testid={testId}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className={rowClass} data-testid={testId ? `${testId}-toggle` : undefined}>
        <RowBody title={title} sub={sub} value={value} lead={lead} chevron={<ChevronDown size={18} aria-hidden className={cn('shrink-0 text-ink-muted transition-transform', open && 'rotate-180')} />} />
      </button>
      {open && (
        <div id={id} className="pb-4">
          {children}
        </div>
      )}
    </div>
  )
}

/** Kennzahl-Kachel des ruhigen Designs: große Zahl, kleines Wort. */
export function Stat({ value, label, testId, to }: { value: ReactNode; label: string; testId?: string; to?: string }) {
  const inner = (
    <>
      <span className="block font-display text-[26px] leading-none font-semibold tabular-nums text-ink">{value}</span>
      <span className="mt-1 block truncate text-[12px] text-ink-secondary">{label}</span>
    </>
  )
  const cls = 'panel block min-w-0 px-3.5 py-3'
  return to ? <Link to={to} className={cls} data-testid={testId}>{inner}</Link> : <div className={cls} data-testid={testId}>{inner}</div>
}
