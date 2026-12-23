import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { sportArt } from '@/data/sportArt'
import { cn } from '@/lib/utils'

/**
 * Helle Hauptkarte mit dem Motiv der eigenen Sportart (Auftrag 13): Schrift
 * links auf ruhigem Grund, der Mensch rechts, genau eine Taste. Ohne Motiv
 * trägt die Fläche allein. Das Bild ist Schmuck, jede Aussage steht im Text.
 */
export function SportHero({ disciplineId, categoryId, chip, title, titleAs: Title = 'h2', sub, to, go, second, children, className, testId, goTestId }: {
  disciplineId: string | null
  categoryId: string | null
  chip: ReactNode
  title: ReactNode
  /** `p`, wenn die Karte vor der H1 der Seite steht. */
  titleAs?: 'h2' | 'p'
  sub?: ReactNode
  to: string
  /** Sichtbare Beschriftung der Taste. */
  go: string
  /** Zweite Möglichkeit als Textlink. */
  second?: { to: string; label: string }
  children?: ReactNode
  className?: string
  testId?: string
  goTestId?: string
}) {
  const art = sportArt(disciplineId, categoryId)
  return (
    <div data-testid={testId} className={cn('sport-hero', className)}>
      {art && (
        <>
          <img src={art.light} alt="" decoding="async" className="sport-hero__img only-light" />
          <img src={art.dark} alt="" decoding="async" loading="lazy" className="sport-hero__img only-dark" />
        </>
      )}
      <div className="max-w-[17rem] sm:max-w-[26rem]">
        <p className="eyebrow">{chip}</p>
        <Title className="mt-2 text-[clamp(26px,7.8vw,34px)] leading-[1.08] font-bold tracking-[-0.03em] text-balance [overflow-wrap:anywhere] lg:text-[40px]">{title}</Title>
        {sub && <p className="mt-2 max-w-[15rem] text-[15px] leading-snug text-ink-secondary sm:max-w-none">{sub}</p>}
        {children}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <Link to={to} data-testid={goTestId} className="k-action inline-flex min-h-[52px] max-w-full items-center gap-2.5 rounded-pill px-6 py-2 text-[16px] leading-tight font-semibold">
          {go}
          <ArrowRight size={18} aria-hidden className="shrink-0" />
        </Link>
        {second && <Link to={second.to} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-accent-text underline-offset-4 hover:underline">{second.label}</Link>}
      </div>
    </div>
  )
}
