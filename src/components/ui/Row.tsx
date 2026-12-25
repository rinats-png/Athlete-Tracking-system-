import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ChevronDown, ChevronRight } from 'lucide-react'
import { MotivImage } from '@/components/ui/CoverImage'
import type { Motiv } from '@/data/motive'
import { cn } from '@/lib/utils'
import { isTestImageUrl, NEUTRAL_IMAGE, pictureProps } from '@/data/exerciseImages'

/**
 * Bausteine des ruhigen Designs (docs/design-ruhig.md): Listen sind Zeilen
 * mit EINEM Wert rechts; was mehr erklärt, klappt auf.
 */

const rowClass = 'flex min-h-16 w-full items-center gap-[11px] py-[11px] text-left lg:min-h-[82px]'

/** Kleines Bild oder Symbol links in einer Zeile. */
export function RowThumb({ image, motiv, children }: { image?: string | null; motiv?: Motiv; children?: ReactNode }) {
  // 51 × 52 px wie im Kit; Testbilder in Grün gestimmt wie die Hauptkarten, Freisteller bleiben, wie sie sind.
  const size = 'h-[52px] w-[51px] shrink-0 rounded-[var(--radius-thumb)] lg:h-14 lg:w-[70px]'
  if (motiv && motiv.art !== 'platzhalter') return <MotivImage motiv={motiv} decorative className={cn('bg-surface-sunken object-cover', size)} />
  if (image && isTestImageUrl(image)) return <span className={cn('k-testbild-grund', size)}><img {...pictureProps(image, 66)} alt="" loading="lazy" decoding="async" className="k-testbild size-full object-cover" /></span>
  if (image && image !== NEUTRAL_IMAGE) return <img {...pictureProps(image, 66)} alt="" loading="lazy" decoding="async" className={cn('bg-surface-sunken object-cover', size)} />
  return <IconTile>{children ?? <Activity aria-hidden />}</IconTile>
}

/** Symbolkachel 42 × 42 px: leise grüne Fläche, grünes Zeichen; auch für Kürzel. */
export function IconTile({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('grid size-[42px] shrink-0 place-items-center rounded-[var(--radius-thumb)] bg-accent-quiet text-[14px] font-bold text-accent-text [&_svg]:size-5', className)}>{children}</span>
}

function RowBody({ title, sub, value, lead, chevron }: { title: ReactNode; sub?: ReactNode; value?: ReactNode; lead?: ReactNode; chevron: ReactNode }) {
  return (
    <>
      {lead}
      <span className="min-w-0 flex-1">
        {/* Kein truncate (R6): Testnamen sind die Aussage der Zeile und brechen um, statt bei 390 px mit «…» zu enden. */}
        <span className="k-h3 block text-ink hyphens-auto [hyphenate-limit-chars:8_4_4] [overflow-wrap:anywhere]">{title}</span>
        {sub && <span className="k-small mt-[3px] block">{sub}</span>}
      </span>
      {value != null && <span className="max-w-[45%] shrink-0 text-right text-[14px] font-[690] text-ink tabular-nums lg:max-w-[180px]">{value}</span>}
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
  const chevron = to || onClick ? <ChevronRight size={17} aria-hidden className="shrink-0 text-ink-muted" /> : null
  const body = <RowBody title={title} sub={sub} value={value} lead={lead} chevron={chevron} />
  if (to) return <Link to={to} data-testid={testId} className={cn(rowClass, className)}>{body}</Link>
  if (onClick) return <button type="button" onClick={onClick} data-testid={testId} className={cn(rowClass, className)}>{body}</button>
  return <div data-testid={testId} className={cn(rowClass, className)}>{body}</div>
}

/**
 * Zeilen in einer Karte, getrennt durch feine Linien (Kit «sheet»). Auch
 * Ergebnis- und Bildlisten liegen in der Karte. `inset`: innerhalb einer
 * anderen Karte ohne eigene Fläche — nie eine Karte in einer Karte.
 * `flat` ist abgelöst und wirkt wie der Standard.
 */
export function RowGroup({ title, children, className, testId, action, inset = false }: { flat?: boolean; inset?: boolean; title?: string; children: ReactNode; className?: string; testId?: string; action?: ReactNode }) {
  return (
    <section className={cn('min-w-0', className)} data-testid={testId}>
      {(title || action) && (
        <div className={'mb-[11px] flex flex-wrap items-baseline justify-between gap-x-3 px-px'}>
          {title && <h2 className="section-title">{title}</h2>}
          {action}
        </div>
      )}
      <div className={cn('divide-y divide-line', !inset && 'panel px-[15px] py-[3px] lg:px-5 lg:py-1.5')}>{children}</div>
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
        <RowBody title={title} sub={sub} value={value} lead={lead} chevron={<ChevronDown size={17} aria-hidden className={cn('shrink-0 text-ink-muted transition-transform', open && 'rotate-180')} />} />
      </button>
      {open && (
        <div id={id} className="pb-4">
          {children}
        </div>
      )}
    </div>
  )
}

/**
 * Ergebniszeile, höchstens zwei Textzeilen hoch: Bild oder Zeichen, Testname,
 * darunter Datum, Änderung oder Unsicherheit, rechts der Wert mit Einheit.
 * Ohne Pfeil, wie im Entwurf; die ganze Zeile ist der Link.
 */
export function ResultRow({ to, name, detail, value, unit, image, motiv, icon, testId, className }: {
  to?: string
  name: ReactNode
  /** Kurz: «14. Juni 2026» oder «+1,5 kg · Schwankung offen». */
  detail?: ReactNode
  value: ReactNode
  unit?: ReactNode
  image?: string | null
  /** `motivFuer({ bewegung, ansicht: 'zeile' })`; beim Platzhalter gilt `image` oder `icon`. */
  motiv?: Motiv
  icon?: ReactNode
  testId?: string
  className?: string
}) {
  const body = <RowBody title={name} sub={detail} lead={<RowThumb image={image} motiv={motiv}>{icon}</RowThumb>} value={<>{value}{unit && <> {unit}</>}</>} chevron={null} />
  return to
    ? <Link to={to} data-testid={testId} className={cn(rowClass, className)}>{body}</Link>
    : <div data-testid={testId} className={cn(rowClass, className)}>{body}</div>
}

/** Kennzahl-Kachel (Kit «stat»): kleine Beschriftung, darunter der Wert auf leiser Fläche. */
export function Stat({ value, unit, label, note, testId, to }: { value: ReactNode; unit?: ReactNode; label: string; note?: ReactNode; testId?: string; to?: string }) {
  const inner = (
    <>
      <span className="k-small block hyphens-auto [overflow-wrap:anywhere]">{label}</span>
      <span data-size="sm" className="k-wert mt-2.5 block text-ink">{value}{unit && <span className="k-wert__unit"> {unit}</span>}</span>
      {note && <span className="k-small mt-[3px] block">{note}</span>}
    </>
  )
  const cls = 'k-quiet block min-w-0 p-[17px] lg:p-[23px]'
  return to ? <Link to={to} className={cls} data-testid={testId}>{inner}</Link> : <div className={cls} data-testid={testId}>{inner}</div>
}
