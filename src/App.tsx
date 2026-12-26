import { Suspense, lazy, useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { applyPendingUpdate } from '@/lib/pwaUpdate'
import { AppShell } from '@/routes/AppShell'
import { useAskingFirst } from '@/features/shared/useAskingFirst'
import { WindowCover } from '@/features/shared/WindowCover'
import { AthleteToday } from '@/features/today/AthleteToday'
import { ResumeSync } from '@/features/onboarding/ResumeSync'
import { OutdatedWindow } from '@/features/shared/OutdatedWindow'
import { ChunkBoundary, RouteError } from '@/routes/RouteError'

/*
 * Der Einstieg läuft genau einmal je Bestand. Er liegt deshalb in einem
 * eigenen Paket: mit den Sportmotiven in der Auswahlliste wäre er sonst der
 * Posten, der das Startpaket über sein Budget hebt — für neun Schritte, die
 * die allermeisten Starts gar nicht sehen.
 */
/*
 * Der Halo-Landeschirm kommt erst NACH dem Tor: bis dahin ist er totes
 * Gewicht im Startpaket, und mit ihm drin sass das Paket punktgenau auf
 * seiner Grenze. Wer die App oeffnet, laedt jetzt die Anmeldung, nicht die
 * Landeseite dahinter.
 */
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

const OwnerQuestion = lazy(() =>
  Promise.all([import('@/features/auth/OwnerQuestion'), loadExtra()]).then(([m]) => ({ default: m.OwnerQuestion })),
)
const RestoreQuestion = lazy(() =>
  Promise.all([import('@/features/auth/RestoreQuestion'), loadExtra()]).then(([m]) => ({ default: m.RestoreQuestion })),
)
const WelcomeScreen = lazy(() =>
  Promise.all([import('@/features/auth/WelcomeScreen'), loadExtra()]).then(([m]) => ({ default: m.WelcomeScreen })),
)

// Der Zusatzteil des Wörterbuchs gehört dazu: der Einstieg zeigt
// Profiltexte, und ohne ihn stünden dort die Schlüsselnamen.
const OnboardingFlow = lazy(() =>
  Promise.all([import('@/features/onboarding/OnboardingFlow'), loadExtra()]).then(([m]) => ({
    default: m.OnboardingFlow,
  })),
)
// Anmeldung, Zurücksetzen und Vorspann sieht man nicht bei jedem Start; sie liegen
// nicht im Startpaket (der Service Worker hält sie trotzdem für offline vor).
// Fehlt der Zusatzteil, stünden hier Schlüsselnamen: dann lieber die Fehleransicht mit «Neu laden».
function mitTexten<T>(load: () => Promise<T>): Promise<T> {
  return Promise.all([load(), loadExtra()]).then(([m]) => {
    if (!i18n.exists('auth.signIn')) throw new TypeError('Failed to fetch dynamically imported module (Wörterbuch)')
    return m
  })
}
const AuthScreen = lazy(() => mitTexten(() => import('@/features/auth/AuthScreen')).then((m) => ({ default: m.AuthScreen })))
const RecoveryScreen = lazy(() => mitTexten(() => import('@/features/auth/RecoveryScreen')).then((m) => ({ default: m.RecoveryScreen })))
/** Nur falls der Beispielsatz beim Start nicht rechtzeitig ankam (main.tsx, `enter`): dann wartet das erste Bild auf ihn. */
type DemoProps = Pick<AppDataProviderProps, 'areaPerWindow' | 'children'>
const DemoDataProvider = lazy(() => ladeDemo().then((satz) => ({ default: (props: DemoProps) => <AppDataProvider mode="demo" demo={satz} {...props} /> })))
function DemoStart(props: DemoProps) {
  // Einmal entschieden: Trifft der Satz später ein, darf der Bestand nicht neu beginnen.
  const [satz] = useState(demo)
  if (satz) return <AppDataProvider mode="demo" demo={satz} {...props} />
  return (
    <ChunkBoundary><Suspense fallback={null}>
      <DemoDataProvider {...props} />
    </Suspense></ChunkBoundary>
  )
}
const IntroSequence = lazy(() => mitTexten(() => import('@/features/intro/IntroSequence')).then((m) => ({ default: m.IntroSequence })))
import { AppDataProvider, readMode, writeMode, useAppData, type AppDataProviderProps, type AppMode } from '@/lib/store/AppDataProvider'
import i18n, { loadExtra } from '@/i18n'
import { demo, ladeDemo } from '@/data/demo'
import { coachStart } from '@/features/coach/coachStart'
import { introEnabled, markIntroSeen } from '@/features/intro/introPreference'
import { recoveryLinkOf, type RecoveryLink } from '@/lib/supabase/session'
import { isBoth, readAccount, type Account } from '@/features/auth/account'
import { hasStoredSession, sessionLost } from '@/lib/supabase/session'
import { takeOverSofort } from '@/lib/store/legacySofort'
import { noteUnowned, placeDue } from '@/lib/store/place'
import { BillingProvider } from '@/features/billing/BillingProvider'
import { OneWriter } from '@/features/workout/OneWriter'
import { Gate } from '@/features/billing/Gate'

/**
 * Einstiegspunkt.
 *
 * DER ABLAUF, VON GANZ VORN:
 *
 *   1. Anmeldung — Partikel bilden den Umriss der Fläche, die Fläche steht,
 *      nach dem Absenden zerfällt sie wieder in Partikel.
 *   2. Sequenz — die Auflösung geht in die Intro über. Sie läuft nach JEDER
 *      Anmeldung, nicht nur beim ersten Mal.
 *   3. Einstieg — die neun Schritte, solange der Bestand sie nicht kennt.
 *   4. Die App.
 *
 * Ohne Konto kein Zugang. Das Tor lässt nur durch, wer eine gespeicherte
 * Anmeldung hat (`lib/supabase/session.ts`) — geprüft ohne Netz, damit die
 * App in der Halle auch ohne Empfang startet. Ob die Anmeldung noch gilt,
 * merkt der automatische Abgleich und bittet dann um eine neue.
 *
 * Mit dem Konto gleicht das Gerät von selbst ab (`useAutoSync`); gemessen
 * wird trotzdem zuerst auf dem Gerät.
 *
 * Zwei Bestandsarten hinter der Anmeldung:
 *   'own'  — der eigene Bestand, mit dem Konto abgeglichen
 *   'demo' — mitgelieferter Beispielsatz, nur auf diesem Gerät, nie abgeglichen
 */


/**
 * Bildschirme, die nicht auf jedem Weg gebraucht werden, kommen erst beim
 * Aufruf.
 *
 * DER GEMESSENE GRUND: das Startpaket war 1,0 MB. Bezahlt hat das jeder
 * Start — auch der, bei dem jemand nur einen Wert einträgt. Testdurchführung
 * und Verlauf bleiben deshalb fest eingebunden;
 * alles Übrige wird nachgeladen. Offline bleibt es trotzdem verfügbar: der
 * Service Worker legt die Teilpakete beim ersten Besuch mit ab.
 */
function screen<T extends Record<string, ComponentType>>(
  load: () => Promise<T>,
  name: keyof T & string,
  /** Nur für Startseiten und Diagnostik: alle ihre Texte stehen im Hauptwörterbuch. */
  texte: () => Promise<void> = loadExtra,
) {
  // Der Zusatzteil des Wörterbuchs kommt mit dem ersten nachgeladenen
  // Bildschirm — vor dem Rendern, sonst stünden dort kurz die Schlüssel.
  const Lazy = lazy(() =>
    Promise.all([load(), texte()]).then(([module]) => ({
      default: module[name] as ComponentType,
    })),
  )
  return (
    // Ohne sichtbaren Platzhalter: die Teilpakete sind klein, und ein
    // aufblitzender Ladehinweis wäre unruhiger als ein kurzer Moment Leere.
    <Suspense fallback={<div aria-busy="true" className="min-h-[50vh]" />}>
      <Lazy />
    </Suspense>
  )
}

const COACH_TODAY = screen(() => import('@/features/coach/CoachToday'), 'CoachToday', () => Promise.resolve())

/**
 * Nach dem ersten Bild, wenn der Browser Luft hat: Zusatzwörterbuch und die
 * Ziele der unteren Leiste holen, damit der erste Wechsel nicht darauf wartet.
 * Scheitert es, lädt der Wechsel selbst noch einmal.
 */
async function ladeLeistenziele(coach: boolean) {
  const still = () => {}
  // Trainer: erst «Heute» selbst, sonst teilt sich die Startseite die Leitung mit dem Vorrat.
  await Promise.all([loadExtra(), coach ? import('@/features/coach/CoachToday') : null]).catch(still)
  const ziele = coach
    ? [import('@/features/coach/CoachScreen'), import('@/features/coach/TestDayScreen'), import('@/features/coach/TeamHub'), import('@/features/plan/PlanHubScreen')]
    : [import('@/features/diagnostics/DiagnosticsHub'), import('@/features/performance/PerformanceScreen'), import('@/features/plan/PlanHubScreen')]
  for (const ziel of ziele) void ziel.catch(still)
}

/** Startseite: Trainer sehen «Heute» mit der Teamlage, alle anderen die Übersicht. */
function HomeRoute() {
  const { role } = useAppData()
  useEffect(() => {
    const laden = () => void ladeLeistenziele(role === 'coach')
    // Safari kennt requestIdleCallback nicht.
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(laden, { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(laden, 1500)
    return () => clearTimeout(id)
  }, [role])
  // Einmal entschieden: ein Wechsel mitten im Betrieb würde den Bildschirm neu aufbauen.
  const [Heute] = useState(coachStart)
  return role === 'coach' ? (Heute ? <Heute /> : COACH_TODAY) : <AthleteToday />
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    // Fängt Fehler der Hülle selbst; Fehler eines Bildschirms fängt die
    // Ebene darunter, damit Kopf und Navigation stehen bleiben (R12.0).
    errorElement: <RouteError />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <HomeRoute /> },
          { path: 'diagnostik', element: screen(() => import('@/features/diagnostics/DiagnosticsHub'), 'DiagnosticsHub', () => Promise.resolve()) },
          { path: 'diagnostik/bereich/:area', element: screen(() => import('@/features/diagnostics/AreaScreen'), 'AreaScreen') },
          { path: 'diagnostik/termine', element: screen(() => import('@/features/assessments/AssessmentListScreen'), 'AssessmentListScreen') },
          { path: 'sport/:id', element: screen(() => import('@/features/diagnostics/SportScreen'), 'SportScreen') },
          { path: 'batterie/:slug', element: screen(() => import('@/features/diagnostics/BatteryScreen'), 'BatteryScreen') },
          { path: 'ergebnis/:id', element: screen(() => import('@/features/diagnostics/ResultScreen'), 'ResultScreen') },
          { path: 'diagnostik/neu', element: screen(() => import('@/features/assessments/AssessmentCreateScreen'), 'AssessmentCreateScreen') },
          { path: 'diagnostik/:id', element: screen(() => import('@/features/assessments/AssessmentDetailScreen'), 'AssessmentDetailScreen') },
          { path: 'diagnostik/:id/abschluss', element: screen(() => import('@/features/assessments/AssessmentSummaryScreen'), 'AssessmentSummaryScreen') },
          { path: 'tests', element: screen(() => import('@/features/tests/TestCatalogScreen'), 'TestCatalogScreen') },
          { path: 'tests/:slug', element: screen(() => import('@/features/tests/TestRunScreen'), 'TestRunScreen') },
          { path: 'tests/:slug/details', element: screen(() => import('@/features/tests/TestDetailScreen'), 'TestDetailScreen') },
          { path: 'verlauf', element: screen(() => import('@/features/history/HistoryHome'), 'HistoryHome') },
          { path: 'verlauf/test/:slug', element: screen(() => import('@/features/history/HistoryHome'), 'HistoryHome') },
          { path: 'verlauf/werte', element: screen(() => import('@/features/history/HistoryScreen'), 'HistoryScreen') },
          { path: 'verlauf/kalender', element: screen(() => import('@/features/history/CalendarScreen'), 'CalendarScreen') },
          { path: 'verlauf/erinnerungen', element: screen(() => import('@/features/history/RemindersScreen'), 'RemindersScreen') },
          { path: 'analyse', element: screen(() => import('@/features/analysis/AnalysisHome'), 'AnalysisHome') },
          { path: 'analyse/laeufe', element: <Gate feature="runAnalysis">{screen(() => import('@/features/runs/RunsScreen'), 'RunsScreen')}</Gate> },
          { path: 'analyse/jahr', element: <Gate feature="yearReview">{screen(() => import('@/features/analysis/YearReviewScreen'), 'YearReviewScreen')}</Gate> },
          { path: 'community', element: screen(() => import('@/features/analysis/CommunityScreen'), 'CommunityScreen') },
          { path: 'trainer', element: screen(() => import('@/features/coach/CoachScreen'), 'CoachScreen') },
          { path: 'trainer/team', element: screen(() => import('@/features/coach/TeamHub'), 'TeamHub') },
          { path: 'fragen', element: screen(() => import('@/features/ask/AskScreen'), 'AskScreen') },
          { path: 'brief', element: screen(() => import('@/features/brief/BriefScreen'), 'BriefScreen') },
          { path: 'plan', element: screen(() => import('@/features/plan/PlanHubScreen'), 'PlanHubScreen') },
          { path: 'plan/waehlen', element: screen(() => import('@/features/plan/PlanWayScreen'), 'PlanWayScreen') },
          { path: 'plan/vorlagen', element: screen(() => import('@/features/plan/PlanTemplatesScreen'), 'PlanLibraryScreen') },
          { path: 'plan/vorlagen/:id', element: screen(() => import('@/features/plan/PlanTemplatesScreen'), 'PlanTemplateDetailScreen') },
          { path: 'plan/vorlagen/:id/anpassen', element: screen(() => import('@/features/plan/PlanTemplatesScreen'), 'PlanTemplateFitScreen') },
          { path: 'plan/kalender', element: screen(() => import('@/features/plan/PlanCalendarScreen'), 'PlanCalendarScreen') },
          { path: 'plan/eigen', element: screen(() => import('@/features/plan/OwnPlanScreen'), 'OwnPlanScreen') },
          { path: 'plan/pruefung', element: screen(() => import('@/features/plan/PlanGateScreen'), 'PlanGateScreen') },
          { path: 'plan/zuweisen', element: screen(() => import('@/features/plan/AssignScreen'), 'AssignScreen') },
          { path: 'team-ziel', element: screen(() => import('@/features/team/TeamGoalsScreen'), 'TeamGoalsScreen') },
          { path: 'plan/entwicklung', element: screen(() => import('@/features/plan/DevelopmentScreen'), 'DevelopmentScreen') },
          { path: 'plan/uebungen', element: screen(() => import('@/features/plan/ExerciseLibraryScreen'), 'ExerciseLibraryScreen') },
          { path: 'plan/uebungen/:id', element: screen(() => import('@/features/library/ExerciseDetailScreen'), 'ExerciseDetailScreen') },
          { path: 'plan/programme', element: screen(() => import('@/features/library/ProgramLibraryScreen'), 'ProgramLibraryScreen') },
          { path: 'plan/programme/:id', element: screen(() => import('@/features/library/ProgramDetailScreen'), 'ProgramDetailScreen') },
          { path: 'plan/neu', element: screen(() => import('@/features/plan/PlanPreviewScreen'), 'PlanPreviewScreen') },
          { path: 'plan/block', element: screen(() => import('@/features/plan/BlockScreen'), 'BlockScreen') },
          { path: 'plan/heute', element: <OneWriter>{screen(() => import('@/features/plan/SessionPlayerScreen'), 'SessionPlayerScreen')}</OneWriter> },
          { path: 'suche', element: screen(() => import('@/features/search/SearchScreen'), 'SearchScreen') },
          { path: 'plan/start', element: screen(() => import('@/features/plan/TrainingStartScreen'), 'TrainingStartScreen') },
          { path: 'plan/frei', element: <OneWriter>{screen(() => import('@/features/plan/FreeTraining'), 'FreePlayerScreen')}</OneWriter> },
          { path: 'plan/frei/katalog', element: screen(() => import('@/features/plan/FreeTraining'), 'FreeCatalogScreen') },
          { path: 'plan/frei/neu', element: screen(() => import('@/features/plan/FreeTraining'), 'FreeBuildScreen') },
          // Zähler (Training starten): Rundenuhr, Lauf, Kamera, Zusammenfassung. Ohne
          // Bezahlschranke und ohne Bau-Schalter — keiner davon enthält eine Trainingsregel.
          { path: 'plan/uhr', element: <OneWriter>{screen(() => import('@/features/workout/ClockScreen'), 'ClockScreen')}</OneWriter> },
          { path: 'plan/lauf', element: <OneWriter>{screen(() => import('@/features/workout/RunScreen'), 'RunScreen')}</OneWriter> },
          { path: 'plan/kamera', element: <OneWriter>{screen(() => import('@/features/workout/CameraStartScreen'), 'CameraStartScreen')}</OneWriter> },
          // Kalibrierung der Kamera (R12.7): freiwillig, überspringbar; keine Trainingsregel.
          { path: 'plan/kamera/kalibrierung', element: screen(() => import('@/features/workout/CalibrationScreen'), 'CalibrationScreen') },
          { path: 'plan/hantelweg', element: screen(() => import('@/features/motion/BarPathScreen'), 'BarPathScreen') },
          { path: 'plan/sprung', element: screen(() => import('@/features/motion/JumpAnalysisScreen'), 'JumpAnalysisScreen') },
          { path: 'plan/fertig', element: screen(() => import('@/features/workout/WorkoutSummaryScreen'), 'WorkoutSummaryScreen') },
          { path: 'woche', element: screen(() => import('@/features/week/WeekReviewScreen'), 'WeekReviewScreen') },
          { path: 'checkin', element: screen(() => import('@/features/today/CheckInScreen'), 'CheckInScreen') },
          { path: 'performance', element: screen(() => import('@/features/performance/PerformanceScreen'), 'PerformanceScreen') },
          { path: 'uebersicht', element: screen(() => import('@/features/overview/OverviewScreen'), 'OverviewScreen') },
          { path: 'mehr', element: screen(() => import('@/features/more/MoreScreen'), 'MoreScreen') },
          { path: 'trainer/gruppentest', element: screen(() => import('@/features/coach/GroupTestScreen'), 'GroupTestScreen') },
          { path: 'trainer/kiosk', element: screen(() => import('@/features/coach/KioskScreen'), 'KioskScreen') },
          { path: 'trainer/testtag', element: screen(() => import('@/features/coach/TestDayScreen'), 'TestDayScreen') },
          { path: 'trainer/testtag/:id', element: screen(() => import('@/features/coach/TestDayDetailScreen'), 'TestDayDetailScreen') },
          { path: 'trainer/vergleich', element: screen(() => import('@/features/coach/AthleteCompare'), 'AthleteCompare') },
          { path: 'trainer/wochenbericht', element: screen(() => import('@/features/coach/WeeklyReportScreen'), 'WeeklyReportScreen') },
          { path: 'trainer/gruppenbericht', element: screen(() => import('@/features/coach/GroupReportScreen'), 'GroupReportScreen') },
          { path: 'trainer/heatmap', element: <Gate feature="heatmap">{screen(() => import('@/features/coach/GroupHeatmapScreen'), 'GroupHeatmapScreen')}</Gate> },
          { path: 'trainer/nachweis', element: screen(() => import('@/features/coach/CoachProofScreen'), 'CoachProofScreen') },
          { path: 'bericht', element: screen(() => import('@/features/report/ReportScreen'), 'ReportScreen') },
          { path: 'hrv-messung', element: screen(() => import('@/features/hrv/HrvMeasureScreen'), 'HrvMeasureScreen') },
          { path: 'beobachtung', element: screen(() => import('@/features/observations/ObservationScreen'), 'ObservationScreen') },
          { path: 'tagebuch', element: screen(() => import('@/features/diary/DiaryScreen'), 'DiaryScreen') },
          // Die Schranken sitzen an der Route, nicht im Bildschirm: so kann kein
          // Bildschirm sie vergessen, und ohne Bezahlweg rendern sie nur den Inhalt.
          { path: 'training', element: <Gate feature="trainingLog">{screen(() => import('@/features/training/TrainingScreen'), 'TrainingScreen')}</Gate> },
          // Laufanalyse aus einem Video (docs/laufanalyse-app.md): alles auf dem Gerät,
          // ohne Bezahlschranke — sie misst, sie empfiehlt nichts.
          { path: 'training/laufanalyse', element: screen(() => import('@/features/motion/RunAnalysisScreen'), 'RunAnalysisScreen') },
          { path: 'cockpit', element: <Gate feature="decisionLog">{screen(() => import('@/features/cockpit/CockpitScreen'), 'CockpitScreen')}</Gate> },
          { path: 'ernaehrung', element: <Gate feature="nutrition">{screen(() => import('@/features/nutrition/NutritionScreen'), 'NutritionScreen')}</Gate> },
          { path: 'fuel', element: <Gate feature="nutrition">{screen(() => import('@/features/fuel/FuelScreen'), 'FuelScreen')}</Gate> },
          // Die Gesundheitsschicht hat drei Tore: die Stufe hier, das Alter im
          // Bildschirm, die Einwilligung je Kategorie darin (S5, Art. 9). Widerrufen,
          // entziehen, löschen und ausgeben hängt an keinem davon (`own`).
          { path: 'gesundheit', element: <Gate feature="health" own={screen(() => import('@/features/health/OwnHealth'), 'OwnHealth')}>{screen(() => import('@/features/health/HealthScreen'), 'HealthScreen')}</Gate> },
          { path: 'peakweek', element: <Gate feature="peakWeek" own={screen(() => import('@/features/health/PeakWeekScreen'), 'OwnPeakWeeks')}>{screen(() => import('@/features/health/PeakWeekScreen'), 'PeakWeekScreen')}</Gate> },
          { path: 'sportmodul', element: <Gate feature="sportModule">{screen(() => import('@/features/sport/SportModuleScreen'), 'SportModuleScreen')}</Gate> },
          // Die Trainerseite der Gesundheitsschicht. KEINE Bezahlschranke: Der
          // Trainer liest hier nur, was ein Athlet ihm ausdrücklich freigegeben
          // hat. Eine Schranke davor hiesse, dass der Athlet eine Freigabe
          // erteilen kann, die beim Empfänger nicht ankommt.
          { path: 'freigaben', element: screen(() => import('@/features/health/SharedWithMeScreen'), 'SharedWithMeScreen') },
          // Nur für info@kydon.app. Die Seite prüft beim Laden; geschützt sind
          // die Daten aber in der Datenbank selbst (analytics_guard).
          { path: 'admin/analytics', element: screen(() => import('@/features/admin/AnalyticsDashboard'), 'AnalyticsDashboard') },
          { path: 'einseiter', element: screen(() => import('@/features/report/OnePagerScreen'), 'OnePagerScreen') },
          { path: 'bericht/:id', element: screen(() => import('@/features/report/ReportScreen'), 'ReportScreen') },
          { path: 'sportanalyse', element: <Gate feature="sportAnalysis">{screen(() => import('@/features/sport/SportAnalysisScreen'), 'SportAnalysisScreen')}</Gate> },
          { path: 'belastung', element: <Gate feature="loadMonitoring">{screen(() => import('@/features/load/LoadScreen'), 'LoadScreen')}</Gate> },
          { path: 'hinweise', element: screen(() => import('@/features/insights/InsightsScreen'), 'InsightsScreen') },
          { path: 'profil', element: screen(() => import('@/features/profile/ProfileScreen'), 'ProfileScreen') },
          // Echtgeräte-Prüfmodus (R12.17): nur Entwicklung und Abnahme, nicht in der Navigation.
          { path: 'profil/pruefmodus', element: screen(() => import('@/features/pruefmodus/DeviceCheckScreen'), 'DeviceCheckScreen') },
          { path: 'team/beitreten', element: screen(() => import('@/features/coach/JoinTeamScreen'), 'JoinTeamScreen') },
          { path: 'preise', element: screen(() => import('@/features/profile/PricingScreen'), 'PricingScreen') },
          { path: 'profil/import', element: screen(() => import('@/features/profile/CsvImportScreen'), 'CsvImportScreen') },
          // Rechtstexte: eigener Baustein, weil sie selten gelesen werden und
          // nicht in jedem Programmstart mitbezahlt werden sollen.
          { path: 'impressum', element: screen(() => import('@/features/legal/LegalScreen'), 'ImprintScreen') },
          { path: 'datenschutz', element: screen(() => import('@/features/legal/LegalScreen'), 'PrivacyScreen') },
          { path: 'nutzungsbedingungen', element: screen(() => import('@/features/legal/LegalScreen'), 'TermsScreen') },
          { path: 'auftragsverarbeitung', element: screen(() => import('@/features/legal/LegalScreen'), 'DpaScreen') },
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
])

/**
 * Eine bereitliegende neue Fassung beim Wechsel des Bildschirms übernehmen
 * (siehe lib/pwaUpdate.ts). Nur beim Wechsel des PFADS — ein Wechsel der
 * Abfrage (?tab=…) bleibt auf demselben Bildschirm und dessen Eingaben.
 */
let lastPath = typeof window === 'undefined' ? '' : window.location.pathname
router.subscribe((state) => {
  if (state.location.pathname === lastPath) return
  lastPath = state.location.pathname
  applyPendingUpdate()
})

/** «Beides»: jedes Fenster bleibt in seinem Bereich, auch wenn ein anderes wechselt. */
const areaPerWindow = () => isBoth(readAccount())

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
  // Rücksprung aus der Mail «Passwort vergessen» — einmal beim Start gelesen.
  const [recovery, setRecovery] = useState<RecoveryLink>(() => (typeof window === 'undefined' ? null : recoveryLinkOf(window.location.hash)))

  // Es gilt die letzte Wahl: der Beispielsatz darf eine spätere nicht überholen.
  const wahl = useRef(0)
  const enter = useCallback((next: AppMode) => {
    const diese = ++wahl.current
    const weiter = () => {
      if (diese !== wahl.current) return
      writeMode(next)
      setMode(next)
    }
    if (next !== 'demo') return weiter()
    // Kommt der Beispielsatz nicht an, bleibt die Auswahl stehen.
    void ladeDemo().then(weiter, () => {})
  }, [])

  /** Vor dem ersten Lesen des Bestands: gehört er dem, der hier arbeitet (`lib/store/place.ts`)? */
  const [unsettled, setUnsettled] = useState(() => {
    takeOverSofort()
    noteUnowned(readAccount() != null)
    return placeDue()
  })
  /** Ein Bestand ohne Konto: erst die Antwort, dann der Platz (`lib/store/unowned.ts`). */
  const [unowned, setUnowned] = useState<string | null>(null)
  /** Nach «Alle Daten löschen»: erst die Antwort, dann holt der Abgleich etwas aus dem Konto. */
  const askingFirst = useAskingFirst()
  const inside = account != null && (hasStoredSession() || sessionLost())
  useEffect(() => {
    if (!inside || !unsettled || unowned) return
    let ended = false
    // Geht es nicht, sagt es die App selbst: Der fremde Bestand bleibt dann zu, eingeben lässt sich trotzdem.
    void import('@/lib/store/unowned').then((m) => m.arrive()).catch(() => null).then((ask) => {
      if (ended) return
      if (ask) return setUnowned(ask)
      setMode(readMode())
      setUnsettled(false)
    })
    return () => {
      ended = true
    }
  }, [inside, unsettled, unowned])

  const signedIn = useCallback((next: Account) => {
    setAccount(next)
    setUnsettled(placeDue())
    setIntro(introEnabled())
  }, [])

  // 0. Rechtstexte — vor jedem Tor, siehe LEGAL_ROUTES.
  const legal = typeof window === 'undefined' ? undefined : LEGAL_ROUTES[window.location.pathname]
  if (legal) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-8">
        {screen(() => import('@/features/legal/LegalScreen'), legal)}
      </main>
    )
  }

  // 0b. Neues Passwort setzen. Steht vor dem Tor: wer hier ankommt, kann
  // sich gerade nicht anmelden.
  if (recovery) {
    return (
      <ChunkBoundary><Suspense fallback={null}>
        <RecoveryScreen
          link={recovery}
          onDone={(next) => {
            setRecovery(null)
            if (next) signedIn(next)
          }}
        />
      </Suspense></ChunkBoundary>
    )
  }

  // 1. Das Tor. Ohne Konto kommt niemand weiter — auch kein Gerätekonto
  // ohne Anmeldung beim Dienst. Hat der Dienst eine Sitzung beendet, bleibt
  // die App offen und bittet um eine neue Anmeldung (SyncAttentionNotice).
  if (!account || !(hasStoredSession() || sessionLost())) {
    return (
      <ChunkBoundary><Suspense fallback={null}>
        <AuthScreen onSignedIn={signedIn} />
      </Suspense></ChunkBoundary>
    )
  }

  /*
   * 2. Die Sequenz. Sie schliesst unmittelbar an die Auflösung der
   * Anmeldefläche an: dieselben Partikel, dieselbe Bewegung — erst dort
   * bekommt der Übergang seinen Sinn.
   */
  if (intro) {
    return (
      <ChunkBoundary><Suspense fallback={null}>
        <IntroSequence
          onDone={() => {
            markIntroSeen()
            setIntro(false)
          }}
        />
      </Suspense></ChunkBoundary>
    )
  }

  // 3. Der Platz dieses Kontos auf dem Gerät.
  if (unsettled && unowned) {
    return (
      <ChunkBoundary><Suspense fallback={null}>
        <OwnerQuestion key={unowned} id={unowned} onAnswered={() => setUnowned(null)} />
      </Suspense></ChunkBoundary>
    )
  }
  if (unsettled) return <div aria-busy="true" data-testid="settling" className="min-h-dvh" />

  if (askingFirst === 'device' && mode !== 'demo') {
    return (
      <ChunkBoundary><Suspense fallback={null}>
        <RestoreQuestion />
      </Suspense></ChunkBoundary>
    )
  }

  // 4. Welcher Bestand: der eigene oder der Beispielsatz.
  if (!mode) {
    return (
      <ChunkBoundary><Suspense fallback={null}>
        <WelcomeScreen onEnter={enter} />
      </Suspense></ChunkBoundary>
    )
  }

  const app = (
    <BillingProvider>
      <RoleFromAccount role={account.role} both={isBoth(account)} />
      <OnboardingGate />
      <WindowCover />
    </BillingProvider>
  )
  if (mode === 'demo') return <DemoStart areaPerWindow={areaPerWindow}>{app}</DemoStart>
  return <AppDataProvider mode={mode} areaPerWindow={areaPerWindow}>{app}</AppDataProvider>
}

