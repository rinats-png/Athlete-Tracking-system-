import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Breite Tabellen: fokussierbar und benannt, damit sie sich auch per Tastatur verschieben lassen. */
export function ScrollRegion({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} tabIndex={0} className={cn('scroll-hint overflow-x-auto px-1.5 focus-visible:outline-offset-[-2px] print:overflow-visible', className)}>
      {children}
    </div>
  )
}
