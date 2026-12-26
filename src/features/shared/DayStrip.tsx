import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { toDay } from '@/domain/diary'
import { cn } from '@/lib/utils'
import { useLocale } from './useLocale'

export function shiftDay(day: string, delta: number): string {
  return toDay(new Date(Date.parse(`${day}T00:00:00Z`) + delta * 86_400_000))
}

/** «Mi, 23. Dezember» bzw. «23. Dezember»; das Jahr nur, wenn es nicht das laufende ist. */
export function dayLabel(day: string, locale: string, today: string, weekday = true): string {
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: weekday ? 'short' : undefined, day: 'numeric', month: 'long', year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' }).format(new Date(`${day}T12:00:00Z`)).replace('.,', ',')
}

/** Die Woche des gewählten Tages (Entwurf 071/075). Künftige Tage sind gesperrt. */
export function WeekStrip({ day, today, onChange }: { day: string; today: string; onChange: (day: string) => void }) {
  const locale = useLocale()
  const at = new Date(`${day}T00:00:00Z`)
  const monday = shiftDay(day, -((at.getUTCDay() + 6) % 7))
  const short = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short' })
  return (
    <div className="mb-3 flex flex-wrap gap-1.5" data-testid="week-strip">
      {Array.from({ length: 7 }, (_, i) => shiftDay(monday, i)).map((d) => (
        <button
          key={d}
          type="button"
          disabled={d > today}
          aria-pressed={d === day}
          aria-current={d === today ? 'date' : undefined}
          aria-label={dayLabel(d, locale, today)}
          onClick={() => onChange(d)}
          className={cn(
            'min-h-11 min-w-11 flex-1 rounded-[14px] text-[13px] font-bold disabled:opacity-45',
            d === day ? 'bg-[var(--k-pick)] text-[var(--k-pick-ink)] forced-colors:border-2' : 'bg-[var(--k-faint)] text-ink',
          )}
        >
          {short.format(new Date(`${d}T12:00:00Z`)).replace('.', '')}
        </button>
      ))}
    </div>
  )
}

/** Vortag und nächster Tag: führt auch über die angezeigte Woche hinaus; dazu «Zu heute». */
export function DayArrows({ day, today, onChange }: { day: string; today: string; onChange: (day: string) => void }) {
  const { t } = useTranslation()
  return (
    <div className="ml-auto flex shrink-0 items-center">
      {day !== today && (
        <button type="button" onClick={() => onChange(today)} className="min-h-11 px-2 text-[13px] font-semibold text-accent-text underline-offset-2 hover:underline">
          {t('diary.backToToday')}
        </button>
      )}
      <Button variant="ghost" size="icon" aria-label={t('diary.prevDay')} onClick={() => onChange(shiftDay(day, -1))}>
        <ChevronLeft size={18} aria-hidden />
      </Button>
      <Button variant="ghost" size="icon" aria-label={t('diary.nextDay')} disabled={day >= today} onClick={() => onChange(shiftDay(day, 1))}>
        <ChevronRight size={18} aria-hidden />
      </Button>
    </div>
  )
}
