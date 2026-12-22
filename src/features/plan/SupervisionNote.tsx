import { useTranslation } from 'react-i18next'
import { needsSupervisionNote } from '@/domain/trainingRules'
import { localDay } from '@/domain/diary'
import { useAppData } from '@/lib/store/AppDataProvider'

/** Aufsichtshinweis an Einheiten an der Leistungsgrenze (KYDON-Regel, nicht wissenschaftlich geprüft). */
export function SupervisionNote({ ruleId }: { ruleId: string | null | undefined }) {
  const { t } = useTranslation()
  const { data } = useAppData()
  if (!needsSupervisionNote(ruleId, data.profile.birthDate, localDay())) return null
  return (
    <p className="mt-1 text-[12px] leading-relaxed text-accent-text" data-testid={`supervision-${ruleId}`}>
      {t('plan.supervision')}
    </p>
  )
}
