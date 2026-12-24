import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { heroArt } from '@/data/sportArt'
import { disciplineById } from '@/data/sportProfiles'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Tannengrüne Bildkarte des Trainingsbereichs: Kennung, Titel, eine
 * Limettentaste. Dieselbe Fläche wie `SportHero` (Klasse `.sport-hero`), mit
 * dem Motiv der eigenen Sportart; ohne Motiv trägt die Fläche allein.
 * `goInnerTestId` hält eine zweite Prüfkennung an derselben Taste.
 */
export function TrainingHero({ chip, title, sub, to, go, testId, goTestId, goInnerTestId, titleAs: Title = 'h2', fallback }: {
  chip: ReactNode
  title: ReactNode
  sub?: ReactNode
  to: string
  go: string
  testId?: string
  goTestId?: string
  goInnerTestId?: string
  titleAs?: 'h1' | 'h2'
  /** Motiv, wenn die Sportart keines hat. */
  fallback?: string | null
}) {
  const { data } = useAppData()
  const disciplineId = data.profile.disciplineId ?? null
  const art = heroArt(disciplineId, disciplineById(disciplineId)?.categoryId ?? null)
  return (
    <div data-testid={testId} className="sport-hero">
      {(art?.dark ?? fallback) && <img src={art?.dark ?? fallback!} alt="" decoding="async" className="sport-hero__img" />}
      <p className="hero-chip">{chip}</p>
      <div className="hero-copy">
        <div className="sm:max-w-[26rem]">
          <Title className="text-[clamp(26px,7.4vw,32px)] leading-[1.08] font-bold tracking-[-0.035em] text-balance hyphens-auto [overflow-wrap:anywhere]">{title}</Title>
          {sub && <p className="mt-1.5 text-[15px] leading-snug text-ink-secondary">{sub}</p>}
        </div>
        <Link to={to} data-testid={goTestId} className="k-action mt-3 inline-flex min-h-[48px] max-w-full items-center gap-2.5 rounded-pill px-6 py-2 text-[15px] leading-tight font-bold">
          <span data-testid={goInnerTestId}>{go}</span>
          <ArrowRight size={18} aria-hidden className="shrink-0" />
        </Link>
      </div>
    </div>
  )
}
