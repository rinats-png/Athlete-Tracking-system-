import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { axisLabel, isPendingAxis } from '@/data/profileAxes'
import { getTest } from '@/data/testCatalog'
import { axisGoal, goalRows, type GoalRow } from '@/domain/profilBezug'
import type { RatingContext } from '@/domain/referenceSelection'
import { ruhtText, useStaerken } from '@/features/shared/StaerkenListe'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { formatNumber } from '@/lib/format'
import { axisIdsFor } from '@/lib/scoring'
import type { StoredResult } from '@/lib/store/localStore'
import { AxisHead, Fold, TestLink } from './Zeilen'
import { BezugsNetz, type Spoke } from './BezugsNetz'

/**
 * Das Profil gegen die eigenen Ziele: Länge = Anteil des Wegs vom Ausgangswert
 * zum Ziel. `lead` (Leistungsprofil): zuerst jedes Ziel einmal mit seinem Weg,
 * Netz und Achsen aufklappbar; im Bericht steht alles offen.
 */
export function ZielAnsicht({ results, goals, disciplineId, context, lead = false }: { results: StoredResult[]; goals: Record<string, number>; disciplineId: string | null; context?: RatingContext; lead?: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const rows = goalRows(results, goals, disciplineId, context)

  if (rows.length === 0) {
    return (
      <div className={lead ? 'panel px-5 py-6' : 'px-4 py-4'} data-testid="bezug-ziel">
        <p className={`leading-relaxed text-ink-secondary ${lead ? 'text-[15px]' : 'text-[13px]'}`} data-testid="bezug-keine-ziele">{t('profilBezug.goal.none')}</p>
        <Link to="/diagnostik" className={lead ? 'mt-3 inline-flex min-h-11 items-center rounded-pill bg-surface-sunken px-5 text-[14px] font-semibold text-ink' : 'inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2'}>{t('nav.diagnostics')}</Link>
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

  const details = (
    <>
      {/* Im Druck steht nur die Liste: sie sagt dasselbe, und der Bericht bleibt kurz. */}
      <div className="print:hidden">
        <BezugsNetz spokes={spokes} rings={[0.5, 1]} label={t('profilBezug.goal.chart')} />
        <p className="px-4 text-center text-[12px] text-ink-secondary">{t('profilBezug.goal.legend')}</p>
      </div>
      <ol className="mt-2 px-4 pb-3">
        {axes.map((a, i) => (
          <li key={a.axisId} className="border-t border-line py-3 print:py-1" data-testid={`bezug-achse-${a.axisId}`}>
            <AxisHead
              index={i + 1}
              name={axisLabel(a.axisId, t, locale)}
              state={isPendingAxis(a.axisId) ? t('performance.dimensions.pending') : a.percent != null ? t('profilBezug.goal.percent', { percent: a.percent }) : t(a.rows.length > 0 ? 'profilBezug.goal.noValue' : 'profilBezug.goal.noGoal')}
            />
            {!lead && a.rows.map((row) => <GoalLine key={row.testSlug} row={row} />)}
          </li>
        ))}
      </ol>
      {!lead && rest.length > 0 && (
        <div className="border-t border-line px-4 py-2">
          <p className="label-tag">{t('profilBezug.noAxis')}</p>
          {rest.map((row) => <GoalLine key={row.testSlug} row={row} />)}
        </div>
      )}
    </>
  )
  const basis = <p className={lead ? 'px-1 text-[15px] leading-relaxed text-ink-secondary' : 'px-4 pt-3 text-[13px] leading-relaxed text-ink-secondary'} data-testid="bezug-basis">{t('profilBezug.goal.basis')}</p>

  if (!lead) return <div data-testid="bezug-ziel">{basis}{details}</div>
  return (
    <div data-testid="bezug-ziel" className="space-y-4">
      <ul className="panel divide-y divide-line px-4">
        {rows.map((row) => (
          <li key={row.testSlug} className="pt-2 pb-4">
            <GoalLine row={row} />
            {row.progress?.percent != null && !(row.progress.metAtStart && row.progress.reached) && (
              <span aria-hidden className="mt-2 block h-[7px] overflow-hidden rounded-pill bg-[var(--k-progress-track)]">
                <span className="block h-full rounded-pill bg-[var(--k-progress)]" style={{ width: `${row.progress.percent}%` }} />
              </span>
            )}
          </li>
        ))}
      </ul>
      {basis}
      <Fold title={t('performance.areas')} sub={t('profilBezug.against.goal')}>{details}</Fold>
    </div>
  )
}

export function GoalLine({ row }: { row: GoalRow }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const test = getTest(row.testSlug)
  const num = (v: number) => `${formatNumber(v, locale, Number.isInteger(v) ? 0 : 2)} ${test?.primaryUnit ?? ''}`.trim()
  const p = row.progress
  // Ob der Stand noch gilt, sagt dieselbe Quelle wie in den Schwerpunkten.
  const ruht = useStaerken().ruhend.find((r) => r.art === 'ziel' && r.testSlug === row.testSlug)
  return (
    <div className="text-[13px] leading-relaxed text-ink-secondary" data-testid={`bezug-ziel-${row.testSlug}`}>
      <TestLink slug={row.testSlug} name={pick(test?.name, locale) ?? row.testSlug} />
      {!p ? (
        <p>{t('profilBezug.goal.unmeasured', { goal: num(row.goal) })}</p>
      ) : (
        <p>
          {t('profilBezug.goal.line', { current: num(p.current), goal: num(p.goal), start: num(p.start) })}{' · '}
          {p.metAtStart && p.reached ? t('outlook.goal.metAtStart') : p.reached ? t('goal.reached') : t('goal.remaining', { amount: formatNumber(p.remaining, locale, Number.isInteger(p.remaining) ? 0 : 2), unit: test?.primaryUnit ?? '' })}
          {!p.reached && p.percent != null && ` · ${t('profilBezug.goal.percent', { percent: p.percent })}`}
        </p>
      )}
      {ruht && <p data-testid="bezug-ziel-ruht">{ruhtText(ruht.grund, ruht.performedAt, t, locale)}</p>}
      {row.withinNoise && <p data-testid="bezug-ziel-schwankung">{t('outlook.goal.close')}</p>}
    </div>
  )
}
