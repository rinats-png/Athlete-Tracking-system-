import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { athleteNames } from '@/domain/athleteName'
import { useAppData } from '@/lib/store/AppDataProvider'

/** Der Anzeigename zu einer Personen-ID — auf jedem Trainerbildschirm derselbe. */
export function useAthleteNames(): (id: string) => string {
  const { athletes } = useAppData()
  const { t } = useTranslation()
  const unnamed = t('coach.unnamed')
  const names = useMemo(() => athleteNames(athletes, unnamed), [athletes, unnamed])
  return (id) => names.get(id) || unnamed
}
