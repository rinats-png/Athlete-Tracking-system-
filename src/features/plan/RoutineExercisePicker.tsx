import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Plus, Star, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { Thumb } from '@/components/ui/PhotoCard'
import { LEGACY_TO_REGISTRY } from '@/data/library/legacyExerciseMap'
import { libraryExerciseImage } from '@/data/visuals'
import { filterExercises, EMPTY_FILTER, type ExerciseFilter } from '@/domain/library'
import type { LibraryExercise } from '@/domain/libraryTypes'
import { CoachPill } from '@/features/library/bits'
import { ExerciseFilterFields, ExerciseSearchField } from '@/features/library/ExerciseFilterFields'
import { useAppData } from '@/lib/store/AppDataProvider'
import { cn } from '@/lib/utils'
import { readFavoriteExercises, writeFavoriteExercises } from '@/lib/workoutPrefs'

type View = 'all' | 'favorites' | 'recent'

export function RoutineExercisePicker({ exercises, loadError, addedIds, slots, onAdd, onClose }: {
  exercises: LibraryExercise[] | null
  loadError: boolean
  addedIds: string[]
  slots: number
  onAdd: (exercises: LibraryExercise[]) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const { workouts } = useAppData()
  const [filter, setFilter] = useState<ExerciseFilter>(EMPTY_FILTER)
  const [view, setView] = useState<View>('all')
  const [selected, setSelected] = useState<LibraryExercise[]>([])
  const [favorites, setFavorites] = useState(readFavoriteExercises)
  const [limit, setLimit] = useState(24)
  const recent = useMemo(() => [...new Set([...workouts]
    .sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt))
    .flatMap((workout) => workout.exercises.map(({ exerciseKey }) => LEGACY_TO_REGISTRY[exerciseKey] ?? exerciseKey))
    .filter((id) => id.startsWith('EX_')))].slice(0, 20), [workouts])
  const byId = useMemo(() => new Map(exercises?.map((e) => [e.id, e])), [exercises])
  const list = useMemo(() => {
    const source = view === 'all' ? exercises ?? []
      : (view === 'recent' ? recent : favorites).flatMap((id) => byId.get(id) ?? [])
    return filterExercises(source, filter)
  }, [byId, exercises, favorites, filter, recent, view])

  const patch = (change: Partial<ExerciseFilter>) => {
    setFilter((previous) => ({ ...previous, ...change }))
    setLimit(24)
  }
  const toggle = (exercise: LibraryExercise) => setSelected((previous) => {
    if (previous.some((item) => item.id === exercise.id)) return previous.filter((item) => item.id !== exercise.id)
    return previous.length < slots && !addedIds.includes(exercise.id) ? [...previous, exercise] : previous
  })
  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id) ? favorites.filter((entry) => entry !== id) : [id, ...favorites]
    setFavorites(next)
    writeFavoriteExercises(next)
  }

  return (
    <Sheet open onClose={onClose} title={t('routineExercisePicker.title')} testId="routine-exercise-picker">
      <ExerciseSearchField query={filter.query} onChange={(query) => patch({ query })} testId="free-search" />
      {!exercises ? <p role="status" className="text-sm text-ink-secondary">{t(loadError ? 'terraPlanning.plansUnavailable' : 'lib.loading')}</p> : <>
        <div role="group" aria-label={t('exlib.title')} className="mb-3 flex flex-wrap gap-2">
          {(['all', 'favorites', 'recent'] as const).map((value) => (
            <Button key={value} className={view === value ? 'border-accent bg-accent-quiet text-accent-text' : undefined} size="sm" type="button" aria-pressed={view === value} onClick={() => { setView(value); setLimit(24) }} data-testid={`free-view-${value}`}>
              {t(value === 'all' ? 'tpl.goal.all' : `routineExercisePicker.${value}`)}
            </Button>
          ))}
        </div>
        <ExerciseFilterFields exercises={exercises} filter={filter} onChange={patch} prefix="free-filter" compact />
        <p role="status" data-testid="free-hit-count" className="mb-2 text-sm text-ink-secondary">{t('exlib.count', { n: list.length })}</p>
        {list.length === 0 ? <p data-testid="free-no-hits" className="mb-3 text-sm text-ink-secondary">{t('exlib.none')}</p> : (
          <ul className="divide-y divide-line rounded-md border border-line" data-testid="free-hits">
            {list.slice(0, limit).map((e) => {
              const isSelected = selected.some((item) => item.id === e.id)
              const isAdded = addedIds.includes(e.id)
              const isFavorite = favorites.includes(e.id)
              const unavailable = isAdded || (!isSelected && selected.length >= slots)
              return (
                <li key={e.id} className="flex items-center">
                  <button type="button" aria-pressed={isAdded || isSelected} disabled={unavailable} onClick={() => toggle(e)} data-testid={`free-add-${e.id}`}
                    className={cn('flex min-h-14 min-w-0 flex-1 items-center gap-2 px-3 py-1.5 text-left text-sm disabled:opacity-60', isSelected && 'bg-accent-quiet')}>
                    <Thumb src={libraryExerciseImage(e.id)} className="size-9 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{e.name}</span>
                      <span className="block text-xs text-ink-secondary">{e.equipment.map((item) => t(`lib.eq.${item}`)).join(' · ')}</span>
                      <CoachPill gate={e.coachGate} />
                      {isAdded && <span className="block text-xs text-ink-secondary">{t('routineExercisePicker.inBlock')}</span>}
                    </span>
                    {isAdded || isSelected ? <Check size={18} aria-hidden className="shrink-0 text-accent-text" /> : <Plus size={18} aria-hidden className="shrink-0 text-accent-text" />}
                  </button>
                  <button type="button" aria-pressed={isFavorite} aria-label={`${t('routineExercisePicker.favorite')}: ${e.name}`} data-testid={`free-favorite-${e.id}`} onClick={() => toggleFavorite(e.id)} className="grid size-11 shrink-0 place-items-center text-accent-text">
                    <Star size={18} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {limit < list.length && <Button variant="ghost" onClick={() => setLimit(limit + 24)} type="button" className="mt-2">{t('routineExercisePicker.more')}</Button>}
        <div className="sticky bottom-0 mt-3 space-y-2 border-t border-line bg-surface py-3">
          {selected.length > 0 && <ul aria-label={t('routineExercisePicker.selected')} className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
            {selected.map((e) => <li key={e.id}><Button type="button" variant="outline" size="sm" onClick={() => toggle(e)} aria-label={`${t('free.remove')}: ${e.name}`}>
              <span>{e.name}</span><X size={14} aria-hidden />
            </Button></li>)}
          </ul>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="status" data-testid="free-selected" className="text-sm text-ink-secondary">{t('routineExercisePicker.capacity', { n: selected.length, max: slots })}</p>
            <Button type="button" variant="primary" disabled={selected.length === 0} onClick={() => onAdd(selected)} data-testid="free-add-selected">{t('routineExercisePicker.add', { n: selected.length })}</Button>
          </div>
        </div>
      </>}
    </Sheet>
  )
}
