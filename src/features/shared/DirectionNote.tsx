import { useTranslation } from 'react-i18next'
import { directionOf, hasRatioScale } from '@/domain/change'

/**
 * Richtung eines Tests neben jeder Prozentänderung, überall im selben Wortlaut:
 * ohne sie läse sich «+11 %» bei «weniger ist besser» wie ein gestiegener Wert.
 * Wo keine Prozent stehen (Stufen, Punkte, Indizes), trägt die Zahl ihr
 * gemessenes Vorzeichen: Dort steht nur, was besser ist.
 */
export function DirectionNote({ slug, short = false }: { slug: string; /** Nur der Name der Richtung, für enge Zeilen. */ short?: boolean }) {
  const { t } = useTranslation()
  const direction = directionOf(slug)
  if (!direction) return null
  return (
    <span className="block text-[11px] leading-snug text-ink-muted" data-testid={`direction-${slug}`}>
      {t(`testDetail.${direction}`)}
      {!short && hasRatioScale(slug) && ` · ${t(`change.plus.${direction}`)}`}
    </span>
  )
}
