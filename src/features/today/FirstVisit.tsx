import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { loadExtra } from '@/i18n'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { SportHero } from '@/components/ui/SportHero'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { DiaryTodayCard } from '@/features/overview/DiaryTodayCard'
import { useLocale } from '@/features/shared/useLocale'
import { timeSummary } from '@/features/tests/timeText'
import { useAppData } from '@/lib/store/AppDataProvider'
import { disciplineById } from '@/data/sportProfiles'
import { testThumbImage } from '@/data/testImages'
import { buildDiagnosticProfile } from '@/domain/diagnosticProfile'
import { describeTest } from '@/domain/testModel'
import { timeNeeded } from '@/domain/testPreparation'
import { pick } from '@/i18n/pick'

/** Zeitbedarf aus der Anleitung des Tests, samt Aufwärmhinweis; ohne Angabe dort entfällt er. */
function duration(slug: string, t: TFunction): string | null {
  const time = timeNeeded(slug)
  // Die Texte liegen im Zusatzteil: bis er da ist, entfällt die Zeile.
  if (!time || !t('prep.time.noWarmup', { defaultValue: '' })) return null
  return [timeSummary(time, t), time.noWarmup ? t('prep.time.noWarmup') : ''].filter(Boolean).join(' · ') || null
}

/**
 * Erster Besuch: noch kein Ergebnis mit Wert. Eine Aussage, der erste Test mit
 * Zeitbedarf und Ausrüstung aus dem Katalog, darunter die Einstiegstests der
 * Sportart (`buildDiagnosticProfile`). Der Tageseintrag bleibt erreichbar.
 */
export default function FirstVisit() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  useEffect(() => void loadExtra(), [])
  const profile = data.profile
  const discipline = disciplineById(profile.disciplineId)
  const starts = buildDiagnosticProfile({ disciplineId: profile.disciplineId, sex: profile.sex, birthDate: profile.birthDate, results: data.results })
    .recommendedStart.flatMap((entry) => describeTest(entry.slug) ?? [])
  const first = starts[0]

  return (
    <>
      <div data-testid="today-measure" data-state="first">
        <SportHero
          testId="today-measure-card"
          goTestId="today-measure-go"
          disciplineId={discipline?.id ?? null}
          categoryId={discipline?.categoryId ?? null}
          chip={pick(discipline?.name, locale) ?? t('athleteToday.measure.first.chip')}
          title={t('athleteToday.start.first.title')}
          to={first ? `/tests/${first.slug}` : '/diagnostik'}
          go={t('athleteToday.start.first.go')}
        >
          {first && (
            <dl className="mt-3 text-[14px] leading-snug sm:max-w-[22rem]" data-testid="first-step">
              <dt className="font-semibold">{t('athleteToday.start.first.step', { name: pick(first.test.name, locale) })}</dt>
              {duration(first.slug, t) && <dd className="mt-1 text-ink-secondary">{duration(first.slug, t)}</dd>}
              <dd className="mt-0.5 text-ink-secondary">{pick(first.test.equipment, locale)}</dd>
            </dl>
          )}
          <p className="mt-2 text-[12px] leading-snug text-ink-secondary">{t('athleteToday.measure.first.sub')}</p>
        </SportHero>
      </div>

      {starts.length > 0 && (
        <RowGroup flat className="mt-8" title={t('overview.startTests')} testId="overview-start">
          {starts.map((model) => (
            <Row
              key={model.slug}
              to={`/tests/${model.slug}`}
              lead={<RowThumb image={testThumbImage(model.slug)} />}
              title={pick(model.test.name, locale)}
              sub={<>{t(`categories.${model.test.category}`)}{duration(model.slug, t) && <span className="block">{duration(model.slug, t)}</span>}</>}
            />
          ))}
        </RowGroup>
      )}

      <Link to="/diagnostik" data-testid="first-all" className="mt-1 mr-5 inline-flex min-h-11 items-center text-[14px] font-semibold text-accent-text">{t('athleteToday.start.first.all')}</Link>

      {data.results.length > 0 && (
        <Link to="/verlauf/werte" className="mt-3 inline-flex min-h-11 items-center text-[14px] font-semibold text-accent-text">{t('overview.recent')}</Link>
      )}

      <DiaryTodayCard className="mt-8" />
    </>
  )
}
