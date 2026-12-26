import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { currentUser } from '@/lib/supabase/auth'
import { countPending, onSyncStateChange, readConflicts, readSyncState, resolveConflict, SyncHeld, syncOnce, takeBackDeletion, waitingForOwner, type SyncReport } from '@/lib/supabase/sync'
import type { Choice, Conflict } from '@/domain/syncMerge'
import { dropServerCopy } from '@/lib/supabase/serverCopy'
import { teamGoalsEnabled } from '@/lib/supabase/teamGoals'
import { useAskingFirst } from '@/features/shared/useAskingFirst'
import { UnsentCopies } from './UnsentCopies'
import { UploadQuestion } from './UploadQuestion'
import { ConflictList } from './ConflictList'
import { SyncAfterDelete } from '@/features/shared/SyncAfterDelete'
import { deletionOpen } from '@/lib/supabase/deletionNote'
import { storedUser } from '@/lib/supabase/session'
import { onSyncPreferenceChange, setSyncEnabled, syncEnabled, syncPausedAt } from '@/lib/supabase/syncPreference'
import { storeIsForeign } from '@/lib/supabase/syncState'
import { onSensitiveConsentChange, removalOpen } from '@/lib/sensitiveConsent'

const NOTHING_DONE = { ok: false, pushed: 0, pulled: 0, seriesPushed: 0, seriesPulled: 0, conflicts: [] }

/**
 * Der Abgleich mit dem Konto.
 *
 * ER IST AN, BIS JEMAND IHN AUSSCHALTET. KYDON braucht ein Konto, und mit dem
 * Konto gleicht das Gerät von selbst ab (`features/shared/useAutoSync`). Hier
 * steht, wie es darum steht, und hier lässt er sich ausschalten.
 *
 * AUSSCHALTEN NUR MIT BLICK AUF DIE FOLGEN. Vor dem Ausschalten öffnet sich ein
 * Fenster, das sagt, was danach nicht mehr geht: keine Sicherung, kein zweites
 * Gerät, der Trainer sieht nur noch den alten Stand. Die Kopie auf dem Server
 * bleibt dabei liegen, wie sie ist. Löschen ist etwas anderes und steht
 * daneben: «Serverstand löschen» (`serverCopy.ts`), oder mit dem Konto.
 *
 * KONFLIKTE ENTSCHEIDET EIN MENSCH, Eintrag für Eintrag: beide Fassungen
 * stehen nebeneinander (`ConflictList`). Alles andere gleicht weiter ab.
 *
 * Die Gesundheitsangaben gehen nie mit; sie haben ihren eigenen Abgleich mit
 * eigener Einwilligung und eigenem Schlüssel.
 */
