import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { useAppData } from '@/lib/store/AppDataProvider'
import { setBlockTime, setReminder } from '@/domain/trainingBlock'
import { DEFAULT_DAY_AT, REMINDER_LEADS } from '@/domain/trainingReminder'
import { PUSH_CHANGED, pushFlag } from '@/lib/push'
import { askLocalNotify, localNotifyState } from '@/lib/trainingReminders'
import type { StoredTrainingBlock } from '@/lib/store/localStore'
import { cn } from '@/lib/utils'

/**
 * Uhrzeit und Erinnerung eines Blocks (Schema 47, docs/kalender-erinnerung.md):
 * Standard-Uhrzeit aller Einheiten, Erinnerung am Trainingstag mit Vorlauf.
 * Sagt offen, wie die Erinnerung ankommt: per Push auch bei geschlossener App,
 * sonst nur, solange KYDON offen ist.
 */
export function TimeReminderPanel({ block }: { block: StoredTrainingBlock }) {
  const { t } = useTranslation()
  const { saveTrainingBlock } = useAppData()
  const [notify, setNotify] = useState(localNotifyState)
  const [push, setPush] = useState(pushFlag)
  useEffect(() => {
    const bump = () => setPush(pushFlag())
    window.addEventListener(PUSH_CHANGED, bump)
    return () => window.removeEventListener(PUSH_CHANGED, bump)
  }, [])
  const now = () => new Date().toISOString()
  const reminder = block.reminder ?? null

  const changeTime = (v: string) => {
    const r = setBlockTime(block, v === '' ? null : v, now())
    if (r.ok) saveTrainingBlock(r.block)
  }
  const changeReminder = (next: { leadMin: number; dayAt: string } | null) => {
    const r = setReminder(block, next, now())
    if (r.ok) saveTrainingBlock(r.block)
  }
  const toggle = async () => {
    if (reminder) return changeReminder(null)
    changeReminder({ leadMin: 60, dayAt: DEFAULT_DAY_AT })
    // Ohne Push braucht die lokale Erinnerung die Erlaubnis — gefragt wird nur auf diesen Tipp hin.
    if (!pushFlag() && localNotifyState() === 'default') setNotify(await askLocalNotify())
  }

  return (
    <Panel className="mb-4" data-testid="time-reminder">
      <PanelHeader title={t('cal.remind.title')} />
      <div className="space-y-3 px-4 pb-4 text-[14px]">
        <label className="block text-[13px]">
          <span className="label-tag">{t('cal.remind.blockTime')}</span>
          <span className="mt-1.5 flex items-center gap-2">
            <input type="time" value={block.defaultTime ?? ''} onChange={(e) => changeTime(e.target.value)} data-testid="block-default-time" className="block min-h-11 rounded-md border border-line bg-surface px-3 text-[16px]" />
            {block.defaultTime && <button type="button" onClick={() => changeTime('')} data-testid="block-default-time-clear" className="min-h-11 px-2 text-[13px] text-ink-secondary underline underline-offset-2">{t('cal.time.clear')}</button>}
          </span>
        </label>
        <label className="flex min-h-11 items-start gap-3">
          <input type="checkbox" checked={reminder != null} onChange={() => void toggle()} data-testid="reminder-toggle" className="mt-1 h-5 w-5" />
          <span>{t('cal.remind.toggle')}</span>
        </label>
        {reminder && (
          <>
            <div role="radiogroup" aria-label={t('cal.remind.lead')} className="flex flex-wrap gap-2">
              {REMINDER_LEADS.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={reminder.leadMin === n} data-testid={`reminder-lead-${n}`} onClick={() => changeReminder({ ...reminder, leadMin: n })} className={cn('min-h-11 rounded-pill border px-4 text-[12px]', reminder.leadMin === n ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')}>
                  {n === 0 ? t('cal.remind.lead0') : t('cal.remind.leadN', { n })}
                </button>
              ))}
            </div>
            <label className="block text-[13px]">
              <span className="label-tag">{t('cal.remind.dayAt')}</span>
              <input type="time" value={reminder.dayAt} onChange={(e) => e.target.value && changeReminder({ ...reminder, dayAt: e.target.value })} data-testid="reminder-day-at" className="mt-1.5 block min-h-11 rounded-md border border-line bg-surface px-3 text-[16px]" />
            </label>
            <p className="text-[12px] text-ink-secondary" data-testid="reminder-way">
              {push ? t('cal.remind.viaPush') : notify === 'denied' ? t('cal.remind.denied') : notify === 'unsupported' ? t('cal.remind.unsupported') : t('cal.remind.viaLocal')}
            </p>
            {!push && notify === 'default' && (
              <button type="button" onClick={() => void askLocalNotify().then(setNotify)} data-testid="reminder-permission" className="min-h-11 rounded-pill border border-line px-4 text-[13px]">{t('cal.remind.askPermission')}</button>
            )}
            {!push && <Link to="/verlauf/erinnerungen" data-testid="reminder-push-link" className="inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">{t('cal.remind.pushLink')}</Link>}
          </>
        )}
        <p className="text-[12px] text-ink-muted">{t('cal.remind.icsNote')}</p>
      </div>
    </Panel>
  )
}
