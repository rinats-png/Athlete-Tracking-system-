import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Breite Tabellen: fokussierbar und benannt, damit sie sich auch per Tastatur verschieben lassen.
 * Ein Randschatten (`.scroll-hint`) steht nur auf der Seite, auf der es noch weitergeht.
 */
export function ScrollRegion({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = ref.current!
    const mark = () => {
      box.toggleAttribute('data-more-left', box.scrollLeft > 1)
      box.toggleAttribute('data-more-right', box.scrollLeft + box.clientWidth < box.scrollWidth - 1)
    }
    mark()
    box.addEventListener('scroll', mark, { passive: true })
    const sizes = new ResizeObserver(mark)
    sizes.observe(box)
    if (box.firstElementChild) sizes.observe(box.firstElementChild)
    return () => {
      box.removeEventListener('scroll', mark)
      sizes.disconnect()
    }
  }, [])
  return (
    <div ref={ref} role="group" aria-label={label} tabIndex={0} className={cn('scroll-hint overflow-x-auto px-1.5 focus-visible:outline-offset-[-2px] print:overflow-visible', className)}>
      {children}
    </div>
  )
}
