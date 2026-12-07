import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { coachRecommendation, type PlanRecommendation, type Reason } from '@/domain/coachRecommend'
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
import { readOwnedEquipment } from '@/features/tests/EquipmentFilter'
import { availableTrainingDays, updateTrainingGear } from '@/domain/trainingContext'
import { formatDate } from '@/lib/format'

/**
 * KYDON-Coach nach dem Bewertungstor: ein Bibliotheksplan mit Begründung.
 * Übernommen wird nichts hier — «Plan ansehen» führt zur Seite des Plans,
 * dort übernimmt der Mensch mit eigenem Tipp (und Rückfrage bei laufendem Block).
 */
export function CoachRecommendation({ discipline, gate, gap, mode }: { discipline: Discipline; gate: GateResult; gap: RequirementGap; mode: PlanMode }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, coachMaxAge: maxAge, saveCoachMaxAge, trainingContext, saveTrainingContext } = useAppData()
  const { exercises, index, exerciseError, indexError } = useLibrary()
  const [legacyGear] = useState(readGear)
  const storedGear = trainingContext ? trainingContext.trainingGear : legacyGear.length ? legacyGear : null
  const gear = useMemo(() => storedGear ?? [], [storedGear])
  const days = useMemo(() => availableTrainingDays(trainingContext), [trainingContext])
  const allowedDays = useMemo(() => days ?? (trainingContext?.fixedDays.length
    ? [1, 2, 3, 4, 5, 6, 7].filter((day) => !trainingContext.fixedDays.includes(day)) : null), [days, trainingContext])
  const verifyWeeks = storedGear != null || trainingContext?.minutes != null || allowedDays != null
  const planWeeks = useAllPlanWeeks(verifyWeeks)
  const sessionsPerWeek = days?.length ?? data.profile.sessionsPerWeek
  const equipment = useMemo(() => [...new Set([...(exercises ?? []).flatMap((e) => e.equipment), ...gear])].sort(), [exercises, gear])
  const toggleGear = (id: string) => {
    const next = gear.includes(id) ? gear.filter((entry) => entry !== id) : [...gear, id]
    saveTrainingContext(updateTrainingGear(next, trainingContext ? trainingContext.testGear ?? [] : [...readOwnedEquipment()]))
  }
  // Höchstalter je Athlet im Bestand (ab Schema 48; vorher `kydon.coachMaxAge.v1`).
  const [maxAgeOpen, setMaxAgeOpen] = useState(false)
  const changeMaxAge = (next: MaxAgeSettings) => saveCoachMaxAge(next)

  const result = useMemo(() => {
    if (!index || (gate.open && ((storedGear != null && !exercises && !exerciseError) || (verifyWeeks && !planWeeks)))) return null
    return coachRecommendation({
      discipline,
      gate,
      gap,
      results: data.results,
      plans: index.plans,
      rules: index.methodRules,
      mode,
      asOf: new Date(),
      sessionsPerWeek,
      trainingAgeYears: data.profile.trainingAgeYears,
      competitionDay: data.profile.competition?.on ?? null,
      gear,
      gearKnown: storedGear != null,
      minutesPerSession: trainingContext?.minutes,
      dayMinutes: days == null ? undefined : trainingContext?.dayMinutes,
      allowedDays,
      planWeeks,
      exercises,
      maxAge,
    })
  }, [index, discipline, gate, gap, data.results, data.profile, mode, gear, storedGear, sessionsPerWeek, trainingContext?.minutes, trainingContext?.dayMinutes, days, allowedDays, verifyWeeks, planWeeks, exercises, exerciseError, maxAge])

  const { profile } = data
  const criteria = (
    <div className="border-t border-line px-4 py-3" data-testid="coach-criteria">
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div><dt className="font-semibold">{t('profile.goal')}</dt><dd className="text-ink-secondary">{profile.goal || (profile.goalKey ? t(`onboarding.goal.options.${profile.goalKey}`) : t('profile.noAnswer'))}</dd></div>
        <div><dt className="font-semibold">{t('profile.sessionsPerWeek')}</dt><dd className="text-ink-secondary">{sessionsPerWeek ?? t('profile.noAnswer')}</dd></div>
        <div><dt className="font-semibold">{t('profile.competition.title')}</dt><dd className="text-ink-secondary">{profile.competition ? formatDate(`${profile.competition.on}T12:00:00Z`, locale) : t('profile.noAnswer')}</dd></div>
      </dl>
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
          {t('lib.equipment')} · {storedGear == null ? t('profile.noAnswer') : gear.length}
        </summary>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('lib.equipment')}>
          {equipment.map((id) => (
            <Button key={id} type="button" aria-pressed={gear.includes(id)} variant={gear.includes(id) ? 'primary' : 'outline'} onClick={() => toggleGear(id)}>
              {t(`lib.eq.${id}`)}
            </Button>
          ))}
          {exerciseError && <p role="status" className="text-sm text-ink-secondary">{t('terraPlanning.plansUnavailable')}</p>}
        </div>
      </details>
      <Button asChild variant="ghost"><Link to="/profil">{t('nav.profile')}</Link></Button>
    </div>
  )

  if (!result) return (
    <Panel className="mt-4" data-testid="coach-loading" data-status={indexError ? 'unavailable' : 'loading'}>
      <PanelHeader title={t('coachRec.title')} />
      {criteria}
      <p className="px-4 pb-4 text-sm text-ink-secondary" role="status">{t(indexError ? 'terraPlanning.plansUnavailable' : 'lib.loading')}</p>
    </Panel>
  )
  const testName = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug
  const reasonText = (r: Reason) => r.code === 'gear_unknown' ? t('terraPlanning.gearUnknown')
    : r.code === 'minutes_over' || r.code === 'minutes_unknown' || r.code === 'days_conflict' || r.code === 'days_unknown' ? t(`atmosphere.context.${r.code}`, r.params)
    : t(`coachRec.reason.${r.code}`, { ...r.params, dimension: r.params.dimension ? t(`dimensions.${r.params.dimension}`) : '' })

  const card = (rec: PlanRecommendation, main: boolean) => (
    <div key={rec.plan.plan_id} className={main ? "planning-feature rounded-none border-x-0 px-4 py-4" : "border-t border-line px-4 py-3"} data-testid={main ? 'coach-best' : `coach-alt-${rec.plan.plan_id}`} data-plan={rec.plan.plan_id}>
      <h3 className="text-xl font-semibold">{rec.plan.title}</h3>
      <p className="text-[12px] text-ink-secondary">{t('coachRec.meta', { weeks: rec.plan.weeks, n: rec.plan.sessions_per_week, level: rec.plan.level })}</p>
      {main && (
        <>
          <p className="mt-2 label-tag">{t('coachRec.why')}</p>
          <ul className="mt-1 list-disc pl-5 text-[13px]" data-testid="coach-reasons">
            {rec.reasons.map((r, i) => <li key={i} data-code={r.code}>{reasonText(r)}</li>)}
          </ul>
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
      <p className="mt-2 text-[12px]" data-testid={main ? 'coach-review' : undefined} data-reviewed={rec.reviewed}>
        {rec.reviewed ? t('coachRec.reviewed') : t('coachRec.unreviewed', { n: rec.unreviewedRules, total: rec.totalRules })}
      </p>
      <Button asChild variant={main ? 'primary' : 'outline'} className="justify-self-start">
        <Link to={`/plan/programme/${rec.plan.plan_id}`} data-testid={main ? 'coach-open' : undefined}>{t('coachRec.open')}</Link>
      </Button>
    </div>
  )

  return (
    <Panel className="mt-4" data-testid="coach-rec" data-status={result.status}>
      <PanelHeader title={t('coachRec.title')} subtitle={t('coachRec.subtitle')} />
      {criteria}
      {result.status === 'ready' && result.best ? (
        <>
          {card(result.best, true)}
          {result.alternatives.length > 0 && <p className="border-t border-line px-4 pt-3 label-tag">{t('coachRec.alternatives')}</p>}
          {result.alternatives.map((a) => card(a, false))}
          <p className="border-t border-line px-4 py-2 text-[11px] text-ink-muted">{t('coachRec.noAuto')}</p>
        </>
      ) : (
        <p className="border-t border-line px-4 py-3 text-[13px]" data-testid="coach-blocked">{t(result.status === 'no_eligible_plan' ? 'terraPlanning.noEligiblePlan' : `coachRec.status.${result.status}`)}</p>
      )}
      {result.excluded.length > 0 && (
        <details className="border-t border-line px-4 py-3" data-testid="coach-excluded">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{t('coachRec.notFitting')} · {result.excluded.length}</summary>
          <ul className="divide-y divide-line">
            {result.excluded.map((rec) => (
              <li key={rec.plan.plan_id} className="space-y-1 py-3" data-testid={`coach-excluded-${rec.plan.plan_id}`}>
                <p className="text-base font-semibold">{rec.plan.title}</p>
                {rec.warnings.map((r) => <p key={r.code} className="text-sm text-ink-secondary" data-code={r.code}>{reasonText(r)}</p>)}
              </li>
            ))}
          </ul>
        </details>
      )}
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
        <p className="mt-1 text-[11px] text-ink-muted">{t('coachRec.maxAgeNote', { days: effectiveDefault(maxAge) })}</p>
        <button type="button" data-testid="coach-maxage-open" onClick={() => setMaxAgeOpen(true)} className="mt-1 inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">
          {t('coachRec.maxAgeOpen')}
        </button>
        <CoachMaxAgeSheet open={maxAgeOpen} onClose={() => setMaxAgeOpen(false)} settings={maxAge} onChange={changeMaxAge} slugs={result.tests.map((r) => r.slug)} />
      </div>
    </Panel>
  )
}
