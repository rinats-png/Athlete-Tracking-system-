import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { slotsOverlap, type CalendarSlot } from '@/domain/trainingBlock'
import { externalTrainingSchema, type ExternalTraining } from '@/lib/store/externalTrainingSchema'

export function ExternalTrainingEditor({ initial, existing, scheduled, onSave, onCopy, onRemove }: {
  initial: ExternalTraining
  existing: boolean
  scheduled: Array<CalendarSlot & { title: string }>
  onSave: (entry: ExternalTraining) => boolean
  onCopy: (entry: ExternalTraining) => void
  onRemove: () => boolean
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(initial)
  const [failed, setFailed] = useState(false)
  const parsed = externalTrainingSchema.safeParse(draft)
  const conflicts = draft.skipped ? [] : scheduled.filter((entry) => slotsOverlap(draft, entry))
  const field = 'mt-1 block min-h-11 w-full rounded-md border border-line bg-surface px-2 text-base'
  return <form className="space-y-4" onSubmit={(event) => {
    event.preventDefault()
    if (parsed.success && !onSave(parsed.data)) setFailed(true)
  }}>
    <p className="text-sm text-ink-secondary">{t('cal.external.local')}</p>
    <label className="block text-sm">
      {t('cal.external.name')}
      <input className={field} required maxLength={80} data-testid="external-training-title" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
    </label>
    <div className="grid grid-cols-2 gap-3">
      <label className="text-sm">
        {t('cal.external.date')}
        <input className={field} type="date" required data-testid="external-training-date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
      </label>
      <label className="text-sm">
        {t('cal.external.time')}
        <input className={field} type="time" data-testid="external-training-time" value={draft.time ?? ''} onChange={(event) => setDraft({ ...draft, time: event.target.value || null })} />
      </label>
      <label className="text-sm">
        {t('cal.external.duration')}
        <input className={field} type="number" min={1} max={600} inputMode="numeric" data-testid="external-training-duration" value={draft.durationMin ?? ''} onChange={(event) => setDraft({ ...draft, durationMin: event.target.value ? event.target.valueAsNumber : null })} />
      </label>
      {existing && <label className="flex min-h-11 items-center gap-2 self-end text-sm">
        <input type="checkbox" data-testid="external-training-skip" checked={draft.skipped} onChange={(event) => setDraft({ ...draft, skipped: event.target.checked })} />
        {t('cal.external.skip')}
      </label>}
    </div>
    {conflicts.length > 0 && <p role="status" className="text-sm text-warning" data-testid="external-training-conflict">{t('cal.external.conflict', { names: [...new Set(conflicts.map((entry) => entry.title))].join(', ') })}</p>}
    {failed && <p role="alert" className="text-sm text-warning">{t('cal.external.saveError')}</p>}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={!parsed.success}>{t('actions.save')}</Button>
      {existing && <>
        <Button type="button" variant="outline" disabled={!parsed.success} onClick={() => { if (parsed.success) onCopy(parsed.data) }}>{t('cal.external.copy')}</Button>
        <Button type="button" variant="ghost" onClick={() => { if (!onRemove()) setFailed(true) }}>{t('actions.delete')}</Button>
      </>}
    </div>
  </form>
}
