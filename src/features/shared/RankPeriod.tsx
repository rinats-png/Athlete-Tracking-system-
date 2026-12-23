import { useTranslation } from 'react-i18next'
import { COMPARABLE_WINDOW_DAYS, RANK_PERIODS, type CompareEntry } from '@/domain/groupCompare'

/** Wahl des Zeitraums für einen Rang. Voreinstellung: alle Messungen. */
export function PeriodSelect({ value, onChange }: { value: number | null; onChange: (days: number | null) => void }) {
  const { t } = useTranslation()
  return (
    <div>
      <label className="flex flex-wrap items-center gap-2 text-[13px]">
        {t('compare.period.label')}
        <select className="min-h-11 border border-line bg-transparent px-2" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}>
          {RANK_PERIODS.map((days) => (
            <option key={days ?? 'all'} value={days ?? ''}>
              {days == null ? t('compare.period.all') : t('compare.period.days', { count: days })}
            </option>
          ))}
        </select>
      </label>
      <p className="text-[11px] text-ink-muted">{t('compare.period.hint', { days: COMPARABLE_WINDOW_DAYS })}</p>
    </div>
  )
}

/** Wie aktuell die gezählte Messung einer Person ist, und ob eine neuere nicht zählt. */
export function Currency({ entry }: { entry: CompareEntry }) {
  const { t } = useTranslation()
  return (
    <span className="block text-[11px] text-ink-muted">
      {t(entry.ageDays > COMPARABLE_WINDOW_DAYS ? 'compare.period.historic' : 'compare.period.current')}
      {' · '}
      {t('compare.period.age', { count: entry.ageDays })}
      {entry.newerNotCounted && ` · ${t('compare.period.newer')}`}
    </span>
  )
}
