import { latestStand } from '@/domain/protocolMatch'
import { OutdatedNote } from '@/features/shared/OutdatedNote'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { RadarProfile } from '@/components/charts/RadarProfile'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { SportHero } from '@/components/ui/SportHero'
import { InfoNote } from '@/components/ui/InfoNote'
import { Row, RowGroup } from '@/components/ui/Row'
import { CoreProgress, MoreList, TestValueRow } from '@/features/shared/TestRows'
import { TestCard } from '@/features/shared/TestCard'
import { RatingWord } from '@/features/shared/RatingScale'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf, reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { disciplineById, coreSlugs } from '@/data/sportProfiles'
import { useRationale } from '@/features/shared/useRationale'
import { getTest } from '@/data/testCatalog'
import { TEST_BATTERIES, disciplineBattery } from '@/data/testBatteries'
import { additionReason } from '@/data/documentCoverage'
import { SPORT_FILTERS, matchesSportFilter, type SportFilter } from '@/domain/areas'
import { nextTests } from '@/domain/nextTest'
import { RuleStatusNote } from '@/features/shared/RuleStatusNote'
import { rateResult } from '@/domain/rating'
import { radarProfile } from '@/lib/scoring'
import { formatDate } from '@/lib/format'
import { pick } from '@/i18n/pick'

/**
 * Die Sport-Detailseite (Konzept §9): aktueller Stand, empfohlene Tests,
 * alle Tests mit Filter, Batterien — und das Performance-Profil dieser
 * Sportart (§27), auch wenn sie nicht die Hauptsportart ist.
 */
