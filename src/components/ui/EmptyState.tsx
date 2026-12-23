import { cn } from '@/lib/utils'

/**
 * Leerzustand.
 *
 * Bewusst als eigene Komponente: ein Diagnostikwerkzeug ist am Anfang immer
 * leer, und ein leeres Radar wäre kein Fehler, sondern nur unverständlich.
 * Der Leerzustand sagt deshalb, was zu tun ist, statt eine Null zu zeichnen.
 *
 * `heading="h2"`, wenn die Seite schon eine eigene Hauptüberschrift trägt
 * (ScreenHeader, Kioskkopf): je Seite genau eine H1 (R7, Bildschirmleser).
 */
export function EmptyState({
  title,
  body,
  action,
  secondary,
  className,
  heading: Heading = 'h1',
}: {
  title: string
  body: string
  action?: React.ReactNode
  secondary?: React.ReactNode
  className?: string
  heading?: 'h1' | 'h2'
}) {
  return (
    <div
      className={cn(
        'panel float rise mx-auto max-w-lg px-6 py-9 text-center sm:py-12',
        className,
      )}
    >
      {/*
       * Ein Ring statt eines Symbols: der Leerzustand ist der Anfang des
       * Profils, und der Orb ist die Form, in der das Profil später steht.
       * Damit ist die leere Seite schon Teil desselben Systems und nicht
       * eine Fehlerseite mit einem Achtungszeichen.
       */}
      <span
        aria-hidden
        className="mx-auto mb-4 flex size-12 items-center justify-center rounded-pill border border-accent/25"
      >
        <span className="size-2.5 rounded-pill bg-accent" />
      </span>
      <Heading className="font-display text-[24px] leading-tight font-bold tracking-[-0.02em] sm:text-[28px]">{title}</Heading>
      <p className="mx-auto mt-3 max-w-[38ch] text-[14px] leading-snug text-ink-secondary">
        {body}
      </p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
      {secondary && <div className="mt-3 flex justify-center">{secondary}</div>}
    </div>
  )
}
