import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { axisLabel, isPendingAxis } from '@/data/profileAxes'
import { getTest } from '@/data/testCatalog'
import { axisGoal, goalRows, type GoalRow } from '@/domain/profilBezug'
import type { RatingContext } from '@/domain/referenceSelection'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { formatNumber } from '@/lib/format'
import { axisIdsFor } from '@/lib/scoring'
import type { StoredResult } from '@/lib/store/localStore'
import { BezugsNetz, type Spoke } from './BezugsNetz'

/** Das Profil gegen die eigenen Ziele: Länge = Anteil des Wegs vom Ausgangswert zum Ziel. */
export function ZielAnsicht({ results, goals, disciplineId, context }: { results: StoredResult[]; goals: Record<string, number>; disciplineId: string | null; context?: RatingContext }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const rows = goalRows(results, goals, disciplineId, context)

  if (rows.length === 0) {
    return (
      <div className="px-4 py-4" data-testid="bezug-ziel">
        <p className="text-[13px] leading-relaxed text-ink-secondary" data-testid="bezug-keine-ziele">{t('profilBezug.goal.none')}</p>
        <Link to="/diagnostik" className="inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">{t('nav.diagnostics')}</Link>
      </div>
    )
  }

  const axes = axisIdsFor(disciplineId).map((axisId) => ({ axisId, ...axisGoal(rows, axisId) }))
  const rest = rows.filter((r) => r.axisIds.length === 0)
  const spokes: Spoke[] = axes.map((a) => ({
    id: a.axisId,
    level: a.percent == null ? null : a.percent / 100,
    kind: a.percent != null ? 'value' : a.rows.length > 0 ? 'open' : 'missing',
  }))

  return (
    <div data-testid="bezug-ziel">
      <p className="px-4 pt-3 text-[13px] leading-relaxed text-ink-secondary" data-testid="bezug-basis">{t('profilBezug.goal.basis')}</p>
      {/* Im Druck steht nur die Liste: sie sagt dasselbe, und der Bericht bleibt kurz. */}
      <div className="print:hidden">
        <BezugsNetz spokes={spokes} rings={[0.5, 1]} label={t('profilBezug.goal.chart')} />
        <p className="px-4 text-center text-[12px] text-ink-secondary">{t('profilBezug.goal.legend')}</p>
      </div>
      <ol className="mt-2 px-4 pb-3">
        {axes.map((a, i) => (
          <li key={a.axisId} className="border-t border-line py-2 print:py-1" data-testid={`bezug-achse-${a.axisId}`}>
            <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[14px]">
              <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{i + 1}. {axisLabel(a.axisId, t, locale)}</span>
              <span className="text-ink-secondary">
                {isPendingAxis(a.axisId) ? t('performance.dimensions.pending') : a.percent != null ? t('profilBezug.goal.percent', { percent: a.percent }) : t(a.rows.length > 0 ? 'profilBezug.goal.noValue' : 'profilBezug.goal.noGoal')}
              </span>
            </p>
            {a.rows.map((row) => <GoalLine key={row.testSlug} row={row} />)}
          </li>
        ))}
      </ol>
      {rest.length > 0 && (
        <div className="border-t border-line px-4 py-2">
          <p className="label-tag">{t('profilBezug.noAxis')}</p>
          {rest.map((row) => <GoalLine key={row.testSlug} row={row} />)}
        </div>
      )}
    </div>
  )
}

export function GoalLine({ row }: { row: GoalRow }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const test = getTest(row.testSlug)
  const num = (v: number) => `${formatNumber(v, locale, Number.isInteger(v) ? 0 : 2)} ${test?.primaryUnit ?? ''}`.trim()
  const p = row.progress
  return (
    <div className="mt-1 text-[12px] leading-relaxed text-ink-secondary" data-testid={`bezug-ziel-${row.testSlug}`}>
      <Link to={`/verlauf/test/${row.testSlug}`} className="inline-flex min-h-11 items-center text-accent-text underline underline-offset-2 print:min-h-0">{pick(test?.name, locale) ?? row.testSlug}</Link>
      {!p ? (
        <p>{t('profilBezug.goal.unmeasured', { goal: num(row.goal) })}</p>
      ) : (
        <p>
          {t('profilBezug.goal.line', { current: num(p.current), goal: num(p.goal), start: num(p.start) })}{' · '}
          {p.metAtStart && p.reached ? t('outlook.goal.metAtStart') : p.reached ? t('goal.reached') : t('goal.remaining', { amount: formatNumber(p.remaining, locale, Number.isInteger(p.remaining) ? 0 : 2), unit: test?.primaryUnit ?? '' })}
          {!p.reached && p.percent != null && ` · ${t('profilBezug.goal.percent', { percent: p.percent })}`}
        </p>
      )}
      {row.withinNoise && <p data-testid="bezug-ziel-schwankung">{t('outlook.goal.close')}</p>}
    </div>
  )
}
