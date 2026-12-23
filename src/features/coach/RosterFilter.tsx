import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { disciplineById } from '@/data/sportProfiles'
import { NO_SPORT } from '@/domain/rosterFilter'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'
import type { RosterFilterState } from './useRosterFilter'

/** Die Bezeichnung einer Sportart-Kennung; unbekannte Kennungen bleiben lesbar. */
export function useSportName(): (id: string | null) => string {
  const { t } = useTranslation()
  const locale = useLocale()
  return (id) => (!id || id === NO_SPORT ? t('coach.filter.noSport') : (pick(disciplineById(id)?.name, locale) ?? id))
}

/** Suchfeld und Sportart über einer Liste von Personen. Rendert nichts, wo beides nichts nützt. */
export function RosterFilter({ filter, className }: { filter: RosterFilterState; className?: string }) {
  const { t } = useTranslation()
  const sportName = useSportName()
  if (!filter.showSearch && !filter.showSport) return null
  return (
    <div className={cn('no-print', className)} data-testid="roster-filter">
      <div className="flex flex-wrap gap-2">
        {filter.showSearch && (
          <input
            type="search"
            aria-label={t('coach.filter.search')}
            placeholder={t('coach.filter.search')}
            value={filter.query}
            onChange={(e) => filter.setQuery(e.target.value)}
            className="min-h-11 min-w-0 flex-[1_1_10rem] rounded-[14px] border border-line bg-surface px-3 text-[16px]"
            data-testid="roster-search"
          />
        )}
        {filter.showSport && (
          <select
            aria-label={t('coach.filter.sport')}
            value={filter.sport}
            onChange={(e) => filter.setSport(e.target.value)}
            className="min-h-11 min-w-0 flex-[1_1_10rem] rounded-[14px] border border-line bg-surface px-2 text-[14px]"
            data-testid="roster-sport"
          >
            <option value="">{t('coach.filter.allSports')}</option>
            {[...filter.sports].sort((a, b) => sportName(a).localeCompare(sportName(b))).map((id) => (
              <option key={id} value={id}>{sportName(id)}</option>
            ))}
            {filter.hasNone && <option value={NO_SPORT}>{sportName(NO_SPORT)}</option>}
          </select>
        )}
      </div>
      {filter.active && (
        <p role="status" className="mt-1 text-[12px] text-ink-muted" data-testid="roster-count">
          {filter.filtered.length === 0 ? t('coach.filter.none') : t('coach.filter.shown', { shown: filter.filtered.length, total: filter.total })}
        </p>
      )}
    </div>
  )
}

/** Weitere Zeilen auf Wunsch — 250 Zeilen auf einmal sind auf dem Telefon keine Liste. */
export function ShowMore({ rest, onMore }: { rest: number; onMore: () => void }) {
  const { t } = useTranslation()
  if (rest <= 0) return null
  return (
    <Button variant="ghost" size="sm" className="no-print mt-2" onClick={onMore} data-testid="show-more">
      {t('coach.filter.more', { count: rest })}
    </Button>
  )
}
