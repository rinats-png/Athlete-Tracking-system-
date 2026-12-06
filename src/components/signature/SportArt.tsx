import { sportArt } from '@/data/sportArt'
import { cn } from '@/lib/utils'

export function SportArt({
  disciplineId,
  categoryId,
  className,
  imgClassName,
  position = '65% 50%',
}: {
  disciplineId: string | null
  categoryId: string | null
  className?: string
  imgClassName?: string
  position?: string
}) {
  const src = sportArt(disciplineId, categoryId)
  if (!src) return null
  return (
    <span aria-hidden className={cn('relative block overflow-hidden', className)}>
      <img src={src} alt="" loading="lazy" decoding="async" className={cn('absolute inset-0 size-full object-cover', imgClassName)} style={{ objectPosition: position }} />
    </span>
  )
}
