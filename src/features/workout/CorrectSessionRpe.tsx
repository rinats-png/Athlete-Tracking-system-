import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'

export function CorrectSessionRpe({ sessionId, rpe }: { sessionId: string; rpe: number | null }) {
  const { t } = useTranslation()
  const { correctSessionRpe } = useAppData()
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)

  if (!open) return <Button type="button" variant="outline" size="sm" data-testid="session-rpe-edit" onClick={() => {
    setValue(rpe)
    setFailed(false)
    setOpen(true)
  }}>{t('atmosphereWorkout.changeRpe')}</Button>

  return <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
    event.preventDefault()
    if (value == null || !correctSessionRpe(sessionId, value)) return setFailed(true)
    setOpen(false)
  }}>
    <label className="text-[13px]">
      <span className="label-tag">{t('player.rpe')}</span>
      <select value={value ?? ''} data-testid="session-rpe-value" className="mt-1 block min-h-11 rounded-md border border-line bg-surface px-2 text-base" onChange={(event) => setValue(event.target.value ? Number(event.target.value) : null)}>
        <option value="" disabled>–</option>
        {Array.from({ length: 10 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
      </select>
    </label>
    <Button type="submit" size="sm" disabled={value == null || value === rpe}>{t('actions.save')}</Button>
    <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>{t('actions.cancel')}</Button>
    {failed && <p className="w-full text-sm text-warning" role="alert">{t('atmosphereWorkout.rpeSaveError')}</p>}
  </form>
}