/**
 * Wer sich als Trainer registriert hat, findet den Trainerbereich vor.
 *
 * Nur EINMAL und nur in eine Richtung: wer die Rolle später im Profil
 * umstellt, soll sie nicht beim nächsten Start zurückgesetzt bekommen. Die
 * Registrierung gibt den Anfangszustand vor, nicht die Wahrheit über alle
 * Zeit — sonst wäre der Schalter im Profil eine Attrappe.
 */
function RoleFromAccount({ role, both }: { role: Account['role']; both: boolean }) {
  const { role: current, setRole, data } = useAppData()
  const applied = useRef(false)
  useEffect(() => {
    if (applied.current) return
    applied.current = true
    // «Beides»: nach dem Einstieg bleibt der zuletzt gewählte Bereich.
    if (both && data.profile.onboardingCompletedAt != null) return
    if (role === 'coach' && current === 'solo') setRole('coach')
  }, [role, both, current, setRole, data.profile.onboardingCompletedAt])
  return null
}

/**
 * Der Einstieg (Konzept §3) kommt genau dann, wenn das Profil ihn noch nicht
 * abgeschlossen hat. Der Stand liegt IM Bestand, nicht in einem eigenen
 * Schalter: ein importierter Bestand bringt seinen Einrichtungsstand mit,
 * und «alles löschen» führt ehrlich wieder durch den Einstieg.
 */
