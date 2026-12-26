import { Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { PaymentNotice } from '@/features/billing/PaymentNotice'
import { useScreenKey } from '@/routes/useScreenKey'
import { AppHeader } from '@/features/dashboard/AppHeader'
import { BottomNav, dockItemsFor, dockKeyForPath, headerProfileFor, navItemsFor, navKeyForPath, pathForNavKey } from '@/features/dashboard/BottomNav'
import { Fragment, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { loadExtra } from '@/i18n'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useTranslation } from 'react-i18next'
import { useOverdueNotice } from '@/features/shared/useOverdueNotice'
import { usePageTracking } from '@/features/shared/usePageTracking'
import { AnalyticsConsentStrip } from '@/features/shared/AnalyticsConsent'
import { AdminBar } from '@/features/admin/AdminLink'
import { usePushDueSync } from '@/features/push/usePushDueSync'
import { PUSH_CHANGED, pushOffered } from '@/lib/pushDevice'
import { useTrainingReminders } from '@/features/push/useTrainingReminders'
import { useCalendarFeedRefresh } from '@/features/plan/useCalendarFeedRefresh'
import { isFirstStart, markWhatsNewSeen, pendingReleases } from '@/features/whatsNew/whatsNewState'
import { useAutoSync } from '@/features/shared/useAutoSync'
import { useShareRetraction } from '@/features/shared/useShareRetraction'
import { AreaSwitch } from '@/features/dashboard/AreaSwitch'
import { syncAccountRole } from '@/features/auth/roleSync'
import { SyncAttentionNotice } from '@/features/shared/SyncAttentionNotice'
import { ForeignStoreNotice } from '@/features/shared/ForeignStore'
import { GoneNotice, useGoneNotice } from '@/features/shared/GoneNotice'
import { useActiveWorkout } from '@/lib/activeWorkout'
import { useQuickTimer, useQuickTimerOpen } from '@/lib/quickTimer'
import { useForgottenWorkout } from '@/features/workout/useForgottenWorkout'
import { onAutoSavedChange, readAutoSaved } from '@/lib/workoutPrefs'
import { onPendingReportsChange, ownPendingReports } from '@/lib/pendingReports'
import { lokalerMessbetrieb, sitzungsaktualisierungAn } from '@/lib/supabase/client'
import { LoadablePart } from '@/features/shared/LoadablePart'

// Nur nachgeladen, wenn beim Laden etwas zu melden war — das Startpaket
// bleibt so unter seiner Grenze (tests/loading.spec.ts).
const DataLoadNotice = lazy(() =>
  Promise.all([import('@/features/dashboard/DataLoadNotice'), loadExtra()]).then(([m]) => ({ default: m.DataLoadNotice })),
)

// «Neu bei KYDON»: nur nachgeladen, wenn ein ungesehener Stand ansteht. Kommt der Baustein
// nicht an, bleibt der Hinweis ungesehen und erscheint beim nächsten Start.
const WhatsNewDialog = lazy(() =>
  Promise.all([import('@/features/whatsNew/WhatsNewDialog'), loadExtra()])
    .then(([m]) => ({ default: m.WhatsNewDialog }))
    .catch(() => ({ default: () => null })),
)

// «Training läuft»: nur nachgeladen, wenn eine Einheit läuft.
const ActiveWorkoutBar = lazy(() => Promise.all([import('@/features/workout/ActiveWorkoutBar'), loadExtra()]).then(([m]) => m))

// Vergessene Einheit gesichert (3-h-Regel): nur nachgeladen, wenn es etwas zu melden gibt.
const ForgottenNotice = lazy(() => Promise.all([import('@/features/workout/ForgottenNotice'), loadExtra()]).then(([m]) => m))

// Push ging mit dem Abmelden aus: beim Wiederkommen anbieten, nicht von selbst einschalten.
const DeletionPending = lazy(() => Promise.all([import('@/features/auth/DeletionPending'), loadExtra()]).then(([m]) => ({ default: m.DeletionPending })))
const PushOffer = lazy(() => Promise.all([import('@/features/push/PushOffer'), loadExtra()]).then(([m]) => m))

// Timer für überall: nur nachgeladen, wenn er läuft oder geöffnet wird.
const QuickTimerPanel = lazy(() => Promise.all([import('@/features/workout/QuickTimerPanel'), loadExtra()]).then(([m]) => m))

/**
 * App-Hülle: Kopfzeile, Inhalt, Navigationsleiste.
 *
 * Die Leiste liegt hier und nicht in den Screens. Dadurch wird sie beim
 * Routenwechsel nicht neu montiert — sie flackert nicht, verliert keinen
 * Zustand und animiert nicht mit. Der aktive Eintrag kommt aus der Route,
 * nicht aus lokalem Zustand: nach einem Reload oder einem Deep Link stimmt er
 * deshalb sofort.
 */
/** Mit Frage oder Hinweis. Ein bestätigter Hinweis zählt wieder, solange die Meldung frisch ist (Uhr richtiggestellt). */
const askable = (r: { ask: boolean; noticed?: boolean; day: string }) => r.ask && (!r.noticed || Date.now() - Date.parse(r.day) < 16 * 86_400_000)

export function AppShell() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname, hash } = useLocation()
  /*
   * Eine neue Seite beginnt oben. «Zurück» überlässt die Stelle dem Browser,
   * ein Sprungziel (`#…`) der Zielseite; ein Wechsel nur der Adressangaben
   * (`?q=`) ist keine neue Seite.
   */
  const navigation = useNavigationType()
  const shownPath = useRef(pathname)
  useLayoutEffect(() => {
    if (shownPath.current === pathname) return
    shownPath.current = pathname
    if (navigation !== 'POP' && !hash) window.scrollTo(0, 0)
  }, [pathname, hash, navigation])
  const [news] = useState(() => pendingReleases().length > 0)
  // Erststart: die App-Hülle steht, jetzt ist der aktuelle Stand «gesehen».
  useEffect(() => {
    if (isFirstStart()) markWhatsNewSeen()
  }, [])
  // Auf der Prüfseite ruht die Sitzungsaktualisierung (lokaler Messbetrieb, siehe client.ts).
  useEffect(() => {
    sitzungsaktualisierungAn(!lokalerMessbetrieb())
  }, [pathname])
  useOverdueNotice()
  usePushDueSync()
  useTrainingReminders()
  useCalendarFeedRefresh()
  const syncAttention = useAutoSync()
  useShareRetraction()
  // Die Rolle gehört zum Konto: Offenes nachholen, anderswo Gewähltes übernehmen.
  useEffect(() => {
    void syncAccountRole()
  }, [])
  usePageTracking(pathname)
  const { mode, storageBlocked, overtaken, role, loadReport, foreign, gone, screenOpened, activeAthleteId } = useAppData()
  useEffect(screenOpened, [pathname, screenOpened])
  const screen = useScreenKey(pathname, role, activeAthleteId, gone.yielded?.from ?? null, gone.renamed)
  const someoneGone = useGoneNotice()
  const workout = useActiveWorkout()
  useForgottenWorkout()
  const [autoSaved, setAutoSaved] = useState(() => readAutoSaved() != null)
  useEffect(() => onAutoSavedChange(() => setAutoSaved(readAutoSaved() != null)), [])
  const [offerPush, setOfferPush] = useState(pushOffered)
  useEffect(() => {
    const look = () => setOfferPush(pushOffered())
    window.addEventListener(PUSH_CHANGED, look)
    return () => window.removeEventListener(PUSH_CHANGED, look)
  }, [])
  const [pendingAsk, setPendingAsk] = useState(() => ownPendingReports().some(askable))
  useEffect(() => onPendingReportsChange(() => setPendingAsk(ownPendingReports().some(askable))), [])
  const timer = useQuickTimer()
  const [timerOpen, setTimerOpen] = useQuickTimerOpen()
  // Auf dem eigenen Bildschirm der Einheit (und in der Zusammenfassung) braucht es die Leiste nicht.
  const showWorkout = workout != null && !pathname.startsWith(workout.path.split('?')[0]) && pathname !== '/plan/fertig'
  const items = navItemsFor(role)
  const active = navKeyForPath(pathname, role)
  const dock = dockItemsFor(role)
  const profile = headerProfileFor(role)
  const inDock = dock.some((i) => i.key === profile.key)
  const dockActive = dockKeyForPath(pathname, inDock ? dock : [...dock, profile])
  // Der Kiosk-Modus ist ein eigener Raum: keine Kopfzeile, keine Leiste, kein Fächer.
  const kiosk = pathname.startsWith('/trainer/kiosk')
  if (kiosk) {
    return (
      <main id="main" className="min-h-dvh">
        {foreign === 'store' && <div className="px-4 pt-4"><ForeignStoreNotice /></div>}
        {someoneGone && <div className="px-4 pt-4"><GoneNotice /></div>}
        <Outlet />
      </main>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Ohne diesen Sprung tabbt sich jemand auf JEDER Seite erneut durch
          die gesamte Navigation, bevor er beim Inhalt ankommt. Sichtbar wird
          er erst, wenn er den Fokus hat — für alle anderen ist er nicht da. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:border focus:border-[var(--line-strong)] focus:bg-plane focus:inline-flex focus:min-h-11 focus:items-center focus:px-4 focus:text-[13px]"
      >
        {t('nav.skipToContent')}
      </a>
      <AppHeader
        mode={mode}
        active={active}
        items={items}
        onNavigate={(key) => navigate(pathForNavKey(key))}
        profile={{ path: profile.path, active: dockActive === profile.key, inDock }}
      />

      <main
        id="main"
        onInputCapture={screen.touch}
        onClickCapture={screen.touch}
        className={
          // Die fixierte Leiste nimmt keinen Platz im Fluss ein — hier wird er
          // reserviert, damit der letzte Inhalt nicht darunter liegt.
          // Seitliche sichere Bereiche: im Querformat liegen sonst die ersten
          // Zeichen jeder Zeile unter der abgerundeten Ecke.
          'mx-auto w-full max-w-6xl flex-1 pt-[13px] pb-5 lg:pt-[25px] ' +
          'pl-[max(var(--k-gutter),env(safe-area-inset-left))] pr-[max(var(--k-gutter),env(safe-area-inset-right))] ' +
          'sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] ' +
          'pb-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+1.5rem)] lg:pb-8'
        }
      >
        {storageBlocked && (
          <p role="alert" data-testid="storage-blocked" className="mb-4 rounded-[14px] bg-critical/10 px-3.5 py-3 text-[13px] text-ink-secondary">
            {t('storage.blocked')}
          </p>
        )}
        {(loadReport.migratedFrom != null || (loadReport.fromNewerVersion && !overtaken) || loadReport.rejected.length > 0 || loadReport.repaired.length > 0) && (
          <LoadablePart>
            <DataLoadNotice />
          </LoadablePart>
        )}
        {foreign === 'store' ? <ForeignStoreNotice /> : <SyncAttentionNotice attention={syncAttention === 'otherAccount' ? null : syncAttention} />}
        {someoneGone && <GoneNotice />}
        {mode !== 'demo' && (
          <Suspense fallback={null}>
            <DeletionPending />
          </Suspense>
        )}
        <PaymentNotice />
        <AdminBar />
        <AnalyticsConsentStrip />
        {(autoSaved || pendingAsk) && (
          <LoadablePart>
            <ForgottenNotice />
          </LoadablePart>
        )}
        {offerPush && pathname === '/' && (
          <Suspense fallback={null}>
            <PushOffer />
          </Suspense>
        )}
        <AreaSwitch show={pathname === '/' || pathname === '/mehr'} />
        <Fragment key={screen.key}>
          <Outlet />
        </Fragment>
        {showWorkout && (
          <LoadablePart>
            <ActiveWorkoutBar workout={workout} />
          </LoadablePart>
        )}
      </main>

      {news && (
        <Suspense fallback={null}>
          <WhatsNewDialog />
        </Suspense>
      )}
      {(timer || timerOpen) && (
        <LoadablePart onDismiss={timerOpen ? () => setTimerOpen(false) : undefined}>
          <QuickTimerPanel timer={timer} open={timerOpen} onOpen={() => setTimerOpen(true)} onClose={() => setTimerOpen(false)} />
        </LoadablePart>
      )}
      <BottomNav active={dockActive} items={dock} onNavigate={(key) => navigate(pathForNavKey(key))} />
    </div>
  )
}
