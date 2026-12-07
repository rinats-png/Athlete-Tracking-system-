import { useEffect } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { getTest } from '@/data/testCatalog'
import { goalSignals, type GoalProfile } from '@/domain/intelligence'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { loadExtra } from '@/i18n'
import { formatDate, formatMeasurement, formatNumber } from '@/lib/format'
import type { StoredResult } from '@/lib/store/localStore'
import type { ValidatedProfile } from '@/lib/store/schema'
import type { GoalFocusEntry } from '@/domain/goalFocusModel'

interface GoalSignalsProps {
  profile: GoalProfile & Partial<Pick<ValidatedProfile, 'unitSystem'>>
  results: StoredResult[]
  goalFocus?: readonly GoalFocusEntry[]
  testSlug?: string
  evidence?: StoredResult
  limit?: number
  opposingOnly?: boolean
  readOnly?: boolean
}

export function GoalSignals({ profile, results, goalFocus, testSlug, evidence, limit, opposingOnly, readOnly }: GoalSignalsProps) {
  const { t, i18n } = useTranslation()
  const locale = useLocale()
  useEffect(() => { void loadExtra(locale) }, [locale])
  const { signals, opposingPair } = goalSignals(profile, results, { testSlug, evidence, goalFocus })
  const prioritized = new Set(signals.slice(0, limit))
  for (const signal of opposingPair ?? []) prioritized.add(signal)
  const visible = opposingOnly ? opposingPair ?? [] : [...prioritized]
  if (visible.length === 0 || !i18n.exists('intelligence.title')) return null

  const measure = (raw: number, unit: string) => {
    const formatted = formatMeasurement(raw, unit, locale, profile.unitSystem)
    return [formatted.value, formatted.unit || (unit === 's' ? '' : unit)].filter(Boolean).join(' ')
  }

  return (
    <Panel data-testid="goal-signals" className="kydon-data min-w-0">
      <PanelHeader title={t(evidence ? 'intelligence.resultTitle' : 'intelligence.title')} />
      {opposingPair && <p className="mx-4 mb-2 border-l-2 border-accent pl-3 text-sm text-ink-secondary" data-testid="goal-opposing">{t('intelligence.opposing')}</p>}
      <ul className="divide-y divide-line">
        {visible.map((signal) => {
          const route = signal.action === 'open_history' ? `/verlauf/test/${signal.slug}` : `/tests/${signal.slug}/details`
          const measured = signal.latest?.score
          const baseline = signal.baseline?.score
          const method = signal.latest?.method
          const protocolVersion = signal.latest?.protocolVersion
          const threshold = signal.declineThreshold ?? signal.report?.detectablePercent
          const ownResult = evidence?.testSlug === signal.slug
          const targetReached = signal.target != null && measured != null && !signal.report?.incompatibility && signal.state !== 'questionable'
            ? signal.direction === 'lower_is_better' ? measured <= signal.target : measured >= signal.target
            : null
          return (
            <li key={signal.slug} data-testid={`goal-signal-${signal.slug}`} data-state={signal.state} className="px-4 pb-4 pt-3">
              {!ownResult && <h3 className="text-[15px] font-semibold">{pick(getTest(signal.slug)?.name, locale) ?? signal.slug}</h3>}
              {signal.intent && <p className="text-[13px] text-accent-text">{t(`goalFocus.intent.${signal.intent}`)}</p>}
              <p className="text-sm font-medium">{t(`intelligence.state.${signal.state}`)}</p>
              <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink-secondary">
                {!ownResult && measured != null && <div><dt>{t('intelligence.current')}</dt><dd className="readout">{measure(measured, signal.unit)}</dd></div>}
                {baseline != null && signal.baseline?.id !== signal.latest?.id && <div><dt>{t('intelligence.baseline')}</dt><dd className="readout">{measure(baseline, signal.unit)}</dd></div>}
                {signal.target != null && <div><dt>{t('intelligence.target')}</dt><dd className="readout">{measure(signal.target, signal.unit)}</dd></div>}
              </dl>
              {targetReached != null && <p className="mt-2 text-[13px] text-ink-secondary">{t(targetReached ? 'intelligence.targetReached' : 'intelligence.targetAhead')}</p>}
              {threshold != null && signal.state !== 'questionable' && <p className="mt-2 text-[13px] text-ink-secondary">{t('intelligence.threshold', { value: formatNumber(threshold, locale, 1) })}</p>}
              {!ownResult && signal.state === 'uncertain' && signal.missingForError > 0 && <p className="mt-2 text-[13px] text-ink-secondary">{t('change.unknownError', { count: signal.missingForError })}</p>}
              {signal.retestOn && <p className="mt-1 text-[13px] text-ink-secondary">{t('intelligence.retest', { date: formatDate(signal.retestOn, locale) })}</p>}
              {(method || protocolVersion) && (
                <p className="mt-1 text-[13px] text-ink-secondary">
                  {[method && t('intelligence.method', { method }), protocolVersion && t('protocol.version', { version: protocolVersion })].filter(Boolean).join(' · ')}
                </p>
              )}
              {!readOnly && <Link to={route} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent-text">
                {t(`intelligence.action.${signal.action}`)}<ArrowRight size={14} aria-hidden />
              </Link>}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
