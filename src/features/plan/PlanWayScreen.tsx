import { useTranslation } from 'react-i18next'
import { CalendarDays, Calculator } from 'lucide-react'
import { IconTile, Row } from '@/components/ui/Row'
import { EmptyState } from '@/components/ui/EmptyState'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { InfoCard } from '@/features/shared/InfoCard'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useMySport } from '@/features/library/bits'
import { motivFuer } from '@/data/motive'
import { planMode } from '@/domain/planMode'
import { adviceMode } from '@/lib/adviceMode'
import { PlanWays } from './design17'

/**
 * Weg zum Plan (Ansicht 028): fertiger Plan (alle Pläne und Vorlagen an einem
 * Ort), eigener Plan oder — mit Empfehlungsschalter — berechnet aus belegten
 * Regeln.
 */
export function PlanWayScreen() {
  const { t } = useTranslation()
  const { discipline, name: sport } = useMySport()
  if (planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off') return <EmptyState title={t('plan.title')} body={t('plan.off')} />
  const computes = adviceMode() !== 'off'
  return (
    <div data-testid="plan-way">
      <ScreenHeader eyebrow={t('tr17.planEyebrow')} title={t('tr17.wayTitle')} intro={computes ? t('planWay.intro') : undefined} />
      <PhotoHero short to="/plan/programme" motiv={motivFuer({ sport: discipline?.id ?? null, ansicht: 'held' })} chip={sport} title={t('tr17.fitsSport')} />
      <PlanWays className="mt-4" title={t('tr17.howStart')} readyId="way-library" ownId="way-own">
        {computes && <Row to="/plan/pruefung" testId="way-computed" lead={<IconTile><Calculator aria-hidden /></IconTile>} title={t('planWay.computed.title')} sub={t('planWay.computed.sub')} />}
      </PlanWays>
      <InfoCard title={t('tr17.decision')} icon={<CalendarDays aria-hidden />} className="mt-3">{t('tr17.decisionBody')}</InfoCard>
      <p className="mt-4 text-[13px] text-ink-muted">{t('planWay.note')}</p>
    </div>
  )
}
