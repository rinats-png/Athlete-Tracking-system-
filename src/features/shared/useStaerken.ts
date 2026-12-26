import { useMemo } from 'react'
import type { TFunction } from 'i18next'
import type { useLocale } from '@/features/shared/useLocale'
import { staerkenProfil, type RuhtGrund, type StaerkenProfil } from '@/domain/staerken'
import { useAppData } from '@/lib/store/AppDataProvider'
import { formatDate } from '@/lib/format'

/* Getrennt von `StaerkenListe`: die Startseite braucht nur dies, die Liste bleibt aus dem Startpaket. */

export function useStaerken(): StaerkenProfil {
  const { data, coachMaxAge } = useAppData()
  return useMemo(() => staerkenProfil(data, new Date(), coachMaxAge), [data, coachMaxAge])
}

/** Warum etwas ruht, immer mit dem Datum der Messung. */
export const ruhtText = (grund: RuhtGrund, performedAt: string, t: TFunction, locale: ReturnType<typeof useLocale>) =>
  t(`profilBezug.focus.ruht_${grund}`, { date: formatDate(performedAt, locale) })
