import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { sessionName } from '@/features/plan/planText'
import { formatNumber } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import type { StoredTrainingBlock } from '@/lib/store/localStore'

/** Post-session fact card. The executed duration is descriptive and never an input for automatic changes. */
export function SessionCoachCard({ block, day }: { block: StoredTrainingBlock; day: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const completion = block.completions.filter((entry) => entry.day === day).at(-1)
  const session = completion && block.sessions.find(({ id }) => id === completion.sessionId)
  if (!completion || !session) return null

  const minutes = (value: number | null) => value != null
    ? t('athleteToday.session.minutes', { minutes: formatNumber(value, locale, 0) })
    : '–'

  return (
    <Panel className="kydon-data mineral-surface" data-testid="session-coach">
      <PanelHeader title={t('goalFocus.sessionTitle')} subtitle={sessionName(session, t)} />
      <div className="space-y-2 px-4 pb-3">
        <dl className="grid grid-cols-2 gap-3 text-sm text-ink-secondary">
          <div><dt>{t('goalFocus.planned')}</dt><dd className="readout text-ink">{minutes(session.plannedDurationMin)}</dd></div>
          <div><dt>{t('goalFocus.recorded')}</dt><dd className="readout text-ink">{minutes(completion.durationMin)}</dd></div>
        </dl>
        {completion.feedback != null && <p className="text-sm text-ink-secondary">{t('goalFocus.reportedFeedback', { score: formatNumber(completion.feedback, locale, 0) })}</p>}
        <Link to="/training" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent-text">
          {t('training.title')}<ArrowRight size={14} aria-hidden />
        </Link>
      </div>
    </Panel>
  )
}
