import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { TestCard } from '@/features/shared/TestCard'
import { MoreList } from '@/features/shared/TestRows'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf, reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { disciplineById } from '@/data/sportProfiles'
import { AREAS, testsForArea, type Area } from '@/domain/areas'
import { pick } from '@/i18n/pick'

/** Ein Leistungsbereich (Konzept §7): erst die Tests der eigenen Sportart, dann alle. */
export function AreaScreen() {
  const { area = '' } = useParams()
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  if (!AREAS.includes(area as Area)) {
    return (
      <Panel className="p-6">
        <h1 className="section-title">{t('diag.areaNotFound')}</h1>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to="/diagnostik">{t('diag.eyebrow')}</Link>
        </Button>
      </Panel>
    )
  }
  const key = area as Area
  const main = disciplineById(data.profile.disciplineId)
  const all = testsForArea(key)
  const ownSlugs = new Set(main?.tests.map((entry) => entry.slug) ?? [])
  const own = all.filter((test) => ownSlugs.has(test.slug))
  const rest = all.filter((test) => !ownSlugs.has(test.slug))
  const context = ratingContextOf(data.profile)
  const reminders = reminderSettingsOf(data.profile)
  const card = (test: (typeof all)[number]) => (
    <TestCard key={test.slug} slug={test.slug} results={data.results} context={context} reminders={reminders} />
  )

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/diagnostik">
          <ArrowLeft size={14} aria-hidden />
          {t('diag.eyebrow')}
        </Link>
      </Button>
      <ScreenHeader eyebrow={t('diag.eyebrow')} title={t(`diag.areaTitle.${key}`)} intro={`${t(`diag.areaHints.${key}`)} ${t('diag.areaIntro')}`} />

      {main && (
        <section className="mb-7">
          <h2 className="section-title">
            {t('diag.forYourSport')} · {pick(main.name, locale)}
          </h2>
          {own.length === 0 ? (
            <p className="mt-2 text-[13px] text-ink-secondary">{t('diag.noneInArea')}</p>
          ) : (
            <MoreList grid items={own} limit={6} render={card} />
          )}
        </section>
      )}

      <section>
        <h2 className="section-title">{t('diag.allInArea')}</h2>
        <MoreList grid items={rest} limit={6} render={card} />
      </section>
    </>
  )
}
