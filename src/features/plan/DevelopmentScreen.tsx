import { ratingContextOf } from '@/domain/referenceSelection'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { AREA_IMAGES, sessionImage } from '@/data/visuals'
import { Thumb } from '@/components/ui/PhotoCard'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { planMode } from '@/domain/planMode'
import { developmentOf } from '@/domain/development'
import { verdictLine } from '@/features/plan/planText'
import { heldText } from '@/features/shared/situationText'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import { formatDate } from '@/lib/format'
import { localDay } from '@/domain/diary'
import { ArrowRight, LineChart } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { RowGroup } from '@/components/ui/Row'
import { InfoCard } from '@/features/shared/InfoCard'
import { TestValueRow } from '@/features/shared/TestRows'

/** Langzeitentwicklung (Trainingsbereich Etappe 14): Blöcke nebeneinander, Beständigkeit je Woche. Keine Prognose. */
export function DevelopmentScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, trainingBlocks } = useAppData()
  const today = localDay()
  const dev = useMemo(() => developmentOf(trainingBlocks, data.results, today, ratingContextOf(data.profile)), [trainingBlocks, data.results, today, data.profile])

  if (planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off') return <EmptyState title={t('plan.title')} body={t('plan.off')} />
  if (trainingBlocks.length === 0) {
    // Ansicht 036: Hinweis, ein Weg, die letzten Messungen je Test.
    const latest = [...new Map([...data.results].sort((a, b) => a.performedAt.localeCompare(b.performedAt)).map((r) => [r.testSlug, r])).values()].sort((a, b) => b.performedAt.localeCompare(a.performedAt)).slice(0, 3)
    return (
      <div data-testid="dev-empty" className="lg:max-w-[640px]">
        <ScreenHeader eyebrow={t('tr17.planEyebrow')} title={t('dev.title')} />
        <InfoCard title={t('tr17.noBlock')} icon={<LineChart aria-hidden />}>{t('tr17.noBlockBody')}</InfoCard>
        <Button asChild variant="primary" size="lg" className="mt-3 w-full">
          <Link to="/plan/waehlen">{t('tr17.pickPlan')}<ArrowRight size={18} aria-hidden /></Link>
        </Button>
        {latest.length > 0 && (
          <RowGroup title={t('tr17.yourMeasures')} className="mt-5">
            {latest.map((r) => <TestValueRow key={r.id} slug={r.testSlug} result={r} />)}
          </RowGroup>
        )}
      </div>
    )
  }
  const max = Math.max(1, ...dev.weeks.map((w) => w.done))
  const testName = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug

  return (
    <div data-testid="plan-development">
      <ScreenHeader eyebrow={t('planHub.eyebrow')} title={t('dev.title')} intro={t('dev.intro')} image={AREA_IMAGES.development} />

      <Panel className="mb-4" data-testid="dev-weeks">
        <PanelHeader title={t('dev.weeksTitle', { n: dev.weeks.length })} subtitle={t('dev.total', { n: dev.totalDone })} />
        <ul className="space-y-1.5 px-4 pb-4">
          {dev.weeks.map((w) => (
            <li key={w.weekStart} className="flex items-center gap-3 text-[12px]" data-testid={`dev-week-${w.weekStart}`} data-done={w.done}>
              <span className="w-14 shrink-0 text-ink-secondary">{new Date(`${w.weekStart}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })}</span>
              <span className="h-3 flex-1 overflow-hidden rounded-pill bg-surface-sunken" aria-hidden>
                <span className="block h-full rounded-pill bg-accent" style={{ width: `${(w.done / max) * 100}%` }} />
              </span>
              <span className="w-6 text-right">{w.done}</span>
            </li>
          ))}
        </ul>
        <p className="border-t border-line px-4 py-3 text-[13px] leading-snug text-ink-secondary">{t('dev.weeksNote')}</p>
      </Panel>

      <Panel data-testid="dev-blocks">
        <PanelHeader title={t('dev.blocksTitle')} />
        <ul>
          {dev.blocks.map(({ block, report, measured, open }) => (
            <li key={block.id} className="flex gap-3 border-t border-line px-4 py-3 first:border-t-0" data-testid={`dev-block-${block.id}`}>
              <Thumb src={block.sessions.find((x) => !x.removed) ? sessionImage(block.sessions.find((x) => !x.removed)!) : AREA_IMAGES.development} />
              <div className="min-w-0 flex-1">
              <p className="font-display text-[15px] font-semibold">{block.name || t(`plan.phase.${block.phase}`)}<span className="ml-2 text-[12px] font-normal text-ink-secondary">{t(block.status === 'active' ? 'dev.active' : block.status === 'paused' ? 'record.status.paused' : 'dev.closed')}</span></p>
              <p className="text-[12px] text-ink-secondary">{formatDate(block.startDay, locale)} · {t('tpl.weeksTotal', { n: block.weeks })} · {t('block.report.count', { done: report.done, planned: report.planned })}</p>
              {report.metrics.length === 0 ? (
                <p className="mt-1 text-[13px] text-ink-secondary">{t('block.report.noMetrics')}</p>
              ) : (
                <ul className="mt-1 text-[13px]">
                  {report.metrics.map((m) => (
                    <li key={m.metric} data-testid={`dev-metric-${block.id}-${m.metric}`}><span className="font-medium">{testName(m.metric)}</span>: {verdictLine(m, report.finished, t, locale)}{m.report?.held && ` ${heldText(m.metric, m.report.held, t, locale)}`}</li>
                  ))}
                </ul>
              )}
              {open > 0 && measured > 0 && <p className="mt-1 text-[12px] text-ink-muted">{t('dev.partial', { measured, open })}</p>}
              </div>
            </li>
          ))}
        </ul>
        <p className="border-t border-line px-4 py-3 text-[13px] leading-snug text-ink-secondary">{t('dev.note')}</p>
      </Panel>
    </div>
  )
}
