import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { CoverImage, MotivImage } from '@/components/ui/CoverImage'
import { NEUTRAL_IMAGE } from '@/data/exerciseImages'
import type { Motiv } from '@/data/motive'
import { cn } from '@/lib/utils'

/** Das neutrale Wellenbild gehört nicht in eine Bildkarte: dort trägt die Fläche allein. */
const ohneWelle = (image?: string | null) => (image === NEUTRAL_IMAGE ? null : image)
const zuschnitt = (position?: string) => (position ? ({ '--photo-position': position } as CSSProperties) : undefined)

/**
 * Bildkarte des Entwurfs 17B: Foto über die ganze Karte, Kennung oben, unten
 * Titel, Unterzeile und höchstens eine Taste. `short` für die flache Fassung
 * über Formularen und Vorbereitungen.
 *
 * Jede Aussage steht im Text, nie nur im Bild. Ohne freigegebenes Bild trägt
 * die dunkelgrüne Fläche allein (neutraler Platzhalter). `position` ist der
 * Zuschnitt (object-position), damit Gesicht und Bewegung frei bleiben.
 *
 * Mit `to` und `go` steht die Taste in der Karte; mit `to` ohne `go` ist die
 * ganze Karte der Link und trägt oben rechts den Pfeil.
 */
export function PhotoHero({ motiv, motivName, image, position, chip, title, titleAs: Title = 'h2', sub, to, go, onGo, second, short = false, children, className, testId, goTestId }: {
  /** Vorzugsweg: `motivFuer({ sport | bewegung | bereich | thema, ansicht })` aus `data/motive.ts`. */
  motiv?: Motiv
  /** Übungsname für den Alternativtext eines Freistellers. */
  motivName?: string
  /** Bestehende Bildadresse (Schmuck, `alt=""`); nur ohne `motiv`. */
  image?: string | null
  position?: string
  chip?: ReactNode
  title: ReactNode
  titleAs?: 'h1' | 'h2' | 'h3' | 'p'
  sub?: ReactNode
  to?: string
  /** Beschriftung der Taste. */
  go?: string
  /** Statt `to`: Aktion auf dieser Seite. */
  onGo?: () => void
  /** Zweite Möglichkeit als Textlink. */
  second?: { to: string; label: string }
  short?: boolean
  children?: ReactNode
  className?: string
  testId?: string
  goTestId?: string
}) {
  const whole = !!to && !go
  const button = 'k-action inline-flex min-h-11 w-fit max-w-full items-center gap-2.5 rounded-pill px-4 py-2 text-[0.8125rem] leading-tight font-[690]'
  const inner = (
    <>
      <div className="flex items-start justify-between gap-2.5">
        {chip ? <p className="hero-chip">{chip}</p> : <span />}
        {whole && <span className="photo-orb size-9" aria-hidden><ArrowUpRight size={20} /></span>}
      </div>
      <div className="hero-copy">
        <Title className="photo-hero__title max-w-[17.5rem] hyphens-auto [hyphenate-limit-chars:12] [overflow-wrap:anywhere] lg:max-w-[24rem]">{title}</Title>
        {sub && <p className="photo-hero__sub">{sub}</p>}
        {children}
        {(go || second) && (
          <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1">
            {go && to && <Link to={to} data-testid={goTestId} className={button}>{go}<ArrowRight size={18} aria-hidden /></Link>}
            {go && !to && <button type="button" onClick={onGo} data-testid={goTestId} className={button}>{go}<ArrowRight size={18} aria-hidden /></button>}
            {second && <Link to={second.to} className="inline-flex min-h-11 items-center text-[0.8125rem] font-semibold text-white underline-offset-4 hover:underline">{second.label}</Link>}
          </div>
        )}
      </div>
      {/* Zuletzt: in einem Link kommt der Titel vor dem Alternativtext. Die Lage macht das CSS. */}
      {motiv ? <MotivImage motiv={motiv} name={motivName} className="photo-hero__img" /> : <CoverImage src={ohneWelle(image)} className="photo-hero__img [object-position:var(--photo-position,50%_40%)]" />}
    </>
  )
  // `.photo-hero` trägt Form und Rollen für dunkle Karten (Limette als Aktion).
  const shell = cn('photo-hero', className)
  if (whole) return <Link to={to} data-testid={testId} data-short={short || undefined} style={zuschnitt(position)} className={shell}>{inner}</Link>
  return <div data-testid={testId} data-short={short || undefined} style={zuschnitt(position)} className={shell}>{inner}</div>
}

/** Bildkachel (Kategorien, Schnellzugriff): Titel unten, Pfeil oben. Immer ein Link oder eine Taste. */
export function PhotoTile({ motiv, motivName, image, position, title, sub, to, onClick, className, testId }: {
  /** Vorzugsweg: `motivFuer({ sport | bewegung | bereich | thema, ansicht })` aus `data/motive.ts`. */
  motiv?: Motiv
  /** Übungsname für den Alternativtext eines Freistellers. */
  motivName?: string
  /** Bestehende Bildadresse (Schmuck, `alt=""`); nur ohne `motiv`. */
  image?: string | null
  position?: string
  title: ReactNode
  sub?: ReactNode
  to?: string
  onClick?: () => void
  className?: string
  testId?: string
}) {
  const inner = (
    <>
      <span className="photo-orb size-[30px] self-end" aria-hidden><ArrowUpRight size={17} /></span>
      <span className="block min-w-0">
        <span className="k-h3 block text-[1rem] leading-[1.18] hyphens-auto [hyphenate-limit-chars:10] [overflow-wrap:anywhere]">{title}</span>
        {sub && <span className="k-small mt-[3px] block text-[color:var(--k-deep-soft)]">{sub}</span>}
      </span>
      {motiv ? <MotivImage motiv={motiv} name={motivName} className="photo-tile__img" /> : <CoverImage src={ohneWelle(image)} px={180} className="photo-tile__img [object-position:var(--photo-position,50%_40%)]" />}
    </>
  )
  const shell = cn('photo-tile min-w-0 text-left', className)
  if (to) return <Link to={to} data-testid={testId} style={zuschnitt(position)} className={shell}>{inner}</Link>
  return <button type="button" onClick={onClick} data-testid={testId} style={zuschnitt(position)} className={shell}>{inner}</button>
}
