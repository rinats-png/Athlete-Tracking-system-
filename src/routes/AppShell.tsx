import { Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { AppHeader } from '@/features/dashboard/AppHeader'
import { BottomNav, navItemsFor, navKeyForPath, pathForNavKey } from '@/features/dashboard/BottomNav'
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { loadExtra } from '@/i18n'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useTranslation } from 'react-i18next'
import { useOverdueNotice } from '@/features/shared/useOverdueNotice'
import { usePageTracking } from '@/features/shared/usePageTracking'
import { AnalyticsConsentStrip } from '@/features/shared/AnalyticsConsent'
import { AdminBar } from '@/features/admin/AdminLink'
import { usePushDueSync } from '@/features/push/usePushDueSync'
import { useTrainingReminders } from '@/features/push/useTrainingReminders'
import { useCalendarFeedRefresh } from '@/features/plan/useCalendarFeedRefresh'
import { WhatsNewDialog } from '@/features/whatsNew/WhatsNewDialog'
import { useAutoSync } from '@/features/shared/useAutoSync'
import { SyncAttentionNotice } from '@/features/shared/SyncAttentionNotice'
import { useActiveWorkout } from '@/lib/activeWorkout'
import { useQuickTimer, useQuickTimerOpen } from '@/lib/quickTimer'
import { useForgottenWorkout } from '@/features/workout/useForgottenWorkout'
import { onAutoSavedChange, readAutoSaved } from '@/lib/workoutPrefs'
import { prefersReducedMotion } from '@/lib/theme'

// Nur nachgeladen, wenn beim Laden etwas zu melden war — das Startpaket
// bleibt so unter seiner Grenze (tests/loading.spec.ts).
const DataLoadNotice = lazy(() =>
  Promise.all([import('@/features/dashboard/DataLoadNotice'), loadExtra()]).then(([m]) => ({ default: m.DataLoadNotice })),
)

// «Training läuft»: nur nachgeladen, wenn eine Einheit läuft.
const ActiveWorkoutBar = lazy(() => Promise.all([import('@/features/workout/ActiveWorkoutBar'), loadExtra()]).then(([m]) => m))

// Vergessene Einheit gesichert (3-h-Regel): nur nachgeladen, wenn es etwas zu melden gibt.
const ForgottenNotice = lazy(() => Promise.all([import('@/features/workout/ForgottenNotice'), loadExtra()]).then(([m]) => m))

// Timer für überall: nur nachgeladen, wenn er läuft oder geöffnet wird.
const QuickTimerPanel = lazy(() => Promise.all([import('@/features/workout/QuickTimerPanel'), loadExtra()]).then(([m]) => m))

function subscribeConnection(update: () => void) {
  window.addEventListener('online', update)
  window.addEventListener('offline', update)
  return () => {
    window.removeEventListener('online', update)
    window.removeEventListener('offline', update)
  }
}

const isOnline = () => navigator.onLine

/**
 * App-Hülle: Kopfzeile, Inhalt, Navigationsleiste.
 *
 * Die Leiste liegt hier und nicht in den Screens. Dadurch wird sie beim
 * Routenwechsel nicht neu montiert — sie flackert nicht, verliert keinen
 * Zustand und animiert nicht mit. Der aktive Eintrag kommt aus der Route,
 * nicht aus lokalem Zustand: nach einem Reload oder einem Deep Link stimmt er
 * deshalb sofort.
 */
