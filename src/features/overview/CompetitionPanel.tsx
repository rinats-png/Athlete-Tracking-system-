import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { GateNotice } from '@/features/billing/Gate'
import { useBilling } from '@/features/billing/BillingProvider'
import { ArrowRight, Check, Circle, CircleDot, Minus } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { getTest } from '@/data/testCatalog'
import { bandScale, outwardBand, projectableTests, type FormProjection } from '@/domain/formProjection'
import { seasonPlan, type Checkpoint } from '@/domain/seasonPlan'
import { useLocale } from '@/features/shared/useLocale'
import { formatAmount, formatDate, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { AthleteData } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'

/**
 * Der Wettkampf als Rahmen: drei Kontrollpunkte rückwärts vom Tag, und die
 * Hochrechnung der eigenen Messungen auf den Tag.
 *
 * Ohne eingetragenen Wettkampf steht hier nur der Weg zum Profil — die App
 * erfindet keinen Termin, um etwas anzeigen zu können.
 */
export function CompetitionPanel({
  data,
  className,
  style,
}: {
  data: AthleteData
  className?: string
  style?: React.CSSProperties
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const billing = useBilling()
  const competition = data.profile.competition

  const plan = useMemo(
    () => (competition ? seasonPlan(competition.on, data.profile.disciplineId, data.results) : null),
    [competition, data.profile.disciplineId, data.results],
  )
  const projections = useMemo(
    () => (competition ? projectableTests(data.results, competition.on, data.profile.testGoals).slice(0, 3) : []),
    [competition, data.results, data.profile.testGoals],
  )

  if (!billing.can('forecast')) return <GateNotice feature="forecast" />

  if (!competition || !plan) {
    return (
      <Panel className={className} style={style} data-testid="competition-panel">
        <PanelHeader title={t('competition.title')} />
        <div className="px-4 py-3">
          <p className="text-[13px] leading-relaxed text-ink-secondary">{t('competition.noneBody')}</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link to="/profil">
              {t('competition.setInProfile')}
              <ArrowRight size={14} aria-hidden />
            </Link>
          </Button>
        </div>
      </Panel>
    )
  }

  return (
    <Panel className={className} style={style} data-testid="competition-panel">
      <PanelHeader
        title={competition.name || t('competition.title')}
        subtitle={
          plan.daysToGo < 0
            ? `${formatDate(competition.on, locale)} · ${t('competition.past')}`
            : `${formatDate(competition.on, locale)} · ${t('competition.daysToGo', { count: plan.daysToGo })}`
        }
      />

      <ol className="divide-y divide-line">
        {plan.checkpoints.map((checkpoint) => (
          <CheckpointRow key={checkpoint.kind} checkpoint={checkpoint} isNext={plan.next?.kind === checkpoint.kind} />
        ))}
      </ol>
      <p className="border-t border-line px-4 py-2 text-[11px] leading-relaxed text-ink-muted">{t('competition.houseRule')}</p>

      <div className="border-t border-line px-4 py-3">
        <span className="label-tag">{t('competition.projection')}</span>
        {projections.length === 0 ? (
          <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">{t('competition.noProjection')}</p>
        ) : (
          <ul className="mt-2 space-y-2.5">
            {projections.map((p) => (
              <ProjectionRow key={p.testSlug} projection={p} />
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">{t('competition.assumption')}</p>
      </div>
    </Panel>
  )
}

function CheckpointRow({ checkpoint, isNext }: { checkpoint: Checkpoint; isNext: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const Icon =
    checkpoint.status === 'done' ? Check : checkpoint.status === 'missed' ? Minus : isNext ? CircleDot : Circle
  return (
    <li className={cn('flex items-start gap-3 px-4 py-2.5', isNext && 'bg-accent-quiet')} data-status={checkpoint.status}>
      <Icon
        size={16}
        className={cn(
          'mt-0.5 shrink-0',
          checkpoint.status === 'done' && 'text-good',
          checkpoint.status === 'missed' && 'text-ink-muted',
          checkpoint.status === 'due' && 'text-accent-text',
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-[14px]">
          <span className="font-medium">{t(`competition.kind.${checkpoint.kind}`)}</span>
          <span className="readout text-[12px] tabular-nums text-ink-muted">{formatDate(checkpoint.on, locale)}</span>
          <span className="text-[11px] text-ink-muted">
            {t('competition.weeksBefore', { count: checkpoint.weeksBefore })} · {t(`competition.status.${checkpoint.status}`)}
          </span>
        </p>
        {/* Als Chips, nicht als Fliesstextlinks: eine Tippfläche braucht
            44 px, und ein Testname hat sie nicht. */}
        <p className="mt-1 flex flex-wrap gap-1.5 text-[12px] text-ink-secondary">
          {checkpoint.slugs.map((slug) => {
            const test = getTest(slug)
            if (!test) return null
            return (
              <Link
                key={slug}
                to={`/tests/${slug}`}
                className="inline-flex min-h-11 min-w-11 items-center rounded-[var(--radius-sm)] border border-line px-2.5 hover:border-accent hover:bg-accent-quiet"
              >
                {pick(test.shortName, locale)}
              </Link>
            )
          })}
        </p>
      </div>
    </li>
  )
}

function ProjectionRow({ projection }: { projection: FormProjection }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const test = getTest(projection.testSlug)
  if (!test || projection.projected == null || !projection.band) return null
  const unit = test.primaryUnit
  const { decimals } = projection
  const band = outwardBand(projection.band, decimals)
  const value = formatNumber(projection.projected, locale, decimals)
  const low = formatNumber(band[0], locale, decimals)
  const high = formatNumber(band[1], locale, decimals)
  return (
    <li className="text-[13px]" data-testid="projection-row">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate font-medium">{pick(test.shortName, locale)}</span>
        <span className="readout shrink-0 tabular-nums">
          {value} {unit}
          <span className="text-ink-muted">
            {' '}
            ({low}–{high})
          </span>
        </span>
      </div>
      <BandBar
        scale={bandScale(band, projection.projected, projection.goal)}
        label={t('competition.bandLabel', { low, high, value, unit })}
      />
      <p className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] text-ink-muted">
        <span>
          {t('competition.latest')}{' '}
          <span className="readout tabular-nums">{formatNumber(projection.latest, locale, decimals)} {unit}</span>
        </span>
        <span>{t('competition.points', { count: projection.points, days: projection.spanDays })}</span>
        {projection.goalOutlook && (
          <span
            className={cn(
              projection.goalOutlook === 'reaches' && 'text-good',
              projection.goalOutlook === 'misses' && 'text-critical',
            )}
          >
            {t(`competition.goalOutlook.${projection.goalOutlook}`, { goal: formatAmount(projection.goal, locale) })}
          </span>
        )}
      </p>
    </li>
  )
}

/** Das Band als Fläche, seine Mitte als Strich, das eigene Ziel gestrichelt. */
function BandBar({ scale, label }: { scale: ReturnType<typeof bandScale>; label: string }) {
  const percent = (x: number) => `${x * 100}%`
  return (
    <div role="img" aria-label={label} className="relative mt-1.5 h-5">
      <div className="absolute inset-x-0 inset-y-1 overflow-hidden rounded-full border border-line">
        <span
          className="absolute inset-y-0 min-w-1 bg-accent/35"
          style={{ left: percent(scale.low), width: percent(scale.high - scale.low) }}
          data-testid="projection-band"
        />
        <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-accent-text" style={{ left: percent(scale.mid) }} />
      </div>
      {/* Ragt über den Balken hinaus, sonst bleibt von den Strichen kaum etwas. */}
      {scale.goal != null && (
        <span className="absolute inset-y-0 -translate-x-1/2 border-l-2 border-dotted" style={{ left: percent(scale.goal), borderColor: 'var(--ink)' }} />
      )}
    </div>
  )
}
