import { useTranslation } from 'react-i18next'
import { ChartLine, Target, Users } from 'lucide-react'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { InfoCard } from '@/features/shared/InfoCard'
import { motivFuer } from '@/data/motive'
import { useAppData } from '@/lib/store/AppDataProvider'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'

/**
 * Community-Benchmark (Konzept §28) — als Platzhalter, der sagt, was er ist.
 *
 * Ein anonymisierter Vergleich braucht einen Server. Den gibt es nicht, und
 * eine Seite, die so tut, als gäbe es ihn, wäre eine Zahl ohne Herkunft.
 * Also steht hier: keine Daten, so wird es aussehen, das sind die Regeln.
 */
export function CommunityScreen() {
  const { t } = useTranslation()
  const { data } = useAppData()
  return (
    <>
      <ScreenHeader eyebrow={t('community.eyebrow')} title={t('v17.communityTitle')} />
      <PhotoHero short className="mb-3" motiv={motivFuer({ sport: data.profile.disciplineId, ansicht: 'held' })} chip={t('v17.groups')} title={t('v17.together')} />
      <InfoCard title={t('community.status')} icon={<Users aria-hidden />} className="mb-4">{t('v17.soon')}</InfoCard>
      <RowGroup title={t('v17.already')} className="mb-6">
        <Row to="/verlauf" lead={<RowThumb><ChartLine aria-hidden /></RowThumb>} title={t('v17.myHistory')} sub={t('v17.myHistorySub')} />
        <Row to="/performance?ansicht=ziele" lead={<RowThumb><Target aria-hidden /></RowThumb>} title={t('v17.goals')} />
      </RowGroup>
      <p className="mb-4 text-[13px] leading-relaxed text-ink-secondary">{t('community.body')}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel className="lg:col-span-2">
          <p className="px-4 py-4 text-[14px] leading-relaxed text-ink-secondary">{t('community.statusBody')}</p>
        </Panel>
        <Panel>
          <PanelHeader title={t('community.example')} />
          <p className="readout px-4 py-4 text-[15px] text-ink-secondary">{t('community.exampleLine')}</p>
        </Panel>
        <Panel className="lg:col-span-2">
          <PanelHeader title={t('community.principles')} />
          <ul className="space-y-2 px-4 py-4 text-[13px] leading-relaxed text-ink-secondary">
            <li>{t('community.principle1')}</li>
            <li>{t('community.principle2')}</li>
            <li>{t('community.principle3')}</li>
          </ul>
        </Panel>
      </div>
    </>
  )
}
