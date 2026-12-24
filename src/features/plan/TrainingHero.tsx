import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { heroArt } from '@/data/sportArt'
import { disciplineById } from '@/data/sportProfiles'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Tannengrüne Bildkarte für Training und Messen: Kennung, Titel, eine
 * Limettentaste. Dieselbe Fläche wie `SportHero` (Klasse `.sport-hero`), mit
 * dem Motiv der eigenen Sportart; ohne Motiv trägt die Fläche allein. Nur
 * nachgeladene Ansichten binden sie ein (Startpaket). Die Taste führt weiter
 * (`to`) oder tut etwas (`onGo`). `goInnerTestId` hält eine zweite
 * Prüfkennung an derselben Taste.
 */
export function TrainingHero({ chip, title, sub, to, onGo, go, second, children, sport, testId, goTestId, goInnerTestId, titleAs: Title = 'h2' }: {
  chip: ReactNode
  title: ReactNode
  sub?: ReactNode
  to?: string
  onGo?: () => void
  go: string
  /** Zweite, leise Möglichkeit neben der Taste (Textlink oder Textknopf). */
  second?: ReactNode
  /** Zum Beispiel ein Fortschrittsbalken unter dem Titel. */
  children?: ReactNode
  /** Sportart des Motivs; ohne Angabe die eigene. */
  sport?: string | null
  testId?: string
  goTestId?: string
  goInnerTestId?: string
  titleAs?: 'h1' | 'h2'
}) {
  const { data } = useAppData()
  const disciplineId = sport ?? data.profile.disciplineId ?? null
  const art = heroArt(disciplineId, disciplineById(disciplineId)?.categoryId ?? null)
  const action = 'k-action inline-flex min-h-[48px] max-w-full items-center gap-2.5 rounded-pill px-6 py-2 text-[15px] leading-tight font-bold'
  const label = (
    <>
      <span data-testid={goInnerTestId}>{go}</span>
      <ArrowRight size={18} aria-hidden className="shrink-0" />
    </>
  )
  return (
    <div data-testid={testId} className="sport-hero">
      {art && <img src={art.dark} alt="" decoding="async" className="sport-hero__img" />}
      <p className="hero-chip">{chip}</p>
      <div className="hero-copy">
        <div className="sm:max-w-[26rem]">
          <Title className="text-[clamp(26px,7.4vw,32px)] leading-[1.08] font-bold tracking-[-0.035em] text-balance hyphens-auto [overflow-wrap:anywhere]">{title}</Title>
          {sub && <p className="mt-1.5 text-[15px] leading-snug text-ink-secondary">{sub}</p>}
          {children}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
          {to != null
            ? <Link to={to} data-testid={goTestId} className={action}>{label}</Link>
            : <button type="button" onClick={onGo} data-testid={goTestId} className={action}>{label}</button>}
          {second}
        </div>
      </div>
    </div>
  )
}

/** Stil der zweiten Möglichkeit auf der dunklen Karte. */
export const HERO_SECOND = 'inline-flex min-h-11 items-center text-[15px] font-semibold text-ink-secondary underline-offset-4 hover:underline'

/** Fortschritt auf der dunklen Karte; die Aussage steht als Text daneben. */
export function HeroProgress({ done, total, label }: { done: number; total: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} className="mt-2.5 h-2 max-w-[20rem] overflow-hidden rounded-pill bg-white/20">
      <div className="h-full rounded-pill bg-[var(--k-deep-accent)]" style={{ width: `${(done / Math.max(1, total)) * 100}%` }} />
    </div>
  )
}
