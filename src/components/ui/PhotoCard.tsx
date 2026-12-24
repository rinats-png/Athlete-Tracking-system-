import { Activity } from 'lucide-react'
import type { Motiv } from '@/data/motive'
import { cn } from '@/lib/utils'
import { CoverImage, MotivImage } from '@/components/ui/CoverImage'
import { NEUTRAL_IMAGE, pictureProps } from '@/data/exerciseImages'

/**
 * Fotokarte: das Bild füllt die Karte, der Text steht unten auf einem
 * dunklen Verlauf (Neugestaltung «Startkarte»). Die Schrift ist darum in
 * beiden Erscheinungsbildern hell; der Verlauf hält den Kontrast.
 *
 * `image` ist Schmuck (`alt=""`); `motiv` bringt seinen Alternativtext mit.
 * Geladen wird erst beim Sichtbarwerden.
 */
export function PhotoCard({
  image = null,
  motiv,
  motivName,
  className,
  children,
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { image?: string | null; motiv?: Motiv; motivName?: string }) {
  return (
    <div className={cn('photo-card', className)} {...rest}>
      {motiv ? <MotivImage motiv={motiv} name={motivName} className="photo-card__img" /> : <CoverImage src={image} className="photo-card__img" />}
      {children}
    </div>
  )
}

/** Fortschritt als Segmente (Wochen, Tests): erledigt, aktuell, offen. */
export function Segments({ total, done, current, className }: { total: number; done: number; current?: number; className?: string }) {
  return (
    <span className={cn('flex gap-[3px]', className)} aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={cn('h-1 flex-1 rounded-pill', i < done ? 'bg-[var(--k-ring-3)]' : i === current ? 'bg-[var(--k-ring-1)]' : 'bg-white/25')} />
      ))}
    </span>
  )
}

/** Vorschaubild in Listen (48 px); ohne Bild eine ruhige Fläche gleicher Größe. */
export function Thumb({ src, className }: { src: string | null | undefined; className?: string }) {
  // Das neutrale Ersatzbild sagt in Listengröße nichts; ein ruhiges Zeichen schon.
  if (src === NEUTRAL_IMAGE) return <span className={cn('thumb grid place-items-center !bg-accent-quiet text-accent-text', className)} aria-hidden><Activity size={20} /></span>
  return src ? <img {...pictureProps(src, 48)} alt="" loading="lazy" decoding="async" className={cn('thumb', className)} /> : <span className={cn('thumb', className)} aria-hidden />
}
