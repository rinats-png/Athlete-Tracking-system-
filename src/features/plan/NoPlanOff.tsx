import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '@/components/ui/EmptyState'

/**
 * Leerer Zustand im Bau ohne Plan-Schalter: ohne gespeicherten Plan geht es
 * zum eigenen Plan, mit einem pausierten oder beendeten zur Blockansicht —
 * «kein aktiver Block» steht dann nicht da.
 */
export function NoPlanOff({ title, stored }: { title: string; stored: boolean }) {
  const { t } = useTranslation()
  return (
    <EmptyState
      title={title}
      body={t(stored ? 'planOff.noneRunning' : 'planOff.noPlan')}
      action={<Link to={stored ? '/plan/block' : '/plan/eigen'} className="inline-flex min-h-11 items-center text-accent-text underline">{t(stored ? 'player.toBlock' : 'planOff.build')}</Link>}
    />
  )
}
