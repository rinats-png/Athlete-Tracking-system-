import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Sheet, SheetText } from './Sheet'

/**
 * Grundfläche des Systems.
 *
 * Drei Zustände, und jeder sagt etwas über den Inhalt:
 *
 *   (nichts)  Ebene 1 — die Fläche trägt Kontext und liegt ruhig.
 *   float     Ebene 2 — die Fläche trägt einen Messwert und hebt sich ab.
 *   lift      sie reagiert auf Berührung, weil sie anklickbar IST.
 *
 * `lift` ohne eine tatsächliche Aktion wäre eine Lüge über die
 * Bedienbarkeit: eine Fläche, die sich hebt und nichts tut, wird angetippt.
 */
export function Panel({
  className,
  ticked = false,
  float = false,
  lift = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  ticked?: boolean
  float?: boolean
  lift?: boolean
}) {
  // min-w-0: eine Fläche ist fast immer Kind eines Rasters. Ohne die Angabe
  // bestimmt ihr breitester Inhalt die Spaltenbreite, und ein einziger langer
  // Satz schiebt die ganze Seite seitlich aus dem Bildschirm.
  return (
    <div
      className={cn(
        'panel min-w-0',
        ticked && 'panel-ticked',
        float && 'float',
        lift && 'float-lift',
        className,
      )}
      {...props}
    />
  )
}

export function PanelHeader({
  title,
  subtitle,
  note,
  action,
  className,
}: {
  title: string
  /** Kurze Angabe, die man zum Lesen der Fläche braucht (Anzahl, Datum, Einheit). */
  subtitle?: string
  /** Erklärung eine Ebene tiefer: ein ⓘ neben dem Titel klappt sie auf. */
  note?: string
  action?: React.ReactNode
  className?: string
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  // Ruhiges Design: der Titel ist ein Satz, keine Versal-Kennung; keine
  // Trennlinie unter dem Kopf — Abstand trennt. Die Erklärung liegt im Blatt.
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 pb-2', action ? 'pt-1.5' : 'pt-4', className)}>
      {/* Mindestbreite: reicht der Platz neben dem Knopf nicht, rückt der Knopf darunter, statt dass der Titel mitten im Wort zerfällt. */}
      <div className={cn('min-w-0', action && 'flex-[1_1_9.5rem]')}>
        {/* Mit Knopf: Titel und Knopf (44 px) teilen sich eine Mittellinie. */}
        <div className={cn('flex items-center gap-1', action && 'min-h-11')}>
          <h2 className="min-w-0 text-[17px] leading-snug font-bold tracking-[-0.015em] text-ink hyphens-auto [overflow-wrap:anywhere]">{title}</h2>
          {note && (
            <button
              type="button"
              aria-expanded={open}
              aria-haspopup="dialog"
              aria-label={t('look.info')}
              onClick={() => setOpen(true)}
              data-testid="panel-info"
              className={cn('-my-3 inline-flex size-11 shrink-0 items-center justify-center rounded-pill', open ? 'text-accent-text' : 'text-ink-muted')}
            >
              <Info size={15} aria-hidden />
            </button>
          )}
        </div>
        {subtitle && (
          // Kein `truncate`: der Untertitel erklärt, was die Fläche zeigt.
          <p className={cn('text-[13px] leading-snug text-ink-secondary', action ? '-mt-2' : 'mt-0.5')}>{subtitle}</p>
        )}
        {note && (
          <Sheet open={open} onClose={() => setOpen(false)} title={title} testId="info-sheet">
            <SheetText>
              <p>{note}</p>
            </SheetText>
          </Sheet>
        )}
      </div>
      {action && <div className="flex min-h-11 max-w-full shrink-0 items-center">{action}</div>}
    </div>
  )
}
