import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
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
  const { data } = useAppData()
  const retest = retestFor(data.results, result, reminderSettingsOf(data.profile))
  const training = planEnabled()
  const foci = training ? trainingFociOf(result.testSlug) : []
  if (result.score == null) return null

  return (
    <div className="space-y-3" data-testid="outlook">
      {/* Der nächste Schritt: erneut messen. Darunter, wo man selbst nach Training sucht. */}
      <section className="rounded-[var(--radius-card)] bg-[var(--k-tone-ok)] p-[18px] text-[var(--k-tone-ok-ink)]" data-testid="outlook-retest">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 className="text-[17px] font-bold">{t('result.retestTitle')}</h2>
        </div>
        <Button asChild variant="primary" size="md" className="mt-3 h-auto min-h-12 w-full py-2 text-center whitespace-normal">
          <Link to={`/verlauf/erinnerungen?test=${result.testSlug}`} data-testid="outlook-plan">
            {t('result.planRetest')}
            <ArrowRight size={15} aria-hidden />
          </Link>
        </Button>
        {retest && (
          <p className="mt-3 text-[13px] leading-relaxed">
            <span className="font-semibold">{t(retest.own ? 'outlook.retest.own' : 'outlook.retest.preset', { count: retest.intervalDays })}</span>{' '}
            {retest.dueDay ? t(retest.due ? 'outlook.retest.due' : 'outlook.retest.from', { date: formatDate(`${retest.dueDay}T12:00:00`, locale) }) : t('outlook.retest.off')}
          </p>
        )}
        <p className="mt-1 text-[13px] leading-relaxed" data-testid="development-retest">{t('development.retest')}</p>
        <p className="mt-1 text-[13px] leading-relaxed">{t('result.retestBody')}</p>
      </section>
      {training && (
        <Panel className="p-[18px] text-[13px] leading-relaxed">
          <section data-testid="outlook-training">
            <h2 className="text-[17px] font-bold">{t('outlook.training.title')}</h2>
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
        </Panel>
      )}
    </div>
  )
}

/** Worauf sich eine Aussage zur Veränderung stützt, in einem Satz; null ohne Wert. */
export function useReliabilityText(result: StoredResult): string | null {
  const { t } = useTranslation()
  const { data, coachMaxAge } = useAppData()
  const a = useMemo(
    () => (result.score == null ? null : assessPerformance(data.results, result, { context: ratingContextOf(data.profile), maxAge: coachMaxAge })),
    [data.results, data.profile, result, coachMaxAge],
  )
  if (!a) return null
  const { basis, missing } = a.reliable
  return basis === 'own' ? t('outlook.reliability.own', { count: a.count - 1 })
    : basis === 'published' ? t('outlook.reliability.published')
    : missing > 0 ? t('outlook.reliability.missing', { count: missing })
    : t('outlook.reliability.none')
}

/** Dieselbe Aussage mit Überschrift: steht unter «Wie genau ist das Ergebnis?». */
export function OutlookReliability({ result }: { result: StoredResult }) {
  const { t } = useTranslation()
  const reliability = useReliabilityText(result)
  if (!reliability) return null

  return (
    <section className="px-4 pb-3 text-[13px] leading-relaxed" data-testid="outlook-reliability">
      <h3 className="text-[15px] font-semibold">{t('outlook.reliability.title')}</h3>
      <p className="mt-1 text-ink-secondary">{reliability}</p>
    </section>
  )
}
