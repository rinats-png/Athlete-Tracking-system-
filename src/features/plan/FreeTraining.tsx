import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ChevronRight, Dumbbell, Flame, ListPlus, Minus, Plus, X } from 'lucide-react'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { Thumb } from '@/components/ui/PhotoCard'
import { Umbruch } from '@/components/ui/Umbruch'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useAppData } from '@/lib/store/AppDataProvider'
import { readActiveWorkout } from '@/lib/activeWorkout'
import { personAbsent } from '@/domain/activeWorkout'
import { planMode, statusVisible } from '@/domain/planMode'
import { METHOD_NOTES, WARMUP_FLOW } from '@/data/mobility'
import { BuiltInMethodNotes } from '@/features/shared/BuiltInMethodNotes'
import { libraryPlanUsable, librarySession } from '@/domain/library'
import { diaryKindOfSession } from '@/domain/activeWorkout'
import { canStartCustom, customSession, MAX_FREE_EXERCISES, removePick, wholeRepsInput, type FreePick } from '@/domain/freeSession'
import type { SetLogEntry } from '@/domain/setLog'
import type { StoredPlannedSession } from '@/lib/store/localStore'
import { exerciseThumbImage, goalImage } from '@/data/visuals'
import { useLibrary, usePlanWeeks } from '@/features/library/useLibrary'
import { nameZusatz, SetLogger, type SetLoggerState, type Swap } from '@/features/plan/SetLogger'
import { PairMethodNotes } from '@/features/plan/PairMethodNotes'
import { useWorkoutSession } from '@/features/workout/useWorkoutSession'
import { WorkoutConflict } from '@/features/workout/WorkoutConflict'
import type { SummaryState } from '@/features/workout/WorkoutSummaryScreen'
import { measuredMinutes, validMinutes } from '@/domain/activeWorkout'
import { formatClock } from '@/domain/workoutClock'
import { summarizeSession } from '@/domain/workoutSummary'
import { catalogKeyOf } from '@/domain/catalogKey'
import { blockText, sessionName, sessionSource } from '@/features/plan/planText'
import { focusUnreadable, UNREAD_SET } from '@/lib/focusUnreadable'
import { cn } from '@/lib/utils'
import { REST_CHOICES, startWithCard } from '@/lib/workoutPrefs'
import { localDay } from '@/domain/diary'
import { isMinor } from '@/domain/minor'
import { MAX_SETS_PER_EXERCISE } from '@/domain/setLog'
import { useLockBlocks } from '@/features/plan/useLockBlocks'
import { SafetyNote, SafetyTags } from '@/features/library/SafetyNote'
import { IconTile, Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { useLocale } from '@/features/shared/useLocale'
import { exerciseByKey } from '@/data/exercises'
import { pick } from '@/i18n/pick'
import { Button } from '@/components/ui/Button'
import { SearchField, TextFieldCard } from '@/components/ui/FieldCard'
import { InfoCard } from '@/features/shared/InfoCard'
import { DraftNote, PlanWays } from '@/features/plan/design17'

/**
 * Freies Training: Einheiten ohne Termin im Plan (`domain/freeSession.ts`).
 *
 *   Katalog   eine Einheit aus einem fertigen Plan, ohne den Plan zu übernehmen
 *   Baukasten eine eigene Einheit aus der Übungsdatenbank
 *   Player    führt die Einheit mit Satz-Log; Speichern legt ein Training
 *             und eine Einheit im Tagebuch an — kein Termin wird abgehakt.
 *
 * Die Einheit reist im Zustand der Navigation zum Player und wird als
 * laufende Einheit gesichert (übersteht Neuladen und den Weg über die Leiste
 * «Training läuft»). Fehlt beides, sagt der Player das und führt zurück.
 *
 * Zusammenstellen und Durchführen gehen auch bei ausgeschaltetem Planschalter
 * (ohne Regelvorschläge), sonst führten «Kraft frei» und die Kamera ins Leere.
 * Nur der Katalog aus Plänen bleibt dann zu (Regel 11).
 *
 * Gespeichert wird in jeder Stufe, auch ohne Plus (Entscheidung 13.10.2026):
 * Tagebuch und Trainingslog bekommen die Einheit; nur die Auswertung im
 * Trainingslog bleibt eine Frage der Stufe. Danach die Zusammenfassung.
 */
const field = 'mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]'
const freeId = () => `free-${Date.now().toString(36)}`
const WARMUP_NOTE = METHOD_NOTES.find((n) => n.id === 'warmup')!
const off = () => planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off'

export function FreeCatalogScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { exercises, index } = useLibrary()
  const [planId, setPlanId] = useState<string | null>(null)
  const [week, setWeek] = useState(1)
  const [query, setQuery] = useState('')
  const weeks = usePlanWeeks(planId ?? undefined)
  // Regel 11: nur Pläne, die im aktuellen Modus nutzbar sind — dieselbe
  // Sperre wie in der Bibliothek, sonst liesse sich hier eine Einheit aus
  // einem ungeprüften Plan starten.
  const plans = useMemo(() => (index ? index.plans.filter((p) => libraryPlanUsable(p, index.methodRules, planMode(import.meta.env?.VITE_TRAINING_PLAN))) : []), [index])
  const plan = plans.find((p) => p.plan_id === planId) ?? null

  if (off()) return <EmptyState title={t('plan.title')} body={t('plan.off')} />
  if (!index || !exercises) return <p className="text-[14px] text-ink-secondary" data-testid="lib-loading">{t('lib.loading')}</p>

  const start = (i: number) => {
    if (!plan || !weeks) return
    const session = librarySession(plan, weeks, week, i, index, exercises, freeId())
    if (session) navigate('/plan/frei', { state: { session } })
  }
  const sessions = weeks?.find((w) => w.week === week)?.sessions ?? []

  return (
    <div data-testid="free-catalog">
      <ScreenHeader eyebrow={t('tr17.freeTitle')} title={t('tr17.pickUnit')} intro={plans.length > 0 ? t('free.catalogIntro') : undefined} />
      {plans.length > 0 && !plan && <SearchField className="mb-3" label={t('tr17.catalogSearch')} value={query} onChange={(e) => setQuery(e.target.value)} data-testid="free-catalog-search" />}
      {plans.length > 0 && <DraftNote className="mb-3" testId="lib-unreviewed" />}
      {plans.length === 0 ? (
        <div data-testid="free-catalog-none">
          <p className="text-[14px] text-ink-secondary">{t('free.catalogNone')}</p>
          <Link to="/plan/frei/neu" className="inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">{t('start.build')}</Link>
        </div>
      ) : !plan ? (
        <>
        <h2 className="section-title mb-[11px]">{t('tr17.fromCatalog')}</h2>
        <ul className="panel divide-y divide-line px-[15px] py-[3px]">
          {plans.filter((p) => p.title.toLowerCase().includes(query.trim().toLowerCase())).map((p) => (
            <li key={p.plan_id}>
              <button type="button" onClick={() => { setPlanId(p.plan_id); setWeek(1) }} data-testid={`free-plan-${p.plan_id}`} className="flex min-h-16 w-full items-center gap-3 py-3 text-left">
                <Thumb src={goalImage(p.goal)} />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[16px] leading-tight font-semibold">{p.title}</span>
                  <span className="mt-0.5 block text-[12px] text-ink-secondary">{t('prog.metaShort', { weeks: p.weeks, days: p.sessions_per_week })}</span>
                </span>
                <ChevronRight size={18} aria-hidden className="text-ink-muted" />
              </button>
            </li>
          ))}
        </ul>
        </>
      ) : (
        <Panel data-testid="free-sessions">
          <PanelHeader title={plan.title} subtitle={t('free.pickSession')} />
          <div className="px-4 pb-4">
            <label className="block text-[13px]">
              <span className="label-tag">{t('free.week')}</span>
              <select value={week} onChange={(e) => setWeek(Number(e.target.value))} data-testid="free-week" className={cn(field, 'w-32')}>
                {Array.from({ length: plan.weeks }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
              </select>
            </label>
            {weeks === undefined && <p className="mt-3 text-[14px] text-ink-secondary">{t('lib.loading')}</p>}
            <ul className="mt-2 divide-y divide-line">
              {sessions.map((s, i) => (
                <li key={`${week}-${i}`} className="flex min-h-16 items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] leading-snug hyphens-auto [overflow-wrap:anywhere]">{s.name}</span>
                    <span className="block text-[12px] text-ink-secondary">{t('free.items', { n: s.items.length })}</span>
                  </span>
                  <button type="button" onClick={() => start(i)} data-testid={`free-session-${i}`} className="k-action min-h-11 px-4 text-[13px] font-semibold">{t('player.start')}</button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setPlanId(null)} data-testid="free-other-plan" className="mt-2 inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">{t('free.otherPlan')}</button>
          </div>
        </Panel>
      )}
    </div>
  )
}

/** Eigene Übung: Eingabe erst beim Verlassen oder Start lesen, nicht je Taste (sonst wird «8-10» zu 810). */
const ownReps = (p: FreePick): FreePick => (p.exerciseId ? p : { ...p, reps: wholeRepsInput(p.reps ?? '') || null })

export function FreeBuildScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { exercises } = useLibrary()
  // Vorbelegt, damit «Kraft frei» ohne Tippen startet: Übung wählen, los.
  const [title, setTitle] = useState(() => t('free.defaultTitle'))
  const [query, setQuery] = useState('')
  const [picks, setPicks] = useState<FreePick[]>([])
  // Aus der Übungsansicht («Zur Einheit hinzufügen», 038): die Übung einmal vormerken.
  const add = (useLocation().state as { add?: string } | null)?.add
  const added = useRef(false)
  const search = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const e = add && !added.current ? exercises?.find((x) => x.id === add) : null
    if (!e) return
    added.current = true
    setPicks((all) => [...all, { exerciseId: e.id, name: e.name, sets: 3, reps: null }])
  }, [add, exercises])

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!exercises || q.length < 2) return []
    return exercises.filter((e) => e.name.toLowerCase().includes(q) && !picks.some((p) => p.exerciseId === e.id)).slice(0, 8)
  }, [exercises, query, picks])

  // Bewegtes Aufwärmen steht vorn; schon Gewähltes kommt nicht doppelt.
  const warmup = useMemo((): FreePick[] => {
    if (!exercises || !statusVisible(WARMUP_FLOW.status, planMode(import.meta.env?.VITE_TRAINING_PLAN))) return []
    return WARMUP_FLOW.steps.filter((s) => !picks.some((p) => p.exerciseId === s.exerciseId)).flatMap((s) => {
      const e = exercises.find((x) => x.id === s.exerciseId)
      return e ? [{ exerciseId: e.id, name: e.name, sets: 1, reps: s.reps, restS: 0, warmup: true }] : []
    })
  }, [exercises, picks])

  const update = (i: number, patch: Partial<FreePick>) => setPicks(picks.map((p, j) => (j === i ? { ...p, ...patch } : p)))
  const start = () => {
    if (!canStartCustom(title, picks)) return
    navigate('/plan/frei', { state: { session: customSession(freeId(), title, picks.map(ownReps)), warmParts: picks.flatMap((p, i) => (p.warmup ? [i] : [])) } })
  }

  return (
    <div data-testid="free-build">
      <ScreenHeader eyebrow={t('tr17.startTraining')} title={t('tr17.ownUnit')} intro={t('free.buildIntro')} />
      <div className="mb-4 space-y-3">
          <TextFieldCard label={t('tr17.unitName')} value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} data-testid="free-name" />
          <SearchField ref={search} label={t('tr17.exSearch')} value={query} onChange={(e) => setQuery(e.target.value)} disabled={picks.length >= MAX_FREE_EXERCISES} data-testid="free-search" />
          {query.trim().length >= 2 && picks.length < MAX_FREE_EXERCISES && !picks.some((p) => p.name.toLowerCase() === query.trim().toLowerCase()) && (
            <button type="button" onClick={() => { setPicks([...picks, { exerciseId: '', name: query.trim().slice(0, 60), sets: 3, reps: null }]); setQuery('') }} data-testid="free-add-own" className="inline-flex min-h-11 items-center gap-2 text-[13px] text-accent-text underline underline-offset-2">
              <Plus size={14} aria-hidden />{t('free.addOwn', { name: query.trim().slice(0, 60) })}
            </button>
          )}
          {warmup.length > 0 && picks.length + warmup.length <= MAX_FREE_EXERCISES && (
            <div data-testid="free-warmup">
              <RowGroup>
                <Row onClick={() => setPicks([...warmup, ...picks])} testId="free-warmup-add" lead={<IconTile><Flame aria-hidden /></IconTile>} title={t('tr17.warmup')} sub={t('tr17.beforeFirst')} value={t('tr17.off')} />
              </RowGroup>
              <p className="mt-2 text-[12px] text-ink-secondary">
                {t('free.warmupAbout')} {t('lib.methodNote.warmup')}{' '}
                {WARMUP_NOTE.sources.map((x) => <a key={x.url} href={x.url} target="_blank" rel="noopener noreferrer" className="text-accent-text underline underline-offset-2">{t('setlog.format.source', { name: x.label })}</a>)}
              </p>
              <BuiltInMethodNotes ids={['warmup']} testId="free-method" />
            </div>
          )}
          {!exercises && <p className="text-[13px] text-ink-secondary">{t('lib.loading')}</p>}
          {hits.length > 0 && (
            <ul className="divide-y divide-line rounded-md border border-line" data-testid="free-hits">
              {hits.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => { setPicks([...picks, { exerciseId: e.id, name: e.name, sets: 3, reps: null }]); setQuery('') }} data-testid={`free-add-${e.id}`} className="flex min-h-12 w-full items-center gap-3 px-3 py-1.5 text-left text-[14px]">
                    <Thumb src={exerciseThumbImage(e.id)} className="size-9" />
                    <span className="min-w-0 flex-1">
                      <span className="block [overflow-wrap:anywhere]">{e.name}</span>
                      <SafetyTags id={e.id} />
                    </span>
                    <Plus size={16} aria-hidden className="text-accent-text" />
                  </button>
                </li>
              ))}
            </ul>
          )}
      </div>

      <Panel className="mb-4" data-testid="free-picks">
        <PanelHeader title={t('tr17.exercises')} subtitle={`${picks.length} / ${MAX_FREE_EXERCISES}`} />
        <div className="px-4 pb-4">
          <SafetyNote ids={picks.map((p) => p.exerciseId)} className="mb-2" />
          {picks.length === 0 && (
            <div className="pb-1">
              <p className="k-h3 flex items-center gap-2"><ListPlus size={18} aria-hidden className="text-accent-text" />{t('tr17.noExercise')}</p>
              <p className="k-small mt-1">{t('tr17.noExerciseBody')}</p>
              <Button type="button" variant="secondary" size="lg" className="mt-3 w-full" onClick={() => search.current?.focus()} data-testid="free-pick">{t('tr17.pickExercise')}<Plus size={18} aria-hidden /></Button>
            </div>
          )}
          <ul className="divide-y divide-line">
            {picks.map((p, i) => (
              <li key={p.exerciseId || `own-${p.name}`} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-0 flex-1 basis-40 text-[14px]">{p.name} <SafetyTags id={p.exerciseId} /></span>
                <span className="flex items-center gap-1" role="group" aria-label={t('free.sets')}>
                  <button type="button" aria-label={t('free.fewer')} onClick={() => update(i, { sets: Math.max(1, p.sets - 1) })} className="inline-flex size-11 items-center justify-center rounded-pill border border-line"><Minus size={14} aria-hidden /></button>
                  <span className="readout w-14 text-center text-[13px]" data-testid={`free-sets-${i}`}>{t('free.setsN', { n: p.sets })}</span>
                  <button type="button" aria-label={t('free.more')} onClick={() => update(i, { sets: Math.min(MAX_SETS_PER_EXERCISE, p.sets + 1) })} disabled={p.sets >= MAX_SETS_PER_EXERCISE} className="inline-flex size-11 items-center justify-center rounded-pill border border-line disabled:opacity-45"><Plus size={14} aria-hidden /></button>
                </span>
                {p.sets >= MAX_SETS_PER_EXERCISE && <span className="basis-full text-right text-[12px] text-ink-secondary" data-testid={`free-sets-max-${i}`}>{t('setlog.max.exercise', { max: MAX_SETS_PER_EXERCISE })}</span>}
                <input value={p.reps ?? ''} maxLength={20} inputMode={p.exerciseId ? undefined : 'numeric'} placeholder={t('free.reps')} aria-label={t('free.reps')} onChange={(e) => update(i, { reps: e.target.value || null })} onBlur={() => setPicks((all) => all.map((x, j) => (j === i ? ownReps(x) : x)))} data-testid={`free-reps-${i}`} className="min-h-11 w-24 rounded-md border border-line bg-surface px-3 text-[16px]" />
                {p.exerciseId && (
                  <select value={p.restS ?? ''} aria-label={t('free.rest')} onChange={(e) => update(i, { restS: e.target.value === '' ? null : Number(e.target.value) })} data-testid={`free-rest-${i}`} className="min-h-11 rounded-md border border-line bg-surface px-2 text-[16px]">
                    <option value="">{t('free.restDefault')}</option>
                    {REST_CHOICES.map((s) => <option key={s} value={s}>{s === 0 ? t('profile.training.restOff') : t('free.restN', { s })}</option>)}
                  </select>
                )}
                <button type="button" aria-label={t('free.remove')} onClick={() => setPicks(removePick(picks, i))} className="inline-flex size-11 items-center justify-center text-ink-muted"><X size={16} aria-hidden /></button>
                {i > 0 && (
                  <label className="flex min-h-11 basis-full items-center gap-3 text-[13px]">
                    <input type="checkbox" checked={p.pair ?? false} onChange={(e) => update(i, { pair: e.target.checked })} data-testid={`free-pair-${i}`} className="size-5" />
                    {t('free.pair')}
                  </label>
                )}
              </li>
            ))}
          </ul>
          {picks.some((p, i) => i > 0 && p.pair) && <PairMethodNotes testId="free-pair-notes" className="mt-2 border-t border-line pt-3" />}
        </div>
      </Panel>

      <Button type="button" variant="primary" size="lg" className="w-full" onClick={start} disabled={!canStartCustom(title, picks)} data-testid="free-build-start">
        {t('free.start')}<ArrowRight size={18} aria-hidden />
      </Button>
    </div>
  )
}

