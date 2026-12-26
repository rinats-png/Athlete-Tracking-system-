import { Link, useParams } from 'react-router-dom'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, List } from 'lucide-react'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { motivFuer } from '@/data/motive'
import { formatResultValue } from '@/lib/resultView'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { TestCard } from '@/features/shared/TestCard'
import { MoreList } from '@/features/shared/TestRows'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf, reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { disciplineById } from '@/data/sportProfiles'
import { resultMark } from '@/domain/resultCaveats'
import { AREAS, testsForArea, type Area } from '@/domain/areas'
import { pick } from '@/i18n/pick'

/** Ein Leistungsbereich (Konzept §7): erst die Tests der eigenen Sportart, dann alle. */
export function AreaScreen() {
  const { area = '' } = useParams()
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const [scope, setScope] = useState<'own' | 'all'>('own')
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
  const context = ratingContextOf(data.profile)
  const reminders = reminderSettingsOf(data.profile)
  const card = (test: (typeof all)[number]) => (
    <TestCard key={test.slug} compact className="last:border-b-0" slug={test.slug} results={data.results} context={context} reminders={reminders} />
  )
  // Hauptkarte: der zuletzt gemessene Test dieses Bereichs, sonst der erste der eigenen Sportart.
  const latest = data.results.filter((r) => all.some((test) => test.slug === r.testSlug)).sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0]
  const mark = latest ? resultMark(latest) : null
  const featured = all.find((test) => test.slug === latest?.testSlug) ?? own[0] ?? all[0]
  const showOwn = scope === 'own' && own.length > 0
  const sportName = main ? pick(main.name, locale) : ''

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/diagnostik">
          <ArrowLeft size={14} aria-hidden />
          {t('diag.eyebrow')}
        </Link>
      </Button>
      <ScreenHeader eyebrow={t('messen.areaEyebrow', { area: t(`diag.areaTitle.${key}`) })} title={t(`messen.areaTitle.${key}`)} intro={`${t(`diag.areaHints.${key}`)} ${t('diag.areaIntro')}`} />

      <div className="max-w-2xl">
        {featured && (
          <PhotoHero
            short
            className="mb-3"
            testId="area-hero"
            motiv={motivFuer({ bewegung: featured.slug, ansicht: 'held' })}
            motivName={pick(featured.name, locale)}
            chip={t(`categories.${featured.category}`)}
            title={pick(featured.name, locale)}
            sub={latest ? [t('testCard.lastValue'), formatResultValue(latest, locale, data.profile.unitSystem), mark && t(mark)].filter(Boolean).join(' · ') : undefined}
            to={`/tests/${featured.slug}/details`}
          />
        )}

        {main && own.length > 0 && (
          <SegmentedControl<'own' | 'all'>
            className="mb-4 sm:w-full"
            label={t('tests.filter')}
            value={scope}
            onChange={setScope}
            options={[
              { value: 'own', label: t('messen.forSport', { sport: sportName }) },
              { value: 'all', label: t('messen.allTests') },
            ]}
          />
        )}

        <section>
          <h2 className="section-title mb-2.5">{showOwn ? t('messen.fitting', { sport: sportName }) : t('diag.allInArea')}</h2>
          {main && own.length === 0 && <p className="mb-2 text-[13px] text-ink-secondary">{t('diag.noneInArea')}</p>}
          <MoreList key={showOwn ? 'own' : 'all'} items={showOwn ? own : all} limit={6} render={card} />
        </section>

        {showOwn && (
          <Button variant="primary" size="lg" className="mt-3 min-h-[52px] w-full" onClick={() => setScope('all')}>
            {t(`messen.allArea.${key}`)}
            <List size={17} aria-hidden />
          </Button>
        )}
      </div>
    </>
  )
}
