import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import type { PlanLoss } from '@/domain/planFile'

/** Warum ein Plan nicht als Datei, Vorlage oder Zuweisung weitergeht: die Gründe in einem Satz. */
export const lossText = (losses: PlanLoss[], t: TFunction): string => `${t('file.loss.intro')} ${losses.map((l) => t(`file.loss.${l}`)).join(' · ')}`

export function PlanLossNote({ losses, testId }: { losses: PlanLoss[]; testId: string }) {
  const { t } = useTranslation()
  return (
    <p role="alert" className="w-full text-[13px] text-accent-text" data-testid={testId}>
      {lossText(losses, t)}
    </p>
  )
}
