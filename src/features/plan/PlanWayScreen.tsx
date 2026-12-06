import { useTranslation } from 'react-i18next'
import { ClipboardPlus, Library, ListChecks } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { planMode } from '@/domain/planMode'
import './terra-planning.css'

const WAYS = [
  { key: 'library', icon: Library, to: '/plan/programme' },
  { key: 'own', icon: ClipboardPlus, to: '/plan/eigen' },
  { key: 'computed', icon: ListChecks, to: '/plan/pruefung' },
]

export function PlanWayScreen() {
  const { t } = useTranslation()
  if (planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off') return <EmptyState title={t('plan.title')} body={t('plan.off')} />

  return (
    <div className="planning-layout" data-testid="plan-way">
      <ScreenHeader eyebrow={t('planHub.eyebrow')} title={t('planWay.title')} intro={t('planWay.intro')} />
      <RowGroup className="planning-route-options">
        {WAYS.map(({ key, icon: Icon, to }) => (
          <Row key={key} to={to} testId={`way-${key}`} className="row" lead={<RowThumb><Icon aria-hidden /></RowThumb>}
            title={t(`planWay.${key}.title`)} sub={t(`planWay.${key}.sub`)} />
        ))}
      </RowGroup>
      <p className="mt-4 max-w-prose text-sm text-ink-secondary">{t('planWay.note')}</p>
    </div>
  )
}
