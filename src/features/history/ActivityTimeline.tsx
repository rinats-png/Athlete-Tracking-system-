import { useMemo, useState } from 'react'
import { Activity, ClipboardCheck, Dumbbell, Flag, Video } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Row, RowThumb } from '@/components/ui/Row'
import { getTest } from '@/data/testCatalog'
import { activityTimeline, TIMELINE_CATEGORIES, type TimelineCategory, type TimelineEntry } from '@/domain/activityTimeline'
import { useBilling } from '@/features/billing/BillingProvider'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { formatDate, formatDuration, formatMeasurement, formatNumber } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'

const INITIAL_LIMIT = 12
const icons = { training: Dumbbell, test: Activity, benchmark: ClipboardCheck, competition: Flag, video: Video }

export function ActivityTimeline() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, workouts, diary, activities, routineHistory, benchmarks, competitionLab, motionEntries } = useAppData()
  const { can } = useBilling()
  const canSeeLog = can('trainingLog')
  const canSeeRuns = can('runAnalysis')
  const [category, setCategory] = useState<TimelineCategory | 'all'>('all')
  const [limit, setLimit] = useState(INITIAL_LIMIT)
  const timeline = useMemo(() => activityTimeline({
    workouts: canSeeLog ? workouts : [],
    routines: routineHistory,
    diary,
    activities: canSeeRuns ? activities : [],
    results: data.results,
    benchmarks,
    baselines: competitionLab?.baselines ?? [],
    motion: motionEntries,
  }), [canSeeLog, canSeeRuns, workouts, routineHistory, diary, activities, data.results, benchmarks, competitionLab?.baselines, motionEntries])
  const filtered = category === 'all' ? timeline : timeline.filter((event) => event.category === category)
  const minutes = (value: number | null) => value == null ? undefined : `${formatNumber(value, locale, 0)} min`
  const showDay = (day: string) => {
    const noon = `${day}T12:00:00`
    return Number.isNaN(Date.parse(noon)) ? day : formatDate(noon, locale)
  }

  function display(entry: TimelineEntry): { title: string; to: string; details?: string } {
    switch (entry.category) {
      case 'training':
        if (entry.source === 'activity') return {
          title: entry.record.name || t(`runs.sport.${entry.record.sport}`),
          to: '/analyse/laeufe',
          details: [t('activityTimeline.imported'), entry.record.movingS == null ? null : formatDuration(Math.round(entry.record.movingS))].filter(Boolean).join(' · '),
        }
        if (entry.source === 'diary') return {
          title: t(`diary.sessions.kinds.${entry.record.kind}`),
          to: '/tagebuch',
          details: minutes(entry.record.durationMin),
        }
        return {
          title: entry.record.title || t('activityTimeline.categories.training'),
          to: entry.source === 'routine' ? '/plan/frei/neu' : '/training',
          details: minutes(entry.record.durationMin),
        }
      case 'test': {
        const test = getTest(entry.record.testSlug)
        const score = test && entry.record.score != null ? formatMeasurement(entry.record.score, test.primaryUnit, locale, data.profile.unitSystem) : null
        return {
          title: pick(test?.name, locale) ?? entry.record.testSlug,
          to: `/ergebnis/${encodeURIComponent(entry.record.id)}`,
          details: score ? [score.value, score.unit].filter(Boolean).join(' ') : undefined,
        }
      }
      case 'benchmark':
        return {
          title: entry.benchmark.title,
          to: `/plan/benchmarks?${new URLSearchParams({ benchmark: entry.benchmark.id, attempt: entry.record.id })}`,
          details: [t('benchmarkTraining.version', { number: entry.record.protocolVersion }), t(`benchmarkTraining.status.${entry.record.status}`)].join(' · '),
        }
      case 'competition':
        return { title: entry.record.title, to: '/wettkampf' }
      case 'video':
        return {
          title: t(entry.record.kind === 'gait' ? 'gait.title' : 'barPath.title'),
          to: entry.record.kind === 'gait' ? '/training/laufanalyse' : '/plan/hantelweg',
          details: t('motionLog.unvalidated'),
        }
    }
  }

  return (
    <Panel className="mb-4" data-testid="activity-timeline">
      <PanelHeader title={t('activityTimeline.title')} action={(
        <label className="grid gap-1 text-sm text-ink-secondary">
          <span className="sr-only">{t('activityTimeline.filter')}</span>
          <select
            className="min-h-11 max-w-[11rem] rounded-soft border border-line-strong bg-surface-sunken px-2 text-base text-ink"
            value={category}
            onChange={(event) => { setCategory(event.target.value as TimelineCategory | 'all'); setLimit(INITIAL_LIMIT) }}
          >
            {(['all', ...TIMELINE_CATEGORIES] as const).map((value) => <option key={value} value={value}>{t(`activityTimeline.categories.${value}`)}</option>)}
          </select>
        </label>
      )} />
      {filtered.length === 0
        ? <p role="status" className="px-4 pb-4 text-sm text-ink-secondary">{t('activityTimeline.empty')}</p>
        : <ol className="divide-y divide-line px-4" aria-label={t('activityTimeline.title')}>
            {filtered.slice(0, limit).map((event) => {
              const { title, to, details } = display(event)
              const Icon = icons[event.category]
              return <li key={event.key} data-timeline-category={event.category}>
                <Row title={title} to={to} lead={<RowThumb><Icon aria-hidden /></RowThumb>} sub={(
                  <>
                    <time dateTime={event.day}>{showDay(event.day)}</time>
                    {' · '}{t(`activityTimeline.categories.${event.category}`)}
                    {details && <>{' · '}{details}</>}
                  </>
                )} />
              </li>
            })}
          </ol>}
      {filtered.length > limit && <div className="px-4 pb-3">
        <Button type="button" variant="ghost" onClick={() => setLimit((value) => value + INITIAL_LIMIT)}>{t('activityTimeline.more')}</Button>
      </div>}
    </Panel>
  )
}
