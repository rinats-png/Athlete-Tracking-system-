import { useTranslation } from 'react-i18next'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { TestCard } from '@/features/shared/TestCard'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf, reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { disciplineById } from '@/data/sportProfiles'
import { buildDiagnosticProfile } from '@/domain/diagnosticProfile'
import { pick } from '@/i18n/pick'
import { DiaryTodayCard } from './DiaryTodayCard'

/**
 * Die Übersicht, bevor etwas gemessen ist. Eine eigene Datei, weil «Heute» sie als Erstes zeigt: Sie liegt im Startpaket,
 * die Übersicht mit Messwerten (`OverviewScreen`) wird nachgeladen (`tests/startKette.spec.ts`).
 */
export function OverviewStart() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const profile = data.profile
  const context = ratingContextOf(profile)
  const reminders = reminderSettingsOf(profile)
  const plan = buildDiagnosticProfile({
    disciplineId: profile.disciplineId,
    sex: profile.sex,
    birthDate: profile.birthDate,
    results: data.results,
  })
  return (
    <>
      <ScreenHeader eyebrow={t('overview.eyebrow')} title={pick(disciplineById(profile.disciplineId)?.name, locale) ?? t('overview.title')} intro={t('overview.emptyBody')} />
      <h2 className="label-tag mb-2">{t('overview.startTests')}</h2>
      <div className="grid gap-3 md:grid-cols-3">
        {plan.recommendedStart.map((entry) => (
          <TestCard key={entry.slug} slug={entry.slug} results={data.results} context={context} reminders={reminders} />
        ))}
      </div>
      {/* Der leere Bestand ist der Moment, in dem die tägliche Gewohnheit
          beginnt — nicht erst nach der ersten Messung. */}
      <DiaryTodayCard className="mt-4 md:max-w-sm" />
    </>
  )
}

/** Der Titel der Übersicht mit Messwerten, solange sie noch geladen wird. */
export function OverviewTitle() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { profile } = useAppData().data
  const sport = pick(disciplineById(profile.disciplineId)?.name, locale)
  return <ScreenHeader eyebrow={t('overview.eyebrow')} title={profile.firstName || (sport ?? t('overview.noSport'))} intro={sport} />
}
