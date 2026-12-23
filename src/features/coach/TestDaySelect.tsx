import { useTranslation } from 'react-i18next'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import type { StoredTestDay } from '@/lib/store/localStore'

/** Zwei Testtage am selben Datum mit derselben Station: welcher ist gemeint? */
export function TestDaySelect({ days, value, onChange }: { days: StoredTestDay[]; value: string; onChange: (id: string) => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  return (
    <label className="block">
      <span className="label-tag">{t('testDay.title')}</span>
      <select
        className="mt-1 min-h-11 w-full rounded-[14px] border border-line bg-surface px-3 text-[16px]"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid="testday-select"
      >
        {!days.some((d) => d.id === value) && <option value={value}>{t('group.withoutDay')}</option>}
        {days.map((d, i) => (
          <option key={d.id} value={d.id}>
            {`${d.title || `${formatDate(`${d.plannedOn}T12:00:00Z`, locale)} (${i + 1})`} · ${t('coach.filter.people', { count: d.athleteIds.length })}`}
          </option>
        ))}
      </select>
    </label>
  )
}
