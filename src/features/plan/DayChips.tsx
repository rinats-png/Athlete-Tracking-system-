import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

const DAYS = [1, 2, 3, 4, 5, 6, 7]

/** Wochentage zum Antippen: mehrere wählbar. */
export function DayChips({ label, value, onChange, testId }: { label: string; value: number[]; onChange: (v: number[]) => void; testId: string }) {
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={label} data-testid={testId}>
      <span className="label-tag">{label}</span>
      <div className="mt-1.5 flex flex-wrap gap-1.5 min-[375px]:grid min-[375px]:max-w-[420px] min-[375px]:grid-cols-7 min-[375px]:gap-1">
        {DAYS.map((d) => {
          const on = value.includes(d)
          return (
            <button
              key={d}
              type="button"
              aria-pressed={on}
              data-testid={`${testId}-${d}`}
              onClick={() => onChange(on ? value.filter((x) => x !== d) : [...value, d])}
              className={cn('min-h-11 min-w-11 rounded-pill border text-[13px] font-medium min-[375px]:min-w-0', on ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line bg-surface-raised hover:bg-surface-sunken')}
            >
              {t(`plan.day.${d}`)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
