import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StoreOwnerNotice } from '@/features/shared/StoreOwnerNotice'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { holdsNoRecords, isBlankPlaceholder } from '@/lib/store/placeholder'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { currentUser } from '@/lib/supabase/auth'
import { dropDocumentsOnServer, keepBeforeTake, keepGone, readSyncState, resolveWithLocal, settleGone, syncOnce, type SyncReport } from '@/lib/supabase/sync'
import { onSyncPreferenceChange, setSyncEnabled, syncEnabled, syncPausedAt } from '@/lib/supabase/syncPreference'
import { FIRST_ID, isHealthMark, openDeletions, readKnown } from '@/lib/store/deletions'
import { teamOfStore } from '@/lib/store/teamOrigin'
import { dropReplaced, readReplaced, REPLACED_LIMIT, replacedFile, type ReplacedCopy } from '@/lib/store/replacedCopy'
import { readOwner } from '@/lib/store/storeOwner'
import { downloadFile } from '@/lib/export/csv'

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
 * bleibt dabei liegen, wie sie ist, bis sie ausdrücklich gelöscht wird.
 *
 * LÖSCHEN ist etwas anderes als Ausschalten und steht daneben: Es entfernt,
 * was schon auf dem Server liegt.
 *
 * ABGEGLICHEN WIRD NUR, was belegt zu diesem Konto gehört. Steht das nicht
 * fest, sagt StoreOwnerNotice, was zu tun ist, und nichts wird übertragen.
 *
 * KONFLIKTE WERDEN GEZEIGT, NICHT GELÖST. Wenn ein anderes Gerät denselben
 * Athleten geändert hat, schreibt die App nicht — sie sagt es. Beide Stände
 * bleiben unversehrt, und die Entscheidung trifft ein Mensch (§89).
 *
 * Die Gesundheitsangaben gehen nie mit; sie haben ihren eigenen Abgleich mit
 * eigener Einwilligung und eigenem Schlüssel.
 */
