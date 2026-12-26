import { ratingContextOf } from '@/domain/referenceSelection'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { blockEndDay, blockReport, blockWeek, nextBlockSuggestion, occurrences, openSessionsOn, overrideSession, sessionInWeek, setSessionTime, shownBlock, weekChecks } from '@/domain/trainingBlock'
import { AdjustPanel } from '@/features/library/AdjustPanel'
import { OwnAdjustPanel } from '@/features/plan/OwnAdjustPanel'
import { ownAdaptationApplies } from '@/domain/ownAdaptation'
import { planAssignEnabled } from '@/lib/planAssign'
import { AssignmentShares } from '@/features/plan/AssignmentShares'
import { TimeReminderPanel } from '@/features/plan/TimeReminderPanel'
import { PlanExportButton, SaveTemplateButton } from '@/features/plan/PlanFileTools'
import { SessionWhy } from '@/features/plan/SessionWhy'
import { blockText, sessionName, sessionSource, verdictLine } from '@/features/plan/planText'
import { adviceMode } from '@/lib/adviceMode'
import { trainingPlanMode } from '@/features/plan/PlanPreviewScreen'
import { WithheldPlanNote } from '@/features/plan/WithheldPlanNote'
import { lockedPlan } from '@/domain/selfMadePlan'
import { PlanLockedPage } from '@/features/plan/PlanLockedPage'
import { NoPlanOff } from '@/features/plan/NoPlanOff'
import { getTest } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { formatDate } from '@/lib/format'
import { heldText } from '@/features/shared/situationText'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'
import type { StoredPlannedSession } from '@/lib/store/localStore'
import { localDay } from '@/domain/diary'
import { SafetyNote, SafetyTags } from '@/features/library/SafetyNote'
import { safetyIdOfBlock } from '@/domain/exerciseCaution'
import { ArrowRight, Layers, Plus } from 'lucide-react'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { InfoCard } from '@/features/shared/InfoCard'
import { IconTile, Row, RowGroup } from '@/components/ui/Row'
import { Button } from '@/components/ui/Button'
import { motivFuer } from '@/data/motive'

/**
 * Aktiver Trainingsblock: Wochenprüfung, Einheiten mit Coach Override (Grund
 * Pflicht) und der Block-Bericht gegen den Messfehler. Der Plan ist ein
 * Vorschlag; der Trainer hat das letzte Wort.
 */
