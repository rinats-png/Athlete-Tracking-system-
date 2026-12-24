import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/utils'
import { EMPTY_QUERY, searchWorthwhile, type HistoryQuery } from '@/domain/historyQuery'
import { PERFORMANCE_DIMENSIONS } from '@/types/domain'
import type { StoredAssessment } from '@/lib/store/localStore'
import type { TestCategory } from '@/types/domain'

const CATEGORIES: TestCategory[] = [
  'endurance',
  'max_strength',
  'strength_endurance',
  'power',
  'speed',
  'agility',
  'conditioning',
]

/**
 * Filterleiste der Historie (§66, §67, §68).
 *
 * Alle Filter in einer Reihe über der Liste, wie es die Vorgabe verlangt.
 * Ein «Zurücksetzen» ist immer erreichbar: ein Filter, aus dem man nicht
 * mehr herausfindet, sieht aus wie verlorene Daten.
 */
export function HistoryFilters({
  query,
  onChange,
  assessments,
  resultCount,
  categories = [],
}: {
  query: HistoryQuery
  onChange: (patch: Partial<HistoryQuery>) => void
  assessments: StoredAssessment[]
  resultCount: number
  /** Schnellwahl unter dem Suchfeld. */
  categories?: TestCategory[]
}) {
  const { t } = useTranslation()
  const dirty = JSON.stringify(query) !== JSON.stringify(EMPTY_QUERY)

  const [open, setOpen] = useState(false)
  const quick = query.category === 'all' || categories.includes(query.category)

  return (
    <div className="mb-4">
      <div className="flex items-center gap-2 rounded-[var(--radius-md)] bg-surface pr-1 pl-4 shadow-elev-1">
        {searchWorthwhile() && (
          <label className="flex min-w-0 flex-1 items-center gap-2">
            <Search size={18} aria-hidden className="shrink-0 text-ink-muted" />
            <span className="sr-only">{t('history.search')}</span>
            <input
              type="search"
              value={query.search}
              placeholder={t('history.searchPlaceholder')}
              onChange={(e) => onChange({ search: e.target.value })}
              className="h-13 w-full min-w-0 bg-transparent text-[16px]"
            />
          </label>
        )}
        <button
          type="button"
          aria-expanded={open}
          aria-controls="history-filter-panel"
          aria-label={t('history.filter')}
          onClick={() => setOpen((o) => !o)}
          data-testid="history-filter-toggle"
          className={cn('relative ml-auto grid size-12 shrink-0 place-items-center rounded-pill', open ? 'bg-accent-quiet text-accent-text' : 'text-ink-secondary')}
        >
          <SlidersHorizontal size={19} aria-hidden />
          {dirty && <i aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-accent-text" />}
        </button>
      </div>

      {categories.length > 0 && quick && (
        <SegmentedControl
          className="mt-3"
          label={t('history.quick')}
          value={query.category}
          onChange={(category) => onChange({ category })}
          options={[{ value: 'all' as HistoryQuery['category'], label: t('tests.all') }, ...categories.map((c) => ({ value: c as HistoryQuery['category'], label: t(`categories.${c}`) }))]}
        />
      )}

      <div id="history-filter-panel" hidden={!open} className="panel mt-3 p-[18px]">
      <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
        <label className="min-w-0 sm:min-w-[150px]">
          <span className="label-tag">{t('history.category')}</span>
          <select
            value={query.category}
            onChange={(e) => onChange({ category: e.target.value as HistoryQuery['category'] })}
            className="mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line bg-surface-sunken px-2 text-[16px]"
          >
            <option value="all">{t('tests.all')}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`categories.${c}`)}
              </option>
            ))}
          </select>
        </label>

        <label className="min-w-0 sm:min-w-[150px]">
          <span className="label-tag">{t('table.dimension')}</span>
          <select
            value={query.dimension}
            onChange={(e) => onChange({ dimension: e.target.value as HistoryQuery['dimension'] })}
            className="mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line bg-surface-sunken px-2 text-[16px]"
          >
            <option value="all">{t('tests.all')}</option>
            {PERFORMANCE_DIMENSIONS.map((d) => (
              <option key={d} value={d}>
                {t(`dimensions.${d}`)}
              </option>
            ))}
          </select>
        </label>

        {assessments.length > 0 && (
          <label className="min-w-0 sm:min-w-[170px]">
            <span className="label-tag">{t('nav.tests')}</span>
            <select
              value={query.assessmentId}
              onChange={(e) => onChange({ assessmentId: e.target.value })}
              className="mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line bg-surface-sunken px-2 text-[16px]"
            >
              <option value="all">{t('tests.all')}</option>
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title ?? a.performedOn}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="min-w-0 sm:min-w-[140px]">
          <span className="label-tag">{t('history.from')}</span>
          <input
            type="date"
            value={query.from}
            onChange={(e) => onChange({ from: e.target.value })}
            className="mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line bg-surface-sunken px-2 text-[16px]"
          />
        </label>

        <label className="min-w-0 sm:min-w-[140px]">
          <span className="label-tag">{t('history.to')}</span>
          <input
            type="date"
            value={query.to}
            onChange={(e) => onChange({ to: e.target.value })}
            className="mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line bg-surface-sunken px-2 text-[16px]"
          />
        </label>

        <label className="min-w-0 sm:min-w-[150px]">
          <span className="label-tag">{t('history.sort')}</span>
          <select
            value={query.sort}
            onChange={(e) => onChange({ sort: e.target.value as HistoryQuery['sort'] })}
            className="mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line bg-surface-sunken px-2 text-[16px]"
          >
            {(['newest', 'oldest', 'best', 'worst'] as const).map((s) => (
              <option key={s} value={s}>
                {t(`history.sortBy.${s}`)}
              </option>
            ))}
          </select>
        </label>

        {dirty && (
          <Button variant="ghost" size="md" onClick={() => onChange(EMPTY_QUERY)}>
            <RotateCcw size={14} aria-hidden />
            {t('history.reset')}
          </Button>
        )}
      </div>

      </div>

      <p className={cn('mt-2 px-1 text-[13px] text-ink-muted', !dirty && 'sr-only')}>
        {t('history.matching', { count: resultCount })}
        {(query.sort === 'best' || query.sort === 'worst') && ` · ${t('history.sortNote')}`}
      </p>
      <span className="sr-only" role="status">
        {t('history.matching', { count: resultCount })}
      </span>
    </div>
  )
}
