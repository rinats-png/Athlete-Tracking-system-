import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { loadExercises } from '@/data/library'
import { toDay } from '@/domain/diary'
import { movementBalance, UNCLASSIFIED_MOVEMENT, type MovementGrouping } from '@/domain/movementBalance'
import type { LibraryExercise } from '@/domain/libraryTypes'
import { useLocale } from '@/features/shared/useLocale'
import { formatNumber } from '@/lib/format'
import type { StoredTrainingBlock, StoredWorkout } from '@/lib/store/localStore'

type CatalogState = 'idle' | 'loading' | 'error' | LibraryExercise[]

export function MovementBalance({ workouts, blocks }: { workouts: StoredWorkout[]; blocks: StoredTrainingBlock[] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const [catalog, setCatalog] = useState<CatalogState>('idle')
  const [grouping, setGrouping] = useState<MovementGrouping>('patterns')
  const [days, setDays] = useState(7)
  const loadCatalog = () => {
    setCatalog('loading')
    void loadExercises().then(setCatalog, () => setCatalog('error'))
  }
  const end = new Date()
  const start = new Date(end.getTime() - (days - 1) * 86_400_000)
  const rows = Array.isArray(catalog) ? movementBalance({ workouts, blocks, catalog, grouping, from: toDay(start), to: toDay(end) }) : []
  const max = rows.reduce((value, row) => Math.max(value, row.sets, row.plannedSets ?? 0), 1)
  const label = (id: string) => {
    if (id === UNCLASSIFIED_MOVEMENT) return t('intelligence.balance.unclassified')
    if (grouping === 'patterns') return t(`lib.pattern.${id}`)
    if (grouping === 'types') return t(`lib.cat.${id}`, { defaultValue: id })
    return t(`training.muscles.names.${id}`, { defaultValue: id })
  }

  return (
    <details className="min-w-0 rounded-lg border border-line bg-surface" data-testid="movement-balance" onToggle={(event) => {
      if (event.currentTarget.open && catalog === 'idle') loadCatalog()
    }}>
      <summary className="min-h-12 cursor-pointer px-4 py-3 text-[15px] font-semibold">{t('intelligence.balance.title')}</summary>
      <div className="space-y-3 px-4 pb-4">
        <p className="text-[13px] text-ink-secondary">{t('intelligence.balance.note')}</p>
        {catalog === 'loading' && <p role="status">{t('intelligence.balance.loading')}</p>}
        {catalog === 'error' && <button className="min-h-11 text-sm font-medium text-accent-text" type="button" onClick={loadCatalog}>{t('intelligence.balance.retry')}</button>}
        {Array.isArray(catalog) && (
          <>
            <div className="flex flex-wrap gap-3">
              <label className="grid min-w-0 gap-1 text-[13px] text-ink-secondary">
                {t('intelligence.balance.period')}
                <select className="min-h-11 rounded-md border border-line bg-surface px-2" value={days} onChange={(event) => setDays(Number(event.target.value))}>
                  <option value="7">{t('intelligence.balance.lastSeven')}</option>
                  <option value="28">{t('intelligence.balance.lastTwentyEight')}</option>
                </select>
              </label>
              <label className="grid min-w-0 gap-1 text-[13px] text-ink-secondary">
                {t('intelligence.balance.group')}
                <select className="min-h-11 rounded-md border border-line bg-surface px-2" value={grouping} onChange={(event) => setGrouping(event.target.value as MovementGrouping)}>
                  {(['patterns', 'muscles', 'types'] as const).map((value) => <option value={value} key={value}>{t(`intelligence.balance.${value}`)}</option>)}
                </select>
              </label>
            </div>
            {rows.length === 0 && <p className="text-[13px] text-ink-secondary">{t('intelligence.balance.empty')}</p>}
            <ul className="divide-y divide-line">
              {rows.map((row) => (
                <li className="py-3" key={row.id} data-testid={`movement-row-${row.id}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-1 text-sm">
                    <span>{label(row.id)}</span>
                    <span className="text-ink-secondary">{t('intelligence.balance.sets', { count: row.sets })}{row.plannedSets != null && ` · ${t('intelligence.balance.planned', { count: row.plannedSets })}`}</span>
                  </div>
                  <div aria-hidden className="relative my-2 h-2 overflow-hidden rounded-full bg-surface-sunken">
                    {row.plannedSets != null && <span className="absolute inset-y-0 left-0 rounded-full bg-line-strong" style={{ width: `${100 * row.plannedSets / max}%` }} />}
                    <span className="absolute inset-y-[2px] left-0 rounded-full bg-accent" style={{ width: `${100 * row.sets / max}%` }} />
                  </div>
                  <p className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink-secondary">
                    {row.reps > 0 && <span>{t('intelligence.balance.reps', { count: row.reps })}</span>}
                    {row.durationS > 0 && <span>{formatNumber(row.durationS / 60, locale, 1)} min</span>}
                    {row.distanceM > 0 && <span>{formatNumber(row.distanceM, locale, 0)} m</span>}
                    {row.volumeKgReps > 0 && <span>{formatNumber(row.volumeKgReps, locale, 0)} kg·{t('intelligence.balance.repUnit')}</span>}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </details>
  )
}
