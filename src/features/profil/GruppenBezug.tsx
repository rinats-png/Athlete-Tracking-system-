import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { axisLabel } from '@/data/profileAxes'
import { disciplineById } from '@/data/sportProfiles'
import { groupHeatmap, type HeatmapGroup } from '@/domain/groupHeatmap'
import { axisDevelopment, axisGoal, countReached, countWorse, developmentRows, goalRows, type AxisDevelopment } from '@/domain/profilBezug'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import type { StoredAthlete } from '@/lib/store/localStore'

type GroupBasis = 'population' | 'development' | 'goal'

const SIGN: Record<AxisDevelopment, string> = { worse: '−', within_noise: '=', mixed: '±', better: '+', open: '?', missing: '—' }

/**
 * Die Gruppenansicht mit wählbarer Bezugsgrösse. `children` ist der
 * Fremdvergleich (die bisherige Heatmap); Entwicklung und Ziele stehen je
 * Person gegen IHREN Ausgangswert und IHR Ziel — kein Vergleich untereinander.
 */
export function GruppenBezug({ athletes, children }: { athletes: StoredAthlete[]; children: ReactNode }) {
  const { t } = useTranslation()
  const groups = groupHeatmap(athletes)
  const compares = groups.some((g) => g.cells.some((c) => c.score != null))
  const [chosen, setChosen] = useState<GroupBasis | null>(null)
  const basis = chosen ?? (compares ? 'population' : 'development')

  return (
    <div data-testid="gruppen-bezug">
      <SegmentedControl<GroupBasis>
        className="mb-3"
        label={t('profilBezug.choose')}
        value={basis}
        onChange={setChosen}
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
    const development = basis === 'development' ? developmentRows(results, group.disciplineId) : []
    const goals = basis === 'goal' ? goalRows(results, athlete.profile.testGoals, group.disciplineId) : []
    return {
      ...member,
      cells: group.columns.map((column) => ({
        state: basis === 'development' ? axisDevelopment(development, column.axisId).state : null,
        percent: basis === 'goal' ? axisGoal(goals, column.axisId).percent : null,
      })),
    }
  })

  return (
    <Panel className="mb-4">
      <PanelHeader title={title} subtitle={t('coachDash.heatmap.athletes', { count: group.athletes.length })} />
      {/* relative: hält die unsichtbaren Vorlesetexte im Rollbereich, sonst wird die Seite breiter. */}
      <ScrollRegion label={title} className="relative">
        <table className="w-full min-w-[560px] text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-ink-secondary">
              <th scope="col" className="px-3 py-2 font-medium">{t('coachDash.name')}</th>
              {group.columns.map((column) => (
                <th key={column.axisId} scope="col" className="px-2 py-2 text-center font-medium">{axisLabel(column.axisId, t, locale)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-line last:border-b-0">
                <th scope="row" className="px-3 py-2 text-left font-normal">{row.name || t('coach.unnamed')}</th>
                {row.cells.map((cell, i) => (
                  <td key={group.columns[i].axisId} className="readout px-2 py-1.5 text-center tabular-nums">
                    {cell.state ? (
                      <>
                        <span aria-hidden>{SIGN[cell.state]}</span>
                        <span className="sr-only">{t(`profilBezug.development.state.${cell.state}`)}</span>
                      </>
                    ) : cell.percent != null ? `${cell.percent} %` : (
                      <>
                        <span aria-hidden>—</span>
                        <span className="sr-only">{t('profilBezug.goal.noValue')}</span>
                      </>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-line-strong text-ink-secondary">
              <th scope="row" className="px-3 py-2 text-left font-medium">{t(`profilBezug.group.foot_${basis}`)}</th>
              {group.columns.map((column, i) => {
                const count = basis === 'development'
                  ? countWorse(rows.map((r) => r.cells[i].state!))
                  : countReached(rows.map((r) => r.cells[i].percent))
                return (
                  <td key={column.axisId} className="readout px-2 py-2 text-center text-[12px] tabular-nums">
                    {count.judged === 0 ? '—' : `${count.hit} / ${count.judged}`}
                  </td>
                )
              })}
            </tr>
          </tfoot>
        </table>
      </ScrollRegion>
      {basis === 'development' && <p className="border-t border-line px-4 py-2 text-[12px] text-ink-secondary">{t('profilBezug.development.signs')}</p>}
    </Panel>
  )
}
