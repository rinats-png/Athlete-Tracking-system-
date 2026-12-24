import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { axisLabel } from '@/data/profileAxes'
import { disciplineById } from '@/data/sportProfiles'
import { ratingContextOf } from '@/domain/referenceSelection'
import { groupHeatmap, type HeatmapGroup } from '@/domain/groupHeatmap'
import { axisDevelopment, axisGoal, countReached, countWorse, developmentRows, goalRows, type AxisDevelopment } from '@/domain/profilBezug'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import type { StoredAthlete } from '@/lib/store/localStore'

type GroupBasis = 'population' | 'development' | 'goal'

const SIGN: Record<AxisDevelopment, string> = { worse: '−', within_noise: '=', mixed: '±', partial: '±', better: '+', open: '?', few: '1', missing: '—' }

/**
 * Die Gruppenansicht mit wählbarer Bezugsgrösse. `children` ist der
 * Fremdvergleich (die bisherige Heatmap); Entwicklung und Ziele stehen je
 * Person gegen IHREN Ausgangswert und IHR Ziel — kein Vergleich untereinander.
 */
export function GruppenBezug({ athletes, children }: { athletes: StoredAthlete[]; children: ReactNode }) {
  const { t } = useTranslation()
  const groups = groupHeatmap(athletes)
  // Vorgewählt bleibt die Vergleichstabelle: Namenssuche, CSV und Nachweis hängen an ihr.
  const [basis, setBasis] = useState<GroupBasis>('population')

  return (
    <div data-testid="gruppen-bezug">
      <SegmentedControl<GroupBasis>
        className="mb-3"
        label={t('profilBezug.choose')}
        value={basis}
        onChange={setBasis}
        options={[
          { value: 'population', label: t('profilBezug.option.population') },
          { value: 'development', label: t('profilBezug.option.development') },
          { value: 'goal', label: t('profilBezug.option.goal') },
        ]}
      />
      {basis === 'population' ? children : (
        <>
          <p className="mb-3 max-w-[70ch] text-[13px] leading-relaxed text-ink-secondary" data-testid="bezug-basis">
            {t(`profilBezug.group.${basis}`)}
          </p>
          {groups.map((group) => <GroupTable key={group.disciplineId ?? 'general'} group={group} athletes={athletes} basis={basis} />)}
        </>
      )}
    </div>
  )
}

function GroupTable({ group, athletes, basis }: { group: HeatmapGroup; athletes: StoredAthlete[]; basis: 'development' | 'goal' }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const title = pick(disciplineById(group.disciplineId)?.name, locale) ?? t('coachDash.heatmap.general')
  const rows = group.athletes.map((member) => {
    const athlete = athletes.find((a) => a.id === member.id)!
    const results = athlete.results.filter((r) => r.score != null)
    const development = basis === 'development' ? developmentRows(results, group.disciplineId, ratingContextOf(athlete.profile)) : []
    const goals = basis === 'goal' ? goalRows(results, athlete.profile.testGoals, group.disciplineId) : []
    return {
      ...member,
      cells: group.columns.map((column) => ({
        open: basis === 'goal' && axisGoal(goals, column.axisId).open,
        axis: basis === 'development' ? axisDevelopment(development, column.axisId) : null,
        percent: basis === 'goal' ? axisGoal(goals, column.axisId).percent : null,
      })),
    }
  })

  return (
    <Panel className="mb-4">
      <PanelHeader title={title} subtitle={t('coachDash.heatmap.athletes', { count: group.athletes.length })} />
      {/* Listen statt Tabelle: nichts rollt quer, auch bei 320 px und doppelter Schrift. */}
      <ul>
        {rows.map((row) => (
          <li key={row.id} className="border-t border-line px-4 py-2" data-testid="gruppe-person">
            <p className="text-[14px] font-medium [overflow-wrap:anywhere]">{row.name || t('coach.unnamed')}</p>
            <dl className="mt-1 text-[13px]">
              {row.cells.map((cell, i) => (
                <div key={group.columns[i].axisId} className="flex flex-wrap justify-between gap-x-3">
                  <dt className="min-w-0 text-ink-secondary [overflow-wrap:anywhere]">{axisLabel(group.columns[i].axisId, t, locale)}</dt>
                  <dd className="readout tabular-nums">
                    {cell.axis ? (
                      <><span aria-hidden>{SIGN[cell.axis.state]} </span>{t(`profilBezug.development.state.${cell.axis.state}`, { better: cell.axis.better, worse: cell.axis.worse, total: cell.axis.total })}</>
                    ) : cell.percent != null ? t('profilBezug.goal.percent', { percent: cell.percent }) : t('profilBezug.goal.noValue')}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <div className="border-t border-line-strong px-4 py-2 text-[13px] text-ink-secondary" data-testid="gruppe-fuss">
        <p className="font-medium">{t(`profilBezug.group.foot_${basis}`)}</p>
        <dl>
          {group.columns.map((column, i) => {
            const count = basis === 'development'
              ? countWorse(rows.map((r) => r.cells[i].axis!.state))
              : countReached(rows.map((r) => r.cells[i]))
            return (
              <div key={column.axisId} className="flex flex-wrap justify-between gap-x-3">
                <dt className="min-w-0 [overflow-wrap:anywhere]">{axisLabel(column.axisId, t, locale)}</dt>
                <dd className="readout tabular-nums">{count.judged === 0 ? '—' : `${count.hit} / ${count.judged}`}</dd>
              </div>
            )
          })}
        </dl>
      </div>
    </Panel>
  )
}
