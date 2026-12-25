import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { MotivImage } from '@/components/ui/CoverImage'
import { motivFuer } from '@/data/motive'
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
  /** Ohne Ziel (etwa im Vorbereitungskopf) bleibt die Karte ohne Taste. */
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
  // Freigegebenes Foto der Sportart zuerst; bis dahin bleibt das bisherige Motiv.
  const motiv = motivFuer({ sport: disciplineId, ansicht: 'held' })
  const art = motiv.art === 'foto' ? null : heroArt(disciplineId, categoryId)
  return (
    <div data-testid={testId} className={cn(motiv.art === 'foto' ? 'photo-hero justify-between' : 'sport-hero', className)}>
      <MotivImage motiv={motiv} className="photo-hero__img" lazy={false} />
      {art && <img src={art.dark} alt="" decoding="async" className="sport-hero__img" />}
      <p className="hero-chip">{chip}</p>
      <div className="hero-copy">
        <div className="sm:max-w-[26rem]">
          <Title className="photo-hero__title hyphens-auto [hyphenate-limit-chars:12] [overflow-wrap:anywhere]">{title}</Title>
          {sub && <p className="photo-hero__sub">{sub}</p>}
          {children}
        </div>
        {(to || second) && (
          <div className="mt-[11px] flex flex-wrap items-center gap-x-4 gap-y-1">
            {to && go && (
              <Link to={to} data-testid={goTestId} className="k-action inline-flex min-h-11 max-w-full items-center gap-2.5 rounded-pill px-[15px] py-2 text-[0.8125rem] leading-tight font-[690]">
                {go}
                <ArrowRight size={18} aria-hidden className="shrink-0" />
              </Link>
            )}
            {second && <Link to={second.to} className="inline-flex min-h-11 items-center text-[0.8125rem] font-[640] text-ink-secondary underline-offset-4 hover:underline">{second.label}</Link>}
          </div>
        )}
      </div>
    </div>
  )
}
