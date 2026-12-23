import { codeFirst } from './nameCode'
import { useTranslation } from 'react-i18next'
import { Panel } from '@/components/ui/Panel'
import { useBilling } from '@/features/billing/BillingProvider'
import { LimitNotice } from '@/features/billing/CoachPlanPanel'
import { consentStatus } from '@/domain/consent'
import { useAppData } from '@/lib/store/AppDataProvider'
import { teamRoster } from '@/domain/athleteName'
import { useAthleteNames } from './useAthleteNames'
import { RosterFilter } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'

/** Ob für die aktive Person gerade nichts erfasst werden darf (wie beim Einzeltest). */
export function useImportBlocked(): boolean {
  const { role, athletes, activeAthleteId } = useAppData()
  const billing = useBilling()
  const active = athletes.find((a) => a.id === activeAthleteId)
  return role === 'coach' && active != null && (!consentStatus(active).mayRecord || !billing.mayMeasure(active))
}

/**
 * Für wen ein Trainer importiert. Die Wahl macht die Person zur aktiven — so
 * landen die Werte genau dort, wo der Name steht.
 */
export function ImportTarget() {
  const { t } = useTranslation()
  const { role, athletes, activeAthleteId, switchAthlete } = useAppData()
  const billing = useBilling()
  const nameOf = useAthleteNames()
  const active = athletes.find((a) => a.id === activeAthleteId)
  const filter = useRosterFilter(teamRoster(athletes), nameOf)
  if (role !== 'coach' || !active) return null
  return (
    <Panel className="mb-4 px-4 py-3">
      <RosterFilter filter={filter} className="mb-2" />
      <label className="block">
        <span className="label-tag">{t('coach.importTarget')}</span>
        <select
          className="mt-1 min-h-11 w-full border border-line bg-surface px-2 text-[16px]"
          value={active.id}
          onChange={(e) => switchAthlete(e.target.value)}
          data-testid="import-target"
        >
          {athletes
            .filter((a) => a.id === active.id || (filter.active ? filter.filtered.includes(a) : !a.archived))
            .map((a) => (
              <option key={a.id} value={a.id}>{codeFirst(nameOf(a.id))}</option>
            ))}
        </select>
      </label>
      {!consentStatus(active).mayRecord && (
        <p role="alert" className="mt-2 text-[13px] text-critical">{t('consent.blocked', { name: nameOf(active.id) })}</p>
      )}
      {!billing.mayMeasure(active) && billing.limit && (
        <div className="mt-2">
          <LimitNotice limit={billing.limit} compact />
        </div>
      )}
    </Panel>
  )
}
