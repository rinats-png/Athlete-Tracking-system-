import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { clearAccount, isBoth, plansForRole, readAccount } from './account'
import { currentUser, deleteAccount, signOut } from '@/lib/supabase/auth'
import { RESUMED } from '@/lib/supabase/accountDeletion'
import { readDeletion, unclearDeletion } from '@/lib/supabase/deletionNote'
import { onSyncPreferenceChange, syncEnabled } from '@/lib/supabase/syncPreference'
import { othersHere, wipeAccount, wipeDevice } from '@/lib/store/wipeDevice'
import { storedUser } from '@/lib/supabase/session'
import { useBilling } from '@/features/billing/BillingProvider'
import { openBillingPortal } from '@/lib/billing'
import { athletePlan, coachTier } from '@/data/pricing'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'

/**
 * Wer angemeldet ist — und der Weg hinaus.
 *
 * Das gewöhnliche Abmelden räumt NUR das Konto. Der Bestand bleibt: die
 * Messwerte gehören dem Gerät und dem Menschen, nicht der Anmeldung (§32).
 * Wer sich abmeldet und wieder anmeldet, findet seine Werte vor.
 *
 * DANEBEN STEHT DER ZWEITE WEG, und er ist kein Zusatz, sondern die Antwort
 * auf ein Gerät, das nicht einem gehört: das Tablet in der Halle, der
 * Rechner im Vereinsheim. Dort ist «der Bestand bleibt» kein Entgegenkommen,
 * sondern eine Weitergabe an den Nächsten, der sich anmeldet.
 *
 * Die Rückfrage davor ist keine Höflichkeit. Der Weg ist unumkehrbar, und er
 * sieht dem harmlosen Weg zum Verwechseln ähnlich — zwei Knöpfe nebeneinander,
 * einer davon endgültig. Wer den zweiten drückt, soll es ein zweites Mal
 * bestätigen müssen, und der Hinweis auf den Export steht dabei.
 */
