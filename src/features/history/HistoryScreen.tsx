import { testTrend } from '@/domain/analytics'
import { comparableResults } from '@/domain/change'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search, SlidersHorizontal, Trash2, TrendingUp } from 'lucide-react'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { MoreList, TestValueRow } from '@/features/shared/TestRows'
import { searchWorthwhile } from '@/domain/historyQuery'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { TrendChart } from '@/components/charts/TrendChart'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { RecentTests } from '@/features/dashboard/RecentTests'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAppData } from '@/lib/store/AppDataProvider'
import { toSummaries } from '@/lib/resultView'
import { HistoryFilters } from './HistoryFilters'
import { PersonalBests } from './PersonalBests'
import { EMPTY_QUERY, queryHistory, type HistoryQuery } from '@/domain/historyQuery'
import { getTest, testOf } from '@/data/testCatalog'
import { formatDate } from '@/lib/format'
import { pick } from '@/i18n/pick'
import { VariantMark } from '@/features/shared/VariantFields'
import { MethodMark } from '@/features/shared/MethodMark'
import { DirectionNote } from '@/features/shared/DirectionNote'
import { ExcludedNote } from '@/features/shared/ExcludedNote'
import { WithoutValueList } from '@/features/shared/WithoutValueList'
import { useLocale } from '@/features/shared/useLocale'
import { resultMark } from '@/domain/resultCaveats'

export function HistoryScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, deleteResult } = useAppData()
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const [query, setQuery] = useState<HistoryQuery>(EMPTY_QUERY)

  /** Gefilterte Auswahl. Dieselbe Funktion nutzt auch der Bericht. */
  const filtered = useMemo(() => queryHistory(data, query, locale), [data, query, locale])

  // Schnellwahl des Entwurfs über der Liste; die feinen Filter liegen hinter dem Filterzeichen.
  const [area, setArea] = useState<'all' | 'strength' | 'endurance'>('all')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const listed = useMemo(() => {
    const inArea = (slug: string) => {
      const category = getTest(slug)?.category
      return area === 'all' || (area === 'strength' ? category === 'max_strength' || category === 'strength_endurance' : category === 'endurance')
    }
    return filtered.filter((r) => inArea(r.testSlug))
  }, [filtered, area])
  const months = useMemo(() => {
    const groups: [string, typeof listed][] = []
    for (const r of listed) {
      const key = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(r.performedAt))
      const last = groups[groups.length - 1]
      if (last?.[0] === key) last[1].push(r)
      else groups.push([key, [r]])
    }
    return groups
  }, [listed, locale])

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

  const activeSlug = selectedSlug ?? trendable[0]?.slug ?? null
  const comparable = useMemo(() => (activeSlug ? comparableResults(data.results, activeSlug) : []), [data.results, activeSlug])
  const activeTest = activeSlug ? testOf(activeSlug, comparable[0]?.values) : null

  // Eine Kurve verbindet nur Messungen unter demselben Protokoll.
  const points = useMemo(() => comparable.map((r) => ({ performedAt: r.performedAt, value: r.score as number })), [comparable])
  const line = useMemo(() => (activeSlug ? testTrend(data.results, activeSlug).line : null), [data.results, activeSlug])

  if (data.results.length === 0) {
    return <EmptyState title={t('history.emptyTitle')} body={t('history.emptyBody')} />
  }

  return (
    <>
      <ScreenHeader eyebrow={`${t('nav.history')} / ${t('history.count', { count: data.results.length })}`} title={t('v17.valuesTitle')} />

      <div className="mb-3 flex items-center gap-2 rounded-[var(--radius-card)] bg-surface px-3 shadow-[var(--elev-1)] focus-within:outline-2 focus-within:outline-accent">
        <Search size={18} aria-hidden className="shrink-0 text-ink-muted" />
        {searchWorthwhile() ? (
          <input type="search" aria-label={t('history.search')} value={query.search} placeholder={t('v17.searchValues')} onChange={(e) => setQuery((q) => ({ ...q, search: e.target.value }))} className="h-12 min-w-0 flex-1 bg-transparent text-[16px] outline-none" />
        ) : <span className="h-12 flex-1" />}
        <button type="button" aria-label={t('v17.filter')} aria-expanded={filtersOpen} data-testid="history-filter-toggle" onClick={() => setFiltersOpen((v) => !v)} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink-secondary">
          <SlidersHorizontal size={18} aria-hidden />
        </button>
      </div>
      {filtersOpen && (
        <HistoryFilters
          searchAbove
          query={query}
          onChange={(patch) => setQuery((q) => ({ ...q, ...patch }))}
          assessments={data.assessments}
          resultCount={filtered.length}
        />
      )}
      <SegmentedControl<'all' | 'strength' | 'endurance'>
        label={t('v17.valuesTitle')}
        value={area}
        onChange={setArea}
        className="mb-4"
        options={[{ value: 'all', label: t('tests.all') }, { value: 'strength', label: t('diag.areaTitle.strength') }, { value: 'endurance', label: t('dimensions.endurance') }]}
      />

      <div className="mb-4 space-y-4" data-testid="history-months">
        {months.map(([month, rows]) => (
          <MoreList key={month} title={month} limit={5} items={rows} render={(r) => <TestValueRow key={r.id} slug={r.testSlug} result={r} />} />
        ))}
      </div>

      <PersonalBests results={data.results} locale={locale} />

      <div className="grid gap-4 lg:grid-cols-5 [&>*]:min-w-0">
        {activeTest && points.length >= 2 && (
          <Panel className="lg:col-span-5">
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

        <Panel className="lg:col-span-5">
          <PanelHeader title={t('history.allResults')} />
          <RecentTests tests={summaries} locale={locale} />
          <WithoutValueList results={filtered} profile={data.profile} className="border-t border-line" />
        </Panel>

        <Button asChild variant="outline" size="md" className="lg:col-span-5">
          <Link to="/analyse">
            <TrendingUp size={15} aria-hidden />
            {t('analysis.title')}
          </Link>
        </Button>

        <Panel className="lg:col-span-5">
          <PanelHeader title={t('history.manage')} subtitle={t('history.manageHint')} />
          <ul className="divide-y divide-line">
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
        </Panel>
      </div>
    </>
  )
}
