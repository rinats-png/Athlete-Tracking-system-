import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarClock } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { planRetest, plannedRetests, dueTests } from '@/domain/reminders'
import { formatDate } from '@/lib/format'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'

/** Auswahl in Wochen — eine Bedienvorgabe der App, keine Trainingsempfehlung. */
const WEEKS = [4, 6, 8, 12]

/**
 * «Wiederholung planen» zu einem Test. Gerechnet wird ab der letzten Messung;
 * ein Abstand, dessen Termin schon vorbei wäre, wird nicht angeboten.
 */
export function PlanRetest({ slug, className, embedded = false }: { slug: string; className?: string; /** Als Abschnitt in einer Karte, die den Test schon nennt. */ embedded?: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, saveProfile } = useAppData()
  const settings = reminderSettingsOf(data.profile)
  const state = dueTests(data.results, settings).find((d) => d.slug === slug)
  if (!state) return null
  const planned = plannedRetests(data.results, settings).find((d) => d.slug === slug)
  const elapsed = Math.floor((Date.now() - new Date(state.lastPerformedAt).getTime()) / 86_400_000)
  const options = WEEKS.filter((w) => w * 7 > elapsed)

  const body = (
      <>
        <p className="text-[12px] text-ink-secondary">
          {options.length > 0 ? t('retest.since', { date: formatDate(state.lastPerformedAt, locale) }) : t('retest.tooOld', { date: formatDate(state.lastPerformedAt, locale) })}
        </p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={t('retest.title')}>
          {options.map((w) => (
            <Button
              key={w}
              variant={planned?.intervalDays === w * 7 ? 'primary' : 'outline'}
              size="md"
              aria-pressed={planned?.intervalDays === w * 7}
              data-testid={`retest-weeks-${w}`}
              onClick={() => saveProfile(planRetest(slug, w * 7, settings))}
            >
              {t('retest.weeks', { n: w })}
            </Button>
          ))}
          {options.length === 0 && (
            <Button asChild variant="primary" size="md">
              <Link to={`/tests/${slug}`}>{t('retest.now')}</Link>
            </Button>
          )}
        </div>
        {planned && (
          <p className="mt-2 flex items-start gap-2 text-[13px]" role="status" data-testid="retest-planned">
            <CalendarClock size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              {t(planned.overdueDays >= 0 ? 'retest.due' : 'retest.planned', { date: formatDate(planned.dueOn, locale) })}
              {!settings.remindersEnabled && ` ${t('retest.off')}`}
            </span>
          </p>
        )}
        <Link to="/verlauf/erinnerungen" data-testid="retest-manage" className="mt-1 inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">
          {t('retest.manage')}
        </Link>
      </>
  )
  if (embedded)
    return (
      <div className={className} data-testid="plan-retest">
        <h3 className="label-tag mb-1">{t('retest.title')}</h3>
        {body}
      </div>
    )
  return (
    <Panel className={className} data-testid="plan-retest">
      <PanelHeader title={t('retest.title')} subtitle={pick(getTest(slug)?.name, locale)} />
      <div className="px-4 pb-4">{body}</div>
    </Panel>
  )
}
