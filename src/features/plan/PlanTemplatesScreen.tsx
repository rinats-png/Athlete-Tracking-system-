import { ageAt } from '@/domain/age'
import { adviceMode } from '@/lib/adviceMode'
import { SupervisionNote } from '@/features/plan/SupervisionNote'
import { BLOCK_V41_DEFAULTS } from '@/domain/trainingBlock'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { ReviewMark } from '@/features/plan/ReviewMark'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { MyTemplates } from '@/features/plan/MyTemplates'
import { DayChips } from '@/features/plan/DayChips'
import { blockText } from '@/features/plan/planText'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { planMode } from '@/domain/planMode'
import { familyOfDiscipline } from '@/domain/trainingPlan'
import { fitTemplate } from '@/domain/planFit'
import { TRAINING_RULES } from '@/data/trainingRules'
import { EQUIPMENT, PLAN_TEMPLATES, templateById, type Equipment, type PlanTemplate } from '@/data/planTemplates'
import { formatDate } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { cn } from '@/lib/utils'
import { GOAL_OF_FAMILY, planFit } from '@/domain/library'
import { FitTag, useMySport } from '@/features/library/bits'
import { localDay } from '@/domain/diary'
import { weekPlanMethods } from '@/domain/builtInMethods'
import { BuiltInMethodNotes } from '@/features/shared/BuiltInMethodNotes'
import { ChevronRight, Dumbbell, Hand, Plus, SlidersHorizontal, Zap, Activity } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconTile, RowThumb } from '@/components/ui/Row'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { Tabs } from '@/components/ui/SegmentedControl'
import { motivFuer } from '@/data/motive'
import { DraftNote } from './design17'

/**
 * Planbibliothek, Plan-Detail und «Plan anpassen» (Trainingsbereich Etappe 2).
 *
 * Alle Vorlagen sind ungeprüft und so gekennzeichnet. Sie erscheinen, sobald der
 * Trainingsbereich an ist, auch in `on`; Dosis und Auswahl aus ungeprüften Regeln
 * nur mit dem Empfehlungsschalter (`useRules`).
 * Jede Einheit zeigt, ob ihre Dosis aus einer Regel stammt oder offen ist.
 */
const GOALS = ['all', 'base', 'strength', 'power', 'event'] as const
const today = () => localDay()
/** Wochentage als Kästchen wie in Ansicht 031; `DayChips` selbst bleibt unverändert. */
const dayBoxes = '[&_.label-tag]:text-[15px]! [&_.label-tag]:font-bold! [&_.label-tag]:text-ink! [&_button]:rounded-[12px]! [&_button]:border-transparent! [&_button[aria-pressed=false]]:bg-[var(--k-second)]!'

function Off() {
  const { t } = useTranslation()
  return <EmptyState title={t('plan.title')} body={t('plan.off')} />
}

/** Wochenspanne einer Einheit als Text: «Woche 3–6» oder leer, wenn sie den ganzen Block gilt. */
function WeeksText({ from, to, weeks }: { from: number; to: number | null; weeks: number }) {
  const { t } = useTranslation()
  const end = to ?? weeks
  if (from === 1 && end === weeks) return null
  return <>{from === end ? t('tpl.week', { n: from }) : t('tpl.weeks', { from, to: end })}</>
}

