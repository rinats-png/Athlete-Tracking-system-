import { testTrend } from '@/domain/analytics'
import { comparableResults } from '@/domain/change'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Trash2, TrendingUp } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { TrendChart } from '@/components/charts/TrendChart'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { RecentTests } from '@/features/dashboard/RecentTests'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isFineDistance, toSummaries } from '@/lib/resultView'
import { Row, RowGroup } from '@/components/ui/Row'
import { TestThumb } from '@/features/shared/TestRows'
import type { TestCategory } from '@/types/domain'
import { HistoryFilters } from './HistoryFilters'
import { PersonalBests } from './PersonalBests'
import { EMPTY_QUERY, queryHistory, type HistoryQuery } from '@/domain/historyQuery'
import { getTest, testOf } from '@/data/testCatalog'
import { formatDate, formatMeasurement } from '@/lib/format'
import { pick } from '@/i18n/pick'
import { VariantMark } from '@/features/shared/VariantFields'
import { MethodMark } from '@/features/shared/MethodMark'
import { DirectionNote } from '@/features/shared/DirectionNote'
import { ExcludedNote } from '@/features/shared/ExcludedNote'
import { WithoutValueList } from '@/features/shared/WithoutValueList'
import { useLocale } from '@/features/shared/useLocale'
import { resultMark } from '@/domain/resultCaveats'

const PAGE = 30

