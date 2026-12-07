import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { EMPTY_TRAINING_CONTEXT } from '@/lib/store/trainingContextSchema'
import { TrainingContextFields } from './TrainingContextFields'

export function TrainingContextPanel() {
  const { t } = useTranslation()
  const { trainingContext, saveTrainingContext } = useAppData()
  return (
    <Panel>
      <PanelHeader title={t('atmosphere.context.title')} subtitle={t('atmosphere.context.body')} />
      <div className="space-y-3 px-4 py-4">
        <TrainingContextFields value={trainingContext ?? EMPTY_TRAINING_CONTEXT} onChange={saveTrainingContext} dailySlots />
        <Button asChild size="sm"><Link to="/tests#test-equipment">{t('tests.equipmentFilter')}</Link></Button>
      </div>
    </Panel>
  )
}
