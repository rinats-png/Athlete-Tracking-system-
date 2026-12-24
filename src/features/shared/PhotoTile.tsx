import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { PhotoCard } from '@/components/ui/PhotoCard'
import { testThumbImage } from '@/data/testImages'
import { cn } from '@/lib/utils'

/** Bildkachel, die irgendwohin führt: Motiv, Titel unten, Pfeil oben rechts. */
export function PhotoTile({ to, image, title, sub, chip, testId, className }: { to: string; image: string; title: string; sub?: string; chip?: string; testId?: string; className?: string }) {
  return (
    <Link to={to} data-testid={testId} className="block min-w-0 rounded-[var(--radius-card)]">
      <PhotoCard image={testThumbImage(image)} className={cn('h-full justify-end p-3.5', className)}>
        {chip && <span className="hero-chip absolute top-4 left-4">{chip}</span>}
        <span aria-hidden className="absolute top-3 right-3 grid size-9 place-items-center rounded-pill bg-[color-mix(in_oklab,var(--k-image-ink)_20%,transparent)]"><ArrowUpRight size={18} /></span>
        <span className="block text-[18px] min-[440px]:text-[20px] leading-tight font-bold tracking-[-0.02em] hyphens-auto [overflow-wrap:anywhere]">{title}</span>
        {sub && <span className="mt-0.5 block text-[13px] leading-snug opacity-85">{sub}</span>}
      </PhotoCard>
    </Link>
  )
}
