import { isCutoutUrl, isTestImageUrl, NEUTRAL_IMAGE, pictureProps } from '@/data/exerciseImages'
import { cn } from '@/lib/utils'

/**
 * Bildfläche einer Fotokarte oder eines Kopfbilds (R9, ohne Partikel-Look).
 *
 * - Freisteller (`/uebungen/…`): das neutrale Ersatzbild als Grund, darauf
 *   der Athlet rechts, ganz sichtbar (`contain`), mit dem weichen Lichthof
 *   hinter dem Motiv — kein Mischmodus, keine Maske, kein Filter.
 * - Alles andere (neutrales Ersatzbild, Testbild in der Anleitung): füllt die
 *   Fläche wie bisher.
 *
 * Schmuck: `alt=""`. `className` gilt für die füllende Fläche.
 */
export function CoverImage({ src, px = 220, className, lazy = true }: { src: string | null | undefined; px?: number; className?: string; lazy?: boolean }) {
  if (!src) return null
  const loading = lazy ? 'lazy' : undefined
  if (!isCutoutUrl(src)) return <img src={src} alt="" loading={loading} decoding="async" className={cn(className, isTestImageUrl(src) && 'k-testbild')} />
  return (
    <>
      <img src={NEUTRAL_IMAGE} alt="" loading={loading} decoding="async" className={className} />
      <img {...pictureProps(src, px)} alt="" loading={loading} decoding="async" className={cn(className, 'cover-cutout')} />
    </>
  )
}
