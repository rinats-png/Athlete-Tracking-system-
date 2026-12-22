import { useTranslation } from 'react-i18next'
import { rationaleFor } from '@/data/sportRationale'
import { pick } from '@/i18n/pick'
import { useLocale } from './useLocale'

/**
 * Begründung zu einer Disziplin samt Kennzeichnung als Einschätzung von KYDON.
 * Ohne Begründung bleibt der Text leer — auch der Hinweis.
 */
export function useRationale() {
  const { t } = useTranslation()
  const locale = useLocale()
  return (disciplineId: string): string => {
    const text = pick(rationaleFor(disciplineId), locale)
    return text ? `${text} ${t('sport.rationaleNote')}` : ''
  }
}
