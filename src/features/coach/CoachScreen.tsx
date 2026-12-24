import { useTranslation } from 'react-i18next'
import { readAccount } from '@/features/auth/account'
import { DPA_VERSION } from '@/features/legal/dpaVersion'
import { Link } from 'react-router-dom'
import { ArrowLeftRight, ChartColumn, ChevronRight, ClipboardList, FileText, Gauge, Grid3x3, Users } from 'lucide-react'
import { Row, RowThumb } from '@/components/ui/Row'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { CoachDashboard } from './CoachDashboard'
import { CoachSignals } from './CoachSignals'
import { AddAthleteButton } from './AddAthleteButton'
import { useBilling } from '@/features/billing/BillingProvider'
import { LimitNotice } from '@/features/billing/CoachPlanPanel'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useLocale } from '@/features/shared/useLocale'
import { ScreenHeader } from '@/features/shared/ScreenHeader'

const TOOLS = [
  ['/trainer/testtag', 'testDay.plural', ClipboardList],
  ['/trainer/gruppentest', 'group.title', Users],
  ['/trainer/vergleich', 'compare.title', ArrowLeftRight],
  ['/trainer/gruppenbericht', 'compare.group.title', FileText],
  ['/trainer/heatmap', 'coachDash.heatmap.title', Grid3x3],
  ['/trainer/nachweis', 'coachDash.proof.title', ChartColumn],
  ['/cockpit', 'cockpit.title', Gauge],
] as const

/**
 * Trainerbereich.
 *
 * Nur im Trainermodus erreichbar. Im Einzelmodus stünde hier eine Tabelle
 * mit genau einer Zeile — die Dashboard-Ansicht sagt dasselbe besser.
 */
export function CoachScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { role } = useAppData()

  return (
    <>
      <ScreenHeader eyebrow={t('coachToday.eyebrow')} title={t('coachDash.title')} intro={t('coachDash.intro')} />

      {role === 'coach' ? (
        <>
          <DpaNotice />
          <CoachLimitLine />
          <AddAthleteButton className="mb-3 w-full sm:w-auto" />
          {/* Erst die Personen, wie in der Vorlage; die Werkzeuge folgen und sind von hier mit einem Tipp erreichbar. */}
          <a href="#werkzeuge" className="mb-2 ml-0 flex min-h-11 w-fit items-center text-[14px] font-semibold text-accent-text underline underline-offset-4 sm:ml-3 sm:inline-flex">
            {t('coachDash.tools')}
          </a>
          <CoachDashboard locale={locale} />
          <div className="mt-6">
            <CoachSignals />
          </div>
          {/* Werkzeuge: alle sichtbar, keine seitlich versteckten (Audit 16) — als Zeilen über die ganze Breite. */}
          <nav id="werkzeuge" aria-label={t('coachDash.tools')} className="panel mb-3 scroll-mt-24 divide-y divide-line px-4 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:divide-y-0">
            {TOOLS.map(([to, key, Icon]) => (
              <Row key={to} to={to} lead={<RowThumb><Icon aria-hidden /></RowThumb>} title={t(key)} />
            ))}
          </nav>
          {/* Personen verwalten liegt im Profil weit unten (Audit 6): von hier direkt dorthin. */}
          <Link to="/profil#betreute-athleten" className="mb-5 inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-accent-text underline-offset-4 hover:underline" data-testid="coach-manage">
            {t('teamHub.manage')}
            <ChevronRight size={16} aria-hidden />
          </Link>
        </>
      ) : (
        <EmptyState
          title={t('coachDash.soloTitle')}
          body={t('coachDash.soloBody')}
          action={
            <Button asChild variant="primary" size="md">
              <Link to="/profil">{t('coachDash.switchMode')}</Link>
            </Button>
          }
        />
      )}
    </>
  )
}

/**
 * Der Hinweis auf den ausstehenden Vertrag zur Auftragsverarbeitung.
 *
 * Er steht oben im Trainerbereich, solange keine gültige Fassung angenommen
 * ist — und sperrt nichts: Wer Athleten führt, ohne den Vertrag angenommen
 * zu haben, hat ein Datenschutzproblem, kein Bedienproblem. Der Weg zur
 * Lösung ist ein Tipp.
 */
function DpaNotice() {
  const { t } = useTranslation()
  const account = readAccount()
  if (!account || account.role !== 'coach') return null
  if (account.dpaAcceptedAt && account.dpaVersion === DPA_VERSION) return null
  return (
    <p role="status" data-testid="dpa-notice" className="mb-4 rounded-[14px] bg-[var(--k-tone-note)] px-3.5 py-3 text-[13px] leading-snug text-[var(--k-tone-note-ink)]">
      {account.dpaAcceptedAt ? t('coachDash.dpa.outdated') : t('coachDash.dpa.missing')}{' '}
      <Link to="/auftragsverarbeitung" className="underline underline-offset-2">
        {t('coachDash.dpa.open')}
      </Link>
    </p>
  )
}

/** Stufe überschritten? Dann steht es hier, über allem — mit dem Weg zum Wechsel. */
function CoachLimitLine() {
  const { limit } = useBilling()
  if (!limit) return null
  return (
    <div className="mb-4">
      <LimitNotice limit={limit} compact />
    </div>
  )
}