export function PlanLibraryScreen() {
  const { t } = useTranslation()
  const { data } = useAppData()
  const [goal, setGoal] = useState<(typeof GOALS)[number]>('all')
  if (planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off') return <Off />
  const family = familyOfDiscipline(data.profile.disciplineId)
  const { discipline, name: sport } = useMySport()
  // Alle Vorlagen, die der eigenen Sportfamilie zuerst; jede ist frei wählbar.
  const list = PLAN_TEMPLATES.filter((x) => goal === 'all' || x.goal === goal).sort((a, b) => Number(b.family === family) - Number(a.family === family))
  return (
    <div data-testid="plan-library">
      <ScreenHeader eyebrow={t('tr17.planEyebrow')} title={t('tr17.planLibrary')} intro={t('tpl.libraryIntroAll')} />
      <Tabs tabs={GOALS.map((g) => ({ value: g, label: t(`tpl.goal.${g}`) }))} value={goal} onChange={setGoal} label={t('tpl.goalLabel')} testId="tpl-goal">
        {() => {
          if (list.length === 0) return <p className="text-[14px] text-ink-secondary" data-testid="tpl-none">{t('tpl.none')}</p>
          const [first, ...rest] = list
          return (
            <>
              <PhotoHero short to={`/plan/vorlagen/${first.id}`} testId={`tpl-card-${first.id}`} motiv={motivFuer({ sport: discipline?.id ?? null, ansicht: 'held' })}
                chip={[sport, t('tpl.weeksTotal', { n: first.weeks })].filter(Boolean).join(' · ')} title={t(`tpl.t.${first.id}.name`)} sub={t(`tpl.t.${first.id}.sum`)}>
                <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <ReviewMark state="unreviewed" onImage />
                  <FitTag fit={planFit(GOAL_OF_FAMILY[first.family], discipline)} sport={sport} testId={`tpl-fit-${first.id}`} />
                </span>
              </PhotoHero>
              <DraftNote className="mt-3" />
              {rest.length > 0 && (
                <>
                  <h2 className="section-title mt-5 mb-[11px]">{t('tr17.moreTemplates')}</h2>
                  <ul className="panel divide-y divide-line px-[15px] py-[3px]">
                    {rest.map((x) => (
                      <li key={x.id}>
                        <Link to={`/plan/vorlagen/${x.id}`} data-testid={`tpl-card-${x.id}`} className="flex min-h-16 items-center gap-[11px] py-[11px]">
                          <RowThumb><Dumbbell aria-hidden /></RowThumb>
                          <span className="min-w-0 flex-1">
                            <span className="k-h3 block hyphens-auto [overflow-wrap:anywhere]">{t(`tpl.t.${x.id}.name`)}</span>
                            <span className="k-small mt-[3px] block">{t('tpl.weeksTotal', { n: x.weeks })} · {t(`plan.phase.${x.phase}`)} · {t(`tpl.family.${x.family}`)}</span>
                            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                              <ReviewMark state="unreviewed" />
                              <FitTag fit={planFit(GOAL_OF_FAMILY[x.family], discipline)} sport={sport} testId={`tpl-fit-${x.id}`} />
                            </span>
                          </span>
                          <ChevronRight size={17} aria-hidden className="shrink-0 text-ink-muted" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )
        }}
      </Tabs>
      <MyTemplates />
      <Button asChild variant="secondary" size="lg" className="mt-3 w-full">
        <Link to="/plan/eigen">{t('tr17.ownPlanButton')}<Plus size={18} aria-hidden /></Link>
      </Button>
      <p className="mt-4 text-[12px] text-ink-muted">{t('tpl.note')}</p>
    </div>
  )
}

/** Zeichen je Trainingsreiz (Ansicht 030). */
const intentIcon = (intent: string) => (/GRIP/.test(intent) ? Hand : /SPRINT|POWER|PLYO|SPEED/.test(intent) ? Zap : /STRENGTH|HYPERTROPHY/.test(intent) ? Dumbbell : Activity)

function SlotRow({ tpl, slot }: { tpl: PlanTemplate; slot: PlanTemplate['slots'][number] }) {
  const { t } = useTranslation()
  const rule = slot.ruleId ? TRAINING_RULES.find((r) => r.id === slot.ruleId) : null
  const Icon = intentIcon(slot.intent)
  return (
    <li className="flex items-start gap-[11px] py-[11px]" data-testid={`tpl-slot-${slot.key}`}>
      <IconTile><Icon aria-hidden /></IconTile>
      <div className="min-w-0 flex-1">
        <p className="k-h3 hyphens-auto [overflow-wrap:anywhere]">
          {t(`plan.intent.${slot.intent}`)}
          <span className="ml-2 text-[12px] font-normal text-ink-muted"><WeeksText from={slot.weekFrom} to={slot.weekTo} weeks={tpl.weeks} /></span>
        </p>
        {rule ? (
          <p className="k-small">{t(`plan.rules.${rule.id}.title`)} · {t('plan.evidence.strength', { level: t(`plan.strength.${rule.evidence.strength}`) })}</p>
        ) : (
          <p className="k-small" data-testid={`tpl-open-${slot.key}`}>{t('tpl.openDose')}</p>
        )}
        <SupervisionNote ruleId={slot.ruleId} />
      </div>
    </li>
  )
}

export function PlanTemplateDetailScreen() {
  const { t } = useTranslation()
  const { id } = useParams()
  const tpl = templateById(id)
  const { discipline } = useMySport()
  if (planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off') return <Off />
  if (!tpl) return <EmptyState title={t('tpl.libraryTitle')} body={t('tpl.unknown')} />
  return (
    <div data-testid="plan-template">
      <ScreenHeader eyebrow={t('tr17.planLibrary')} title={t(`tpl.t.${tpl.id}.name`)} intro={t(`tpl.t.${tpl.id}.sum`)} />
      <PhotoHero short motiv={motivFuer({ sport: discipline?.id ?? null, ansicht: 'held' })} chip={t('tpl.weeksTotal', { n: tpl.weeks })} title={[...new Set(tpl.slots.map((x) => x.intent))].slice(0, 2).map((i) => t(`plan.intent.${i}`)).join(' · ')} titleAs="p" sub={`${t(`tpl.family.${tpl.family}`)} · ${t(`plan.phase.${tpl.phase}`)}`}>
        <span className="mt-2 block"><ReviewMark state="unreviewed" onImage /></span>
      </PhotoHero>
      <DraftNote className="mt-3" />
      <h2 className="section-title mt-5 mb-[11px]">{t('tr17.focus')}</h2>
      <ul className="panel divide-y divide-line px-[15px] py-[3px]">{tpl.slots.map((s) => <SlotRow key={s.key} tpl={tpl} slot={s} />)}</ul>
      <p className="mt-2 text-[12px] text-ink-muted">{t('tpl.structureNote')}</p>
      <BuiltInMethodNotes ids={weekPlanMethods(tpl.slots.map((s) => s.intent), tpl)} testId="tpl-method" className="mt-3" />
      <Button asChild variant="primary" size="lg" className="mt-4 w-full">
        <Link to={`/plan/vorlagen/${tpl.id}/anpassen`} data-testid="tpl-fit-link">{t('tpl.fit.cta')}<SlidersHorizontal size={18} aria-hidden /></Link>
      </Button>
    </div>
  )
}

export function PlanTemplateFitScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, saveTrainingBlock, trainingBlocks } = useAppData()
  const tpl = templateById(id)
  const profile = data.profile
  const mode = planMode(import.meta.env?.VITE_TRAINING_PLAN)
  const [available, setAvailable] = useState<number[]>([1, 2, 3, 4, 6])
  const [hard, setHard] = useState<number[]>([])
  const [equipment, setEquipment] = useState<Equipment[]>([...EQUIPMENT])
  const [startDay, setStartDay] = useState(today())
  const [eventDay, setEventDay] = useState(profile.competition?.on ?? '')

  const fit = useMemo(
    () =>
      tpl
        ? fitTemplate({
            template: tpl,
            disciplineId: profile.disciplineId,
            trainingAgeYears: profile.trainingAgeYears,
            ageYears: ageAt(profile.birthDate, today()),
            availableDays: available,
            fixedSessions: hard.map((day) => ({ day, kind: 'hard_rounds' as const })),
            equipment,
            hrMaxPlausible: profile.maxHr != null,
            mode,
            // Dosis und Auswahl aus ungeprüften Regeln sind Empfehlungen: nur mit deren Schalter.
            useRules: adviceMode() !== 'off',
            startDay,
            eventDay: eventDay || null,
            today: today(),
          })
        : null,
    [tpl, profile.disciplineId, profile.trainingAgeYears, profile.birthDate, profile.maxHr, available, hard, equipment, startDay, eventDay, mode],
  )

  if (mode === 'off') return <Off />
  if (!tpl || !fit) return <EmptyState title={t('tpl.libraryTitle')} body={t('tpl.unknown')} />

  const adopt = () => {
    const now = new Date().toISOString()
    saveTrainingBlock({
      ...BLOCK_V41_DEFAULTS,
      adjustments: [],
      id: newId(),
      family: tpl.family,
      name: '',
      disciplineId: profile.disciplineId,
      phase: tpl.phase,
      startDay: fit.startDay,
      weeks: tpl.weeks,
      retestMetrics: fit.retestMetrics,
      templateId: tpl.id,
      assignmentId: null,
      eventDay: eventDay || null,
      sessions: fit.sessions,
      completions: [],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    })
    navigate('/plan/block')
  }

  return (
    <div data-testid="plan-fit">
      <ScreenHeader eyebrow={t(`tpl.t.${tpl.id}.name`)} title={t('tr17.weekAdjust')} intro={t('tpl.fit.intro')} />
      <Panel className={cn('mb-3 px-4 py-4', dayBoxes)}>
        <DayChips label={t('tr17.extraSessions')} value={available} onChange={setAvailable} testId="fit-available" />
      </Panel>
      <Panel className={cn('mb-3 px-4 py-4', dayBoxes)}>
        <DayChips label={t('tr17.hardRounds')} value={hard} onChange={setHard} testId="fit-hard" />
        <p className="k-small mt-2">{t('tr17.hardSub')}</p>
      </Panel>
      <h2 className="section-title mt-5 mb-[11px]">{t('tr17.beforeAdopt')}</h2>
      <DraftNote className="mb-3" />
      <Panel className="mb-4">
        <div className="space-y-4 px-4 py-4">
          <div role="group" aria-label={t('tpl.fit.equipment')} data-testid="fit-equipment">
            <span className="label-tag">{t('tpl.fit.equipment')}</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {EQUIPMENT.map((e) => {
                const on = equipment.includes(e)
                return (
                  <button key={e} type="button" aria-pressed={on} data-testid={`fit-equipment-${e}`} onClick={() => setEquipment(on ? equipment.filter((x) => x !== e) : [...equipment, e])} className={cn('min-h-11 rounded-pill border px-3 text-[13px]', on ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line bg-surface-raised')}>
                    {t(`tpl.equipment.${e}`)}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-[13px]">
              <span className="label-tag">{t('tpl.fit.start')}</span>
              <input type="date" value={startDay} onChange={(e) => setStartDay(e.target.value)} data-testid="fit-start" className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]" />
            </label>
            <label className="block text-[13px]">
              <span className="label-tag">{t('tpl.fit.event')}</span>
              <input type="date" value={eventDay} onChange={(e) => setEventDay(e.target.value)} data-testid="fit-event" className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]" />
            </label>
          </div>
          {fit.tooShort && <p className="text-[13px] text-accent-text" data-testid="fit-tooshort">{t('tpl.fit.tooShort', { weeks: tpl.weeks })}</p>}
          <p className="text-[12px] text-ink-secondary" data-testid="fit-startinfo">{t('tpl.fit.startsOn', { day: formatDate(fit.startDay, locale) })}</p>
        </div>
      </Panel>

      <Panel className="mb-4" data-testid="fit-sessions">
        <PanelHeader title={t('plan.sessions.title')} />
        {fit.sessions.length === 0 ? (
          <p className="px-4 pb-4 text-[14px]">{t('plan.sessions.none')}</p>
        ) : (
          <ul>
            {fit.sessions.map((s) => (
              <li key={s.id} className="border-t border-line px-4 py-3 first:border-t-0" data-testid={`fit-session-${s.id}`}>
                <p className="font-display text-[15px] font-semibold">
                  {t(`plan.day.${s.day}`)} · {t(`plan.intent.${s.primaryIntent}`)}
                  <span className="ml-2 text-[12px] font-normal text-ink-muted"><WeeksText from={s.weekFrom} to={s.weekTo} weeks={tpl.weeks} /></span>
                </p>
                <p className="text-[12px] text-ink-secondary">{s.ruleId ? t(`plan.rules.${s.ruleId}.title`) : t('tpl.openDose')}</p>
                <SupervisionNote ruleId={s.ruleId ?? tpl.slots.find((x) => s.id.startsWith(`${x.key}-d`))?.ruleId} />
                {s.blocks.map((b, i) => <p key={i} className="mt-1 text-[14px]">{blockText(b, t)}</p>)}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {fit.skipped.length > 0 && (
        <Panel className="mb-4" data-testid="fit-skipped">
          <PanelHeader title={t('plan.skipped.title')} />
          <ul className="px-4 pb-4 text-[14px]">
            {fit.skipped.map((s) => (
              <li key={s.slotKey} className="border-t border-line py-2 first:border-t-0">
                <span className="font-medium">{t(`plan.intent.${s.intent}`)}</span>: {t(`tpl.skip.${s.reason}`)}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <button type="button" data-testid="fit-adopt" disabled={fit.sessions.length === 0} onClick={adopt} className="k-action min-h-11 px-5 text-[13px] font-semibold disabled:opacity-45">
        {t('plan.adopt.button')}
      </button>
      <p className="mt-2 text-[12px] text-ink-secondary">{t('plan.adopt.hint')}</p>
      {trainingBlocks.some((b) => b.status === 'active') && <p className="mt-1 text-[12px] text-ink-secondary" data-testid="plan-adopt-pauses">{t('plan.adopt.pauses')}</p>}
    </div>
  )
}
