import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel } from '@/components/ui/Panel'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import type { StoredTrainingBlock } from '@/lib/store/localStore'
import { uniqueCompletions } from '@/domain/trainingBlock'

/**
 * Ein gespeicherter Plan, den dieser Bau nicht öffnet (`domain/selfMadePlan.ts`):
 * er wird mit Namen genannt und bleibt unverändert. Ohne `onPause` führt der
 * Weg zum eigenen Plan; dort lässt sich ein laufender gesperrter pausieren.
 */
export function PlanLockedNotice({ block, onPause }: { block: StoredTrainingBlock; onPause?: () => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  return (
    <Panel className="mb-4" data-testid="plan-locked">
      <div className="space-y-2 px-4 py-4">
        <h2 className="text-[17px] font-semibold">{t('planOff.title')}</h2>
        <p className="text-[14px]">{t('planOff.locked')}</p>
        <p className="text-[13px] break-words text-ink-secondary">
          {block.name || t(`plan.phase.${block.phase}`)} · {t('planChoice.line', { date: formatDate(`${block.startDay}T12:00:00Z`, locale), weeks: block.weeks, done: uniqueCompletions(block).length })}
        </p>
        <p className="text-[12px] text-ink-muted">{t('planOff.kept')}</p>
        {onPause ? (
          <>
            <p className="text-[13px] text-ink-secondary">{t('planOff.pauseWhy')}</p>
            <button type="button" data-testid="plan-locked-pause" onClick={onPause} className="min-h-11 rounded-pill border border-line px-4 text-[13px] hover:bg-surface-sunken">{t('planChoice.pause')}</button>
          </>
        ) : (
          <Link to="/plan/eigen" data-testid="plan-locked-own" className="inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">{t('planOff.build')}</Link>
        )}
      </div>
    </Panel>
  )
}
