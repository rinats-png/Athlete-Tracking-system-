import { Component, Suspense, lazy, useCallback, useState, type ReactNode } from 'react'
import { RouteFailed, RouteLoading, screen } from '@/routes/routePresentation'
import { readMode, writeMode, type AppMode } from '@/lib/store/appMode'
import { introEnabled, markIntroSeen } from '@/features/intro/introPreference'
import { AuthScreen } from '@/features/auth/AuthScreen'
import { readAccount, type Account } from '@/features/auth/account'
import { hasStoredSession } from '@/lib/supabase/session'

/**
 * Die Rechtsseiten stehen VOR allen Toren.
 *
 * DER GRUND: zugestimmt wird auf der Landeseite und bei der Registrierung —
 * also bevor es einen Bestand, eine Rolle oder einen Router gibt. Ein Verweis
 * auf Nutzungsbedingungen, der erst nach der Anmeldung funktioniert, führt
 * genau dann ins Leere, wenn er gebraucht wird.
 */
const LEGAL_ROUTES: Record<string, 'ImprintScreen' | 'PrivacyScreen' | 'TermsScreen'> = {
  '/impressum': 'ImprintScreen',
  '/datenschutz': 'PrivacyScreen',
  '/nutzungsbedingungen': 'TermsScreen',
}

const WelcomeScreen = lazy(() =>
  import('@/features/auth/WelcomeScreen').then((module) => ({ default: module.WelcomeScreen })),
)
const IntroSequence = lazy(() =>
  import('@/features/intro/IntroSequence').then((module) => ({ default: module.IntroSequence })),
)
// Workbox legt auch diesen Baustein ab. Die sichtbare Anmeldung wartet nicht darauf.
const AppWorkspace = lazy(() => import('./AppWorkspace'))

class WorkspaceBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? <RouteFailed /> : this.props.children
  }
}

export default function App() {
  const [account, setAccount] = useState<Account | null>(() => readAccount())
  const [mode, setMode] = useState<AppMode | null>(() => readMode())
  /*
   * Die Sequenz gehört zur Anmeldung, nicht zum Programmstart: sie läuft, wenn
   * jemand sich gerade angemeldet hat. Wer nur die Seite neu lädt, ist schon
   * drin und soll nicht warten — sonst stünde zwischen jedem Reload eine
   * Animation.
   */
  const [intro, setIntro] = useState(false)

  const enter = useCallback((next: AppMode) => {
    writeMode(next)
    setMode(next)
  }, [])

  const signedIn = useCallback((next: Account) => {
    setAccount(next)
    setIntro(introEnabled())
  }, [])

  // 0. Rechtstexte — vor jedem Tor, siehe LEGAL_ROUTES.
  const legal = typeof window === 'undefined' ? undefined : LEGAL_ROUTES[window.location.pathname]
  if (legal) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        {screen(() => import('@/features/legal/LegalScreen'), legal)}
      </main>
    )
  }

  // 1. Das Tor. Ohne Konto kommt niemand weiter — auch kein Gerätekonto
  // ohne Anmeldung beim Dienst.
  if (!account || !hasStoredSession()) {
    return <AuthScreen onSignedIn={signedIn} />
  }

  /*
   * 2. Die Sequenz. Sie schliesst unmittelbar an die Auflösung der
   * Anmeldefläche an: dieselben Partikel, dieselbe Bewegung — erst dort
   * bekommt der Übergang seinen Sinn.
   */
  if (intro) {
    return (
      <Suspense fallback={<RouteLoading />}>
        <IntroSequence
          onDone={() => {
            markIntroSeen()
            setIntro(false)
          }}
        />
      </Suspense>
    )
  }

  // 3. Welcher Bestand: der eigene oder der Beispielsatz.
  if (!mode) {
    return (
      <Suspense fallback={null}>
        <WelcomeScreen onEnter={enter} />
      </Suspense>
    )
  }

  return (
    <WorkspaceBoundary>
      <Suspense fallback={<RouteLoading />}>
        <AppWorkspace mode={mode} role={account.role} />
      </Suspense>
    </WorkspaceBoundary>
  )
}
