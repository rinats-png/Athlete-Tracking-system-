import { cn } from '@/lib/utils'

/**
 * Kennzahl-Kachel. Der Messwert ist der Star: gross, die
 * Einheit erkennbar kleiner daneben. Kein Diagramm — nach der Formheuristik
 * ist eine einzelne Zahl hier die richtige Darstellung.
 */
export function StatTile({
  label,
  value,
  unit,
  meta,
  emphasis = false,
  className,
}: {
  label: string
  value: string
  unit?: string
  meta?: React.ReactNode
  emphasis?: boolean
  className?: string
}) {
  return (
    <div className={cn('flex flex-col justify-between gap-2 px-[17px] py-3', className)}>
      <span className="k-small">{label}</span>
      <div className="flex flex-wrap items-baseline gap-x-1.5">
        <span
          data-size={emphasis ? undefined : 'sm'}
          className={cn(
            'k-wert text-ink',
          )}
        >
          {value}
        </span>
        {unit && <span className="text-[13px] text-ink-muted">{unit}</span>}
      </div>
      {meta && <div className="k-small">{meta}</div>}
    </div>
  )
}
