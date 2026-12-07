import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { AppShell } from '@/routes/AppShell'
import { RouteFailed, screen } from '@/routes/routePresentation'
import { OverviewScreen } from '@/features/overview/OverviewScreen'
import { AthleteToday } from '@/features/today/AthleteToday'
import { DiagnosticsHub } from '@/features/diagnostics/DiagnosticsHub'
import { AppDataProvider, useAppData } from '@/lib/store/AppDataProvider'
import type { AppMode } from '@/lib/store/appMode'
import { loadExtra } from '@/i18n'
import type { Account } from '@/features/auth/account'
import { BillingProvider } from '@/features/billing/BillingProvider'
import { Gate } from '@/features/billing/Gate'
import { HYROX_STATION_PATH } from '@/domain/activeWorkout'

// Der Einrichtungsdialog lädt seine Profiltexte zusammen mit dem Bildschirm.
const OnboardingFlow = lazy(() =>
  Promise.all([import('@/features/onboarding/OnboardingFlow'), loadExtra()]).then(([m]) => ({
    default: m.OnboardingFlow,
  })),
)
const COACH_TODAY = screen(() => import('@/features/coach/CoachToday'), 'CoachToday')

/** Startseite: Trainer sehen «Heute» mit der Teamlage, alle anderen die Übersicht. */
function HomeRoute() {
  const { role } = useAppData()
  return role === 'coach' ? COACH_TODAY : <AthleteToday />
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteFailed />,
    children: [
      { index: true, element: <HomeRoute /> },
      { path: 'diagnostik', element: <DiagnosticsHub /> },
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
      { path: 'plan/importieren', element: screen(() => import('@/features/workoutImport/WorkoutImportScreen'), 'WorkoutImportScreen') },
      { path: 'plan/benchmarks', element: screen(() => import('@/features/benchmarks/WorkoutBenchmarksScreen'), 'WorkoutBenchmarksScreen') },
      { path: 'plan/pfade', element: screen(() => import('@/features/benchmarks/PathwaysScreen'), 'PathwaysScreen') },
      { path: 'wettkampf', element: screen(() => import('@/features/benchmarks/CompetitionScreen'), 'CompetitionScreen') },
      { path: 'plan/waehlen', element: screen(() => import('@/features/plan/PlanWayScreen'), 'PlanWayScreen') },
      { path: 'plan/vorlagen', element: screen(() => import('@/features/plan/PlanTemplatesScreen'), 'PlanLibraryScreen') },
      { path: 'plan/vorlagen/:id', element: screen(() => import('@/features/plan/PlanTemplatesScreen'), 'PlanTemplateDetailScreen') },
      { path: 'plan/vorlagen/:id/anpassen', element: screen(() => import('@/features/plan/PlanTemplatesScreen'), 'PlanTemplateFitScreen') },
      { path: 'plan/kalender', element: screen(() => import('@/features/plan/PlanCalendarScreen'), 'PlanCalendarScreen') },
      { path: 'plan/eigen', element: screen(() => import('@/features/plan/OwnPlanScreen'), 'OwnPlanScreen') },
      { path: 'plan/pruefung', element: screen(() => import('@/features/plan/PlanGateScreen'), 'PlanGateScreen') },
      { path: 'plan/zuweisen', element: screen(() => import('@/features/plan/AssignScreen'), 'AssignScreen') },
      { path: 'plan/entwicklung', element: screen(() => import('@/features/plan/DevelopmentScreen'), 'DevelopmentScreen') },
      { path: 'plan/uebungen', element: screen(() => import('@/features/plan/ExerciseLibraryScreen'), 'ExerciseLibraryScreen') },
      { path: 'plan/uebungen/:id', element: screen(() => import('@/features/library/ExerciseDetailScreen'), 'ExerciseDetailScreen') },
      { path: 'plan/programme', element: screen(() => import('@/features/library/ProgramLibraryScreen'), 'ProgramLibraryScreen') },
      { path: 'plan/programme/:id', element: screen(() => import('@/features/library/ProgramDetailScreen'), 'ProgramDetailScreen') },
      { path: 'plan/neu', element: screen(() => import('@/features/plan/PlanPreviewScreen'), 'PlanPreviewScreen') },
      { path: 'plan/block', element: screen(() => import('@/features/plan/BlockScreen'), 'BlockScreen') },
      { path: 'plan/heute', element: screen(() => import('@/features/plan/SessionPlayerScreen'), 'SessionPlayerScreen') },
      { path: 'suche', element: screen(() => import('@/features/search/SearchScreen'), 'SearchScreen') },
      { path: 'plan/start', element: screen(() => import('@/features/plan/TrainingStartScreen'), 'TrainingStartScreen') },
      { path: 'plan/frei', element: screen(() => import('@/features/plan/FreeTraining'), 'FreePlayerScreen') },
      { path: 'plan/frei/katalog', element: screen(() => import('@/features/plan/FreeTraining'), 'FreeCatalogScreen') },
      { path: 'plan/frei/neu', element: screen(() => import('@/features/plan/FreeTraining'), 'FreeBuildScreen') },
      // Zähler (Training starten): Rundenuhr, Lauf, Kamera, Zusammenfassung. Ohne
      // Bezahlschranke und ohne Bau-Schalter — keiner davon enthält eine Trainingsregel.
      { path: 'plan/uhr', element: screen(() => import('@/features/workout/ClockScreen'), 'ClockScreen') },
      { path: HYROX_STATION_PATH.slice(1), element: screen(() => import('@/features/workout/HyroxStationScreen'), 'HyroxStationScreen') },
      { path: 'plan/lauf', element: screen(() => import('@/features/workout/RunScreen'), 'RunScreen') },
      { path: 'plan/kamera', element: screen(() => import('@/features/workout/CameraStartScreen'), 'CameraStartScreen') },
      { path: 'plan/hantelweg', element: screen(() => import('@/features/motion/BarPathScreen'), 'BarPathScreen') },
      { path: 'plan/fertig', element: screen(() => import('@/features/workout/WorkoutSummaryScreen'), 'WorkoutSummaryScreen') },
      { path: 'woche', element: screen(() => import('@/features/week/WeekReviewScreen'), 'WeekReviewScreen') },
      { path: 'checkin', element: screen(() => import('@/features/today/CheckInScreen'), 'CheckInScreen') },
      { path: 'performance', element: screen(() => import('@/features/performance/PerformanceScreen'), 'PerformanceScreen') },
      { path: 'uebersicht', element: <OverviewScreen /> },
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
      // Bildschirm, die Einwilligung je Kategorie darin (S5, Art. 9).
      { path: 'gesundheit', element: <Gate feature="health">{screen(() => import('@/features/health/HealthScreen'), 'HealthScreen')}</Gate> },
      { path: 'peakweek', element: <Gate feature="peakWeek">{screen(() => import('@/features/health/PeakWeekScreen'), 'PeakWeekScreen')}</Gate> },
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
])

