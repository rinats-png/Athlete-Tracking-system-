import { useTranslation } from 'react-i18next'
import { ChartLine, Target, Users } from 'lucide-react'
import { Disclosure, Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { SportHero } from '@/components/ui/SportHero'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useAppData } from '@/lib/store/AppDataProvider'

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
      <ScreenHeader eyebrow={t('community.eyebrow')} title={t('community.title')} intro={t('community.body')} />
      <div className="max-w-2xl space-y-4">
        <SportHero disciplineId={data.profile.disciplineId} categoryId={data.profile.sportCategoryId} chip={t('community.groups')} title={t('community.heroTitle')} />
        <section className="panel flex gap-3 p-4">
          <RowThumb><Users aria-hidden /></RowThumb>
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold">{t('community.status')}</h2>
            <p className="mt-0.5 text-[13px] leading-relaxed text-ink-secondary">{t('community.statusBody')}</p>
          </div>
        </section>
        <RowGroup title={t('community.now')}>
          <Row to="/verlauf" lead={<RowThumb><ChartLine aria-hidden /></RowThumb>} title={t('nav.history')} />
          <Row to="/verlauf/erinnerungen" lead={<RowThumb><Target aria-hidden /></RowThumb>} title={t('community.remind')} />
        </RowGroup>
        <div className="panel divide-y divide-line px-4">
          <Disclosure title={t('community.example')}>
            <p className="readout pb-3 text-[15px] text-ink-secondary">{t('community.exampleLine')}</p>
          </Disclosure>
          <Disclosure title={t('community.principles')}>
            <ul className="space-y-2 pb-3 text-[13px] leading-relaxed text-ink-secondary">
              <li>{t('community.principle1')}</li>
              <li>{t('community.principle2')}</li>
              <li>{t('community.principle3')}</li>
            </ul>
          </Disclosure>
        </div>
      </div>
    </>
  )
}
