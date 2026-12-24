import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { PhotoCard } from '@/components/ui/PhotoCard'
import { testThumbImage } from '@/data/testImages'
import { cn } from '@/lib/utils'

/** Bildkachel: Motiv, Titel unten, Pfeil oben rechts. Mit `to` ein Weg, sonst eine Umschalttaste (`onClick`, `pressed`). */
export function PhotoTile({ to, onClick, pressed, image, title, sub, chip, testId, className }: { to?: string; onClick?: () => void; pressed?: boolean; image: string; title: ReactNode; sub?: string; chip?: string; testId?: string; className?: string }) {
  const card = (
    <PhotoCard image={testThumbImage(image)} className={cn('h-full justify-end p-3.5', className)}>
      {chip && <span className="hero-chip absolute top-4 left-4">{chip}</span>}
      {to && <span aria-hidden className="absolute top-3 right-3 grid size-9 place-items-center rounded-pill bg-[color-mix(in_oklab,var(--k-image-ink)_20%,transparent)]"><ArrowUpRight size={18} /></span>}
      <span className="block text-[18px] min-[440px]:text-[20px] leading-tight font-bold tracking-[-0.02em] hyphens-auto [overflow-wrap:anywhere]">{title}</span>
      {sub && <span className="mt-0.5 block text-[13px] leading-snug opacity-85">{sub}</span>}
    </PhotoCard>
  )
  const cls = 'block w-full min-w-0 rounded-[var(--radius-card)] text-left'
  if (to) return <Link to={to} data-testid={testId} className={cls}>{card}</Link>
  return <button type="button" onClick={onClick} aria-pressed={pressed} data-testid={testId} className={cn(cls, pressed && 'outline-2 outline-offset-2 outline-[var(--focus)]')}>{card}</button>
}
