import { useTranslation } from 'react-i18next'
import { readAccount } from '@/features/auth/account'
import { DPA_VERSION } from '@/features/legal/dpaVersion'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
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
  ['/trainer/testtag', 'testDay.plural'],
  ['/trainer/gruppentest', 'group.title'],
  ['/trainer/vergleich', 'compare.title'],
  ['/trainer/gruppenbericht', 'compare.group.title'],
  ['/trainer/heatmap', 'coachDash.heatmap.title'],
  ['/trainer/nachweis', 'coachDash.proof.title'],
  ['/cockpit', 'cockpit.title'],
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
          {/* Werkzeuge: alle sichtbar, keine seitlich versteckten (Audit 16). */}
          <nav aria-label={t('coachDash.title')} className="mb-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {TOOLS.map(([to, key]) => (
              <Button key={to} asChild variant="outline" size="sm" className="min-w-0 hyphens-auto [overflow-wrap:anywhere] max-[359px]:rounded-[14px] max-[359px]:px-2 max-[359px]:text-[13px]">
                <Link to={to}>{t(key)}</Link>
              </Button>
            ))}
          </nav>
          {/* Personen verwalten liegt im Profil weit unten (Audit 6): von hier direkt dorthin. */}
          <Link to="/profil#betreute-athleten" className="mb-5 inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-accent-text underline-offset-4 hover:underline" data-testid="coach-manage">
            {t('teamHub.manage')}
            <ChevronRight size={16} aria-hidden />
          </Link>
          <CoachSignals />
          <CoachDashboard locale={locale} />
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
    <p role="status" data-testid="dpa-notice" className="mb-4 rounded-[18px] bg-[var(--k-tone-note)] px-4 py-3 text-[13px] leading-relaxed text-[color:var(--k-tone-note-ink)]">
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
