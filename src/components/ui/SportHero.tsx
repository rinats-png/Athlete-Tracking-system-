import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { heroArt } from '@/data/sportArt'
import { cn } from '@/lib/utils'

/**
 * Dunkle Bildkarte mit dem Motiv der eigenen Sportart (Designreferenz): das
 * Motiv füllt die Karte, Kennung oben, Schrift und genau eine Taste unten auf
 * tiefem Tannengrün; in beiden Themen gleich. Ohne Motiv trägt die Fläche allein. Das Bild ist Schmuck, jede Aussage steht im Text.
 */
export function SportHero({ disciplineId, categoryId, chip, title, titleAs: Title = 'h2', sub, to, go, second, children, className, testId, goTestId }: {
  disciplineId: string | null
  categoryId: string | null
  chip: ReactNode
  title: ReactNode
  /** `p`, wenn die Karte vor der H1 der Seite steht. */
  titleAs?: 'h2' | 'p'
  sub?: ReactNode
  /** Ohne Ziel steht die Karte für sich. */
  to?: string
  /** Sichtbare Beschriftung der Taste. */
  go?: string
  /** Zweite Möglichkeit als Textlink. */
  second?: { to: string; label: string }
  children?: ReactNode
  className?: string
  testId?: string
  goTestId?: string
}) {
  const art = heroArt(disciplineId, categoryId)
  return (
    <div data-testid={testId} className={cn('sport-hero', className)}>
      {art && <img src={art.dark} alt="" decoding="async" className="sport-hero__img" />}
      <p className="hero-chip">{chip}</p>
      <div className="hero-copy">
        <div className="sm:max-w-[26rem]">
          <Title className="text-[clamp(26px,7.4vw,32px)] leading-[1.08] font-bold tracking-[-0.035em] text-balance hyphens-auto [hyphenate-limit-chars:12] [overflow-wrap:anywhere] lg:text-[40px]">{title}</Title>
          {sub && <p className="mt-1.5 text-[15px] leading-snug text-ink-secondary">{sub}</p>}
          {children}
        </div>
        {to && <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
          <Link to={to} data-testid={goTestId} className="k-action inline-flex min-h-[46px] max-w-full items-center gap-2.5 rounded-pill px-5 py-2 text-[15px] leading-tight font-bold">
            {go}
            <ArrowRight size={18} aria-hidden className="shrink-0" />
          </Link>
          {second && <Link to={second.to} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-ink-secondary underline-offset-4 hover:underline">{second.label}</Link>}
        </div>}
      </div>
    </div>
  )
}