export function BlockScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, trainingBlocks, saveTrainingBlock, continueTrainingBlock } = useAppData()
  const block = shownBlock(trainingBlocks)
  const readOnly = block != null && block.status !== 'active'
  const today = localDay()
  const [editing, setEditing] = useState<string | null>(null)
  const [day, setDay] = useState(1)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const checks = useMemo(() => (block ? weekChecks(block, today) : []), [block, today])
  const report = useMemo(() => (block ? blockReport(block, data.results, today, ratingContextOf(data.profile)) : null), [block, data.results, today, data.profile])

  // Ohne Plan-Schalter: nur selbst erstellte Pläne, ohne KYDON-Vorschläge und ohne Wege auf Gesperrtes.
  const off = trainingPlanMode() === 'off'
  const locked = lockedPlan(block, trainingPlanMode())
  if (locked) return (
    <PlanLockedPage title={t('block.title')} block={locked}>
      {locked.status === 'active' && <AssignmentShares block={locked} />}
    </PlanLockedPage>
  )
  if (off && !block) return <NoPlanOff title={t('block.title')} stored={false} />
  if (!block || !report) return (
    <div data-testid="block-empty" className="lg:max-w-[640px]">
      <ScreenHeader eyebrow={t('tr17.devEyebrow')} title={t('block.title')} />
      <PhotoHero short to="/plan/waehlen" motiv={motivFuer({ bereich: 'strength', ansicht: 'held' })} chip={t('tr17.yourPlanning')} title={t('tr17.firstBlock')} />
      <InfoCard title={t('tr17.noActiveBlock')} icon={<Layers aria-hidden />} className="mt-3">{t('tr17.noActiveBlockBody')}</InfoCard>
      <Button asChild variant="primary" size="lg" className="mt-3 w-full">
        <Link to="/plan/waehlen">{t('tr17.toPlans')}<ArrowRight size={18} aria-hidden /></Link>
      </Button>
      <RowGroup title={t('tr17.alternative')} className="mt-5">
        <Row to="/plan/start" lead={<IconTile><Plus aria-hidden /></IconTile>} title={t('tr17.freeTitle')} sub={t('tr17.freeNoPlan')} />
      </RowGroup>
    </div>
  )

  const week = blockWeek(block, today)
  // Bibliothekspläne tragen jede Woche eigene Einheiten: gezeigt wird die laufende (vor dem Start Woche 1, danach die letzte).
  const shownWeek = typeof week === 'number' ? week : week === 'before' ? 1 : block.weeks
  const testName = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug
  const d = (x: string) => formatDate(`${x}T12:00:00Z`, locale)
  const discipline = disciplineById(block.disciplineId ?? '')
  const open = openSessionsOn(block, today)
  const dm = (x: string) => `${x.slice(8, 10)}.${x.slice(5, 7)}.`
  const dated = occurrences(block, today)
  const slot = (s: StoredPlannedSession) => (block.rotation ? t('own.slot', { letter: String.fromCharCode(64 + s.day) }) : t(`plan.day.${s.day}`))
  const next = report.finished && adviceMode() !== 'off' ? nextBlockSuggestion(block, report) : null

  const apply = (s: StoredPlannedSession, change: { day?: number; removed?: boolean }) => {
    const res = overrideSession(block, s.id, change, reason, new Date().toISOString())
    if (!res.ok) {
      setError(res.error)
      return
    }
    saveTrainingBlock(res.block)
    setEditing(null)
    setReason('')
    setError(null)
  }

  const verdictText = (m: (typeof report.metrics)[number]): string => verdictLine(m, report.finished, t, locale)

  return (
    <div data-testid="plan-block">
      <ScreenHeader
        eyebrow={t('block.eyebrow')}
        title={t('block.title')}
        intro={t('block.range', { discipline: pick(discipline?.name, locale) ?? '', from: d(block.startDay), to: d(blockEndDay(block)) })}
      />

      <p className="mb-3">
        <Link to="/plan/kalender" data-testid="block-to-calendar" className="inline-flex min-h-11 items-center rounded-pill border border-line bg-surface-raised px-4 text-[14px] font-semibold text-ink">
          {t('cal.link')}
        </Link>
      </p>

      {!readOnly && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <PlanExportButton block={block} />
          {!off && <SaveTemplateButton block={block} />}
          {!off && planAssignEnabled() && <Link to="/plan/zuweisen" data-testid="block-to-assign" className="inline-flex min-h-11 items-center rounded-pill border border-line bg-surface-raised px-4 text-[14px] font-semibold text-ink">{t('assign.link')}</Link>}
        </div>
      )}

      {!readOnly && <AssignmentShares block={block} />}
      {!readOnly && <TimeReminderPanel block={block} />}

      {block.status !== 'closed' && <WithheldPlanNote planId={block.libraryPlanId} className="mb-4" />}

      <Panel className="mb-4" data-testid="block-week">
        {readOnly && <p className="px-4 pt-3 text-[12px] text-ink-secondary" data-testid="block-closed">{t('block.closedNote')}</p>}
        <PanelHeader title={typeof week === 'number' ? t('block.week', { week, weeks: block.weeks }) : week === 'before' ? t('block.before', { day: d(block.startDay) }) : t('block.after')} />
        <ul className="px-4 pb-3 text-[14px]">
          {checks.length === 0 && <li className="text-ink-secondary">{t('block.noWeeks')}</li>}
          {checks.map((c) => (
            <li key={c.week} className="flex justify-between border-t border-line py-2 first:border-t-0" data-testid={`block-check-${c.week}`}>
              <span>{t('block.checkWeek', { week: c.week })}</span>
              <span className="readout">{t('block.checkCount', { done: c.done, planned: c.planned })}</span>
            </li>
          ))}
        </ul>
        {!readOnly && open.length > 0 && (
          <p className="border-t border-line px-4 py-3">
            <Link to="/plan/heute" data-testid="block-to-player" className="k-action inline-flex min-h-11 items-center px-5 text-[13px] font-semibold">
              {t('block.startPlayer', { count: open.length })}
            </Link>
          </p>
        )}
        <p className="border-t border-line px-4 py-2 text-[12px] text-ink-muted">{t('block.checkNote')}</p>
      </Panel>

      {block.libraryPlanId && !readOnly && <AdjustPanel block={block} />}
      {!readOnly && ownAdaptationApplies(block) && <OwnAdjustPanel block={block} />}

      <Panel className="mb-4" data-testid="block-sessions">
        <PanelHeader title={block.libraryPlanId ? t('adapt.sessionsOfWeek', { n: shownWeek }) : t('block.sessions')} />
        <SafetyNote ids={block.sessions.filter((s) => !s.removed && (!block.libraryPlanId || sessionInWeek(s, shownWeek, block.weeks))).flatMap((s) => s.blocks.map(safetyIdOfBlock))} className="mx-4 mb-2" />
        <ul>
          {[...block.sessions].filter((s) => !block.libraryPlanId || sessionInWeek(s, shownWeek, block.weeks)).sort((a, b) => a.day - b.day).map((s) => (
            <li key={s.id} className={cn('border-t border-line px-4 py-3 first:border-t-0', s.removed && 'bg-surface-sunken')} data-testid={`block-session-${s.id}`}>
              <p className="font-display text-[15px] font-semibold">
                <span className={cn(s.removed && 'line-through')}>{slot(s)} · {sessionName(s, t)}</span>
                {s.removed && <span className="ml-2 text-[12px] font-normal text-ink-muted">{t('block.removed')}</span>}
              </p>
              <p className="text-[12px] text-ink-secondary">{sessionSource(s, t)}</p>
              {s.ruleId && s.blocks.length === 0 && s.note && <p className="text-[12px] text-ink-secondary" data-testid={`block-basis-${s.id}`}>{s.note}</p>}
              {(() => {
                // Wann die Einheit in dieser Woche wirklich dran ist: verschobene Termine, Erledigtes, Verpasstes.
                const o = s.removed ? null : dated.find((x) => x.session.id === s.id && x.week === shownWeek)
                if (!o) return null
                return (
                  <p className="mt-0.5 flex flex-wrap gap-x-2 text-[12px] text-ink-secondary" data-testid={`block-date-${s.id}`}>
                    <span>{d(o.date)}</span>
                    {o.time && <span data-testid={`block-time-${s.id}`}>{t('cal.time.at', { time: o.time })}</span>}
                    {o.moved && <span className="text-accent-text" data-testid={`block-moved-${s.id}`}>{t('cal.movedFrom', { date: dm(o.planned) })}</span>}
                    {o.done ? <span>{t('cal.done')}</span> : o.date < today ? <span className="text-warning">{t('cal.missed')}</span> : <span>{t('cal.open')}</span>}
                  </p>
                )
              })()}
              {!readOnly && !s.removed && (
                <label className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-ink-secondary">
                  <span>{t('cal.remind.sessionTime')}</span>
                  <input type="time" value={s.time ?? ''} onChange={(e) => { const r = setSessionTime(block, s.id, e.target.value === '' ? null : e.target.value, new Date().toISOString()); if (r.ok) saveTrainingBlock(r.block) }} data-testid={`block-session-time-${s.id}`} className="min-h-11 rounded-[12px] border border-line-strong bg-surface-raised px-2 text-[16px]" />
                  {!s.time && <span>{block.defaultTime ? t('cal.remind.inheritAt', { time: block.defaultTime }) : t('cal.time.none')}</span>}
                </label>
              )}
              {s.blocks.map((b, i) => (
                <p key={i} className="mt-1 text-[14px]">{blockText(b, t)} <SafetyTags id={safetyIdOfBlock(b)} /></p>
              ))}
              <SessionWhy session={s} block={block} />
              {s.coachModified && (
                <p className="mt-1 text-[12px] text-accent-text" data-testid={`block-reason-${s.id}`}>
                  {t('block.coachChanged', { reason: s.coachModificationReason ?? '' })}
                </p>
              )}
              {editing === s.id ? (
                <div className="mt-2 space-y-2" data-testid="block-edit">
                  <label className="block text-[13px]">
                    <span className="label-tag">{t('block.newDay')}</span>
                    <select value={day} onChange={(e) => setDay(Number(e.target.value))} data-testid="block-edit-day" className="mt-1.5 block min-h-11 rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]">
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                        <option key={n} value={n}>{t(`plan.day.${n}`)}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-[13px]">
                    <span className="label-tag">{t('block.reason')}</span>
                    <input type="text" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} data-testid="block-edit-reason" className="mt-1.5 min-h-11 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]" />
                  </label>
                  {error && <p className="text-[12px] text-red-600" data-testid="block-edit-error">{t(`block.error.${error}`)}</p>}
                  <div className="flex flex-wrap gap-2">
                    <button type="button" data-testid="block-edit-move" onClick={() => apply(s, { day })} className="min-h-11 rounded-pill border border-line px-4 text-[13px]">{t('block.move')}</button>
                    <button type="button" data-testid="block-edit-remove" onClick={() => apply(s, { removed: !s.removed })} className="min-h-11 rounded-pill border border-line px-4 text-[13px]">{s.removed ? t('block.restore') : t('block.remove')}</button>
                    <button type="button" onClick={() => { setEditing(null); setError(null) }} className="min-h-11 px-3 text-[13px] text-ink-secondary">{t('block.cancel')}</button>
                  </div>
                </div>
              ) : readOnly ? null : (
                <button type="button" data-testid={`block-edit-open-${s.id}`} onClick={() => { setEditing(s.id); setDay(s.day); setReason(''); setError(null) }} className="mt-1 min-h-11 text-[13px] text-accent-text underline underline-offset-2">
                  {t('block.edit')}
                </button>
              )}
            </li>
          ))}
        </ul>
        <p className="border-t border-line px-4 py-2 text-[12px] text-ink-muted">{t(off ? 'planOff.overrideNote' : 'block.overrideNote')}</p>
      </Panel>

      {next && (
        <Panel className="mb-4" data-testid="block-next">
          <PanelHeader title={t('block.next.title')} />
          <div className="space-y-2 px-4 pb-4 text-[14px]">
            <p>{t('block.next.phase', { phase: t(`plan.phase.${next.phase}`) })}</p>
            {next.unproven.length > 0 && <p data-testid="block-next-unproven">{t('block.next.unproven', { tests: next.unproven.map(testName).join(', ') })}</p>}
            {next.missing.length > 0 && <p data-testid="block-next-missing">{t('block.next.missing', { tests: next.missing.map(testName).join(', ') })}</p>}
            <p className="text-[12px] text-ink-secondary">{t('block.next.note')}</p>
            <Link to={`/plan/neu?phase=${next.phase}`} data-testid="block-next-plan" className="k-action inline-flex min-h-11 items-center px-5 text-[13px] font-semibold">
              {t('block.next.button')}
            </Link>
          </div>
        </Panel>
      )}

      <Panel data-testid="block-report">
        <PanelHeader title={t('block.report.title')} subtitle={t('block.report.count', { done: report.done, planned: report.planned })} />
        <ul className="px-4 pb-3 text-[14px]">
          {report.metrics.length === 0 && <li className="text-ink-secondary">{t('block.report.noMetrics')}</li>}
          {report.metrics.map((m) => (
            <li key={m.metric} className="border-t border-line py-2 first:border-t-0" data-testid={`block-metric-${m.metric}`}>
              <p className="font-medium">{testName(m.metric)}</p>
              <p className="text-ink-secondary">{verdictText(m)}</p>
              {m.report?.held && <p className="text-ink-secondary" data-testid="block-held">{heldText(m.metric, m.report.held, t, locale)}</p>}
            </li>
          ))}
        </ul>
        {block.status === 'paused' && (
          <div className="border-t border-line px-4 py-3">
            <p className="mb-2 text-[13px] text-ink-secondary">{t('planChoice.isPaused')}</p>
            <button type="button" data-testid="block-continue" onClick={() => continueTrainingBlock(block.id)} className="min-h-11 rounded-pill border border-line px-4 text-[13px] hover:bg-surface-sunken">
              {t('planChoice.continue')}
            </button>
          </div>
        )}
        {!readOnly && (
        <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
          <button type="button" data-testid="block-pause" onClick={() => saveTrainingBlock({ ...block, status: 'paused' })} className="min-h-11 rounded-pill border border-line px-4 text-[13px] hover:bg-surface-sunken">
            {t('planChoice.pause')}
          </button>
          <button
            type="button"
            data-testid="block-close"
            onClick={() => saveTrainingBlock({ ...block, status: 'closed' })}
            className="min-h-11 rounded-pill border border-line px-4 text-[13px] hover:bg-surface-sunken"
          >
            {t('block.close')}
          </button>
        </div>
        )}
        <p className="border-t border-line px-4 py-2 text-[12px] text-ink-muted">{t('block.report.note')}</p>
      </Panel>
    </div>
  )
}