/** Ohne gewählte Einheit: eine Karte mit einer Taste, darunter die letzten eingetragenen Einheiten (nur lesen). */
function FreeEmpty() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { workouts } = useAppData()
  const recent = [...workouts].sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt)).slice(0, 3)
  return (
    <div data-testid="free-empty" className="pt-2 lg:max-w-[720px]">
      <ScreenHeader eyebrow={t('tr17.train')} title={t('tr17.freeTitle')} />
      <InfoCard title={t('tr17.noUnitYet')} icon={<Dumbbell aria-hidden />}>{t('tr17.noUnitYetBody')}</InfoCard>
      <PlanWays className="mt-3" />
      <Button asChild variant="primary" size="lg" className="mt-3 w-full">
        <Link to="/plan/start">{t('tr17.chooseTraining')}<ArrowRight size={18} aria-hidden /></Link>
      </Button>
      {recent.length > 0 && (
        <RowGroup flat className="mt-6" testId="free-recent" title={t('free.recent')} action={<Link to="/training" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-accent-text">{t('free.allLog')}</Link>}>
          {recent.map((w) => (
            <Row
              key={w.id}
              lead={<span className="grid w-[57px] shrink-0 place-items-center [--cutout-glow:radial-gradient(closest-side,light-dark(transparent,rgb(255_255_255/0.34)),light-dark(transparent,rgb(255_255_255/0.14))_72%,transparent)] min-[360px]:w-[66px]"><RowThumb image={w.exercises.map((x) => exerciseThumbImage(x.exerciseKey)).find(Boolean)} /></span>}
              title={w.title || w.exercises.slice(0, 2).map((e) => pick(exerciseByKey(e.exerciseKey)?.name, locale) ?? e.customName).filter(Boolean).join(' · ') || t('training.untitled')}
              sub={`${new Date(`${w.day}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' })} · ${t('free.count', { n: w.exercises.length })}`}
            />
          ))}
        </RowGroup>
      )}
    </div>
  )
}

/** Je Athlet neu aufgebaut: abgehakte Sätze im Bildschirm gehen nie zum nächsten mit. */
export function FreePlayerScreen() {
  const { activeAthleteId } = useAppData()
  return <FreePlayer key={activeAthleteId} />
}

function FreePlayer() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { data, logFreeSession, workouts, activeAthleteId, athletes } = useAppData()
  // Für die Sperren: samt noch nicht gespeicherter Beschwerden.
  const lockBlocks = useLockBlocks()
  const navState = location.state as { session?: StoredPlannedSession; camera?: boolean; warmParts?: number[] } | null
  const fromNav = navState?.session ?? null
  const [resumed] = useState(() => {
    const raw = readActiveWorkout()
    const d = raw?.kind === 'free' && (raw.athleteId == null || raw.athleteId === activeAthleteId || raw.undecided) && !personAbsent(raw, athletes) ? (raw.data as { session?: StoredPlannedSession; logger?: SetLoggerState; warmParts?: number[] } | null) : null
    return d?.session && Array.isArray(d.session.blocks) && (!fromNav || fromNav.id === d.session.id) ? d : null
  })
  const session = fromNav ?? resumed?.session ?? null
  // Auch im Zwischenstand: die Leiste «Training läuft» führt ohne Navigationszustand zurück.
  const warmParts = navState?.warmParts ?? resumed?.warmParts
  const { exercises } = useLibrary(session != null)
  const [log, setLog] = useState<{ sets: SetLogEntry[]; swaps: Swap[] }>({ sets: [], swaps: [] })
  const [minutes, setMinutes] = useState<number | null>(null)
  const [rpe, setRpe] = useState<number | null>(null)
  const [card] = useState(startWithCard)
  const run = useWorkoutSession({ kind: 'free', title: session ? sessionName(session, t) : '', path: session ? '/plan/frei' : null, unit: session?.id, data: session ? { session, warmParts } : undefined })

  if (!session) return <FreeEmpty />

  // Eingetragen geht vor gemessen. Ohne beides wird keine Dauer erfunden.
  const durationMin = minutes ?? (run.workout ? measuredMinutes(run.workout, run.now) : null)
  const minutesProblem = durationMin == null ? 'player.minutesMissing' : validMinutes(durationMin) ? null : 'player.minutesInvalid'
  // Ein zweiter Tipp, während die Abschlussansicht noch lädt, bucht sonst doppelt.
  const saved = useRef(false)
  const save = () => {
    // Unlesbares in einem abgehakten Satz («90kg») hält das Speichern auf: der Satz fehlte sonst.
    if (saved.current || focusUnreadable(UNREAD_SET)) return
    if (rpe == null || durationMin == null || minutesProblem) return
    const today = localDay()
    const summary = summarizeSession(log.sets, workouts, catalogKeyOf)
    // Nicht angenommen: die Einheit bleibt stehen, der Hinweis sagt, wo sie liegt.
    if (!logFreeSession({ day: today, title: sessionName(session, t), durationMin, rpe, kind: diaryKindOfSession(session), sets: log.sets })) return
    saved.current = true
    run.clear()
    const state: SummaryState = { title: sessionName(session, t), kind: 'strength', durationMin, rpe, hr: null, summary, distanceM: null, rounds: null, back: '/plan' }
    navigate('/plan/fertig', { state, replace: true })
  }

  /** Blöcke ohne Satz-Log (Ausdauer und Ähnliches), in der Reihenfolge der Einheit. */
  const ausdauer = session.blocks.filter((b) => b.type !== 'library_exercise' && b.type !== 'strength' && b.type !== 'exercise')

  return (
    <div data-testid="free-player" className="pt-2 pb-8">
      {run.conflict && <WorkoutConflict other={run.conflict} onReplace={() => run.replace({ session, warmParts })} onSaved={() => run.replace({ session, warmParts })} />}
      <div className="mb-6">
          <SetLogger
            elapsedS={run.workout ? run.elapsedS : null}
            kopf={(uebung) => {
              const name = sessionName(session, t)
              // Gemischt oder nur Ausdauer: die Einheit ist der Titel; sonst die Übung im Fokus.
              const titel = ausdauer.length > 0 ? name : (uebung ?? name)
              // Klammerzusatz der Übung («Back Squat») steht in der Bildkarte.
              const zusatz = ausdauer.length === 0 && uebung === titel ? nameZusatz(titel) : null
              const grund = zusatz ? titel.slice(0, titel.lastIndexOf('(')).trim() : titel
              return (
                <>
                  <header className="relative mb-4 [@media(max-height:700px)]:mb-2">
                    <div className="min-w-0 pr-11">
                      <p className="eyebrow">
                        {titel === name || name === t('free.defaultTitle') ? t('free.eyebrow') : name}
                        {run.workout && <span className="tabular-nums" data-testid="player-elapsed">{` / ${formatClock(run.elapsedS)}`}</span>}
                      </p>
                      <h1 className="k-h1 mt-1 [@media(max-height:500px)]:text-[24px] hyphens-auto [overflow-wrap:anywhere]">
                        <Umbruch text={grund} />
                        {zusatz && <span className="sr-only">{` (${zusatz})`}</span>}
                      </h1>
                    </div>
                    <Link to="/plan/start" aria-label={t('look.player.close')} className="absolute -top-2 -right-2 inline-flex size-[48px] items-center justify-center rounded-pill text-ink-muted hover:text-ink">
                      <X size={20} aria-hidden />
                    </Link>
                  </header>
                  {ausdauer.map((b, i) => <p key={i} className="mb-2 text-[14px]">{blockText(b, t, exercises)}</p>)}
                </>
              )
            }}
            session={session}
            exercises={exercises}
            planSubs={{}}
            minor={isMinor(data.profile.birthDate, localDay())}
            blocks={lockBlocks}
            canKeep={false}
            warmParts={warmParts}
            onFinish={() => document.querySelector('[data-testid="free-finish"]')?.scrollIntoView({ block: 'start' })}
            workouts={workouts}
            initial={resumed?.logger ?? null}
            autoCamera={navState?.camera === true && !resumed}
            // Training starten (A4): gleich im Vollbild, ausser mit «mit Karte starten» oder Kamera.
            startStage={!card && navState?.camera !== true}
            onChange={(next) => {
              setLog(next)
              // Sätze mit im Zwischenstand: gesichert, falls die Einheit vergessen wird (A8).
              if (run.workout) run.setData({ session, warmParts, logger: next.logger, sets: next.sets })
            }}
          />
      </div>
      {/* Zweitrangig: die Haupttaste dieses Bildschirms gehört dem Satz. */}
      <section data-testid="free-finish" className="scroll-mt-[74px] border-t border-line pt-4 lg:max-w-[560px]">
        <h2 className="section-title">{t('player.finish')}</h2>
        <p className="mt-1 text-[13px] text-ink-secondary">{sessionName(session, t)} · {sessionSource(session, t)}. {t('free.noSlot')}</p>
        <div className="mt-3 space-y-3">
          <label className="block text-[13px]">
            <span className="label-tag">{t('player.minutes')}</span>
            <CheckedNumberInput whole report={false} min={1} max={600} value={minutes} placeholder={run.workout ? String(measuredMinutes(run.workout, run.now)) : undefined} onValue={setMinutes} data-testid="free-minutes" aria-invalid={minutesProblem === 'player.minutesInvalid' || undefined} className="mt-1.5 min-h-11 w-28 rounded-md border border-line bg-surface px-3 text-[16px]" />
          </label>
          {minutesProblem && <p role="alert" className="text-[13px] text-warning" data-testid="free-minutes-problem">{t(minutesProblem)}</p>}
          <div role="radiogroup" aria-label={t('player.rpe')}>
            <span className="label-tag">{t('player.rpe')}</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rpe === n} data-testid={`free-rpe-${n}`} onClick={() => setRpe(n)} className={cn('min-h-11 min-w-11 rounded-pill border text-[14px]', rpe === n ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <button type="button" data-testid="free-save" disabled={rpe == null || minutesProblem != null} onClick={save} className="min-h-14 w-full rounded-pill bg-[var(--segment-track)] px-6 text-[15px] font-bold text-ink disabled:opacity-45">
            {t('free.save')}
          </button>
        </div>
      </section>
    </div>
  )
}