function OnboardingGate() {
  const { data, loadReport, foreign } = useAppData()
  const [target, setTarget] = useState<string | null>(null)

  // Die Rolle wird IM Einstieg gewählt — er läuft deshalb für beide. Ein
  // Athlet, den ein Trainer anlegt, gilt als eingerichtet und kommt hier gar
  // nicht an: ein Einstieg je Kunde wäre ein Fragebogen an die falsche
  // Person.
  // Liegt ein Bestand aus einer neueren Fassung auf dem Gerät, ist der leere
  // Bestand dieser Sitzung nur ein Platzhalter: kein Einstieg, sondern die
  // App mit der Meldung, dass sie zu alt ist (DataLoadNotice).
  // Ebenso, wenn der Bestand eines anderen Kontos im Weg steht: Der Einstieg liesse
  // sich nicht speichern, eine Eingabe in der App dagegen schon, als Sicherung.
  if (data.profile.onboardingCompletedAt == null && !loadReport.fromNewerVersion && foreign !== 'store') {
    return (
      <ChunkBoundary><Suspense fallback={null}>
        <OnboardingFlow onDone={setTarget} />
        <ResumeSync />
      </Suspense></ChunkBoundary>
    )
  }
  if (target && window.location.pathname !== target) {
    // Der Ablauf endet ausserhalb des Routers; der Zielpfad wird einmal
    // gesetzt, bevor der Router übernimmt.
    window.history.replaceState(null, '', target)
  }
  return (
    <>
      <OutdatedWindow />
      <RouterProvider router={router} />
    </>
  )
}