export function SyncPanel() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { mode, store, syncTarget } = useAppData()
  const [enabled, setEnabled] = useState(syncEnabled)
  const [pausedAt, setPausedAt] = useState(syncPausedAt)
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState<SyncReport | null>(null)
  const [state, setState] = useState(readSyncState)
  const [conflicts, setConflicts] = useState(readConflicts)
  const [ownerOnly, setOwnerOnly] = useState(waitingForOwner)
  const [online, setOnline] = useState(() => navigator.onLine)
  const pending = useMemo(() => countPending(store), [store, state])
  const [removal, setRemoval] = useState(removalOpen)
  const [confirming, setConfirming] = useState(false)
  const asking = useAskingFirst()
  const dialog = useRef<HTMLDialogElement>(null)
  const [dropping, setDropping] = useState<'ask' | 'ok' | 'team' | 'failed' | null>(null)

  useEffect(() => {
    let alive = true
    void currentUser().then((user) => {
      if (alive) setSignedIn(user != null)
    })
    return () => {
      alive = false
    }
  }, [])

  // Der automatische Abgleich schreibt im Hintergrund — den Stand mitziehen.
  useEffect(
    () =>
      onSyncStateChange(() => {
        setState(readSyncState())
        setConflicts(readConflicts())
        setOwnerOnly(waitingForOwner())
        setRemoval(removalOpen())
      }),
    [],
  )
  useEffect(() => onSensitiveConsentChange(() => setRemoval(removalOpen())), [])
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    // Was zwischen dem ersten Zeichnen und hier geschah, meldet kein Ereignis mehr.
    update()
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  useEffect(
    () =>
      onSyncPreferenceChange(() => {
        setEnabled(syncEnabled())
        setPausedAt(syncPausedAt())
      }),
    [],
  )

  /** Nach einer begonnenen Löschung: erst sagen, was passiert, dann einschalten. */
  const [askResume, setAskResume] = useState(false)

  useEffect(() => {
    const el = dialog.current
    if (confirming && el && !el.open) el.showModal()
  }, [confirming])

  // Ohne hinterlegtes Projekt gibt es nichts abzugleichen; die Demo gleicht
  // nie ab — Beispieldaten gehören in kein Konto.
  if (!isSupabaseConfigured() || mode === 'demo') return null

  const run = async () => {
    setBusy(true)
    // Ein Wurf mitten im Abgleich (Netz bricht weg) darf den Knopf nicht für
    // immer auf «läuft» stehen lassen (R11.6).
    let outcome: SyncReport
    try {
      outcome = await syncOnce(syncTarget)
    } catch {
      outcome = { ...NOTHING_DONE, reason: 'unknown' }
    } finally {
      setBusy(false)
    }
    setReport(outcome)
    setState(readSyncState())
  }

  const eraseServerCopy = async () => {
    setBusy(true)
    setDropping(await dropServerCopy().catch(() => 'failed' as const))
    setBusy(false)
    setReport(null)
  }

  const resolve = async (c: Conflict, choice: Choice) => {
    setBusy(true)
    const done = await resolveConflict(syncTarget, c, choice).catch((error: unknown) => {
      if (error instanceof SyncHeld) setReport({ ...NOTHING_DONE, reason: 'held' })
      return false
    })
    setConflicts(readConflicts())
    if (done) await run()
    else setBusy(false)
  }

  const bringBack = async (id: string) => {
    setBusy(true)
    const done = await takeBackDeletion(id).catch((error: unknown) => {
      if (error instanceof SyncHeld) setReport({ ...NOTHING_DONE, reason: 'held' })
      return false
    })
    if (done) await run()
    else setBusy(false)
  }

  // Zahlen, Zeitpunkte und offene Entscheidungen gehörten einem anderen Konto.
  const foreign = storeIsForeign()

  // Eine Zeile, die sagt, woran man ist — das Dringendste zuerst.
  const status = busy ? 'working' : conflicts.length > 0 ? 'conflicts' : !online ? 'offline' : state.lastSyncedAt == null ? 'never' : removal ? 'removal' : pending > 0 ? 'pending' : 'synced'
  const frozenAt = state.lastSyncedAt ? formatDate(state.lastSyncedAt, locale) : null

  return (
    <Panel id="sync" data-testid="sync-panel">
      <PanelHeader title={t('sync.title')} subtitle={t('sync.hint')} />
      <div className="space-y-3 px-4 py-4 text-[13px] leading-relaxed">
        {signedIn === false && <p className="text-ink-secondary">{t('sync.signedOut')}</p>}
        <UnsentCopies />

        {!enabled ? (
          <>
            <p className="rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2" data-testid="sync-paused">
              {t('sync.paused', { date: pausedAt ? formatDate(pausedAt, locale) : '—' })}{' '}
              {frozenAt ? t('sync.frozen', { date: frozenAt }) : t('sync.frozenNever')}
            </p>
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => {
                if (deletionOpen(storedUser()?.id)) return setAskResume(true)
                setSyncEnabled(true)
                setReport(null)
              }}
            >
              {t('sync.enable')}
            </Button>
            {askResume && <SyncAfterDelete onCancel={() => setAskResume(false)} onDone={() => { setAskResume(false); setReport(null) }} />}
          </>
        ) : foreign ? (
          <p className="rounded-[var(--radius-sm)] border border-warning/35 bg-warning/10 px-3 py-2 text-ink-secondary" data-testid="sync-foreign" role="status">
            {t('syncAttention.otherAccount')}
          </p>
        ) : asking === 'server' ? (
          <UploadQuestion onUpload={() => void run()} />
        ) : (
          <>
            <p className="font-medium" role="status" data-testid="sync-status" data-state={status} data-pending={pending}>
              {t(`sync.status.${status}`, { count: status === 'conflicts' ? conflicts.length : pending })}
            </p>
            {removal && <p className="text-ink-secondary" data-testid="sync-removal">{t(removal === 'team' ? 'sync.removalTeam' : 'sync.removalOpen')}</p>}
            {state.lastSyncedAt && <p className="readout text-ink-secondary">{t('sync.last', { date: formatDate(state.lastSyncedAt, locale) })}</p>}
            <p className="text-[12px] text-ink-muted">{t('sync.auto')}</p>

            {report?.reason === 'offline' && online && <p className="text-ink-secondary">{t('sync.offline')}</p>}
            {report?.reason === 'unreadable' && <p className="text-ink-secondary" data-testid="sync-unreadable">{t('syncAttention.unreadable')}</p>}
            {report?.reason === 'not_signed_in' && <p className="text-ink-secondary" data-testid="sync-signed-out">{t('sync.signedOut')}</p>}
            {report?.reason === 'unknown' && <p className="text-ink-secondary" data-testid="sync-failed" role="status">{t('sync.failed')}</p>}
            {report?.reason === 'held' && <p className="text-ink-secondary" data-testid="sync-held" role="status">{t('syncAttention.held')}</p>}
            {report?.reason === 'storage_full' && <p className="text-ink-secondary" data-testid="sync-storage-full" role="status">{t('syncAttention.storageFull')}</p>}
            {report?.reason === 'update_required' && <p className="text-ink-secondary" data-testid="sync-update-required" role="status">{t('syncAttention.updateRequired')}</p>}
            {report?.reason === 'newer_version' && <p className="text-ink-secondary">{t('storage.newerTitle')}</p>}
            {report && report.reason == null && (
              <p className="text-ink-secondary">
                {t('sync.result', { pushed: report.pushed, pulled: report.pulled, series: report.seriesPushed + report.seriesPulled })}
              </p>
            )}

            {conflicts.length > 0 && (
              <>
                <p>{t('sync.conflictBody')}</p>
                <ConflictList conflicts={conflicts} busy={busy} onChoose={(c, choice) => void resolve(c, choice)} />
              </>
            )}

            {ownerOnly.map(({ id, name }) => (
              <div key={id} className="space-y-2 rounded-[var(--radius-sm)] border border-warning/35 bg-warning/10 px-3 py-2" data-testid="sync-owner-only">
                <p className="text-ink-secondary">{t('syncAttention.ownerOnly', { name: name || '—' })}</p>
                <Button type="button" size="sm" variant="outline" disabled={busy || signedIn === false} onClick={() => void bringBack(id)}>
                  {t('syncAttention.bringBack')}
                </Button>
              </div>
            ))}

            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" disabled={busy || signedIn === false} onClick={run}>
                {busy ? t('sync.working') : t('sync.now')}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(true)}>
                {t('sync.disable')}
              </Button>
            </div>
            <p className="text-[12px] text-ink-muted">{t('sync.whatLeaves')}</p>
          </>
        )}

        {signedIn === true && !foreign && (
          <div className="border-t border-line pt-2">
            <Button type="button" size="sm" variant="ghost" className="-ml-3" disabled={busy} onClick={() => setDropping(dropping === 'ask' ? null : 'ask')}>
              {t('serverErase.drop')}
            </Button>
            {dropping === 'ask' && (
              <div role="alert" className="mt-1 border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed">
                <p>{t('serverErase.dropConfirm')}</p>
                {teamGoalsEnabled() && <p>{t('teamGoals.dropNote')}</p>}
                <Button type="button" size="sm" variant="primary" className="mt-2" disabled={busy} onClick={() => void eraseServerCopy()}>
                  {t('serverErase.dropYes')}
                </Button>
              </div>
            )}
            {dropping != null && dropping !== 'ask' && (
              <p role="status" data-testid="server-erase" className="text-[12px] text-ink-secondary">
                {t(dropping === 'ok' ? 'serverErase.dropDone' : dropping === 'team' ? 'serverErase.dropTeam' : 'serverErase.dropFailed')}
              </p>
            )}
          </div>
        )}
      </div>

      {confirming && (
        <dialog
          ref={dialog}
          data-testid="sync-off-dialog"
          aria-labelledby="sync-off-title"
          onClose={() => setConfirming(false)}
          // Tippen auf das abgedunkelte Feld neben dem Fenster heisst: anlassen.
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close()
          }}
          className="m-auto w-[min(92vw,32rem)] rounded-[var(--radius-card)] border border-glass-border bg-surface-raised p-0 text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-3)] backdrop:bg-[rgb(var(--shadow-hue)/0.45)] backdrop:backdrop-blur-[2px]"
        >
          <div className="px-[22px] pt-6 pb-3">
            <p className="label-tag">{t('sync.offDialog.eyebrow')}</p>
            <h2 id="sync-off-title" className="mt-1 font-display text-[24px] font-semibold">
              {t('sync.offDialog.title')}
            </h2>
          </div>
          <ul className="max-h-[55vh] space-y-2.5 overflow-y-auto px-5 pb-4 text-[14px] leading-relaxed text-ink-secondary">
            {(['backup', 'devices', 'coach', 'plans', 'server', 'local'] as const).map((key) => (
              <li key={key} className="flex gap-2.5" data-testid={`sync-off-${key}`}>
                <span aria-hidden className="mt-[9px] h-1.5 w-1.5 flex-none rounded-full bg-warning" />
                <span>{t(`sync.offDialog.${key}`)}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap justify-end gap-2 px-5 pt-1 pb-5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-testid="sync-off-confirm"
              onClick={() => {
                setSyncEnabled(false)
                setReport(null)
                dialog.current?.close()
              }}
            >
              {t('sync.offDialog.confirm')}
            </Button>
            <Button type="button" variant="primary" size="sm" autoFocus onClick={() => dialog.current?.close()}>
              {t('sync.offDialog.keep')}
            </Button>
          </div>
        </dialog>
      )}
    </Panel>
  )
}
