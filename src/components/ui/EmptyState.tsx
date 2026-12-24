import type { ReactNode } from 'react'
import { CloudOff, ScanLine } from 'lucide-react'
import { IconTile } from '@/components/ui/Row'
import { cn } from '@/lib/utils'

/**
 * Leerzustand (Kit «info»): Karte mit Zeichen, Titel und einem Satz, darunter
 * die Taste. Er sagt, was zu tun ist, statt eine Null zu zeichnen.
 *
 * `heading="h2"`, wenn die Seite schon eine eigene Hauptüberschrift trägt
 * (ScreenHeader, Kioskkopf): je Seite genau eine H1 (R7, Bildschirmleser).
 */
export function EmptyState({
  title,
  body,
  icon,
  action,
  secondary,
  className,
  heading: Heading = 'h1',
}: {
  title: string
  body: string
  /** Zeichen passend zum Bereich; ohne Angabe das Messzeichen. */
  icon?: ReactNode
  action?: ReactNode
  secondary?: ReactNode
  className?: string
  heading?: 'h1' | 'h2'
}) {
  return (
    <div className={cn('panel min-w-0 p-[17px] lg:p-[23px]', className)}>
      <IconTile>{icon ?? <ScanLine aria-hidden />}</IconTile>
      <Heading className="k-h2 mt-3 mb-1.5 text-ink hyphens-auto [hyphenate-limit-chars:12] [overflow-wrap:anywhere]">{title}</Heading>
      <p className="k-text max-w-[60ch]">{body}</p>
      {action && <div className="mt-[13px] flex flex-wrap gap-2.5">{action}</div>}
      {secondary && <div className="mt-2 flex flex-wrap gap-2.5">{secondary}</div>}
    </div>
  )
}

/**
 * Ladezustand: ruhige Platzhalter in der Form des Inhalts, damit nichts
 * springt. `label` hören Vorlesehilfen («Wird geladen»).
 */
export function LoadingState({ label, shape = 'rows', count = 3, className }: { label: string; shape?: 'rows' | 'hero' | 'metric'; count?: number; className?: string }) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      <div aria-hidden>
        {shape === 'hero' && <div className="k-warten h-[214px] !rounded-[var(--radius-card)] lg:h-[350px]" />}
        {shape === 'metric' && <div className="k-warten h-[242px] !rounded-[var(--radius-card)]" />}
        {shape === 'rows' && (
          <div className="panel divide-y divide-line px-[15px] py-[3px]">
            {Array.from({ length: count }, (_, i) => (
              <div key={i} className="flex min-h-[74px] items-center gap-[11px] py-[11px]">
                <span className="k-warten h-[52px] w-[51px] shrink-0" />
                <span className="flex-1"><span className="k-warten block h-3.5 w-1/2" /><span className="k-warten mt-2 block h-3 w-1/3" /></span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** Fehlerzustand: was nicht ging, was erhalten blieb, und ein Weg weiter. Zeichen und Text, nie Farbe allein. */
export function ErrorState({ title, body, icon, action, className, testId }: { title: string; body: string; icon?: ReactNode; action?: ReactNode; className?: string; testId?: string }) {
  return (
    <div role="alert" data-testid={testId} className={cn('panel min-w-0 p-[17px] lg:p-[23px]', className)}>
      <IconTile className="bg-[var(--k-tone-stop)] text-[color:var(--k-tone-stop-ink)]">{icon ?? <CloudOff aria-hidden />}</IconTile>
      <h2 className="k-h2 mt-3 mb-1.5 text-ink">{title}</h2>
      <p className="k-text max-w-[60ch]">{body}</p>
      {action && <div className="mt-[13px] flex flex-wrap gap-2.5">{action}</div>}
    </div>
  )
}
