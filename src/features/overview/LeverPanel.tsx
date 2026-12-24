import { useAppData } from '@/lib/store/AppDataProvider'
import { unvaluedAxis } from '@/domain/uncounted'
import { levelText } from '@/features/shared/levelText'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { GateNotice } from '@/features/billing/Gate'
import { useBilling } from '@/features/billing/BillingProvider'
import { ArrowRight } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { axisLabel, axisById, isPendingAxis } from '@/data/profileAxes'
import {
  OPEN_AXIS_MAX_SCORE,
  OPEN_AXIS_MIN_REQUIREMENT,
  type RequirementGap,
  type RequirementRow,
} from '@/domain/requirementGap'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate, formatNumber } from '@/lib/format'
import { pick } from '@/i18n/pick'

/**
 * Die Anforderungslücke als Fläche.
 *
 * Je Achse stehen die beiden Ausgangsgrössen NEBENEINANDER: was die Disziplin
 * verlangt (Festlegung von KYDON) und der eigene Stand mit Vergleichsgruppe und
 * Datum. Keine Rangziffer, keine verrechnete Zahl und keine gemeinsame Skala;
 * die Achsen stehen in der festen Reihenfolge des Profils.
 *
 * `compact` (Übersicht) lässt Einleitung und Rechenweg weg.
 */
export function LeverPanel({
  gap,
  compact = false,
  className,
  style,
}: {
  gap: RequirementGap
  compact?: boolean
  className?: string
  style?: React.CSSProperties
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const billing = useBilling()
  const rows = gap.ranked
  // Gemessen, aber ohne Einstufung, ist nicht «noch nicht gemessen».
  const stored = (r: (typeof gap.unmeasured)[number]) => r.measurements > 0 || unvaluedAxis(data.results, r.axisId)
  const unrated = gap.unmeasured.filter((r) => !isPendingAxis(r.axisId) && stored(r))
  const open = gap.unmeasured.filter((r) => !stored(r))
  if (!billing.can('requirementGap')) return <GateNotice feature="requirementGap" />

  return (
    <Panel className={className} style={style} data-testid="lever-panel">
      <PanelHeader title={t('lever.title')} subtitle={compact ? undefined : t('lever.intro')} />
      {gap.disciplineId == null ? (
        <p className="px-4 py-3 text-[13px] leading-relaxed text-ink-secondary">{t('lever.noDiscipline')}</p>
      ) : rows.length === 0 ? (
        <p className="px-4 py-3 text-[13px] leading-relaxed text-ink-secondary">{unrated.length > 0 ? t('overview.unrated', { count: unrated.length }) : t('lever.tooFew')}</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <LeverRow key={row.axisId} row={row} />
          ))}
        </ul>
      )}

      {/* Nicht eingereiht, mit Grund: gemessen ohne Vergleich, nie gemessen, ohne Messwert in KYDON. */}
      {([
          ['lever.unrated', unrated],
          ['lever.unmeasured', open.filter((r) => !isPendingAxis(r.axisId))],
          ['lever.pending', open.filter((r) => isPendingAxis(r.axisId))],
        ] as const).map(([key, list]) =>
          list.length === 0 ? null : (
            <p key={key} data-testid={key.replace('.', '-')} className="border-t border-line px-4 py-2.5 text-[13px] leading-snug text-ink-muted">
              {t(key)} {list.map((r) => axisLabel(r.axisId, t, locale)).join(', ')}
            </p>
          ),
        )}
      {!compact && gap.unweighted.length > 0 && (
        <p className="border-t border-line px-4 py-2.5 text-[13px] leading-snug text-ink-muted">
          {t('lever.unweighted')}{' '}
          {gap.unweighted
            .map((r) => `${axisLabel(r.axisId, t, locale)} (${levelText(r.score, t)})`)
            .join(', ')}
        </p>
      )}

      <div className="border-t border-line px-4 py-3">
        <p className="text-[13px] leading-snug text-ink-secondary">{t('lever.where')}</p>
        {compact ? (
          <Button asChild variant="ghost" size="sm" className="mt-2 -ml-2">
            <Link to="/analyse">
              {t('lever.all')}
              <ArrowRight size={14} aria-hidden />
            </Link>
          </Button>
        ) : (
          <p className="mt-2 text-[13px] leading-snug text-ink-muted">
            {t('lever.method', { req: formatNumber(OPEN_AXIS_MIN_REQUIREMENT, locale, 1), score: OPEN_AXIS_MAX_SCORE })}
          </p>
        )}
      </div>
    </Panel>
  )
}

function LeverRow({ row }: { row: RequirementRow }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const meaning = pick(axisById(row.axisId)?.meaning, locale)

  return (
    <li className="px-4 py-3" data-testid={`lever-row-${row.axisId}`}>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="min-w-0 text-[14px] font-medium [overflow-wrap:anywhere]">{axisLabel(row.axisId, t, locale)}</span>
        {row.open && (
          <span className="label-tag !text-warning" data-testid="lever-open">
            {t('lever.open')}
          </span>
        )}
        {row.orientation && (
          <span className="label-tag" data-testid="lever-orientation">
            {t('lever.orientation')}
          </span>
        )}
      </p>

      <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-2 text-[12px] leading-snug min-[360px]:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-ink-muted">{t('lever.requirement')}</dt>
          <dd className="readout text-[14px] tabular-nums">{t('lever.requirementOf', { value: formatNumber(row.requirement, locale, 1) })}</dd>
          <dd className="text-ink-muted">{t('lever.requirementSource')}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-ink-muted">{t('lever.yours')}</dt>
          <dd className="text-[14px] font-semibold">{levelText(row.score, t)}</dd>
          <dd className="text-ink-muted [overflow-wrap:anywhere]" data-testid="lever-group">
            {row.basis && t('lever.group', { group: pick(row.basis.label, locale) })}
            {row.basis?.evidence === 'model' && ` · ${t('result.modelPercentile')}`}
            {row.scoredAt && ` · ${formatDate(row.scoredAt, locale)}`}
            {` · ${t('lever.evidence', { count: row.measurements })}`}
          </dd>
        </div>
      </dl>
      {meaning && <p className="mt-1 text-[12px] leading-snug text-ink-muted">{meaning}</p>}
    </li>
  )
}
