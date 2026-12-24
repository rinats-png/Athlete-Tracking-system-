import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { eraseHealthNow, type EraseNow } from '@/lib/supabase/healthSync'

/**
 * Trägt Löschungen und Widerrufe gleich zum Server und sagt, was daraus wurde.
 *
 * «Gelöscht» steht hier erst, wenn der Server es bestätigt hat. Solange etwas
 * offen ist, bleibt der Hinweis stehen, auch nach einem Neustart.
 */
export function EraseStatus({ unlocked, report }: { unlocked?: boolean; report?: unknown }) {
  const { t } = useTranslation()
  const { store } = useAppData()
  const [status, setStatus] = useState<EraseNow | null>(null)
  const [done, setDone] = useState<{ erased: number; shares: number } | null>(null)
  const [again, setAgain] = useState(0)

  useEffect(() => {
    let alive = true
    // Kurz warten: Wer drei Einträge hintereinander löscht, löst einen Lauf aus, nicht drei.
    const timer = setTimeout(() => {
      void eraseHealthNow(store).then(
        (r) => {
          if (alive) setStatus(r)
          if (r && r.state !== 'idle' && r.erased + r.shares > 0) setDone((d) => ({ erased: (d?.erased ?? 0) + r.erased, shares: (d?.shares ?? 0) + r.shares }))
        },
        () => {},
      )
    }, 400)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [store, unlocked, report, again])

  const waiting = status != null && status.pending > 0
  if (!waiting && !done) return null
  return (
    <div role="status" data-testid="erase-status" className={waiting ? 'border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px]' : 'border-l-2 border-line-strong px-3 py-2 text-[12px] text-ink-secondary'}>
      {done && done.erased > 0 && <p>{t('serverErase.done', { count: done.erased })}</p>}
      {done && done.shares > 0 && <p>{t('serverErase.shares')}</p>}
      {waiting && (
        <>
          <p>{t('serverErase.pending', { count: status.pending })}</p>
          <p>{t(`serverErase.${status.state === 'locked' || status.state === 'blocked' || status.state === 'unsupported' || status.state === 'unclear' ? status.state : 'offline'}`)}</p>
          {status.state !== 'locked' && (
            <Button type="button" variant="ghost" size="sm" className="-ml-3" onClick={() => setAgain((n) => n + 1)}>
              {t('serverErase.retry')}
            </Button>
          )}
        </>
      )}
    </div>
  )
}
