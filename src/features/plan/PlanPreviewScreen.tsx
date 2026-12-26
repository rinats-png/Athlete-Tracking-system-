import { focusDimension, openDimensions } from '@/domain/coachRecommend'
import { FocusChips } from '@/features/plan/FocusChips'
import { ageAt } from '@/domain/age'
import { SupervisionNote } from '@/features/plan/SupervisionNote'
import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { axisLabel } from '@/data/profileAxes'
import { ratingContextOf } from '@/domain/referenceSelection'
import { imBlick, requirementGapOf } from '@/domain/requirementGap'
import { assessmentGate } from '@/domain/planGate'
import { blockText } from '@/features/plan/planText'
import { DayChips } from '@/features/plan/DayChips'
import type { StoredPlannedSession } from '@/lib/store/localStore'
import { planFactors } from '@/domain/planFactors'
import { painRecently } from '@/domain/adaptation'
import { daysSince } from '@/domain/diary'
import { readGear } from '@/features/plan/gear'
import type { ComparisonBasis } from '@/domain/comparisonBasis'
import type { RequirementRow } from '@/domain/requirementGap'
import { formatDate } from '@/lib/format'
import { DEFAULT_FREQUENCY, familyOfDiscipline, HIGH_INTENSITY_BUDGET, planBlock } from '@/domain/trainingPlan'
import { weekPlanMethods } from '@/domain/builtInMethods'
import { BuiltInMethodNotes } from '@/features/shared/BuiltInMethodNotes'
import { planMode } from '@/domain/trainingRules'
import { adviceMode } from '@/lib/adviceMode'
import { adoptBlock } from '@/domain/trainingBlock'
import { newId } from '@/lib/store/localStore'
import { TRAINING_RULES, TRAINING_SOURCES } from '@/data/trainingRules'
import { getTest } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { pick } from '@/i18n/pick'
import type { Phase } from '@/domain/trainingTypes'
import type { PerformanceDimension } from '@/types/domain'
import { localDay } from '@/domain/diary'
import { PhotoTile } from '@/components/ui/PhotoHero'
import { motivFuer } from '@/data/motive'
import { PlanWays } from './design17'

/**
 * Trainingsplan, Vorschau (docs/training-engine.md). Nur mit Bau-Schalter.
 *
 * Der Plan ist ein Vorschlag aus hinterlegten Regeln; jede Einheit zeigt
 * Regel, Evidenzstärke, Spezifität, Quellen und Prüfstatus. Ungeprüfte Regeln
 * sind sichtbar als ungeprüft gekennzeichnet. Der Trainer hat das letzte Wort.
 */
const PHASES: Phase[] = ['GPP', 'BUILD', 'SPECIFIC']

export const trainingPlanMode = () => planMode(import.meta.env?.VITE_TRAINING_PLAN)

