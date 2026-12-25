import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GateNotice } from '@/features/billing/Gate'
import { StoreOwnerNotice } from '@/features/shared/StoreOwnerNotice'
import { useBilling } from '@/features/billing/BillingProvider'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { isBlankPlaceholder } from '@/lib/store/placeholder'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { currentUser } from '@/lib/supabase/auth'
import { dropDocumentsOnServer, keepGone, readSyncState, resolveWithLocal, settleGone, syncOnce, type SyncReport } from '@/lib/supabase/sync'
import { checkStore, peopleOnServer } from '@/lib/supabase/storeClaim'
import { FIRST_ID, isHealthMark, openDeletions } from '@/lib/store/deletions'
import { teamOfStore } from '@/lib/store/teamOrigin'

/**
 * Der Abgleich mit dem Server.
 *
 * DER ERSTE ABGLEICH IST GEFÜHRT, OHNE DATEIEN: Er zeigt, wer hier liegt und
 * wer im Konto auf dem Server, und beginnt mit einem Knopf. Den gibt es nur,
 * wenn der Bestand belegt zu diesem Konto gehört. Steht das nicht fest, sagt
 * StoreOwnerNotice, was zu tun ist, und nichts wird übertragen.
 *
 * AUSSCHALTEN IST DER WIDERRUF: Ab dann geht nichts mehr hinaus. LÖSCHEN ist
 * etwas anderes und steht daneben: Es entfernt, was schon auf dem Server liegt.
 *
 * ER IST AUS, BIS JEMAND IHN EINSCHALTET. Das ist keine Vorsicht um der
 * Vorsicht willen: bis zum Einschalten hat kein Messwert das Gerät verlassen,
 * und genau das steht so in der Datenschutzerklärung. Ein Schalter, der beim
 * ersten Start schon an ist, wäre eine Einwilligung, die niemand gegeben hat.
 *
 * KONFLIKTE WERDEN GEZEIGT, NICHT GELÖST. Wenn ein anderes Gerät denselben
 * Athleten geändert hat, schreibt die App nicht — sie sagt es. Beide Stände
 * bleiben unversehrt, und die Entscheidung trifft ein Mensch (§89).
 */

const ENABLED_KEY = 'kydon.sync.enabled'

function readEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) === 'on'
  } catch {
    return false
  }
}

