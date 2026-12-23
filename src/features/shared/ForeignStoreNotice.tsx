import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { onUnsentChange, readUnsent } from '@/lib/store/unsent'
import { signedOut } from '@/lib/supabase/session'

/**
 * Der Bestand hier gehört einem anderen Konto (`lib/store/foreignStore.ts`).
 * Steht über jedem Bildschirm, also schon VOR der Messung, und nennt den einen
 * Weg weiter: den Platz noch einmal freiräumen. Nach einer abgewiesenen Eingabe
 * sagt er, wo sie liegt.
 *
 * `link` aus: vor dem verdeckten Fenster führt nichts weiter in die App.
 */
export function ForeignStoreNotice({ link = true }: { link?: boolean }) {
  const { t } = useTranslation()
  const { foreign, refused, beginOwnStore } = useAppData()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [copies, setCopies] = useState(() => readUnsent().length)
  useEffect(() => onUnsentChange(() => setCopies(readUnsent().length)), [])
  const said = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    // Gespeichert wird oft weit unten auf der Seite: die Antwort muss zu sehen sein.
    if (refused || failed) said.current?.scrollIntoView({ block: 'center' })
  }, [refused, failed])

  if (!foreign) return null

  const begin = async () => {
    setBusy(true)
    setFailed(false)
    const done = await beginOwnStore().catch(() => false)
    setBusy(false)
    setFailed(!done)
  }

  return (
    <div
      role="status"
      data-testid="sync-attention"
      data-kind="otherAccount"
      className="mb-4 rounded-[var(--radius-sm)] border border-warning/35 bg-warning/10 px-3 py-2 text-[13px] text-ink-secondary"
    >
      <div data-testid="foreign-store" data-foreign={foreign} className="space-y-2">
        <p>{t(foreign === 'store' ? 'syncAttention.otherAccount' : signedOut() ? 'sync.foreign.signedOut' : 'sync.foreign.window')}</p>
        {refused && (
          <p ref={said} role="alert" className="font-medium text-ink" data-testid="foreign-refused" data-kept={refused === 'kept' ? 'yes' : 'no'}>
            {t(`sync.foreign.${refused}`)}
          </p>
        )}
        {failed && (
          <p ref={said} role="alert" className="font-medium text-critical" data-testid="foreign-failed">
            {t('sync.foreign.failed')}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {foreign === 'window' ? (
            <Button type="button" size="sm" variant="outline" data-testid="foreign-reload" onClick={() => window.location.reload()}>
              {t('sync.foreign.reload')}
            </Button>
          ) : (
            <Button type="button" size="sm" variant="outline" data-testid="foreign-begin" disabled={busy} onClick={() => void begin()}>
              {t('sync.foreign.begin')}
            </Button>
          )}
          {link && copies > 0 && (
            <Link to="/profil#sync" className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-2">
              {t('sync.foreign.copies')}
            </Link>
          )}
        </div>
        {foreign === 'store' && <p className="text-[12px]">{t('sync.foreign.beginHint')}</p>}
      </div>
    </div>
  )
}
