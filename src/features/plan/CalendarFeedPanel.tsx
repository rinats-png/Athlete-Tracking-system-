import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarSync, Copy, RefreshCw, X } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { hasStoredSession } from '@/lib/supabase/session'
import { disableFeed, enableFeed, feedServerStatus, feedUrlsFor, type FeedFailure } from '@/lib/supabase/calendarFeed'
import { CALENDAR_FEED_CHANGED, readFeedLocal, updateFeedLocal, type FeedTitles } from '@/lib/supabase/calendarFeedState'
import type { StoredTrainingBlock } from '@/lib/store/localStore'
import { feedIcsFor, refreshCalendarFeed } from '@/features/plan/calendarFeedEvents'
import { cn } from '@/lib/utils'

/**
 * «Kalender abonnieren» im Plankalender (docs/kalender-erinnerung.md).
 *
 * Eine Richtung: der Kalender des Nutzers lädt die Termine selbst nach.
 * Braucht Konto und Netz — ohne beides steht der Knopf still mit Erklärung
 * da; der Plan auf dem Gerät und das Messen hängen nie daran.
 */
const useOnline = () => {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    // Was zwischen dem ersten Zeichnen und hier geschah, meldet kein Ereignis mehr.
    setOnline(navigator.onLine !== false)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

export function CalendarFeedPanel({ block }: { block: StoredTrainingBlock | null }) {
  const { t } = useTranslation()
  const { mode, foreign } = useAppData()
  const online = useOnline()
  const [local, setLocal] = useState(readFeedLocal)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<FeedFailure | null>(null)
  const [confirm, setConfirm] = useState<'renew' | 'stop' | null>(null)
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null)

  const canAccount = mode !== 'demo' && isSupabaseConfigured() && hasStoredSession()
  const usable = canAccount && online
  // Der Plan eines anderen Kontos geht nicht in das Abo des angemeldeten; beenden lässt sich das eigene trotzdem.
  const mine = usable && !foreign

  useEffect(() => {
    const bump = () => setLocal(readFeedLocal())
    window.addEventListener(CALENDAR_FEED_CHANGED, bump)
    return () => window.removeEventListener(CALENDAR_FEED_CHANGED, bump)
  }, [])

  // Beim Öffnen des Plankalenders: nachführen (gedrosselt) oder nachsehen, ob es auf dem Server ein Abo gibt.
  useEffect(() => {
    if (!usable) return
    if (readFeedLocal().active) {
      if (mine) void refreshCalendarFeed(block, t).catch(() => undefined)
    } else void feedServerStatus().catch(() => undefined)
    // Nur beim Öffnen; Planänderungen führt `useCalendarFeedRefresh` nach.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usable])

  const active = local.active
  const urls = active?.token ? feedUrlsFor(active.token) : null

  const act = async (work: () => Promise<{ ok: boolean; reason?: FeedFailure }>) => {
    setBusy(true)
    setError(null)
    setCopied(null)
    try {
      const r = await work()
      if (!r.ok) setError(r.reason ?? 'failed')
    } catch {
      setError('failed')
    } finally {
      setBusy(false)
      setConfirm(null)
      setLocal(readFeedLocal())
    }
  }
  const enable = () => act(() => enableFeed(feedIcsFor(block, t)))
  const stop = () => act(() => disableFeed())
  const setTitles = (titles: FeedTitles) => {
    updateFeedLocal((p) => ({ ...p, titles }))
    setLocal(readFeedLocal())
    // Gleich übertragen, damit der Kalender beim nächsten Laden die Wahl schon hat.
    if (mine && readFeedLocal().active) void refreshCalendarFeed(block, t).catch(() => undefined)
  }
  const copy = async () => {
    if (!urls) return
    try {
      await navigator.clipboard.writeText(urls.https)
      setCopied('ok')
    } catch {
      setCopied('failed')
    }
  }

  const btn = 'inline-flex min-h-11 items-center gap-1.5 rounded-pill border px-4 text-[13px] disabled:opacity-50'

  return (
    <Panel className="mt-4" data-testid="cal-feed">
      <PanelHeader title={t('calFeed.title')} note={t('calFeed.secret')} />
      <div className="space-y-3 px-4 pb-4">
        <p className="text-[13px] text-ink-secondary">{t('calFeed.intro')}</p>

        <fieldset className="space-y-1.5" disabled={busy}>
          <legend className="label-tag">{t('calFeed.titles')}</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('calFeed.titles')}>
            {(['neutral', 'named'] as const).map((v) => (
              <button key={v} type="button" role="radio" aria-checked={local.titles === v} onClick={() => setTitles(v)} data-testid={`cal-feed-titles-${v}`} className={cn('min-h-11 rounded-pill border px-4 text-[12px]', local.titles === v ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')}>
                {t(v === 'neutral' ? 'calFeed.titleNeutral' : 'calFeed.titleNamed')}
              </button>
            ))}
          </div>
          <p className="text-[12px] text-ink-muted">{t('calFeed.titlesNote')}</p>
        </fieldset>

        {!canAccount && <p className="text-[13px]" data-testid="cal-feed-need-account">{t('calFeed.needAccount')}</p>}
        {canAccount && !online && <p className="text-[13px]" data-testid="cal-feed-offline">{t('calFeed.offline')}</p>}

        {!active && (
          <button type="button" onClick={() => void enable()} disabled={!mine || busy} data-testid="cal-feed-enable" className={cn(btn, 'border-accent bg-accent font-semibold text-accent-ink')}>
            <CalendarSync size={16} aria-hidden />
            {t('calFeed.enable')}
          </button>
        )}

        {active && (
          <div className="space-y-3" data-testid="cal-feed-active">
            <p className="text-[13px] font-semibold text-accent-text">{t('calFeed.active')}</p>
            {urls ? (
              <>
                <label className="block text-[13px]">
                  <span className="label-tag">{t('calFeed.address')}</span>
                  <input readOnly value={urls.https} onFocus={(e) => e.currentTarget.select()} data-testid="cal-feed-url" className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 font-mono text-[12px]" />
                </label>
                <div className="flex flex-wrap gap-2">
                  <a href={urls.webcal} data-testid="cal-feed-open" className={cn(btn, 'border-accent font-semibold text-accent-text')}>
                    <CalendarSync size={16} aria-hidden />
                    {t('calFeed.open')}
                  </a>
                  <button type="button" onClick={() => void copy()} data-testid="cal-feed-copy" className={cn(btn, 'border-line')}>
                    <Copy size={16} aria-hidden />
                    {t('calFeed.copy')}
                  </button>
                </div>
                {copied && <p role="status" className="text-[12px] text-ink-secondary" data-testid="cal-feed-copied">{t(copied === 'ok' ? 'calFeed.copied' : 'calFeed.copyFailed')}</p>}
                <p className="text-[12px] text-ink-muted">{t('calFeed.googleHint')}</p>
              </>
            ) : (
              <p className="text-[13px]" data-testid="cal-feed-lost">{t('calFeed.lost')}</p>
            )}
            {active.uploadedAt > 0 && <p className="text-[12px] text-ink-muted" data-testid="cal-feed-updated">{t('calFeed.updated', { time: new Date(active.uploadedAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) })}</p>}

            {confirm ? (
              <div className="space-y-2 rounded-md border border-warning p-3" data-testid={`cal-feed-confirm-${confirm}`}>
                <p className="text-[13px]">{t(confirm === 'renew' ? 'calFeed.renewConfirm' : 'calFeed.stopConfirm')}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void (confirm === 'renew' ? enable() : stop())} disabled={!(confirm === 'renew' ? mine : usable) || busy} data-testid="cal-feed-confirm-yes" className={cn(btn, 'border-accent bg-accent font-semibold text-accent-ink')}>{t(confirm === 'renew' ? 'calFeed.renew' : 'calFeed.stop')}</button>
                  <button type="button" onClick={() => setConfirm(null)} data-testid="cal-feed-confirm-no" className="min-h-11 px-3 text-[13px] text-ink-secondary underline underline-offset-2">{t('calFeed.cancel')}</button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setConfirm('renew')} disabled={!mine || busy} data-testid="cal-feed-renew" className={cn(btn, 'border-line')}>
                  <RefreshCw size={16} aria-hidden />
                  {t('calFeed.renew')}
                </button>
                <button type="button" onClick={() => setConfirm('stop')} disabled={!usable || busy} data-testid="cal-feed-stop" className={cn(btn, 'border-line')}>
                  <X size={16} aria-hidden />
                  {t('calFeed.stop')}
                </button>
              </div>
            )}
          </div>
        )}

        {error && <p role="alert" className="text-[13px] text-accent-text" data-testid="cal-feed-error">{t(`calFeed.err.${error}`)}</p>}
        <p className="text-[12px] text-ink-muted">{t('calFeed.secret')}</p>
      </div>
    </Panel>
  )
}