export default function AppWorkspace({ mode, role }: { mode: AppMode; role: Account['role'] }) {
  return (
    <AppDataProvider mode={mode}>
      <BillingProvider>
        <RoleFromAccount role={role} />
        <OnboardingGate />
      </BillingProvider>
    </AppDataProvider>
  )
}

/**
 * Wer sich als Trainer registriert hat, findet den Trainerbereich vor.
 *
 * Nur EINMAL und nur in eine Richtung: wer die Rolle später im Profil
 * umstellt, soll sie nicht beim nächsten Start zurückgesetzt bekommen. Die
 * Registrierung gibt den Anfangszustand vor, nicht die Wahrheit über alle
 * Zeit — sonst wäre der Schalter im Profil eine Attrappe.
 */
function RoleFromAccount({ role }: { role: Account['role'] }) {
  const { role: current, setRole } = useAppData()
  const applied = useRef(false)
  useEffect(() => {
    if (applied.current) return
    applied.current = true
    if (role === 'coach' && current === 'solo') setRole('coach')
  }, [role, current, setRole])
  return null
}

/**
 * Der Einstieg (Konzept §3) kommt genau dann, wenn das Profil ihn noch nicht
 * abgeschlossen hat. Der Stand liegt IM Bestand, nicht in einem eigenen
 * Schalter: ein importierter Bestand bringt seinen Einrichtungsstand mit,
 * und «alles löschen» führt ehrlich wieder durch den Einstieg.
 */
function OnboardingGate() {
  const { data, loadReport } = useAppData()
  const [target, setTarget] = useState<string | null>(null)
  const completed = data.profile.onboardingCompletedAt != null

  useEffect(() => {
    if (!completed || !target) return
    // Der schon erstellte Router muss sein eigenes Ziel aktualisieren.
    // Ein direkter History-Schreibzugriff ließe den Router auf «Heute».
    if (router.state.location.pathname !== target) void router.navigate(target, { replace: true })
    setTarget(null)
  }, [completed, target])

  // Die Rolle wird IM Einstieg gewählt — er läuft deshalb für beide. Ein
  // Athlet, den ein Trainer anlegt, gilt als eingerichtet und kommt hier gar
  // nicht an: ein Einstieg je Kunde wäre ein Fragebogen an die falsche
  // Person.
  // Liegt ein Bestand aus einer neueren Fassung auf dem Gerät, ist der leere
  // Bestand dieser Sitzung nur ein Platzhalter: kein Einstieg, sondern die
  // App mit der Meldung, dass sie zu alt ist (DataLoadNotice).
  if (!completed && !loadReport.fromNewerVersion) {
    return (
      <Suspense fallback={null}>
        <OnboardingFlow onDone={setTarget} />
      </Suspense>
    )
  }
  return <RouterProvider router={router} />
}
