import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { EmptyState } from '@/components/ui/EmptyState'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { weekStartOf } from '@/domain/checkin'
import { accountHolder, planRecovery, unitsInWeek } from '@/domain/teamGoal'
import { createTeamGoal, deleteTeamGoal, fetchBoard, fetchTeamGoals, joinTeamGoal, leaveTeamGoal, publishTeamUnits, setTeamVisibility, teamGoalsEnabled, withdrawTeamUnits, type BoardRow, type TeamGoal } from '@/lib/supabase/teamGoals'
import { useAppData } from '@/lib/store/AppDataProvider'

const RECOVERY_KEY = 'kydon.teamgoal.recovery'
const inputClass = 'mt-1 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]'

function readRecovery(week: string): boolean {
  try {
    return localStorage.getItem(RECOVERY_KEY) === week
  } catch {
    return false
  }
}

/**
 * Teamziele (K13): freiwillig, privat als Vorgabe, ohne Rangliste und ohne
 * Rückstand. Gezeigt wird nur diese Woche — nichts, was nachzuholen wäre.
 */
export function TeamGoalsScreen() {
  const { t } = useTranslation()
  const { role, athletes } = useAppData()
  const week = weekStartOf(new Date())
  // Der Kontoinhaber, nicht das gewählte Profil: gemeldet wird unter seinem Konto.
  const holder = accountHolder(athletes, role)
  const units = holder ? unitsInWeek(holder.workouts, holder.trainingBlocks, week) : null
  const planned = holder ? planRecovery(holder.trainingBlocks) : false
  const [chosen, setChosen] = useState(() => readRecovery(week))
  const recovery = chosen || planned
  const [goals, setGoals] = useState<TeamGoal[] | null>(null)
  const [boards, setBoards] = useState<Record<string, BoardRow[]>>({})
  const [failed, setFailed] = useState(false)
  const [name, setName] = useState('')
  const [target, setTarget] = useState<number | null>(3)
  const [names, setNames] = useState<Record<string, string>>({})
  /** Das Ziel, dessen Löschen gerade bestätigt werden soll. */
  const [deleting, setDeleting] = useState<string | null>(null)

  const load = useCallback(async () => {
    const list = await fetchTeamGoals()
    setFailed(list == null)
    if (!list) return
    setGoals(list)
    // Gemeldet wird nur, wo die eigene Teilnahme sichtbar ist; in der Erholungswoche nichts.
    for (const g of list) {
      if (!g.member?.visible) continue
      if (recovery) await withdrawTeamUnits(g.id, week)
      else if (units != null) await publishTeamUnits(g.id, week, units)
    }
    const next: Record<string, BoardRow[]> = {}
    for (const g of list) if (g.mine || g.member) next[g.id] = (await fetchBoard(g.id, week)) ?? []
    setBoards(next)
  }, [week, units, recovery])
  useEffect(() => {
    if (teamGoalsEnabled()) void load()
  }, [load])

  if (!teamGoalsEnabled()) return <EmptyState title={t('teamGoals.title')} body={t('teamGoals.off')} />
  const act = async (p: Promise<boolean>) => {
    const ok = await p
    await load()
    if (!ok) setFailed(true)
  }
  const chooseRecovery = (on: boolean) => {
    try {
      if (on) localStorage.setItem(RECOVERY_KEY, week)
      else localStorage.removeItem(RECOVERY_KEY)
    } catch {
      // Ohne Speicher gilt die Wahl nur für diese Sitzung.
    }
    setChosen(on)
  }

  return (
    <div data-testid="team-goals">
      <ScreenHeader eyebrow={t('teamGoals.eyebrow')} title={t('teamGoals.title')} intro={t('teamGoals.intro')} />
      {failed && <p role="alert" className="mb-3 text-[13px] text-warning" data-testid="team-goals-failed">{t('teamGoals.failed')}</p>}
      <label className="mb-4 flex min-h-11 items-center gap-3 text-[14px]">
        <input type="checkbox" className="size-5" checked={recovery} disabled={planned} onChange={(e) => chooseRecovery(e.target.checked)} data-testid="team-goals-recovery" />
        {t('teamGoals.recovery')}
      </label>
      {goals && goals.length === 0 && <p className="mb-4 text-[14px] text-ink-secondary" data-testid="team-goals-none">{t('teamGoals.none')}</p>}
      {(goals ?? []).map((g) => {
        const display = names[g.id] ?? g.member?.displayName ?? ''
        // Beim Verlassen des Feldes gespeichert, sonst ginge die Änderung still verloren. Sichtbar geht nicht ohne Namen.
        const rename = () => {
          const m = g.member
          if (!m || names[g.id] == null || display.trim() === m.displayName) return
          if (m.visible && !display.trim()) return setNames(({ [g.id]: _empty, ...rest }) => rest)
          void act(setTeamVisibility(g.id, m.visible, display))
        }
        return (
          <Panel key={g.id} className="mb-4" data-testid={`team-goal-${g.id}`}>
            <PanelHeader title={g.name} subtitle={recovery && !g.mine ? undefined : t('teamGoals.target', { count: g.target })} />
            <div className="space-y-3 px-4 pb-4 text-[14px]">
              {g.mine ? (
                deleting === g.id ? (
                  <div role="alert" className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-[13px]">
                    <p>{t('teamGoals.deleteNote')}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button variant="primary" size="sm" data-testid={`team-goal-delete-confirm-${g.id}`} onClick={() => { setDeleting(null); void act(deleteTeamGoal(g.id)) }}>{t('teamGoals.deleteYes')}</Button>
                      <Button variant="ghost" size="sm" onClick={() => setDeleting(null)}>{t('actions.cancel')}</Button>
                    </div>
                  </div>
                ) : (
                  <Button variant="ghost" size="sm" data-testid={`team-goal-delete-${g.id}`} onClick={() => setDeleting(g.id)}>{t('teamGoals.delete')}</Button>
                )
              ) : (
                <>
                  {(recovery || units != null) && <p data-testid={`team-goal-own-${g.id}`}>{recovery ? t('teamGoals.recoveryNote') : t('teamGoals.own', { count: units! })}</p>}
                  {!g.member ? (
                    <>
                      <p className="text-[12px] text-ink-secondary">{t('teamGoals.joinNote')}</p>
                      <Button variant="primary" size="sm" data-testid={`team-goal-join-${g.id}`} onClick={() => void act(joinTeamGoal(g.id))}>{t('teamGoals.join')}</Button>
                    </>
                  ) : (
                    <>
                      {/* Nach der Trennung vom Trainer bleibt nur «Austreten». */}
                      {g.linked && <>
                      <label className="block text-[13px]">{t('teamGoals.displayName')}
                        <input className={inputClass} maxLength={40} value={display} onChange={(e) => setNames((n) => ({ ...n, [g.id]: e.target.value }))} onBlur={rename} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} data-testid={`team-goal-name-${g.id}`} />
                      </label>
                      <label className="flex min-h-11 items-start gap-3 text-[13px]">
                        <input type="checkbox" className="mt-0.5 size-5" checked={g.member.visible} disabled={!g.member.visible && !display.trim()} onChange={(e) => void act(setTeamVisibility(g.id, e.target.checked, display))} data-testid={`team-goal-visible-${g.id}`} />
                        <span>{t('teamGoals.visible')}<span className="block text-[12px] text-ink-secondary">{t('teamGoals.visibleHint')}</span></span>
                      </label>
                      </>}
                      <Button variant="ghost" size="sm" data-testid={`team-goal-leave-${g.id}`} onClick={() => void act(leaveTeamGoal(g.id))}>{t('teamGoals.leave')}</Button>
                    </>
                  )}
                </>
              )}
              {boards[g.id] && (
                <div data-testid={`team-goal-board-${g.id}`}>
                  <p className="label-tag">{t('teamGoals.group')}</p>
                  {boards[g.id].length === 0 ? <p className="text-ink-secondary">{t('teamGoals.groupEmpty')}</p> : (
                    <ul>
                      {boards[g.id].map((r, i) => (
                        <li key={`${r.name}-${i}`} className="flex justify-between gap-3 border-t border-line py-1.5">
                          <span className="min-w-0 [overflow-wrap:anywhere]">{r.name || t('teamGoals.unnamed')}</span>
                          <span className="readout">{r.units == null ? '–' : t('teamGoals.units', { count: r.units })}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </Panel>
        )
      })}
      {role === 'coach' && (
        <Panel data-testid="team-goal-new">
          <PanelHeader title={t('teamGoals.new')} />
          <form className="space-y-3 px-4 pb-4" onSubmit={(e) => { e.preventDefault(); if (name.trim() && target != null) void act(createTeamGoal(name.trim(), target)).then(() => setName('')) }}>
            <label className="block text-[13px]">{t('teamGoals.name')}<input className={inputClass} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} data-testid="team-goal-new-name" /></label>
            <label className="block text-[13px]">{t('teamGoals.perWeek')}<CheckedNumberInput className={inputClass} whole strict required min={1} max={14} value={target} onValue={setTarget} data-testid="team-goal-new-target" /></label>
            <Button type="submit" variant="primary" size="sm" disabled={!name.trim() || target == null} data-testid="team-goal-create">{t('teamGoals.create')}</Button>
          </form>
        </Panel>
      )}
    </div>
  )
}
