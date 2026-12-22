import { useTranslation } from 'react-i18next'
import { readAccount } from '@/features/auth/account'
import { DPA_VERSION } from '@/features/legal/dpaVersion'
import { Link } from 'react-router-dom'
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
import { AREA_IMAGES } from '@/data/visuals'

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
      <ScreenHeader eyebrow={t('coachToday.eyebrow')} title={t('coachDash.title')} intro={t('coachDash.intro')} image={AREA_IMAGES.team} />

      {role === 'coach' ? (
        <>
          <DpaNotice />
          <CoachLimitLine />
          <AddAthleteButton className="mb-3 w-full sm:w-auto" />
          {/* Werkzeuge als eine ruhige, seitlich scrollbare Leiste statt einer umbrechenden Knopfwand. */}
          <nav aria-label={t('coachDash.title')} className="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&>*]:shrink-0 [&>*]:whitespace-nowrap">
            <Button asChild variant="primary" size="sm">
              <Link to="/trainer/testtag">{t('testDay.plural')}</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/trainer/gruppentest">{t('group.title')}</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/trainer/vergleich">{t('compare.title')}</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/trainer/gruppenbericht">{t('compare.group.title')}</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/trainer/heatmap">{t('coachDash.heatmap.title')}</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/trainer/nachweis">{t('coachDash.proof.title')}</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/cockpit">{t('cockpit.title')}</Link>
            </Button>
          </nav>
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
