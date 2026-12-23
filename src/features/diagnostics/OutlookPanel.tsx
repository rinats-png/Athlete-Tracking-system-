import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf, reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { assessPerformance } from '@/domain/performanceAssessment'
import { retestFor, trainingFociOf } from '@/domain/outlook'
import { planEnabled } from '@/domain/planMode'
import { formatDate } from '@/lib/format'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Wie es weitergeht: wann wieder messen, wo man selbst nach Training suchen
 * kann und worauf sich eine Aussage zur Veränderung stützt. Keine
 * Trainingsempfehlung (`domain/outlook.ts`).
 */
export function OutlookPanel({ result }: { result: StoredResult }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, coachMaxAge } = useAppData()
  const retest = retestFor(data.results, result, reminderSettingsOf(data.profile))
  const a = useMemo(
    () => (result.score == null ? null : assessPerformance(data.results, result, { context: ratingContextOf(data.profile), maxAge: coachMaxAge })),
    [data.results, data.profile, result, coachMaxAge],
  )
  const training = planEnabled()
  const foci = training ? trainingFociOf(result.testSlug) : []
  if (!a) return null

  const { basis, missing } = a.reliable
  const reliability =
    basis === 'own' ? t('outlook.reliability.own', { count: a.count - 1 })
    : basis === 'published' ? t('outlook.reliability.published')
    : missing > 0 ? t('outlook.reliability.missing', { count: missing })
    : t('outlook.reliability.none')

  return (
    <Panel className="lg:col-span-2">
      <PanelHeader title={t('outlook.title')} />
      <div className="divide-y divide-line text-[13px] leading-relaxed" data-testid="outlook">
        <section className="px-4 py-3" data-testid="outlook-retest">
          <h3 className="label-tag">{t('outlook.retest.title')}</h3>
          {retest && (
            <>
              <p className="mt-1">{t(retest.own ? 'outlook.retest.own' : 'outlook.retest.preset', { count: retest.intervalDays })}</p>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                {retest.dueDay ? t(retest.due ? 'outlook.retest.due' : 'outlook.retest.from', { date: formatDate(`${retest.dueDay}T12:00:00`, locale) }) : t('outlook.retest.off')}
              </p>
            </>
          )}
          <Button asChild variant="outline" size="sm" className="mt-2">
            <Link to={`/verlauf/erinnerungen?test=${result.testSlug}`}>{t('outlook.retest.change')}</Link>
          </Button>
        </section>
        {training && (
          <section className="px-4 py-3" data-testid="outlook-training">
            <h3 className="label-tag">{t('outlook.training.title')}</h3>
            <p className="mt-1 text-ink-secondary">{t(foci.length ? 'outlook.training.hint' : 'outlook.training.none')}</p>
            {foci.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {foci.map((f) => (
                  <Button key={f} asChild variant="outline" size="sm">
                    <Link to={`/suche?ziel=${f}`} data-testid={`outlook-focus-${f}`}>{t('outlook.training.search', { focus: t(`search.focus.${f}`) })}</Link>
                  </Button>
                ))}
              </div>
            )}
          </section>
        )}
        <section className="px-4 py-3" data-testid="outlook-reliability">
          <h3 className="label-tag">{t('outlook.reliability.title')}</h3>
          <p className="mt-1 text-ink-secondary">{reliability}</p>
        </section>
      </div>
    </Panel>
  )
}
