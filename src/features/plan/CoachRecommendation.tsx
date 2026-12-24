import { FocusChips } from '@/features/plan/FocusChips'
import type { PerformanceDimension } from '@/types/domain'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { coachRecommendation, openDimensions, focusDimension, shownWarnings, type PlanRecommendation, type Reason } from '@/domain/coachRecommend'
import type { GateResult } from '@/domain/planGate'
import type { RequirementGap } from '@/domain/requirementGap'
import type { PlanMode } from '@/domain/planMode'
import type { Discipline } from '@/data/sportProfiles'
import { effectiveDefault, type MaxAgeSettings } from '@/domain/testMaxAge'
import { CoachMaxAgeSheet } from '@/features/plan/CoachMaxAgeSheet'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useAllPlanWeeks, useLibrary } from '@/features/library/useLibrary'
import { readGear } from '@/features/plan/gear'

/**
 * KYDON-Coach nach dem Bewertungstor: ein Bibliotheksplan mit Begründung.
 * Übernommen wird nichts hier — «Plan ansehen» führt zur Seite des Plans,
 * dort übernimmt der Mensch mit eigenem Tipp (und Rückfrage bei laufendem Block).
 */
export function CoachRecommendation({ discipline, gate, gap, mode, focus, onFocus }: { discipline: Discipline; gate: GateResult; gap: RequirementGap; mode: PlanMode; focus: PerformanceDimension | null; onFocus: (d: PerformanceDimension | null) => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, coachMaxAge: maxAge, saveCoachMaxAge } = useAppData()
  const { exercises, index } = useLibrary()
  const gear = useMemo(() => readGear(), [])
  const planWeeks = useAllPlanWeeks(gear.length > 0)
  // Höchstalter je Athlet im Bestand (ab Schema 48; vorher `kydon.coachMaxAge.v1`).
  const [maxAgeOpen, setMaxAgeOpen] = useState(false)
  const changeMaxAge = (next: MaxAgeSettings) => saveCoachMaxAge(next)
  // Bei mehreren offenen Achsen wählt der Mensch; die Wahl gilt nur auf diesem Bildschirm.
  const open = useMemo(() => openDimensions(gap, mode), [gap, mode])
  const orientiert = mode === 'preview' ? gap.ranked.filter((r) => r.orientation && r.dimension != null) : []

  const result = useMemo(() => {
    if (!index) return null
    return coachRecommendation({
      discipline,
      gate,
      gap,
      focus,
      results: data.results,
      plans: index.plans,
      rules: index.methodRules,
      mode,
      asOf: new Date(),
      sessionsPerWeek: data.profile.sessionsPerWeek,
      trainingAgeYears: data.profile.trainingAgeYears,
      competitionDay: data.profile.competition?.on ?? null,
      gear,
      planWeeks,
      exercises,
      maxAge,
    })
  }, [index, discipline, gate, gap, focus, data.results, data.profile, mode, gear, planWeeks, exercises, maxAge])

  if (!result) return null
  const testName = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug
  const reasonText = (r: Reason) => t(`coachRec.reason.${r.code}`, { ...r.params, dimension: r.params.dimension ? t(`dimensions.${r.params.dimension}`) : '' })

  const card = (rec: PlanRecommendation, main: boolean) => (
    <div key={rec.plan.plan_id} className="border-t border-line px-4 py-3" data-testid={main ? 'coach-best' : `coach-alt-${rec.plan.plan_id}`} data-plan={rec.plan.plan_id}>
      <p className="font-display text-[15px] font-semibold">{rec.plan.title}</p>
      <p className="text-[12px] text-ink-secondary">{t('coachRec.meta', { weeks: rec.plan.weeks, n: rec.plan.sessions_per_week, level: rec.plan.level })}</p>
      {main && (
        <>
          <p className="mt-2 label-tag">{t('coachRec.why')}</p>
          <ul className="mt-1 list-disc pl-5 text-[13px]" data-testid="coach-reasons">
            {rec.reasons.map((r, i) => <li key={i} data-code={r.code}>{reasonText(r)}</li>)}
          </ul>
          {rec.reasons.some((r) => r.code === 'gap_orientation') && (
            <p className="mt-2 text-[12px] text-ink-secondary" data-testid="coach-own-choice">{t('coachRec.ownChoice')}</p>
          )}
          {rec.warnings.length > 0 && (
            <>
              <p className="mt-2 label-tag">{t('coachRec.notFitting')}</p>
              <ul className="mt-1 list-disc pl-5 text-[13px] text-ink-secondary" data-testid="coach-warnings">
                {rec.warnings.map((r, i) => <li key={i} data-code={r.code}>{reasonText(r)}</li>)}
              </ul>
            </>
          )}
        </>
      )}
      {!main && shownWarnings(rec, false, result.status).map((w, i) => <p key={i} data-code={w.code} className="mt-1 text-[12px] text-ink-secondary">{reasonText(w)}</p>)}
      <p className="mt-2 text-[12px]" data-testid={main ? 'coach-review' : undefined} data-reviewed={rec.reviewed}>
        {rec.reviewed ? t('coachRec.reviewed') : t('coachRec.unreviewed', { n: rec.unreviewedRules, total: rec.totalRules })}
      </p>
      <Link to={`/plan/programme/${rec.plan.plan_id}`} data-testid={main ? 'coach-open' : undefined} className={main ? 'mt-2 inline-flex min-h-11 items-center rounded-pill bg-accent px-5 text-[13px] font-semibold text-accent-ink' : 'mt-1 inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2'}>
        {t('coachRec.open')}
      </Link>
    </div>
  )

  return (
    <Panel className="mt-4" data-testid="coach-rec" data-status={result.status}>
      <PanelHeader title={t('coachRec.title')} subtitle={t('coachRec.subtitle')} />
      <div className="px-4 pb-3">
        <p className="label-tag">{t('coachRec.testsTitle', { n: result.tests.length })}</p>
        <ul className="mt-1 text-[13px]" data-testid="coach-tests">
          {result.tests.map((r) => (
            <li key={r.slug} className="flex justify-between gap-3 py-1" data-testid={`coach-test-${r.slug}`} data-status={r.status} data-max={r.maxAgeDays}>
              <span>{testName(r.slug)}</span>
              <span className="text-ink-secondary">{t(`coachRec.test.${r.status}`, { days: r.ageDays ?? 0, max: r.maxAgeDays })}</span>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-[12px] text-ink-muted">{t('coachRec.maxAgeNote', { days: effectiveDefault(maxAge) })}</p>
        <button type="button" data-testid="coach-maxage-open" onClick={() => setMaxAgeOpen(true)} className="mt-1 inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">
          {t('coachRec.maxAgeOpen')}
        </button>
        <CoachMaxAgeSheet open={maxAgeOpen} onClose={() => setMaxAgeOpen(false)} settings={maxAge} onChange={changeMaxAge} slugs={result.tests.map((r) => r.slug)} />
      </div>
      {orientiert.length > 0 && (
        <p className="border-t border-line px-4 py-3 text-[13px] text-ink-secondary" data-testid="coach-orientation">
          {t('lever.orientation')}: {orientiert.map((r) => t(`dimensions.${r.dimension}`)).join(', ')}
        </p>
      )}
      {(open.length > 1 || (open.length === 1 && !focusDimension(gap, null, mode))) && (
        <div className="border-t border-line px-4 py-3">
          <FocusChips options={open} value={focus ? [focus] : []} onToggle={(d) => onFocus(focus === d ? null : d)} />
        </div>
      )}
      {focus && result.best && !result.best.trainsGap && (
        <p className="border-t border-line px-4 py-3 text-[13px]" data-testid="coach-focus-missed">
          {t('coachRec.focusMissed', { dimension: t(`dimensions.${focus}`), plan: result.best.plan.title })}
        </p>
      )}
      {result.status === 'ready' && result.best ? (
        <>
          {card(result.best, true)}
          {result.alternatives.length > 0 && <p className="border-t border-line px-4 pt-3 label-tag">{t('coachRec.alternatives')}</p>}
          {result.alternatives.map((a) => card(a, false))}
        </>
      ) : (
        <>
          <p className="border-t border-line px-4 py-3 text-[13px]" data-testid="coach-blocked">{t(`coachRec.status.${result.status}`)}</p>
          {result.alternatives.map((a) => card(a, false))}
        </>
      )}
      {(result.best || result.alternatives.length > 0) && (
        <div className="border-t border-line px-4 py-2 text-[12px] text-ink-muted">
          <p>{t('coachRec.noAuto')}</p>
          <p className="mt-1" data-testid="coach-rule-note">{t('coachRec.ruleNote')}</p>
        </div>
      )}
    </Panel>
  )
}
