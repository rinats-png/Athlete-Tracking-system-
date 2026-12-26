import { useState } from 'react'
import { Link } from 'react-router-dom'
import { NEUTRAL_IMAGE, pictureProps } from '@/data/exerciseImages'
import { useTranslation } from 'react-i18next'
import { Umbruch } from '@/components/ui/Umbruch'
import { Info } from 'lucide-react'
import { Sheet, SheetText } from '@/components/ui/Sheet'
import { cn } from '@/lib/utils'

/**
 * Kopf eines Bereichs: Kennung, Titel, optional Aktionen.
 *
 * Ruhiges Design (docs/design-ruhig.md, Entscheidung 27.10.): das Titelfoto
 * steht nicht mehr als große Fotokarte, sondern klein in der Zeile neben dem
 * Titel. Die Einleitung liegt hinter dem ⓘ in einem Blatt von unten; sichtbar
 * bleibt nur, was man zum Bedienen braucht.
 */
export function ScreenHeader({
  eyebrow,
  title,
  sub,
  intro,
  introLink,
  action,
  art,
  image,
  className,
}: {
  eyebrow: string
  title: string
  /** Kurze Angabe unter dem Titel, etwa das Messgerät. */
  sub?: string
  intro?: string
  /** Weg weiter, unter der Einleitung im selben Blatt. */
  introLink?: { to: string; label: string }
  action?: React.ReactNode
  /** Ein Bild links vom Text — die Sportart als Motiv. */
  art?: React.ReactNode
  /** Titelfoto: klein in der Zeile neben dem Titel. */
  image?: string | null
  className?: string
}) {
  // Ohne eigenes Motiv kein Platzhalter neben dem Titel (Vorschau 17B: Kennung und Titel allein).
  if (image === NEUTRAL_IMAGE) image = null
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <header className={cn('mb-[19px] flex flex-wrap items-center justify-between gap-3', className)} data-testid={image ? 'screen-hero' : undefined}>
      {art}
      {image && <img {...pictureProps(image, 56)} alt="" decoding="async" className="size-[56px] shrink-0 rounded-[var(--radius-md)] bg-surface-sunken object-cover shadow-[var(--elev-1)]" data-testid="screen-thumb" />}
      <div className="min-w-0 flex-[1_1_8rem]">
        {/* Das ⓘ steht neben der Kennung: der Titel bekommt die ganze Breite. */}
        <div className="flex items-center gap-1">
          <span className="eyebrow min-w-0">{eyebrow}</span>
          {intro && (
            <button
              type="button"
              aria-expanded={open}
              aria-haspopup="dialog"
              aria-label={t('look.info')}
              onClick={() => setOpen(true)}
              data-testid="header-info"
              className={cn('relative z-[1] -my-[13px] inline-flex size-[44px] shrink-0 items-center justify-center rounded-pill', open ? 'text-accent-text' : 'text-ink-muted')}
            >
              <Info size={16} aria-hidden />
            </button>
          )}
        </div>
        <h1 className="k-h1 mt-[7px] min-w-0 hyphens-auto [overflow-wrap:anywhere]"><Umbruch text={title} /></h1>
        {sub && <p className="k-text mt-[7px]">{sub}</p>}
      </div>
      {action && <div className="flex w-full shrink-0 flex-wrap gap-2 sm:w-auto">{action}</div>}
      {intro && (
        <Sheet open={open} onClose={() => setOpen(false)} title={title} testId="info-sheet">
          <SheetText>
            <p>{intro}</p>
            {introLink && <Link to={introLink.to} onClick={() => setOpen(false)} className="mt-2 inline-flex min-h-11 items-center font-semibold text-accent-text" data-testid="header-info-link">{introLink.label}</Link>}
          </SheetText>
        </Sheet>
      )}
    </header>
  )
}