export function HistoryScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, deleteResult } = useAppData()
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const [query, setQuery] = useState<HistoryQuery>(EMPTY_QUERY)

  /** Gefilterte Auswahl. Dieselbe Funktion nutzt auch der Bericht. */
  const filtered = useMemo(() => queryHistory(data, query, locale), [data, query, locale])

  const summaries = useMemo(() => toSummaries(filtered, locale), [filtered, locale])

  /** Nur Tests mit mindestens zwei Messungen ergeben einen Verlauf. */
  const trendable = useMemo(() => {
    const counts = new Map<string, number>()
    for (const r of data.results) counts.set(r.testSlug, (counts.get(r.testSlug) ?? 0) + 1)
    return [...counts.entries()]
      .filter(([, n]) => n >= 2)
      .map(([slug]) => getTest(slug))
      .filter((x): x is NonNullable<typeof x> => x != null)
      .sort((a, b) => a.sortOrder - b.sortOrder)
  }, [data.results])

  const [all, setAll] = useState(false)
  /** Die zwei häufigsten Kategorien als Schnellwahl. */
  const categories = useMemo(() => {
    const counts = new Map<TestCategory, number>()
    for (const r of data.results) {
      const c = getTest(r.testSlug)?.category
      if (c) counts.set(c, (counts.get(c) ?? 0) + 1)
    }
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([c]) => c)
  }, [data.results])

  const activeSlug = selectedSlug ?? trendable[0]?.slug ?? null
  const comparable = useMemo(() => (activeSlug ? comparableResults(data.results, activeSlug) : []), [data.results, activeSlug])
  const activeTest = activeSlug ? testOf(activeSlug, comparable[0]?.values) : null

  // Eine Kurve verbindet nur Messungen unter demselben Protokoll.
  const points = useMemo(() => comparable.map((r) => ({ performedAt: r.performedAt, value: r.score as number })), [comparable])
  const line = useMemo(() => (activeSlug ? testTrend(data.results, activeSlug).line : null), [data.results, activeSlug])

  if (data.results.length === 0) {
    return <EmptyState title={t('history.emptyTitle')} body={t('history.emptyBody')} />
  }

  const byDate = query.sort === 'newest' || query.sort === 'oldest'
  const rows = all ? summaries : summaries.slice(0, PAGE)
  const groups = new Map<string, typeof summaries>()
  for (const s of rows) {
    const key = byDate ? new Date(s.performedAt).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) : ''
    groups.set(key, [...(groups.get(key) ?? []), s])
  }

  return (
    <div className="mx-auto max-w-3xl">
      <ScreenHeader
        eyebrow={`${t('nav.history')} / ${t('history.count', { count: data.results.length })}`}
        title={t('history.valuesTitle')}
        action={
          <Button asChild variant="outline" size="md">
            <Link to="/analyse">
              <TrendingUp size={15} aria-hidden />
              {t('analysis.title')}
            </Link>
          </Button>
        }
      />

      <HistoryFilters
        query={query}
        onChange={(patch) => setQuery((q) => ({ ...q, ...patch }))}
        assessments={data.assessments}
        resultCount={filtered.length}
        categories={categories}
      />

      {[...groups].map(([month, items]) => (
        <RowGroup key={month} title={month || undefined} className="mb-5" testId="history-month">
          {items.map((s) => {
            const value = formatMeasurement(s.value, s.unit, locale, data.profile.unitSystem, isFineDistance(s.slug))
            return (
              <Row
                key={s.id}
                to={`/ergebnis/${s.id}`}
                lead={<TestThumb slug={s.slug} category={s.category} />}
                title={s.name}
                sub={
                  <>
                    {formatDate(s.performedAt, locale)}
                    {s.mark && ` · ${t(s.mark)}`}
                  </>
                }
                value={<span className="readout font-semibold whitespace-nowrap text-ink">{value.value} {value.unit}</span>}
              />
            )
          })}
        </RowGroup>
      ))}
      {summaries.length > PAGE && !all && (
        <Button variant="outline" size="lg" className="mb-5 w-full" onClick={() => setAll(true)}>
          {t('tests.showMore', { count: summaries.length - PAGE })}
        </Button>
      )}
      <WithoutValueList results={filtered} profile={data.profile} className="panel mb-5" />

      <PersonalBests results={data.results} locale={locale} />

      {activeTest && points.length >= 2 && (
        <Panel className="mb-4">
          <PanelHeader
            className="flex-wrap"
            title={t('dashboard.trend')}
            subtitle={`${pick(activeTest.name, locale)} · ${activeTest.primaryUnit}`}
            action={
              trendable.length > 1 ? (
                <select
                  aria-label={t('history.chooseTest')}
                  value={activeSlug ?? ''}
                  onChange={(e) => setSelectedSlug(e.target.value)}
                  className="h-11 max-w-full rounded-pill border border-line bg-surface-sunken px-2 text-[16px]"
                >
                  {trendable.map((test) => (
                    <option key={test.slug} value={test.slug}>
                      {pick(test.name, locale)}
                    </option>
                  ))}
                </select>
              ) : undefined
            }
          />
          <div className="px-2 py-3">
            {/* Datenfarbe (Reihe 1) statt Aktionsfarbe. */}
            <div style={{ ['--accent' as string]: 'var(--series-1)' }}>
              <TrendChart
                line={line}
                points={points}
                unit={activeTest.primaryUnit}
                locale={locale}
                label={pick(activeTest.name, locale)}
                height={220}
              />
            </div>
            <div className="px-2"><DirectionNote slug={activeTest.slug} /></div>
            <ExcludedNote results={data.results} comparable={comparable} className="px-2 pt-2 text-[12px] text-ink-muted" />
          </div>
        </Panel>
      )}

      {/* Veränderung und RPE je Messung: für den, der die Tabelle will. */}
      <details open className="panel mb-4">
        <summary className="flex min-h-14 cursor-pointer items-center px-4 text-[16px] font-semibold">{t('history.allResults')}</summary>
        <RecentTests tests={summaries} locale={locale} />
      </details>

      <details className="panel">
        <summary className="flex min-h-14 cursor-pointer items-center px-4 text-[16px] font-semibold">{t('history.manage')}</summary>
        <p className="px-4 pb-2 text-[13px] text-ink-secondary">{t('history.manageHint')}</p>
        <ul className="divide-y divide-line border-t border-line">
          {data.results.slice(0, 30).map((result) => {
            const test = getTest(result.testSlug)
            return (
              <li key={result.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold [overflow-wrap:anywhere]">{pick(test?.name, locale) ?? result.testSlug}</p>
                  <p className="text-[12px] text-ink-muted">
                    {formatDate(result.performedAt, locale)}
                    {resultMark(result) && ` · ${t(resultMark(result)!)}`}
                    <MethodMark result={result} />
                    <VariantMark result={result} />
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('history.deleteResult', {
                    test: pick(test?.name, locale) ?? result.testSlug,
                  })}
                  onClick={() => deleteResult(result.id)}
                >
                  <Trash2 size={14} aria-hidden />
                </Button>
              </li>
            )
          })}
        </ul>
      </details>
    </div>
  )
}
