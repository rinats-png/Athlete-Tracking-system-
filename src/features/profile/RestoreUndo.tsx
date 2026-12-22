import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { lastRestorePoint } from '@/lib/store/backup'

/** «Zurückgespielt am … — rückgängig»: steht, solange die Sicherung davor noch auf dem Gerät liegt. */
export function RestoreUndo({ version }: { version: number }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { undoRestore } = useAppData()
  const [point, setPoint] = useState<{ at: string; count: number } | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    void lastRestorePoint().then((p) => alive && setPoint(p && { at: p.at, count: p.applied.length }))
    return () => {
      alive = false
    }
  }, [version, message])

  if (!point && !message) return null
  const undo = async () => {
    setBusy(true)
    const outcome = await undoRestore().catch(() => null)
    setBusy(false)
    setMessage(outcome ? `${t('restore.undone', { count: outcome.undone })}${outcome.kept > 0 ? ` ${t('restore.undoKept', { count: outcome.kept })}` : ''}` : t('restore.undoFailed'))
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]" data-testid="restore-undo-row">
      <p role="status" className="min-w-0 flex-1 text-ink-secondary">{message ?? t('restore.last', { count: point!.count, date: formatDate(point!.at, locale) })}</p>
      {point && (
        <Button type="button" variant="outline" size="sm" disabled={busy} data-testid="restore-undo" onClick={() => void undo()}>
          {t('restore.undo')}
        </Button>
      )}
    </div>
  )
}
