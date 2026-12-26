import { useTranslation } from 'react-i18next'
import { isCutoutUrl, isTestImageUrl, NEUTRAL_IMAGE, pictureProps } from '@/data/exerciseImages'
import type { Motiv } from '@/data/motive'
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

/**
 * Bild aus dem Zuordnungsmodul (`data/motive.ts`): reicht Breiten, Zuschnitt
 * und Alternativtext durch. `name` ist der Übungsname für Freisteller. Der
 * Platzhalter zeichnet nichts, dort trägt die grüne Fläche der Karte; wird das
 * Motiv im Bildregister freigegeben, erscheint das Foto ohne weiteren Umbau.
 */
export function MotivImage({ motiv, name, className, lazy = true, decorative = false }: {
  motiv: Motiv
  name?: string
  className?: string
  lazy?: boolean
  /** In Listenzeilen: der Name steht unmittelbar daneben, das Bild bleibt `alt=""`. */
  decorative?: boolean
}) {
  const { t } = useTranslation()
  if (motiv.art === 'platzhalter') return null
  const cutout = motiv.art === 'freisteller'
  // Der Freisteller nennt die Übung; ohne Namen bliebe ein leerer Satz, dann ist er Schmuck.
  // Die Texte stehen im Zusatzteil des Wörterbuchs: bis er da ist, gilt der Name, nie der Schlüssel.
  const alt = decorative || !motiv.altKey || (motiv.altKey === 'motiv.uebung' && !name) ? '' : t(motiv.altKey, { name, defaultValue: name ?? '' })
  return (
    <img
      src={motiv.src}
      srcSet={motiv.srcSet}
      sizes={motiv.sizes}
      alt={alt}
      loading={lazy ? 'lazy' : undefined}
      decoding="async"
      data-motiv={motiv.art}
      data-cutout={cutout || undefined}
      style={cutout ? undefined : { objectPosition: motiv.fokus }}
      className={cn(className, cutout && !decorative && 'cover-cutout')}
    />
  )
}
