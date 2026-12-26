import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { RowGroup } from '@/components/ui/Row'
import { TestValueRow } from '@/features/shared/TestRows'
import { useLocale } from '@/features/shared/useLocale'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { dueTests } from '@/domain/reminders'
import { resultMark } from '@/domain/resultCaveats'
import { getTest } from '@/data/testCatalog'
import { motivFuer } from '@/data/motive'
import { formatResultValue } from '@/lib/resultView'
import { pick } from '@/i18n/pick'
import { useAppData } from '@/lib/store/AppDataProvider'
import { CoachSegments } from './CoachSegments'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import type { InsightCategory } from '@/domain/insightEngine'
import { InsightCard } from './InsightCard'
import { useInsightRun } from './useInsightRun'

/**
 * Hinweise — der Eingang der Insight Engine (Master-Spezifikation I, «Insights Inbox»).
 *
 * Priorisiert und ohne Dubletten: zuerst, was ein Gespräch verdient
 * («Review»), dann Auffälliges, dann Informationen. Jeder Hinweis nennt die
 * Regel, die ihn erzeugt hat, und die Daten, auf denen er steht.
 *
 * Neue Hinweise werden beim Öffnen als «gesehen» vermerkt — einmal, beim
 * ersten Zeigen, damit das Zeichen «neu» auf der Übersicht verschwindet.
 */
export function InsightsScreen() {
  const { t } = useTranslation()
  const { run, act } = useInsightRun()
  const { role, data } = useAppData()
  const locale = useLocale()
  // Die fälligen Messungen oben (dieselbe Fälligkeit wie unter «Erinnerungen»).
  const due = dueTests(data.results, reminderSettingsOf(data.profile))
  const overdue = due.filter((d) => d.overdueDays >= 0 && reminderSettingsOf(data.profile).remindersEnabled).sort((a, b) => b.overdueDays - a.overdueDays)
  const top = overdue[0] ?? null
  const latestOf = (slug: string) => data.results.filter((r) => r.testSlug === slug).reduce<(typeof data.results)[number] | null>((a, r) => (a == null || r.performedAt > a.performedAt ? r : a), null)
  const topResult = top ? latestOf(top.slug) : null
  const topMark = topResult ? resultMark(topResult) : null

  // Einmal je Aufruf: alles, was neu angezeigt wird, gilt als gesehen.
  const marked = useRef(false)
  useEffect(() => {
    if (marked.current) return
    marked.current = true
    for (const insight of run.active) if (insight.state === 'new') act(insight, 'seen')
  }, [run.active, act])

  const groups = useMemo(() => {
    const order: InsightCategory[] = ['decision', 'load', 'recovery', 'performance', 'durability', 'adaptation', 'nutrition', 'data_quality']
    return order
      .map((category) => ({ category, items: run.active.filter((i) => i.category === category) }))
      .filter((g) => g.items.length > 0)
  }, [run.active])

  return (
    <>
      <ScreenHeader eyebrow={t('v17.reminders')} title={t('v17.hints')} />

      {top && (
        <PhotoHero className="mb-3" motiv={motivFuer({ bewegung: top.slug, ansicht: 'held' })} chip={t('v17.dueSince', { count: top.overdueDays })} title={pick(getTest(top.slug)?.name, locale) ?? top.slug} sub={topResult ? [t('v17.lastValue', { value: formatResultValue(topResult, locale, data.profile.unitSystem) }), topMark && t(topMark)].filter(Boolean).join(' · ') : undefined} to={`/verlauf/erinnerungen?test=${top.slug}`} go={t('v17.planRepeat')} />
      )}
      {overdue.length > 1 && (
        <RowGroup className="mb-3" title={t('v17.moreTests')}>
          {overdue.slice(1, 3).map((d) => <TestValueRow key={d.slug} slug={d.slug} result={latestOf(d.slug)} />)}
        </RowGroup>
      )}
      <Button asChild variant="secondary" size="lg" className="mb-5 w-full">
        <Link to="/verlauf/erinnerungen">
          {t('v17.manage')}
          <Bell size={18} aria-hidden />
        </Link>
      </Button>
      {role !== 'coach' && <CoachSegments active="/hinweise" />}
      <p className="mb-3 max-w-[62ch] text-[13px] text-ink-secondary">{t('hints.intro')}</p>

      {run.active.length === 0 ? (
        <EmptyState title={t('hints.emptyTitle')} body={t('hints.emptyBody')} />
      ) : (
        groups.map((g) => (
          <Panel key={g.category} className="mb-4" data-testid={`hints-${g.category}`}>
            <PanelHeader title={t(`hints.category.${g.category}`)} />
            <ul className="divide-y divide-line">
              {g.items.map((insight) => (
                <InsightCard key={insight.key} insight={insight} onAction={(a) => act(insight, a)} />
              ))}
            </ul>
          </Panel>
        ))
      )}

      {run.acknowledged.length > 0 && (
        <Panel className="mb-4">
          <PanelHeader title={t('hints.done')} note={t('hints.doneWhy')} />
          <ul className="divide-y divide-line opacity-80">
            {run.acknowledged.map((insight) => (
              <InsightCard key={insight.key} insight={insight} compact />
            ))}
          </ul>
        </Panel>
      )}

      <p className="mb-6 max-w-[62ch] text-[12px] leading-relaxed text-ink-muted">
        {run.suppressed > 0 && `${t('hints.suppressed', { count: run.suppressed })} `}
        {t('hints.noAdvice')}
      </p>
    </>
  )
}
