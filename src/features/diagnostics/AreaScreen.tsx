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
import { nextTests } from '@/domain/nextTest'
import { HERO_SECOND, TrainingHero } from '@/features/plan/TrainingHero'
import { pick } from '@/i18n/pick'

/** Weisse Karte mit Testzeilen; in der halben Breite ab 1024 px einspaltig. */
const CARD = 'panel px-4 [&>div>div]:lg:grid-cols-1 [&>div>div>:last-child]:border-b-0'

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
  // Der erste Vorschlag der Fachlogik aus diesem Bereich; sonst der erste Test der Liste.
  const areaSlugs = new Set(all.map((test) => test.slug))
  const suggestion = nextTests({
    disciplineId: data.profile.disciplineId,
    additionalDisciplineIds: data.profile.additionalDisciplineIds,
    goalKey: data.profile.goalKey,
    sex: data.profile.sex,
    birthDate: data.profile.birthDate,
    reminderIntervalDays: data.profile.reminderIntervalDays,
    results: data.results,
  }).find((entry) => areaSlugs.has(entry.slug))
  const lead = all.find((test) => test.slug === suggestion?.slug) ?? own[0] ?? rest[0]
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

      <div className="grid grid-cols-1 items-start gap-x-8 gap-y-7 lg:grid-cols-2 [&>*]:min-w-0">
        <div className="flex min-w-0 flex-col gap-7">
          {lead && (
            <TrainingHero
              testId="area-hero"
              chip={t(suggestion ? 'nextTest.eyebrow' : 'shelf.entry')}
              title={pick(lead.name, locale)}
              sub={suggestion ? suggestion.reasons.slice(0, 1).map((r) => t(`overview.reasons.${r}`)).join(' ') : undefined}
              to={`/tests/${lead.slug}`}
              go={t('testDetail.prepareStart')}
              second={<Link to={`/tests/${lead.slug}/details`} className={HERO_SECOND}>{t('testDetail.open')}</Link>}
            />
          )}

          {main && (
            <section>
              <h2 className="section-title mb-3">
                {t('diag.forYourSport')} · {pick(main.name, locale)}
              </h2>
              {own.length === 0 ? (
                <p className="text-[13px] text-ink-secondary">{t('diag.noneInArea')}</p>
              ) : (
                <div className={CARD}><MoreList grid items={own} limit={4} render={card} /></div>
              )}
            </section>
          )}
        </div>

        <section>
          <h2 className="section-title mb-3">{t('diag.allInArea')}</h2>
          <div className={CARD}><MoreList grid items={rest} limit={6} render={card} /></div>
        </section>
      </div>
    </>
  )
}