export function PlanPreviewScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, saveTrainingBlock, trainingBlocks, coachMaxAge, workouts } = useAppData()
  const navigate = useNavigate()
  // Berechnen heisst empfehlen: hängt am eigenen Schalter, nicht an der Vorschau.
  const mode = adviceMode()
  const profile = data.profile
  const family = familyOfDiscipline(profile.disciplineId)
  const [params] = useSearchParams()
  // Die vorgeschlagene Phase (`?phase=`) geht auf dem Umweg über das Bewertungstor nicht verloren.
  const query = params.size ? `?${params}` : ''
  const wanted = params.get('phase')
  const [phase, setPhase] = useState<Phase>(PHASES.includes(wanted as Phase) ? (wanted as Phase) : 'BUILD')
  const [available, setAvailable] = useState<number[]>([1, 2, 3, 4, 6])
  const [hard, setHard] = useState<number[]>([])

  const gap = useMemo(() => requirementGapOf(data.results, profile.disciplineId, ratingContextOf(profile), new Date(), coachMaxAge), [data.results, profile, coachMaxAge])
  // Bei mehreren offenen Achsen wählt der Mensch; die Reihenfolge seiner Wahl gilt im Block.
  const [chosen, setChosen] = useState<PerformanceDimension[]>([])
  const open = useMemo(() => openDimensions(gap, mode), [gap, mode])
  // Vorgewählt ist nur eine einzige offene Achse aus geprüfter Norm; eine Orientierung wählt der Mensch.
  const auto = focusDimension(gap, null, mode)
  const [frequency, setFrequency] = useState<Partial<Record<PerformanceDimension, number>>>({})
  const gaps = useMemo(() => {
    const wahl = chosen.length > 0 ? chosen : auto ? [auto] : []
    const picked = wahl.flatMap((d) => gap.ranked.filter((r) => imBlick(r) && r.dimension === d))
    return [...picked, ...gap.ranked.filter((r) => !imBlick(r))]
  }, [gap, auto, chosen])
  // Dieselbe Zählung wie das Bewertungstor: die Adresse ist kein Weg daran vorbei.
  const gate = useMemo(() => assessmentGate(gap, data.results, ratingContextOf(profile)), [gap, data.results, profile])
  const plan = useMemo(
    () =>
      family
        ? planBlock({
            family,
            disciplineId: profile.disciplineId,
            phase,
            trainingAgeYears: profile.trainingAgeYears,
            ageYears: ageAt(profile.birthDate, localDay()),
            availableDays: available,
            fixedSessions: hard.map((day) => ({ day, kind: 'hard_rounds' as const })),
            maxSessionMinutes: null,
            gaps,
            readyAxes: new Set(gate.rows.filter((r) => r.status === 'ok').map((r) => r.axisId)),
            hrMaxPlausible: profile.maxHr != null,
            mode,
            orientationFrequency: frequency,
          })
        : null,
    [family, phase, profile.trainingAgeYears, profile.birthDate, profile.maxHr, available, hard, gaps, gate, mode, frequency],
  )

  const factors = planFactors({
    hasSport: family != null,
    age: ageAt(profile.birthDate, localDay()),
    trainingAgeYears: profile.trainingAgeYears,
    days: available.length,
    level: profile.performanceLevel,
    goal: profile.goal,
    sessionsPerWeek: profile.sessionsPerWeek,
    workouts28: workouts.filter((w) => daysSince(w.day, new Date()) <= 28).length,
    gear: readGear(),
    constraints: profile.constraints,
    pain: painRecently(trainingBlocks, localDay()),
    competitionOn: profile.competition?.on ?? null,
  })
  if (mode === 'off' && trainingPlanMode() !== 'off') return <Navigate to="/plan/waehlen" replace />
  if (mode === 'off') return <EmptyState title={t('plan.title')} body={t('plan.off')} />
  // Ausserhalb der Entwicklervorschau bleibt ein gesperrtes Tor auch über die Adresse gesperrt.
  if (mode !== 'preview' && family && !gate.open) return <Navigate to={`/plan/pruefung${query}`} replace />
  const discipline = disciplineById(profile.disciplineId)
  // Ansicht 041: ohne berechenbaren Plan steht hier die Planwahl.
  if (!family || !plan) return (
    <div data-testid="plan-pick" className="lg:max-w-[640px]">
      <ScreenHeader eyebrow={t('tr17.planningShort')} title={t('tr17.yourPlanTitle')} />
      <div className="grid grid-cols-2 gap-3">
        <PhotoTile to="/plan/programme" motiv={motivFuer({ bereich: 'strength', ansicht: 'kachel' })} title={t('tr17.strength')} />
        <PhotoTile to="/plan/vorlagen" motiv={motivFuer({ sport: discipline?.id ?? null, ansicht: 'kachel' })} title={pick(discipline?.name, locale) ?? t('tr17.planLibrary')} />
      </div>
      <PlanWays className="mt-4" />
      <p className="mt-3 text-[13px] text-ink-secondary">{t('tr17.calmHint')}</p>
      <p className="mt-2 text-[13px] text-ink-secondary">{discipline ? t('plan.unsupported') : t('plan.noDiscipline')}</p>
    </div>
  )

  const testName = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug
  return (
    <div data-testid="plan-preview">
      <ScreenHeader eyebrow={t('plan.eyebrow')} title={t('plan.title')} intro={t('plan.intro')} />
      {/* Ergänzungspaket K05: Zugang vor der Einrichtung nennen. Kein Planbildschirm steht hinter einer Schranke. */}
      <p className="mb-4 text-[13px] text-ink-secondary" data-testid="plan-access">
        {t('plan.access', { weeks: plan.weeks })} <Link to="/preise" className="text-accent-text underline underline-offset-2">{t('plan.accessPrices')}</Link>
      </p>
      {mode === 'preview' && (
        <p className="mb-4 rounded-md border border-line bg-accent-quiet px-3 py-2 text-[13px]" data-testid="plan-preview-banner">
          {t('plan.preview')}
        </p>
      )}

      <Panel className="mb-4" data-testid="plan-inputs">
        <PanelHeader title={pick(discipline?.name, locale) ?? ''} />
        <div className="space-y-4 px-4 pb-4">
          <label className="block text-[13px]">
            <span className="label-tag">{t('plan.phase.label')}</span>
            <select data-testid="plan-phase" value={phase} onChange={(e) => setPhase(e.target.value as Phase)} className="mt-1.5 block min-h-11 max-w-full rounded-md border border-line bg-surface px-3 text-[16px]">
              {PHASES.map((p) => (
                <option key={p} value={p}>
                  {t(`plan.phase.${p}`)}
                </option>
              ))}
            </select>
          </label>
          <DayChips label={t('plan.days.available')} value={available} onChange={setAvailable} testId="plan-available" />
          <DayChips label={t('plan.days.hard')} value={hard} onChange={setHard} testId="plan-hard" />
          <p className="text-[12px] text-ink-secondary">{profile.maxHr != null ? t('plan.hr.known') : t('plan.hr.unknown')}</p>
        </div>
      </Panel>

      {(open.length > 1 || (open.length === 1 && !auto)) && (
        <Panel className="mb-4 px-4 py-4">
          <FocusChips options={open} value={chosen} onToggle={(d) => setChosen((c) => (c.includes(d) ? c.filter((x) => x !== d) : [...c, d]))} />
        </Panel>
      )}

      <Panel className="mb-4" data-testid="plan-sessions">
        <PanelHeader title={t('plan.sessions.title')} subtitle={t('plan.budget', { used: plan.highIntensityUsed, max: HIGH_INTENSITY_BUDGET })} />
        {gap.ranked.some((r) => r.orientation) && (
          <p className="px-4 pb-3 text-[13px] text-ink-secondary" data-testid="plan-orientation">
            {t('lever.orientation')}: {gap.ranked.filter((r) => r.orientation).map((r) => axisLabel(r.axisId, t, locale)).join(', ')}
          </p>
        )}
        {mode === 'preview' && chosen.filter((d) => gap.ranked.some((r) => r.dimension === d && r.orientation)).map((d) => {
          const ruleId = plan.sessions.find((s) => s.dimension === d)?.ruleId ?? plan.skipped.find((s) => s.dimension === d)?.ruleId
          const rule = TRAINING_RULES.find((r) => r.id === ruleId)
          if (!rule) return null
          return (
            <label key={d} className="block px-4 pb-3 text-[13px]">
              <span className="label-tag">{t('plan.frequency.label', { dimension: t(`dimensions.${d}`) })}</span>
              <select data-testid={`plan-frequency-${d}`} value={frequency[d] ?? ''} onChange={(e) => setFrequency((f) => ({ ...f, [d]: e.target.value === '' ? undefined : Number(e.target.value) }))} className="mt-1.5 block min-h-11 max-w-full rounded-md border border-line bg-surface px-3 text-[16px]">
                <option value="">{t('plan.frequency.pick', { n: rule.prescription.frequencyPerWeek?.[0] ?? DEFAULT_FREQUENCY })}</option>
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
          )
        })}
        {plan.sessions.length === 0 ? (
          <p className="px-4 pb-4 text-[14px] text-ink-secondary" data-testid="plan-none">
            {open.length > 0 && !auto && chosen.length === 0 ? t('plan.focus.first') : t('plan.sessions.none')}
            {!gap.ranked.some(imBlick) && (
              // Ohne belegte Lücke gäbe es sonst keinen Hinweis, woran es liegt.
              <span className="mt-2 block" data-testid="plan-no-gap">
                {t('plan.sessions.noGap')}
              </span>
            )}
          </p>
        ) : (
          <ul>
            {plan.sessions.map((s) => {
              const rule = TRAINING_RULES.find((r) => r.id === s.ruleId)!
              return (
                <li key={s.id} className="border-t border-line px-4 py-3 first:border-t-0" data-testid={`plan-session-${s.day}`}>
                  <p className="font-display text-[15px] font-semibold">
                    {t('plan.session.line', { day: t(`plan.day.${s.day}`), intent: t(`plan.intent.${s.primaryIntent}`) })}
                  </p>
                  <p className="text-[12px] text-ink-secondary">{t(`plan.rules.${rule.id}.title`)}</p>
                  <SupervisionNote ruleId={rule.id} />
                  <Grundlage row={gap.ranked.find((r) => imBlick(r) && r.dimension === s.dimension)} />
                  {s.orientation && <p className="mt-1 text-[12px] text-ink-secondary" data-testid="plan-no-dose">{t('plan.basis.noDose')}</p>}
                  {s.blocks.map((b, i) => (
                    <p key={i} className="mt-1 text-[14px]">
                      {blockText(b as StoredPlannedSession['blocks'][number], t)}
                    </p>
                  ))}
                  {s.plannedDurationMin != null && <p className="text-[12px] text-ink-muted">{t('plan.session.minutes', { count: s.plannedDurationMin })}</p>}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[t('plan.evidence.strength', { level: t(`plan.strength.${s.evidenceStrength}`) }), t('plan.evidence.specificity', { level: t(`plan.specificity.${s.evidenceSpecificity}`) }), rule.review.state === 'reviewed' ? t('plan.review.reviewed', { name: rule.review.reviewer, date: rule.review.reviewedOn }) : t('plan.review.unreviewed')].map((b) => (
                      <span key={b} className="rounded-pill border border-line px-2.5 py-0.5 text-[12px] text-ink-secondary">
                        {b}
                      </span>
                    ))}
                  </div>
                  <details className="mt-2 text-[12px] text-ink-secondary">
                    <summary className="min-h-11 cursor-pointer py-2" data-testid="plan-evidence-open">
                      {t('plan.evidence.open')}
                    </summary>
                    <p className="font-medium">{t('plan.limits')}</p>
                    <ul className="list-disc pl-5">
                      {rule.evidence.limitations.map((_, i) => (
                        <li key={i}>{t(`plan.rules.${rule.id}.limit${i}`)}</li>
                      ))}
                    </ul>
                    <p className="mt-2 font-medium">{t('plan.sources')}</p>
                    <ul className="list-disc pl-5">
                      {rule.evidence.sourceIds.map((id) => {
                        const src = TRAINING_SOURCES[id]
                        return <li key={id}>{src.url ? <a href={src.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{src.citation}</a> : src.citation}</li>
                      })}
                    </ul>
                  </details>
                </li>
              )
            })}
          </ul>
        )}
        <BuiltInMethodNotes ids={weekPlanMethods(plan.sessions.map((s) => s.primaryIntent), { family })} testId="plan-method" className="border-t border-line px-4 py-3 empty:hidden" />
      </Panel>

      <Panel className="mb-4 px-4 py-4" data-testid="plan-factors">
        <p className="label-tag">{t('plan.factors.title')}</p>
        {(['used', 'noted', 'missing'] as const).map((k) => factors[k].length > 0 && (
          <p key={k} className="mt-1 text-[13px] text-ink-secondary" data-testid={`plan-factors-${k}`}>
            <span className="font-medium text-ink">{t(`plan.factors.${k}`)}:</span> {factors[k].map((f) => t(`plan.factors.name.${f}`)).join(', ')}
          </p>
        ))}
      </Panel>

      {plan.notes.length > 0 && (
        <Panel className="mb-4" data-testid="plan-notes">
          <PanelHeader title={t('plan.hint.title')} />
          <ul className="px-4 pb-4 text-[14px]">
            {plan.notes.map((n) => (
              <li key={n.key} className="border-t border-line py-2 first:border-t-0">
                <p>{t(n.key === 'concurrent' ? 'plan.hint.concurrent' : n.key === 'combat_scope' ? 'plan.hint.combatScope' : 'plan.hint.noStationDose')}</p>
                <ul className="mt-1 list-disc pl-5 text-[12px] text-ink-muted">
                  {n.sourceIds.map((id) => {
                    const src = TRAINING_SOURCES[id]
                    return <li key={id}>{src.url ? <a href={src.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{src.citation}</a> : src.citation}</li>
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {plan.skipped.length > 0 && (
        <Panel className="mb-4" data-testid="plan-skipped">
          <PanelHeader title={t('plan.skipped.title')} />
          <ul className="px-4 pb-4 text-[14px]">
            {plan.skipped.map((s) => (
              <li key={s.dimension} className="border-t border-line py-2 first:border-t-0">
                <span className="font-medium">{t(`dimensions.${s.dimension as PerformanceDimension}`)}</span>: {t(`plan.skip.${s.reason}`)}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel className="mb-4" data-testid="plan-adopt">
        <div className="space-y-2 px-4 py-4">
          <button
            type="button"
            data-testid="plan-adopt-button"
            disabled={plan.sessions.length === 0}
            onClick={() => {
              const now = new Date().toISOString()
              saveTrainingBlock(adoptBlock(plan, { id: newId(), family, disciplineId: profile.disciplineId, phase, startDay: localDay(), now, orientationNote: (s) => {
                const basis = gap.ranked.find((r) => r.dimension === s.dimension)?.basis as ComparisonBasis | null | undefined
                const line = basis?.art ? `${t('plan.basis.line', { art: t(`plan.basis.${basis.art}`), group: pick(basis.label, locale) ?? '' })}. ` : ''
                return `${t('plan.basis.note')} ${line}`.trim()
              } }))
              navigate('/plan/block')
            }}
            className="k-action min-h-11 px-5 text-[13px] font-semibold disabled:opacity-45"
          >
            {t('plan.adopt.button')}
          </button>
          <p className="text-[12px] text-ink-secondary">{t('plan.adopt.hint')}</p>
          {trainingBlocks.some((b) => b.status === 'active') && <p className="text-[12px] text-ink-secondary" data-testid="plan-adopt-pauses">{t('plan.adopt.pauses')}</p>}
          {trainingBlocks.some((b) => b.status === 'active') && (
            <button type="button" onClick={() => navigate('/plan/block')} className="min-h-11 text-[13px] text-accent-text underline underline-offset-2" data-testid="plan-to-block">
              {t('plan.adopt.toBlock')}
            </button>
          )}
        </div>
      </Panel>

      <Panel data-testid="plan-retest">
        <PanelHeader title={t('plan.retest.title')} />
        <p className="px-4 pb-3 text-[14px]">{plan.retest.metrics.length > 0 ? t('plan.retest.text', { week: plan.retest.week, tests: plan.retest.metrics.map(testName).join(', ') }) : t('plan.retest.none')}</p>
        <p className="border-t border-line px-4 py-2 text-[12px] text-ink-muted">{t('plan.note')}</p>
      </Panel>
    </div>
  )
}

/** Worauf eine Einheit beruht: Vergleich und eigene Entwicklung getrennt. */
function Grundlage({ row }: { row: RequirementRow | undefined }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const basis = row?.basis as ComparisonBasis | null | undefined
  if (!row || !basis?.art) return null
  return (
    <div className="mt-1 text-[12px] text-ink-secondary" data-testid="plan-basis" data-art={basis.art}>
      <p>{t('plan.basis.line', { art: t(`plan.basis.${basis.art}`), group: pick(basis.label, locale) ?? '' })}</p>
      <p>{t('plan.basis.own', { count: row.measurements, date: row.scoredAt ? formatDate(row.scoredAt, locale) : '—' })}</p>
    </div>
  )
}