export function SportScreen() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const locale = useLocale()
  const rationale = useRationale()
  const { data, saveProfile } = useAppData()
  const [filter, setFilter] = useState<SportFilter>('all')
  const sport = disciplineById(id)
  const context = ratingContextOf(data.profile)
  const reminders = reminderSettingsOf(data.profile)

  const axes = useMemo(() => radarProfile(data.results, 'population', new Date(), id, ratingContextOf(data.profile)), [data.results, id, data.profile])
  const suggestions = useMemo(
    () =>
      nextTests({
        disciplineId: id,
        additionalDisciplineIds: data.profile.additionalDisciplineIds,
        goalKey: data.profile.goalKey,
        sex: data.profile.sex,
        birthDate: data.profile.birthDate,
        reminderIntervalDays: data.profile.reminderIntervalDays,
        results: data.results,
      }),
    [id, data.profile, data.results],
  )

  if (!sport) {
    return (
      <Panel className="p-6">
        <h1 className="section-title">{t('sport.notFound')}</h1>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to="/diagnostik">{t('diag.eyebrow')}</Link>
        </Button>
      </Panel>
    )
  }

  const isMain = data.profile.disciplineId === sport.id
  const sportName = pick(sport.name, locale)
  const measuredCount = sport.tests.filter((entry) => data.results.some((r) => r.testSlug === entry.slug)).length
  const standing = coreSlugs(sport)
    .map((slug) => latestStand(data.results.filter((r) => r.testSlug === slug && r.score != null)))
    .filter((r): r is NonNullable<typeof r> => r != null)
  const sportSlugs = new Set(sport.tests.map((entry) => entry.slug))
  const recommended = suggestions.filter((s) => sportSlugs.has(s.slug)).slice(0, 3)
  const allTests = sport.tests
    .map((entry) => getTest(entry.slug))
    .filter((test): test is NonNullable<typeof test> => test != null && matchesSportFilter(test, filter))
  const batteries = [
    ...[disciplineBattery(sport.id)].filter((b): b is NonNullable<typeof b> => b != null),
    ...TEST_BATTERIES.filter((b) => b.disciplineIds?.includes(sport.id)),
  ]

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/diagnostik">
          <ArrowLeft size={14} aria-hidden />
          {t('diag.eyebrow')}
        </Link>
      </Button>
      <ScreenHeader
        eyebrow={isMain ? t('sport.isMain') : t('sport.isAdditional')}
        title={pick(sport.name, locale)}
        intro={rationale(sport.id)}
        action={
          !isMain && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                saveProfile({
                  disciplineId: sport.id,
                  sportCategoryId: sport.categoryId,
                  additionalDisciplineIds: [
                    ...(data.profile.disciplineId ? [data.profile.disciplineId] : []),
                    ...data.profile.additionalDisciplineIds.filter((x) => x !== sport.id),
                  ],
                })
              }
            >
              {t('sport.setMain')}
            </Button>
          )
        }
      />

      <div className="max-w-2xl">
        <SportHero
          disciplineId={sport.id}
          categoryId={sport.categoryId}
          chip={sportName}
          title={t('messen.selection')}
          sub={t('messen.measuredOf', { done: measuredCount, total: sport.tests.length })}
          to="/tests"
          go={t('messen.choose')}
          testId="sport-hero"
          className="mb-3"
        />
        <CoreProgress sport={sport} results={data.results} testId="sport-core" className="mb-5" />

        <RowGroup
          title={t('sport.standing')}
          action={<Link to="/verlauf" className="inline-flex min-h-11 items-center text-[13px] font-[690] text-accent-text">{t('nav.history')}</Link>}
        >
          {standing.length === 0 ? (
            <p className="py-3 text-[13px] text-ink-secondary">{t('sport.noStanding')}</p>
          ) : (
            standing.map((result) => {
              const rating = rateResult(result, { ...context, disciplineIds: [sport.id, ...context.disciplineIds] })
              return (
                <TestValueRow
                  key={result.id}
                  slug={result.testSlug}
                  result={result}
                  detail={
                    <>
                      {formatDate(result.performedAt, locale)}
                      {rating.level && <> · <RatingWord level={rating.level} /><RuleStatusNote result={result} context={context} /></>}
                    </>
                  }
                />
              )
            })
          )}
        </RowGroup>
      </div>

      <section className="mt-7">
        <div className="flex items-center justify-between gap-3">
          <h2 className="section-title">{t('sport.recommended')}</h2>
          <InfoNote title={t('sport.recommended')} text={t('sport.recommendedHint')} />
        </div>
        <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
          {recommended.map((suggestion) => (
            <TestCard
              compact
              key={suggestion.slug}
              slug={suggestion.slug}
              results={data.results}
              context={context}
              reminders={reminders}
              reason={suggestion.reasons.slice(0, 2).map((r) => t(`overview.reasons.${r}`)).join(' ')}
            />
          ))}
        </div>
      </section>

      <section className="mt-7">
        <h2 className="section-title mb-3">{t('sport.allTests', { sport: pick(sport.name, locale) })}</h2>
        <SegmentedControl<SportFilter>
          label={t('sport.filter')}
          value={filter}
          onChange={setFilter}
          className="rail-fade flex-nowrap overflow-x-auto sm:w-full"
          options={SPORT_FILTERS.map((key) => ({ value: key, label: t(`sport.filters.${key}`) }))}
        />
        <MoreList
          key={filter}
          grid
          items={allTests}
          limit={6}
          render={(test) => (
            <TestCard
              compact
              key={test.slug}
              slug={test.slug}
              results={data.results}
              context={context}
              reminders={reminders}
              reason={pick(additionReason(sport.id, test.slug), locale)}
            />
          )}
        />
      </section>

      <Panel className="mt-7 max-w-2xl">
        <PanelHeader title={t('sport.profileTitle', { sport: sportName })} note={t('overview.profileHint')} />
        {/* Datenfarbe (Reihe 1) statt Aktionsfarbe. */}
        <div style={{ ['--accent' as string]: 'var(--series-1)' }}>
          <RadarProfile axes={axes} mode="population" locale={locale} disciplineWeights={sport.dimensionWeights} disciplineLabel={sportName} />
        </div>
        <OutdatedNote results={data.results} />
      </Panel>

      {batteries.length > 0 && (
        <RowGroup flat className="mt-7" title={t('sport.batteries', { sport: pick(sport.name, locale) })}>
          {batteries.map((battery) => (
            <Row
              key={battery.slug}
              to={`/batterie/${encodeURIComponent(battery.slug)}`}
              title={pick(battery.name, locale)}
              sub={`${t('diag.testCount', { count: battery.testSlugs.length })} · ${battery.durationMinutes} min`}
            />
          ))}
        </RowGroup>
      )}
    </>
  )
}