export function SyncPanel() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { store, mergeAthletes, mergeSeriesRows, replacePool, athletes, deleteAthlete } = useAppData()
  const billing = useBilling()
  const [enabled, setEnabled] = useState(readEnabled)
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState<SyncReport | null>(null)
  const [state, setState] = useState(readSyncState)
  const [first, setFirst] = useState<{ server: { id: string; name: string }[] | null; team: boolean } | null>(null)
  const [asked, setAsked] = useState(0)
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

  // Nur beim ersten Mal, und nur wenn der Bestand belegt zu diesem Konto gehört.
  const never = state.lastSyncedAt == null
  useEffect(() => {
    let alive = true
    if (!never || !isSupabaseConfigured()) return
    void checkStore(store).then(
      async (s) => {
        const next = s?.verdict === 'own' ? { server: await peopleOnServer(s.me), team: s.team } : null
        if (alive) setFirst(next)
      },
      () => {},
    )
    return () => {
      alive = false
    }
  }, [store, never, asked])

  // Ohne hinterlegtes Projekt gibt es nichts abzugleichen — dann bleibt die
  // Fläche weg, statt einen Schalter ohne Wirkung zu zeigen.
  if (!isSupabaseConfigured()) return null

  const enable = () => {
    try {
      localStorage.setItem(ENABLED_KEY, 'on')
    } catch {
      /* Ohne Speicher gilt die Wahl für diese Sitzung. */
    }
    setEnabled(true)
    setDropping(null)
  }
  const disable = () => {
    try {
      localStorage.removeItem(ENABLED_KEY)
    } catch {
      /* Nichts zu räumen. */
    }
    setEnabled(false)
  }

  const run = async (take?: string) => {
    setBusy(true)
    const outcome = await syncOnce(store, mergeAthletes, mergeSeriesRows, replacePool, take)
    setBusy(false)
    setReport(outcome)
    setState(readSyncState())
  }

  const waiting = state.pool ? openDeletions(state.pool, store).filter((m) => !isHealthMark(m)).length : 0
  const nameOf = (id: string) => athletes.find((a) => a.id === id)?.name || id
  // Namenlos: Hochladen ersetzte einen ganzen Athleten durch fast nichts.
  const isNameless = (id: string) => store.athletes.some((a) => a.id === id && isBlankPlaceholder(a))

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
              if (outcome === 'ok') disable()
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

  // Löschen steht nie hinter einer Stufe: Auch wer sie nicht mehr hat, wird seinen Serverstand los.
  if (!billing.can('sync')) {
    return (
      <>
        <GateNotice feature="sync" />
        {signedIn === true && <Panel className="px-4 py-3">{drop}</Panel>}
      </>
    )
  }

  return (
    <Panel>
      <PanelHeader title={t('sync.title')} subtitle={t('sync.hint')} />
      <div className="space-y-3 px-4 py-4 text-[13px] leading-relaxed">
        <StoreOwnerNotice onClaim={() => setAsked((n) => n + 1)} />
        {signedIn === false && <p className="text-ink-secondary">{t('sync.signedOut')}</p>}

        {!enabled ? (
          <>
            <p className="text-ink-secondary">{t('sync.offNotice')}</p>
            {never && first && <FirstSync />}
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={signedIn !== true}
              onClick={() => {
                enable()
                if (never && first) void run()
              }}
            >
              {t(never && first ? 'firstSync.start' : 'sync.enable')}
            </Button>
            <p className="text-[12px] text-ink-muted">{t('sync.whatLeaves')}</p>
          </>
        ) : (
          <>
            <p className="readout text-ink-secondary">
              {state.lastSyncedAt
                ? t('sync.last', { date: formatDate(state.lastSyncedAt, locale) })
                : t('sync.never')}
            </p>
            {never && first && <FirstSync />}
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
                <p className="mt-1 text-[12px] leading-relaxed">{t(isNameless(id) ? 'sync.conflictNameless' : 'sync.conflictBody')}</p>
                {!isNameless(id) && id === FIRST_ID && <p className="mt-1 text-[12px] font-medium leading-relaxed" data-testid="sync-other-person">{t('serverErase.otherPerson')}</p>}
                {!isNameless(id) && (
                  <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                    {t('sync.conflictExplain')}
                  </p>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={async () => {
                    if (isNameless(id)) return run(id)
                    await resolveWithLocal(id)
                    await run()
                  }}
                >
                  {t(isNameless(id) ? 'sync.conflictTakeServer' : 'sync.conflictKeepLocal')}
                </Button>
              </div>
            ))}

            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="primary" disabled={busy} onClick={() => run()}>
                {busy ? t('sync.working') : t('sync.now')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={disable}
              >
                {t('sync.disable')}
              </Button>
            </div>
            <p className="text-[12px] text-ink-muted">{t('serverErase.offKeeps')}</p>
          </>
        )}

        {drop}
      </div>
    </Panel>
  )

  function FirstSync() {
    const list = (people: { name: string }[]) => [...people.slice(0, 5).map((p) => p.name || t('storeOwner.unnamed')), ...(people.length > 5 ? ['…'] : [])].join(', ')
    const here = athletes.filter((a) => !isBlankPlaceholder(a))
    return (
      <div data-testid="first-sync" className="border-l-2 border-line-strong px-3 py-2 text-[12px] leading-relaxed">
        <p className="font-medium">{t('firstSync.title')}</p>
        <p className="mt-1 break-words">{here.length > 0 ? t('firstSync.here', { names: list(here) }) : t('firstSync.hereNone')}</p>
        {first?.server && <p className="break-words">{first.server.length > 0 ? t('firstSync.server', { names: list(first.server) }) : t('firstSync.serverNone')}</p>}
        <p className="mt-1 text-ink-muted">{t(first?.team ? 'firstSync.team' : 'firstSync.safe')}</p>
      </div>
    )
  }
}
