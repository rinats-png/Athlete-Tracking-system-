import { testThumbImage } from '@/data/testImages'
import { latestStand } from '@/domain/protocolMatch'
import { OutdatedNote } from '@/features/shared/OutdatedNote'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { HERO_SECOND, HeroProgress, TrainingHero } from '@/features/plan/TrainingHero'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { RadarProfile } from '@/components/charts/RadarProfile'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { MoreList } from '@/features/shared/TestRows'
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
import { formatResultValue } from '@/lib/resultView'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { pick } from '@/i18n/pick'

/** Weisse Karte mit Testzeilen. */
const CARD = 'panel px-4 [&_article:last-child]:border-b-0'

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
  const lead = recommended[0]
  const leadTest = getTest(lead?.slug ?? sport.tests[0]?.slug ?? '')
  const core = coreSlugs(sport)
  const measuredText = t('look.tests.measured', { measured: standing.length, total: core.length })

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

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <div className="flex min-w-0 flex-col gap-4">
          {leadTest && (
            <TrainingHero
              testId="sport-hero"
              sport={sport.id}
              chip={t(lead ? 'nextTest.eyebrow' : 'shelf.entry')}
              title={pick(leadTest.name, locale)}
              sub={core.length > 0 ? measuredText : undefined}
              to={`/tests/${leadTest.slug}`}
              go={t('testDetail.prepareStart')}
              second={<Link to={`/tests/${leadTest.slug}/details`} className={HERO_SECOND}>{t('testDetail.open')}</Link>}
            >
              {core.length > 0 && <HeroProgress done={standing.length} total={core.length} label={measuredText} />}
              {/* Warum dieser Test: die Gründe des Vorschlags, kein Satz zweimal. */}
              {lead && <p className="mt-2 text-[13px] leading-snug text-ink-secondary">{lead.reasons.slice(0, 2).map((r) => t(`overview.reasons.${r}`)).join(' ')}</p>}
            </TrainingHero>
          )}

        <Panel>
          <PanelHeader title={t('sport.standing')} />
          {standing.length === 0 ? (
            <p className="px-4 py-3 text-[13px] text-ink-secondary">{t('sport.noStanding')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {standing.map((result) => {
                const test = getTest(result.testSlug)!
                const rating = rateResult(result, { ...context, disciplineIds: [sport.id, ...context.disciplineIds] })
                return (
                  <li key={result.id}>
                    <Link to={`/ergebnis/${result.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 hover:bg-accent-quiet">
                      <span aria-hidden className="flex shrink-0"><RowThumb image={testThumbImage(test.slug)} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] leading-snug font-semibold hyphens-auto [overflow-wrap:anywhere]">{pick(test.name, locale)}</span>
                        <span className="block text-[12px] text-ink-muted">{formatDate(result.performedAt, locale)}</span>
                        <OutdatedMark result={result} />
                        {rating.level && <RuleStatusNote result={result} context={context} />}
                      </span>
                      <span className="flex shrink-0 items-center gap-3">
                        <RatingWord level={rating.level} />
                        <span className="readout text-[16px]">{formatResultValue(result, locale)}</span>
                        <ChevronRight size={14} className="text-ink-muted" aria-hidden />
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {recommended.length > 1 && (
            <section>
              <h2 className="section-title mt-2 lg:mt-0">{t('sport.recommended')}</h2>
              <p className="mt-0.5 mb-3 text-[13px] text-ink-secondary">{t('sport.recommendedHint')}</p>
              <div className={CARD}>
                {recommended.slice(1).map((suggestion) => (
                  <TestCard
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
          )}

        <Panel>
          <PanelHeader title={t('sport.profileTitle', { sport: pick(sport.name, locale) })} note={t('overview.profileHint')} />
          {/* Datenfarbe (Reihe 1) statt Aktionsfarbe. */}
          <div style={{ ['--accent' as string]: 'var(--series-1)' }}>
            <RadarProfile axes={axes} mode="population" locale={locale} disciplineWeights={sport.dimensionWeights} disciplineLabel={pick(sport.name, locale)} />
          </div>
          <OutdatedNote results={data.results} />
        </Panel>
        </div>
      </div>

      <section className="mt-7">
        <h2 className="section-title mb-3">{t('sport.allTests', { sport: pick(sport.name, locale) })}</h2>
        <SegmentedControl<SportFilter>
          label={t('sport.filter')}
          value={filter}
          onChange={setFilter}
          className="rail-fade flex-nowrap overflow-x-auto sm:w-full"
          options={SPORT_FILTERS.map((key) => ({ value: key, label: t(`sport.filters.${key}`) }))}
        />
        <div className={`${CARD} mt-3`}><MoreList
          key={filter}
          grid
          items={allTests}
          limit={6}
          render={(test) => (
            <TestCard
              key={test.slug}
              slug={test.slug}
              results={data.results}
              context={context}
              reminders={reminders}
              reason={pick(additionReason(sport.id, test.slug), locale)}
            />
          )}
        /></div>
      </section>

      {batteries.length > 0 && (
        <RowGroup className="mt-7" title={t('sport.batteries', { sport: pick(sport.name, locale) })}>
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
