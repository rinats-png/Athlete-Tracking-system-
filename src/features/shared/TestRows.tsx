import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Activity, ChevronDown, Dumbbell, Gauge, HeartPulse, Timer as TimerIcon, Zap } from 'lucide-react'
import { RowGroup, RowThumb } from '@/components/ui/Row'
import { NEUTRAL_IMAGE } from '@/data/exerciseImages'
import { testThumbImage } from '@/data/testImages'
import { cn } from '@/lib/utils'
import type { TestCategory } from '@/types/domain'

const ICONS: Record<TestCategory, typeof Activity> = {
  endurance: HeartPulse,
  max_strength: Dumbbell,
  strength_endurance: Dumbbell,
  power: Zap,
  speed: Gauge,
  agility: Activity,
  conditioning: TimerIcon,
}

/** Listenbild eines Tests; ohne eigenes Motiv ein Symbol der Fähigkeit statt eines Platzhalterbilds. */
export function TestThumb({ slug, category }: { slug: string; category: TestCategory }) {
  const image = testThumbImage(slug)
  if (image !== NEUTRAL_IMAGE) return <RowThumb image={image} />
  const Icon = ICONS[category] ?? Activity
  return (
    <span className="flex w-[57px] shrink-0 justify-center min-[360px]:w-[66px]">
      <RowThumb><Icon aria-hidden /></RowThumb>
    </span>
  )
}

/**
 * Flache Bildliste, die lange Reihen kürzt: die ersten `limit` Zeilen stehen
 * da, der Rest hinter «… weitere anzeigen».
 */
export function MoreList<T>({ items, limit, render, title, action, testId, className, grid = false }: {
  /** Karten mit eigener Linie, ab Tablet zweispaltig. */
  grid?: boolean
  items: T[]
  limit: number
  render: (item: T) => ReactNode
  title?: string
  action?: ReactNode
  testId?: string
  className?: string
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  // Eine einzelne Zeile hinter einer Taste zu verstecken lohnt nicht.
  const cut = items.length > limit + 1
  const shown = cut && !open ? items.slice(0, limit) : items
  return (
    <div className={className}>
      {grid ? (
        <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">{shown.map(render)}</div>
      ) : (
        <RowGroup flat title={title} action={action} testId={testId}>
          {shown.map(render)}
        </RowGroup>
      )}
      {cut && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-11 w-full items-center justify-center gap-1.5 text-[14px] font-semibold text-accent-text"
        >
          {open ? t('tests.showLess') : t('tests.showMore', { count: items.length - limit })}
          <ChevronDown size={17} aria-hidden className={cn('transition-transform', open && 'rotate-180')} />
        </button>
      )}
    </div>
  )
}
