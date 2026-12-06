import { useTranslation } from 'react-i18next'
import { readAccount } from '@/features/auth/account'
import { DPA_VERSION } from '@/features/legal/dpaVersion'
import { Link } from 'react-router-dom'
import { CalendarRange, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Panel } from '@/components/ui/Panel'
import { CoachDashboard } from './CoachDashboard'
import { CoachSignals } from './CoachSignals'
import { useBilling } from '@/features/billing/BillingProvider'
import { LimitNotice } from '@/features/billing/CoachPlanPanel'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useLocale } from '@/features/shared/useLocale'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { AREA_IMAGES } from '@/data/visuals'

const TOOLS = [
  ['gruppentest', 'group.title'],
  ['vergleich', 'compare.title'],
  ['gruppenbericht', 'compare.group.title'],
  ['heatmap', 'coachDash.heatmap.title'],
  ['nachweis', 'coachDash.proof.title'],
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
      <ScreenHeader eyebrow={t('coachToday.eyebrow')} title={t('coachDash.title')} intro={t('coachDash.intro')} image={AREA_IMAGES.team} />

      {role === 'coach' ? (
        <>
          <DpaNotice />
          <CoachLimitLine />
          <div className="mb-5">
            <Button asChild variant="primary" size="md" className="w-full sm:w-auto">
              <Link to="/trainer/testtag"><CalendarRange size={19} aria-hidden />{t('testDay.plural')}</Link>
            </Button>
          </div>
          <CoachDashboard locale={locale} />
          <div className="kydon-workbench mt-5">
            <Panel>
              <ul className="divide-y divide-line">
                {TOOLS.map(([path, label]) => (
                  <li key={path}>
                    <Link to={`/trainer/${path}`} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-[14px] hover:bg-surface-sunken">
                      {t(label)}<ChevronRight size={16} aria-hidden className="shrink-0 text-ink-muted" />
                    </Link>
                  </li>
                ))}
                <li>
                  <Link to="/cockpit" className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-[14px] hover:bg-surface-sunken">
                    {t('cockpit.title')}<ChevronRight size={16} aria-hidden className="shrink-0 text-ink-muted" />
                  </Link>
                </li>
              </ul>
            </Panel>
            <CoachSignals />
          </div>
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
    <p role="status" data-testid="dpa-notice" className="mb-4 border-l-2 border-warning bg-warning/10 px-3 py-2 text-[13px] leading-relaxed text-ink-secondary">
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