export function AppShell() {
  const { t } = useTranslation()
  const online = useSyncExternalStore(subscribeConnection, isOnline)
  const navigate = useNavigate()
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)
  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    const content = main.current
    if (!content || hash || navigationType === 'POP') return

    const originalFocus = document.activeElement
    let animation: Animation | undefined
    const arrive = () => {
      if (content.querySelector('[data-route-loading]')) return false
      window.scrollTo(0, 0)
      const currentFocus = document.activeElement
      // Formulare mit eigenem Fokus, Dialoge und Interaktionen während des Ladens respektieren.
      if (!currentFocus?.closest('dialog[open], [role="dialog"]') &&
        !content.contains(currentFocus) &&
        (currentFocus === originalFocus || currentFocus === document.body)) {
        const heading = [...content.querySelectorAll('h1')].find((item) => item.getClientRects().length > 0)
        const target = heading ?? content
        if (!target.hasAttribute('tabindex')) target.tabIndex = -1
        target.focus({ preventScroll: true })
      }
      if (!prefersReducedMotion() && content.animate) {
        const style = getComputedStyle(content)
        const durationToken = style.getPropertyValue('--motion-route').trim()
        // Der CSS-Minifier kann 220ms als .22s ausgeben. WAAPI erwartet immer Millisekunden.
        const duration = parseFloat(durationToken) * (durationToken.endsWith('ms') ? 1 : 1000)
        if (Number.isFinite(duration)) {
          animation = content.animate([{ opacity: .9 }, { opacity: 1 }], {
            duration,
            easing: style.getPropertyValue('--ease-out').trim(),
          })
        }
      }
      return true
    }

    const observer = new MutationObserver(() => {
      if (arrive()) observer.disconnect()
    })
    if (!arrive()) observer.observe(content, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      animation?.cancel()
    }
  }, [pathname, hash, navigationType])
  useOverdueNotice()
  usePushDueSync()
  useTrainingReminders()
  useCalendarFeedRefresh()
  const syncAttention = useAutoSync()
  usePageTracking(pathname)
  const { mode, storageBlocked, role, loadReport } = useAppData()
  const workout = useActiveWorkout()
  useForgottenWorkout()
  const [autoSaved, setAutoSaved] = useState(() => readAutoSaved() != null)
  useEffect(() => onAutoSavedChange(() => setAutoSaved(readAutoSaved() != null)), [])
  const timer = useQuickTimer()
  const [timerOpen, setTimerOpen] = useQuickTimerOpen()
  // Auf dem eigenen Bildschirm der Einheit (und in der Zusammenfassung) braucht es die Leiste nicht.
  const showWorkout = workout != null && !pathname.startsWith(workout.path.split('?')[0]) && pathname !== '/plan/fertig'
  const items = navItemsFor(role)
  const active = navKeyForPath(pathname, role)
  // Der Kiosk-Modus ist ein eigener Raum: keine Kopfzeile, keine Leiste, kein Fächer.
  const kiosk = pathname.startsWith('/trainer/kiosk')
  if (kiosk) {
    return (
      <main id="main" className="min-h-dvh">
        <Outlet />
      </main>
    )
  }

  return (
    <div className="kydon-shell" data-workout-visible={showWorkout || undefined}>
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
        hasActiveWorkout={workout != null}
        onNavigate={(key) => navigate(pathForNavKey(key))}
      />

      <main
        id="main"
        ref={main}
        tabIndex={-1}
        className="kydon-content"
      >
        {storageBlocked && (
          <p className="mb-4 border-l-2 border-critical bg-critical/10 px-3 py-2 text-[13px] text-ink-secondary">
            {t('storage.blocked')}
          </p>
        )}
        {!online && <p role="status" className="mb-4 border-l-2 border-line-strong px-3 py-2 text-sm text-ink-secondary">{t('terra.offline')}</p>}
        {(loadReport.migratedFrom != null || loadReport.fromNewerVersion || loadReport.rejected.length > 0) && (
          <Suspense fallback={null}>
            <DataLoadNotice />
          </Suspense>
        )}
        <SyncAttentionNotice attention={syncAttention} />
        <AdminBar />
        <AnalyticsConsentStrip />
        {autoSaved && (
          <Suspense fallback={null}>
            <ForgottenNotice />
          </Suspense>
        )}
        <Outlet />
        {showWorkout && (
          <Suspense fallback={null}>
            <ActiveWorkoutBar workout={workout} />
          </Suspense>
        )}
      </main>

      <WhatsNewDialog />
      {(timer || timerOpen) && (
        <Suspense fallback={null}>
          <QuickTimerPanel timer={timer} open={timerOpen} onOpen={() => setTimerOpen(true)} onClose={() => setTimerOpen(false)} />
        </Suspense>
      )}
      <BottomNav active={active} items={items} onNavigate={(key) => navigate(pathForNavKey(key))} />
    </div>
  )
}
