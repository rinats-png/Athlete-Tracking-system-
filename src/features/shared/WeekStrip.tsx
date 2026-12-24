import { formatDate } from '@/lib/format'
import { shiftDay } from '@/domain/diary'
import { cn } from '@/lib/utils'

/** Die letzten sieben Tage: ein Tipp statt mehrfach blättern. */
export function WeekStrip({ today, day, onPick, locale, label, testId }: { today: string; day: string; onPick: (day: string) => void; locale: Parameters<typeof formatDate>[1]; label: string; testId: string }) {
  return (
    <div className="mb-3 grid grid-cols-7 gap-1.5" role="group" aria-label={label} data-testid={testId}>
      {[6, 5, 4, 3, 2, 1, 0].map((back) => {
        const date = shiftDay(today, -back)
        const at = new Date(`${date}T12:00:00Z`)
        return (
          <button
            key={date}
            type="button"
            aria-pressed={day === date}
            aria-label={formatDate(at.toISOString(), locale)}
            onClick={() => onPick(date)}
            className={cn('min-h-11 rounded-[14px] text-[13px] font-semibold', day === date ? 'bg-accent text-accent-ink' : 'bg-surface-raised text-ink')}
          >
            {new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(at).slice(0, 2)}
          </button>
        )
      })}
    </div>
  )
}
