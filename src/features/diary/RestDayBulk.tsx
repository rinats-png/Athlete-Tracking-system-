import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/Panel'
import { useLocale } from '@/features/shared/useLocale'
import { useToday } from '@/features/shared/useToday'
import { useAppData } from '@/lib/store/AppDataProvider'
import { busyDays, entryOn, shiftDay, trainingDayState } from '@/domain/diary'
import { formatDate } from '@/lib/format'

/** Mehr Tage auf einmal prüft niemand ehrlich (KYDON-Festlegung). */
export const BULK_MAX_DAYS = 92

/**
 * Vergangene Ruhetage gesammelt bestätigen (Betreiberentscheidung Nr. 30).
 *
 * Zeitraum selbst wählen, jeder Tag steht sichtbar in der Liste, nichts ist
 * angekreuzt. Tage mit Training oder Aktivität sind gekennzeichnet und nicht
 * wählbar. «Rückgängig» nimmt genau die eben bestätigten Tage zurück. Dauerhaft
 * zurücknehmbar ist jeder eingetragene Ruhetag einzeln in der Liste: ohne
 * gewählten Zeitraum stehen dort die Ruhetage der letzten Tage, auch nach dem Neuladen.
 */
export function RestDayBulk() {
  const { t } = useTranslation()
  const locale = useLocale()
  const today = useToday()
  const { diary, activities, workouts, saveDiaryEntry } = useAppData()
  const busy = useMemo(() => busyDays(activities, workouts), [activities, workouts])
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set())
  const [done, setDone] = useState<string[]>([])
  const yesterday = shiftDay(today, -1)

  const complete = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to)
  const valid = complete && from <= to && to <= yesterday
  const tooLong = valid && shiftDay(from, BULK_MAX_DAYS - 1) < to
  const days: string[] = []
  if (valid && !tooLong) for (let d = to; d >= from; d = shiftDay(d, -1)) days.push(d)
  // Ohne gültigen Zeitraum: die eingetragenen Ruhetage, jüngster zuerst.
  const since = shiftDay(today, -BULK_MAX_DAYS)
  const listed = days.length > 0 ? days : diary.filter((e) => e.restDay === true && e.day >= since && e.day <= yesterday).map((e) => e.day).sort().reverse()
  const open = days.filter((d) => trainingDayState(diary, d, busy) === 'undocumented')
  const chosen = open.filter((d) => checked.has(d))

  const range = (set: (v: string) => void) => (v: string) => {
    set(v)
    setChecked(new Set())
  }
  const confirm = () => {
    for (const d of chosen) saveDiaryEntry(d, { restDay: true })
    setDone(chosen)
    setChecked(new Set())
  }
  const undo = () => {
    for (const d of done) if (diary.some((e) => e.day === d && e.restDay === true)) saveDiaryEntry(d, { restDay: false })
    setDone([])
  }

  return (
    <Panel className="mb-4" data-testid="rest-bulk">
      <details className="px-4 py-2">
        <summary className="min-h-11 cursor-pointer content-center text-[14px] font-medium text-ink">{t('restBulk.title')}</summary>
        <p className="text-[13px] text-ink-secondary">{t('restBulk.intro')}</p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {([['from', from, range(setFrom)], ['to', to, range(setTo)]] as const).map(([key, value, set]) => (
            <label key={key} className="min-w-0 text-[13px]">
              <span className="label-tag">{t(`restBulk.${key}`)}</span>
              <input
                type="date"
                value={value}
                max={yesterday}
                onChange={(e) => set(e.target.value)}
                className="mt-1 min-h-11 w-full min-w-0 rounded-[var(--radius-sm)] border border-line bg-surface-sunken px-2 text-[16px]"
              />
            </label>
          ))}
        </div>
        {complete && !valid && <p className="mt-2 text-[13px] text-ink-secondary" role="alert">{t('restBulk.invalid')}</p>}
        {tooLong && <p className="mt-2 text-[13px] text-ink-secondary" role="alert">{t('restBulk.tooLong', { max: BULK_MAX_DAYS })}</p>}
        {days.length === 0 && listed.length > 0 && <p className="mt-2 text-[13px] text-ink-secondary">{t('restBulk.declared')}</p>}
        {listed.length > 0 && (
          <ul className="mt-2 max-h-80 divide-y divide-line overflow-y-auto" aria-label={t('restBulk.list')} tabIndex={0}>
            {listed.map((d) => {
              const state = trainingDayState(diary, d, busy)
              return (
                <li key={d} data-day={d} className="flex items-center gap-2">
                  <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3 py-1 text-[14px]">
                    <input
                      type="checkbox"
                      className="size-5 shrink-0"
                      disabled={state !== 'undocumented'}
                      checked={state === 'undocumented' && checked.has(d)}
                      onChange={(e) => {
                        const next = new Set(checked)
                        if (e.target.checked) next.add(d)
                        else next.delete(d)
                        setChecked(next)
                        setDone([])
                      }}
                    />
                    <span className="readout">{formatDate(`${d}T12:00:00Z`, locale)}</span>
                    {state !== 'undocumented' && <span className="text-[12px] text-ink-secondary">{t(state === 'rest' ? 'restBulk.already' : 'restBulk.trained')}</span>}
                  </label>
                  {entryOn(diary, d)?.restDay === true && (
                    // Zurückgenommen wird mit `false`, nicht durch Entfernen des Feldes (schema.ts).
                    <Button variant="outline" size="sm" className="min-h-11 shrink-0" aria-label={t('restBulk.removeDay', { date: formatDate(`${d}T12:00:00Z`, locale) })} onClick={() => { saveDiaryEntry(d, { restDay: false }); setDone((list) => list.filter((x) => x !== d)) }}>
                      {t('restBulk.remove')}
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {days.length > 0 && (
          <Button variant="primary" size="sm" className="mt-2 min-h-11" disabled={chosen.length === 0} onClick={confirm}>
            {t('restBulk.confirm', { count: chosen.length })}
          </Button>
        )}
        {done.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2" data-testid="rest-bulk-done">
            <p className="text-[13px] text-ink-secondary" role="status">{t('restBulk.done', { count: done.length })}</p>
            <Button variant="outline" size="sm" className="min-h-11" onClick={undo}>{t('restBulk.undo')}</Button>
          </div>
        )}
      </details>
    </Panel>
  )
}