export function AccountPanel() {
  const { t } = useTranslation()
  const [askWipe, setAskWipe] = useState(false)
  const [askDelete, setAskDelete] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const billing = useBilling()
  const locale = useLocale()
  const [portalError, setPortalError] = useState<string | null>(null)
  const account = readAccount()
  /** Ein Löschversuch ohne klare Antwort, von dem Konto, das hier arbeitet oder dessen Sitzung verloren ging. */
  const [unclear, setUnclear] = useState(unclearDeletion)
  // Meist kam die Anfrage gar nicht erst an, und es gibt das Konto noch: dann fällt der Hinweis weg.
  useEffect(() => {
    if (unclearDeletion()) void currentUser().then(() => setUnclear(unclearDeletion()))
  }, [])
  const unclearHere = unclear != null && (storedUser()?.id ?? unclear) === unclear ? unclear : null
  useEffect(() => {
    const clear = () => setDeleteError(null)
    window.addEventListener(RESUMED, clear)
    return () => window.removeEventListener(RESUMED, clear)
  }, [])
  const [syncOn, setSyncOn] = useState(syncEnabled)
  useEffect(() => onSyncPreferenceChange(() => setSyncOn(syncEnabled())), [])
  const half = readDeletion()
  const partialHere = half?.partial === true && !half.resumed && (storedUser()?.id ?? half.user) === half.user
  if (!account) return null

  // Die tatsächliche Stufe kommt aus den Freischaltungen, nicht aus der
  // Wahl bei der Registrierung — die war eine Absicht, das hier ist der Stand.
  const hasPaid = billing.state.entitlements.some((e) => e.status === 'active' || e.status === 'trialing' || e.status === 'past_due')
  const currentName =
    account.role === 'coach'
      ? billing.access.coachTier === 'coach_free'
        ? null
        : pick(coachTier(billing.access.coachTier).name, locale)
      : billing.access.athletePlan === 'free'
        ? null
        : billing.state.coachGrant && billing.access.athletePlan === 'plus' && !hasPaid
          ? t('billing.viaCoach')
          : pick(athletePlan(billing.access.athletePlan).name, locale)

  const chosen = account.planId ? plansForRole(account.role).find((p) => p.id === account.planId) : undefined
  const plan = chosen ? pick(chosen.name, locale) : null

  return (
    <Panel>
      <PanelHeader title={t('auth.eyebrow')} subtitle={t(`auth.role.${isBoth(account) ? 'both' : account.role}`)} />
      <div className="space-y-2 px-4 py-4 text-[13px] leading-relaxed">
        <p>{t('auth.signedInAs', { name: account.name })}</p>
        {account.email && <p className="readout text-ink-secondary">{account.email}</p>}
        <p className="text-ink-secondary">
          {billing.enabled ? (currentName ? t('billing.yourPlan', { plan: currentName }) : t('billing.yourPlanFree')) : plan ? t('auth.planChosen', { plan }) : t('auth.planNone')}
        </p>
        {billing.enabled && hasPaid && (
          <div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={async () => {
                setPortalError(null)
                const r = await openBillingPortal()
                if (r.ok) window.location.assign(r.url)
                else setPortalError(t(`billing.${r.reason === 'offline' ? 'offline' : r.reason === 'not_signed_in' ? 'signInFirst' : 'failed'}`))
              }}
            >
              {t('billing.manage')}
            </Button>
            <p className="mt-1 text-[12px] text-ink-muted">{t('billing.manageHint')}</p>
            {portalError && <p role="alert" className="mt-1 text-[12px] text-warning">{portalError}</p>}
          </div>
        )}
        <p className="text-[12px] text-ink-muted">{t('auth.signOutKeepsData')}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={async () => {
              // Auch die Sitzung beim Dienst beenden, nicht nur die lokale
              // Marke: sonst wäre man beim nächsten Start wieder angemeldet,
              // ohne es gewollt zu haben.
              await signOut()
              // Der Bestand bleibt liegen, also auch, was der Abgleich über ihn
              // weiss: woher er stammt, was gemeinsam war, was noch zu löschen
              // ist (`syncState.ts`).
              clearAccount()
              // Neu laden statt den Zustand zu drehen: der Ablauf beginnt beim
              // Tor, und das ist ein Programmstart, kein Bildschirmwechsel.
              window.location.assign('/')
            }}
          >
            {t('auth.signOut')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="sign-out-wipe"
            onClick={() => setAskWipe(true)}
          >
            {t('auth.signOutAndWipe')}
          </Button>
        </div>

        {/* Die Kontolöschung steht abgesetzt und zuletzt. Sie trifft nicht nur
            dieses Gerät, sondern den Serverstand — und sie ist der einzige
            Weg hier, den niemand rückgängig machen kann. */}
        <div className="mt-4 border-t border-line pt-3">
          <p className="text-[12px] text-ink-muted">{t('auth.deleteAccountHint')}</p>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="mt-2"
            data-testid="delete-account"
            onClick={() => {
              setDeleteError(null)
              setAskDelete(true)
            }}
          >
            {t('auth.deleteAccount')}
          </Button>
          {unclearHere && !askDelete && <DeletionUnclear user={unclearHere} />}
          {partialHere && !askDelete && (
            <p role="status" className="mt-3 border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed" data-testid="delete-partial">
              {t('auth.deleteFailed.partial')}
              {!syncOn && <> {t('auth.deleteFailed.partialSync')}</>}
            </p>
          )}
        </div>

        {askDelete && (
          <div className="panel mt-3 space-y-3 border border-critical p-3" role="alertdialog">
            <p className="text-[13px] font-semibold">{t('auth.deleteConfirmTitle')}</p>
            <p className="text-[12px] text-ink-secondary">{t('auth.deleteConfirmBody')}</p>
            {billing.enabled && <p className="text-[12px] text-ink-secondary" data-testid="delete-subscription">{t('auth.deleteSubscription')}</p>}
            {billing.coach?.team?.role === 'owner' && billing.coach.team.members.length > 1 && (
              <p className="text-[12px] font-semibold" data-testid="delete-team">{t('auth.deleteFailed.team')}</p>
            )}
            {othersHere() && <p className="text-[12px] text-ink-secondary">{t('sync.foreign.accountStays')}</p>}
            {deleteError && (
              <p role="alert" className="text-[12px] text-critical">
                {deleteError}
              </p>
            )}
            {unclearHere && !busy && <DeletionUnclear user={unclearHere} answer={!deleteError} />}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="delete-account-confirm"
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  setDeleteError(null)
                  // Vorher gemerkt: danach ist die Anmeldung vielleicht schon weg.
                  const user = storedUser()?.id
                  const outcome = await deleteAccount()
                  if (!outcome.ok) {
                    // Nichts lokal anfassen, solange der Server nicht bestätigt
                    // hat: sonst stünde jemand ohne seine Daten da, dessen
                    // Konto noch existiert.
                    setBusy(false)
                    setUnclear(unclearDeletion())
                    void import('@/lib/supabase/accountDeletion').then((m) => m.recheckDeletion())
                    setDeleteError(outcome.reason === 'unclear' ? null : t(`auth.deleteFailed.${outcome.reason}`) + (outcome.reason.startsWith('partial') ? ` ${t('auth.deleteFailed.partialSync')}` : '') + (outcome.subscriptionsEnded ? ` ${t('auth.deleteFailed.subscriptionEnded')}` : ''))
                    return
                  }
                  if (user) await wipeAccount(user)
                  else await wipeDevice()
                  clearAccount()
                  window.location.assign('/')
                }}
              >
                {t('auth.deleteConfirm')}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setAskDelete(false)}>
                {t('auth.wipeCancel')}
              </Button>
            </div>
          </div>
        )}

        {askWipe && (
          <div className="panel mt-3 space-y-3 border border-line p-3" role="alertdialog" aria-live="polite">
            <p className="text-[13px] font-semibold">{t('auth.wipeConfirmTitle')}</p>
            <p className="text-[12px] text-ink-secondary">{t('auth.wipeConfirmBody')}</p>
            {othersHere() && <p className="text-[12px] font-semibold">{t('sync.foreign.wipeTakes')}</p>}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="sign-out-wipe-confirm"
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  // Reihenfolge mit Absicht: erst die Sitzung beenden, dann
                  // räumen. Andersherum könnte ein fehlgeschlagenes Abmelden
                  // ein geräumtes Gerät zurücklassen, auf dem noch jemand
                  // angemeldet ist.
                  await signOut()
                  await wipeDevice()
                  window.location.assign('/')
                }}
              >
                {t('auth.wipeConfirm')}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setAskWipe(false)}>
                {t('auth.wipeCancel')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Panel>
  )
}

