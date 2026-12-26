import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { RowGroup } from '@/components/ui/Row'
import { TestValueRow } from '@/features/shared/TestRows'
import { Button } from '@/components/ui/Button'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { monthCalendar } from '@/domain/calendar'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Kalender (Konzept §23): wann getestet wurde, was, und was fällig ist. */
export function CalendarScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const today = new Date()
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 })
  const [selectedDay, setSelectedDay] = useState<string | null>(() => `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`)
  const settings = reminderSettingsOf(data.profile)
  const month = useMemo(
    () => monthCalendar(cursor.year, cursor.month, data.results, data.assessments, settings, today),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cursor, data.results, data.assessments, settings.remindersEnabled, settings.reminderIntervalDays],
  )
  const weekdays = t('calendar.weekdays', { returnObjects: true }) as string[]
  const monthLabel = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'de-DE', { month: 'long', year: 'numeric' }).format(
    new Date(cursor.year, cursor.month - 1, 1),
  )
  const shift = (delta: number) => {
    const d = new Date(cursor.year, cursor.month - 1 + delta, 1)
    setCursor({ year: d.getFullYear(), month: d.getMonth() + 1 })
    setSelectedDay(null)
  }
  const day = selectedDay ? month.weeks.flat().find((d) => d.date === selectedDay) : null
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

  const toToday = () => {
    setCursor({ year: today.getFullYear(), month: today.getMonth() + 1 })
    setSelectedDay(todayKey)
  }

  return (
    <>
      <ScreenHeader eyebrow={t('calendar.eyebrow')} title={t('calendar.title')} />

      <Panel className="max-w-2xl px-2 py-2 max-[359px]:-mx-3.5 max-[359px]:px-0">
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" size="icon" aria-label={t('calendar.prev')} onClick={() => shift(-1)}>
            <ChevronLeft size={18} aria-hidden />
          </Button>
          <h2 className="text-center text-[15px] font-bold">{monthLabel}</h2>
          <Button variant="ghost" size="icon" aria-label={t('calendar.next')} onClick={() => shift(1)}>
            <ChevronRight size={18} aria-hidden />
          </Button>
        </div>
        <div className="grid grid-cols-7 text-center">
          {weekdays.map((w) => (
            <span key={w} className="label-tag py-1.5">{w}</span>
          ))}
        </div>
        {month.weeks.map((week, i) => (
          <div key={i} className="grid grid-cols-7">
            {week.map((d) => (
              <button
                key={d.date}
                type="button"
                onClick={() => setSelectedDay(d.date)}
                aria-pressed={selectedDay === d.date}
                aria-current={d.date === todayKey ? 'date' : undefined}
                aria-label={`${formatDate(d.date, locale)}: ${d.results.length} ${t('calendar.results')}, ${d.due.length} ${t('calendar.due')}`}
                className={cn('flex min-h-11 flex-col items-center justify-center gap-0.5 text-[13px]', !d.inMonth && 'invisible', d.date === todayKey && 'font-bold')}
              >
                <span className={cn('readout grid min-h-7 min-w-7 place-items-center rounded-pill px-1', selectedDay === d.date && 'bg-[var(--k-pick)] text-[var(--k-pick-ink)] forced-colors:border')}>{Number(d.date.slice(8))}</span>
                <span className="flex h-1.5 gap-0.5">
                  {d.results.length > 0 && <span className="size-1.5 rounded-full bg-[var(--series-1)]" aria-hidden />}
                  {d.due.length > 0 && <span className="size-1.5 rounded-full bg-warning" aria-hidden />}
                </span>
              </button>
            ))}
          </div>
        ))}
      </Panel>

      {day && (
        <section className="mt-4 max-w-2xl">
          <div className="mb-[11px] flex flex-wrap items-baseline justify-between gap-x-3 px-px">
            <h2 className="section-title">{new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(new Date(`${day.date}T12:00:00`))}</h2>
            <button type="button" onClick={toToday} className="min-h-11 text-[14px] font-bold text-accent-text">{t('calendar.today')}</button>
          </div>
          {day.results.length === 0 && day.due.length === 0 ? (
            <Panel><p className="px-4 py-3 text-[13px] text-ink-secondary">{t('calendar.dayEmpty')}</p></Panel>
          ) : (
            <RowGroup>
              {day.results.map((r) => <TestValueRow key={r.id} slug={r.testSlug} result={r} />)}
              {day.due.map((slug) => <TestValueRow key={slug} slug={slug} to={`/tests/${slug}`} detail={t('calendar.due')} />)}
            </RowGroup>
          )}
        </section>
      )}

      <Button asChild variant="secondary" size="lg" className="mt-3 w-full max-w-2xl">
        <Link to="/tagebuch">
          {t('v17.addEntry')}
          <Plus size={18} aria-hidden />
        </Link>
      </Button>
      <p className="mt-3 flex flex-wrap gap-4 text-[12px] text-ink-muted">
        <span><span className="mr-1 inline-block size-1.5 rounded-full bg-[var(--series-1)]" aria-hidden />{t('calendar.legendResult')}</span>
        <span><span className="mr-1 inline-block size-1.5 rounded-full bg-warning" aria-hidden />{t('calendar.legendDue')}</span>
      </p>
    </>
  )
}
