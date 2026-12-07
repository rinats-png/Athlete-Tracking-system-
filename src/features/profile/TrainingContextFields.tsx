import { useTranslation } from 'react-i18next'
import { NumberField } from '@/components/ui/NumberField'
import { useLocale } from '@/features/shared/useLocale'
import type { TrainingContext } from '@/lib/store/trainingContextSchema'
import { cn } from '@/lib/utils'

type Props = {
  value: TrainingContext
  onChange: (patch: Partial<TrainingContext>) => void
  dailySlots?: boolean
}

const DAYS = [1, 2, 3, 4, 5, 6, 7]

export function TrainingContextFields({ value, onChange, dailySlots }: Props) {
  const { t } = useTranslation()
  const locale = useLocale()
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
  const weekdayLong = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })
  const selectable = value.days?.filter((day) => !value.fixedDays.includes(day)) ?? []
  const toggle = (current: number[], day: number) => current.includes(day)
    ? current.filter((entry) => entry !== day)
    : [...current, day].sort((a, b) => a - b)

  const dayPicker = (field: 'days' | 'fixedDays') => (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-medium">{t(`atmosphere.context.${field}`)}</legend>
      <div className="flex flex-wrap gap-1">
        {DAYS.map((day) => {
          const date = new Date(Date.UTC(2026, 0, 4 + day, 12))
          const selected = value[field]?.includes(day) === true
          return (
            <button type="button" key={day} aria-label={weekdayLong.format(date)} aria-pressed={selected}
              onClick={() => onChange({ [field]: toggle(value[field] ?? [], day) })}
              className={cn(
                'min-h-11 min-w-11 rounded-md border px-1.5 text-sm font-medium',
                selected ? 'border-line-strong bg-accent-quiet text-accent-text' : 'border-line bg-surface-raised text-ink-secondary hover:bg-accent-quiet',
              )}>
              {weekday.format(date)}
            </button>
          )
        })}
      </div>
    </fieldset>
  )

  return (
    <div className="space-y-4">
      {dayPicker('days')}
      {value.days != null && (
        <button type="button" className="min-h-11 text-sm text-accent-text underline underline-offset-2" onClick={() => onChange({ days: null })}>
          {t('atmosphere.context.unspecified')}
        </button>
      )}
      {dayPicker('fixedDays')}
      <NumberField label={t('atmosphere.context.minutes')} value={value.minutes} min={1} max={720} step={1} unit="min"
        onChange={(minutes) => onChange({ minutes: minutes == null ? null : Math.round(minutes) })} />
      {dailySlots && selectable.length > 0 && (
        <details className="rounded-md border border-line px-3">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">{t('goalFocus.dailySlots')}</summary>
          <p className="pb-2 text-sm text-ink-secondary">{t('goalFocus.dailySlotsHint')}</p>
          <div className="grid gap-3 pb-3 sm:grid-cols-2" data-testid="daily-training-slots">
            {selectable.map((day) => (
              <NumberField key={day} label={weekdayLong.format(new Date(Date.UTC(2026, 0, 4 + day, 12)))}
                value={value.dayMinutes?.find((entry) => entry.day === day)?.minutes ?? null} min={1} max={720} unit="min" step={1}
                onChange={(minutes) => {
                  if (minutes != null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 720)) return
                  const others = (value.dayMinutes ?? []).filter((entry) => entry.day !== day)
                  onChange({ dayMinutes: minutes == null ? others : [...others, { day, minutes }] })
                }} />
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
