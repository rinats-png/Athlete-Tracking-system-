import type { TFunction } from 'i18next'
import { ratingFromPercentile } from '@/domain/referenceSelection'

/** Stand einer Achse als Wort. Nie ein einzelner Rang (Entscheid 02): nur die Stufe, die aus ihm folgt. */
export const levelText = (score: number | null | undefined, t: TFunction): string => {
  const level = ratingFromPercentile(score ?? null)
  return level ? t(`rating.levels.${level}`) : '–'
}