export function SyncPanel() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { mode, store, mergeAthletes, mergeSeriesRows, replacePool, dropAthletes, athletes, deleteAthlete } = useAppData()
  const [enabled, setEnabled] = useState(syncEnabled)
  const [pausedAt, setPausedAt] = useState(syncPausedAt)
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [full, setFull] = useState<'sync.replacedFull' | 'sync.replacedLimit' | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const notKept = () => setFull(readReplaced().length >= REPLACED_LIMIT ? 'sync.replacedLimit' : 'sync.replacedFull')
  const [report, setReport] = useState<SyncReport | null>(null)
  const [state, setState] = useState(readSyncState)
  const [confirming, setConfirming] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const [dropping, setDropping] = useState<'ask' | 'ok' | 'team' | 'blocked' | 'failed' | null>(null)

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
  useEffect(() => {
    setState(readSyncState())
  }, [store])

  useEffect(
    () =>
      onSyncPreferenceChange(() => {
        setEnabled(syncEnabled())
        setPausedAt(syncPausedAt())
      }),
    [],
  )

  useEffect(() => {
    const el = dialog.current
    if (confirming && el && !el.open) el.showModal()
  }, [confirming])

  // Ohne hinterlegtes Projekt gibt es nichts abzugleichen; die Demo gleicht
  // nie ab — Beispieldaten gehören in kein Konto.
  if (!isSupabaseConfigured() || mode === 'demo') return null

  const run = async (take?: string) => {
    setBusy(true)
    const outcome = await syncOnce(store, mergeAthletes, mergeSeriesRows, replacePool, take, dropAthletes)
    setBusy(false)
    setReport(outcome)
    setState(readSyncState())
  }

  const waiting = state.pool ? openDeletions(state.pool, store).filter((m) => !isHealthMark(m)).length : 0
  const nameOf = (id: string) => athletes.find((a) => a.id === id)?.name || id
  const frozenAt = state.lastSyncedAt ? formatDate(state.lastSyncedAt, locale) : null
  // Namenlos: Hochladen ersetzte einen ganzen Athleten durch fast nichts.
  const isNameless = (id: string) => store.athletes.some((a) => a.id === id && isBlankPlaceholder(a))
  // Auch nach dem Einstieg auf einem neuen Gerät: Hier gibt es nur den Weg zum Serverstand.
  const onlyTake = (id: string) =>
    isNameless(id) || store.athletes.some((a) => a.id === id && holdsNoRecords(a) && (state.pool ? readKnown(state.pool)[id] : undefined) !== a.createdAt)

  const replaced = readReplaced().filter((c) => c.owner === readOwner()?.id && (c.pool === c.owner || c.pool === state.pool))

  const copyName = (copy: ReplacedCopy) => (copy.athlete as { name?: string } | null)?.name || t('storeOwner.unnamed')

  /** Beide Wege ersetzen einen Stand; ohne Kopie davon geschieht nichts. */
  const takeServer = async (id: string) => {
    const mine = store.athletes.find((a) => a.id === id)
    if (!mine || !keepBeforeTake(mine)) return notKept()
    setFull(null)
    await run(id)
  }
  const keepLocal = async (id: string) => {
    if ((await resolveWithLocal(id)) === 'unsaved') return notKept()
    setFull(null)
    await run()
  }

  const drop = signedIn === true && (
    <div className="border-t border-line pt-2">
      <Button type="button" size="sm" variant="ghost" className="-ml-3" disabled={busy} onClick={() => setDropping(dropping === 'ask' ? null : 'ask')}>
        {t('serverErase.drop')}
      </Button>
      {dropping === 'ask' && (
        <div role="alert" className="mt-1 border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed">
          <p>{t('serverErase.dropConfirm')}</p>
          <Button
            type="button"
            size="sm"
            variant="primary"
            className="mt-2"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              const outcome = await dropDocumentsOnServer(store).catch(() => 'failed' as const)
              setBusy(false)
              setDropping(outcome)
              setReport(null)
              setState(readSyncState())
              if (outcome === 'ok') setSyncEnabled(false)
            }}
          >
            {t('serverErase.dropYes')}
          </Button>
        </div>
      )}
      {dropping && dropping !== 'ask' && (
        <p role="status" className="text-[12px]" data-testid="sync-dropped">
          {t(`serverErase.${dropping === 'ok' ? 'dropDone' : dropping === 'team' ? 'dropTeam' : dropping === 'blocked' ? 'blocked' : 'dropFailed'}`)}
        </p>
      )}
    </div>
  )


  return (
    <Panel id="sync" data-testid="sync-panel">
      <PanelHeader title={t('sync.title')} subtitle={t('sync.hint')} />
      <div className="space-y-3 px-4 py-4 text-[13px] leading-relaxed">
        <StoreOwnerNotice onClaim={() => void run()} />
        {signedIn === false && <p className="text-ink-secondary">{t('sync.signedOut')}</p>}

        {!enabled ? (
          <>
            <p className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-ink-secondary" data-testid="sync-paused">
              {t('sync.paused', { date: pausedAt ? formatDate(pausedAt, locale) : '—' })}{' '}
              {frozenAt ? t('sync.frozen', { date: frozenAt }) : t('sync.frozenNever')}
            </p>
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => {
                setSyncEnabled(true)
                setDropping(null)
                setReport(null)
              }}
            >
              {t('sync.enable')}
            </Button>
          </>
        ) : (
          <>
            <p className="readout text-ink-secondary">
              {state.lastSyncedAt
                ? t('sync.last', { date: formatDate(state.lastSyncedAt, locale) })
                : t('sync.never')}
            </p>
            <p className="text-[12px] text-ink-muted">{t('sync.auto')}</p>

            {report?.reason === 'newer_version' && <p className="text-ink-secondary">{t('storage.newerTitle')}</p>}
            {waiting > 0 && <p className="text-ink-secondary" data-testid="sync-deletions">{t('serverErase.syncPending', { count: waiting })}</p>}

            {report?.reason === 'offline' && <p className="text-ink-secondary">{t('sync.offline')}</p>}
            {(report?.reason === 'unknown_store' || report?.reason === 'foreign' || report?.reason === 'team') && (
              <p role="status" className="text-warning">{t('storeOwner.nothingSent')}</p>
            )}
            {report?.reason === 'unsaved' && <p role="status" data-testid="sync-unsaved" className="text-warning">{t('serverErase.unsaved')}</p>}
            {report && report.reason == null && (
              <p className="text-ink-secondary">
                {t('sync.result', { pushed: report.pushed, pulled: report.pulled, series: report.seriesPushed + report.seriesPulled })}
                {report.erased > 0 && ` ${t('serverErase.done', { count: report.erased })}`}
              </p>
            )}

            {(report?.refused.length ?? 0) > 0 && (
              <p role="status" className="text-warning" data-testid="sync-refused">{t('serverErase.refused', { names: report!.refused.map((id) => (isNameless(id) ? t('storeOwner.unnamed') : nameOf(id))).join(', ') })}</p>
            )}

            {state.gone.filter((id) => athletes.some((a) => a.id === id)).map((id) => (
              <div key={id} data-testid="sync-gone" className="border-l-2 border-warning bg-warning/10 px-3 py-2">
                <p className="font-medium">{t('serverErase.goneTitle')} — {nameOf(id)}</p>
                <p className="mt-1 text-[12px] leading-relaxed">{t('serverErase.goneBody')}</p>
                {athletes.length < 2 && <p className="mt-1 text-[12px] leading-relaxed">{t('serverErase.goneLast')}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  {athletes.length > 1 && (
                    <Button type="button" size="sm" variant="outline" onClick={() => { deleteAthlete(id); settleGone(id); setState(readSyncState()) }}>
                      {t('serverErase.goneDelete')}
                    </Button>
                  )}
                  {/* Im Team löscht nur der Inhaber endgültig; wieder hochladen darf es dort niemand sonst. */}
                  {teamOfStore() == null && (
                    <Button type="button" size="sm" variant="ghost" onClick={async () => { keepGone(id); await run() }}>
                      {t('serverErase.goneKeep')}
                    </Button>
                  )}
                </div>
              </div>
            ))}

            {state.conflicts.map((id) => (
              <div key={id} className="border-l-2 border-warning bg-warning/10 px-3 py-2">
                <p className="font-medium">
                  {t('sync.conflictTitle')}{isNameless(id) ? '' : ` — ${nameOf(id)}`}
                </p>
                <p className="mt-1 text-[12px] leading-relaxed">{t(onlyTake(id) ? 'sync.conflictNameless' : 'sync.conflictBody')}</p>
                {!onlyTake(id) && id === FIRST_ID && <p className="mt-1 text-[12px] font-medium leading-relaxed" data-testid="sync-other-person">{t('serverErase.otherPerson')}</p>}
                {!onlyTake(id) && (
                  <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                    {t('sync.conflictExplain')}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  {!onlyTake(id) && (
                    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => keepLocal(id)}>
                      {t('sync.conflictKeepLocal')}
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => takeServer(id)}>
                    {t('sync.conflictTakeServer')}
                  </Button>
                </div>
              </div>
            ))}

            {full && <p role="alert" className="text-warning">{t(full)}</p>}

            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" disabled={busy || signedIn === false} onClick={() => run()}>
                {busy ? t('sync.working') : t('sync.now')}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(true)}>
                {t('sync.disable')}
              </Button>
            </div>
            <p className="text-[12px] text-ink-muted">{t('sync.whatLeaves')}</p>
            <p className="text-[12px] text-ink-muted">{t('serverErase.offKeeps')}</p>
          </>
        )}

        {replaced.map((copy) => {
          const key = `${copy.at}-${copy.side}-${copyName(copy)}`
          return (
            <div key={key} className="flex flex-wrap items-center gap-2" data-testid="sync-replaced">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => downloadFile(`kydon-export-${copy.at.slice(0, 19).replace(/:/g, '-')}.json`, replacedFile(copy), 'application/json')}
              >
                {t(copy.side === 'server' ? 'sync.replacedSaveServer' : 'sync.replacedSaveLocal', { name: copyName(copy), date: formatDate(copy.at, locale) })}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (removing !== key) return setRemoving(key)
                  dropReplaced((c) => JSON.stringify(c) !== JSON.stringify(copy))
                  setRemoving(null)
                  setFull(null)
                }}
              >
                {t(removing === key ? 'sync.replacedRemoveYes' : 'sync.replacedRemove')}
              </Button>
            </div>
          )
        })}
        {replaced.length > 0 && <p className="text-[12px] text-ink-muted">{t('sync.replacedHint')}</p>}

        {drop}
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
          className="m-auto w-[min(92vw,32rem)] rounded-panel border border-card-border bg-surface-raised p-0 text-ink shadow-elev-3 backdrop:bg-black/50"
        >
          <div className="px-5 pt-5 pb-3">
            <p className="label-tag">{t('sync.offDialog.eyebrow')}</p>
            <h2 id="sync-off-title" className="mt-1 font-display text-[24px] font-bold uppercase tracking-[0.04em]">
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
          <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">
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
