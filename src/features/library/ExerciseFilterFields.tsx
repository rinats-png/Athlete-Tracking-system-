import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import type { ExerciseFilter } from '@/domain/library'
import type { Complexity, LibraryExercise } from '@/domain/libraryTypes'
import { cn } from '@/lib/utils'

const field = 'mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]'

export function ExerciseSearchField({ query, onChange, testId }: { query: string; onChange: (value: string) => void; testId: string }) {
  const { t } = useTranslation()
  return (
    <label className="relative mb-3 block text-sm font-medium">
      <span>{t('exlib.search')}</span>
      <Search size={18} aria-hidden className="absolute start-3 bottom-3.5 text-ink-muted" />
      <input type="search" value={query} onChange={(e) => onChange(e.target.value)} data-testid={testId} className={cn(field, 'ps-10')} />
    </label>
  )
}

/** Die Filterfelder nutzen dieselbe Katalogtaxonomie im Bestand und im Builder. */
export function ExerciseFilterFields({ exercises, filter, onChange, prefix, compact = false }: {
  exercises: LibraryExercise[]
  filter: ExerciseFilter
  onChange: (patch: Partial<ExerciseFilter>) => void
  prefix: string
  compact?: boolean
}) {
  const { t } = useTranslation()
  const patterns = useMemo(() => [...new Set(exercises.flatMap((e) => e.patterns))].sort(), [exercises])
  const equipment = useMemo(() => [...new Set(exercises.flatMap((e) => e.equipment))].sort(), [exercises])
  const categories = useMemo(() => [...new Set(exercises.map((e) => e.category))], [exercises])
  const selects = [
    { key: 'pattern', values: patterns, item: 'pattern' },
    { key: 'equipment', values: equipment, item: 'eq' },
    { key: 'category', values: categories, item: 'cat' },
    { key: 'complexity', values: ['LOW', 'MODERATE', 'HIGH'], item: 'complexity' },
  ] as const
  return (
    <>
      <div className={cn('mb-3 grid gap-3', compact ? 'grid-cols-2' : 'planning-exercise-filters')}>
        {selects.map(({ key, values, item }) => (
          <label key={key} className="block min-w-0 text-[13px]">
            <span className="label-tag">{t(`lib.filter.${key}`)}</span>
            <select value={filter[key] ?? ''} onChange={(e) => onChange(key === 'complexity'
              ? { complexity: (e.target.value || null) as Complexity | null }
              : { [key]: e.target.value || null })} className={field} data-testid={`${prefix}-${key}`}>
              <option value="">{t('tpl.goal.all')}</option>
              {values.map((value) => <option key={value} value={value}>{t(`lib.${item}.${value}`)}</option>)}
            </select>
          </label>
        ))}
      </div>
      <label className="mb-4 flex min-h-11 items-center gap-3 text-[14px]">
        <input type="checkbox" checked={filter.selfGuidedOnly} onChange={(e) => onChange({ selfGuidedOnly: e.target.checked })} data-testid={`${prefix}-self`} className="size-5" />
        {t('lib.filter.selfGuided')}
      </label>
    </>
  )
}
