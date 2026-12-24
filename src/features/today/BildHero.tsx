import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { heroArt } from '@/data/sportArt'
import { pictureProps } from '@/data/exerciseImages'

/**
 * Bildkarte der Ansichten 001 und 002 (Vorlage 17B): Motiv rechts über die
 * ganze Höhe, Kennung oben, Titel, Angabe und eine Taste unten. Fläche und
 * Schriftrollen kommen aus `.sport-hero`; der Schleier liegt links unter der
 * Schrift, damit das Motiv sichtbar bleibt. Das Bild ist Schmuck.
 */
export function BildHero({ motif, disciplineId, categoryId, chip, title, sub, to, go, children, testId, goTestId }: {
  /** Freisteller zum Gegenstand der Karte; ohne ihn das Motiv der Sportart. */
  motif?: string | null
  disciplineId: string | null
  categoryId: string | null
  chip: ReactNode
  title: ReactNode
  sub?: ReactNode
  to: string
  go: string
  children?: ReactNode
  testId?: string
  goTestId?: string
}) {
  const art = motif ? null : heroArt(disciplineId, categoryId)
  return (
    <div data-testid={testId} className="sport-hero !min-h-[214px]">
      {motif && <img {...pictureProps(motif, 240)} alt="" decoding="async" className="pointer-events-none absolute top-[3%] right-0 -z-[2] h-[97%] w-[64%] object-right-bottom sm:w-[46%]" />}
      {art && <img src={art.dark} alt="" decoding="async" className="sport-hero__img !object-[50%_62%]" />}
      <p className="hero-chip">{chip}</p>
      <div className="relative self-stretch [text-shadow:0_1px_8px_rgb(10_36_27/0.9)]">
        <span aria-hidden className="pointer-events-none absolute -inset-[18px] -z-[1] bg-[linear-gradient(90deg,rgb(10_36_27/0.84)_45%,rgb(10_36_27/0.55)_70%,rgb(10_36_27/0)_95%)] [mask-image:linear-gradient(transparent,#000_30px)] forced-colors:hidden sm:-inset-[28px]" />
        <div className="sm:max-w-[26rem]">
          <h2 className="text-[clamp(24px,6.7vw,30px)] leading-[1.1] font-bold tracking-[-0.035em] text-balance hyphens-auto [hyphenate-limit-chars:12] [overflow-wrap:anywhere] lg:text-[40px]">{title}</h2>
          {sub && <p className="mt-1 text-[14px] leading-snug text-ink-secondary">{sub}</p>}
          {children}
        </div>
        <Link to={to} data-testid={goTestId} className="k-action mt-3 inline-flex min-h-[44px] max-w-full items-center gap-2.5 rounded-pill px-5 py-2 text-[15px] leading-tight font-bold [text-shadow:none]">
          {go}
          <ArrowRight size={18} aria-hidden className="shrink-0" />
        </Link>
      </div>
    </div>
  )
}