/**
 * Niemand weiss, ob das Konto schon gelöscht ist: die Antwort kam nicht an. Das
 * Gerät räumt die App dann nicht von selbst, bietet es aber an, denn mit einem
 * gelöschten Konto käme niemand mehr an die Daten heran.
 */
/** `answer`: die Antwort auf den eben versuchten Schritt, gleich vorgelesen. */
function DeletionUnclear({ user, answer = false }: { user: string; answer?: boolean }) {
  const { t } = useTranslation()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [syncOn, setSyncOn] = useState(syncEnabled)
  useEffect(() => onSyncPreferenceChange(() => setSyncOn(syncEnabled())), [])
  return (
    <div role={answer ? 'alert' : 'status'} className="mt-3 space-y-2 border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed" data-testid="delete-unclear">
      <p>
        {t('auth.deleteUnclear.body')}
        {!syncOn && <> {t('auth.deleteUnclear.syncOff')}</>}
      </p>
      {asking && <p className="font-semibold">{t('auth.deleteUnclear.warning')}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          data-testid={asking ? 'delete-unclear-confirm' : 'delete-unclear-wipe'}
          onClick={async () => {
            if (!asking) return setAsking(true)
            setBusy(true)
            await wipeAccount(user)
            clearAccount()
            window.location.assign('/')
          }}
        >
          {t(asking ? 'auth.wipeConfirm' : 'auth.deleteUnclear.wipe')}
        </Button>
        {asking && (
          <Button type="button" size="sm" variant="ghost" onClick={() => setAsking(false)}>
            {t('auth.wipeCancel')}
          </Button>
        )}
      </div>
    </div>
  )
}
