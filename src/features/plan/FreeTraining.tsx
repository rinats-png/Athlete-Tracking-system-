import { useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/features/shared/useLocale'
import { ArrowDown, ArrowUp, ChevronRight, Copy, Download, GripVertical, Minus, Plus, Upload, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { Thumb } from '@/components/ui/PhotoCard'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { readActiveWorkout } from '@/lib/activeWorkout'
import { planMode } from '@/domain/planMode'
import { librarySession } from '@/domain/library'
import { customSession, MAX_FREE_EXERCISES, type FreePick } from '@/domain/freeSession'
import { CLOCK_LIMITS, CLOCK_PRESETS, isClockPreset, normalizeClock, oneClockRound, type ClockPreset } from '@/domain/workoutClock'
import { MAX_ROUTINE_BLOCKS, latestRoutineVersion, routineBlockSeconds, routineClockBlock, routineReady, routineSession, sameRoutineDraft, type RoutineBlockDraft, type RoutineDraft, type RoutineTemplate, type RoutineVersion } from '@/domain/freeRoutine'
import { MAX_ROUTINE_FILE_SIZE, exportRoutine, importRoutine, routineTemplateSchema } from '@/lib/store/routineTemplateSchema'
import { downloadFile } from '@/lib/export/csv'
import { RoutinePlayer } from './RoutinePlayer'
import { RoutineResultCard } from './RoutineResultCard'
import type { SetLogEntry } from '@/domain/setLog'
import type { StoredPlannedSession } from '@/lib/store/localStore'
import { goalImage } from '@/data/visuals'
import { useLibrary, usePlanWeeks } from '@/features/library/useLibrary'
import { UnreviewedBanner } from '@/features/library/bits'
import { RoutineExercisePicker } from '@/features/plan/RoutineExercisePicker'
import { SetLogger, type SetLoggerState, type Swap } from '@/features/plan/SetLogger'
import { useWorkoutSession } from '@/features/workout/useWorkoutSession'
import { WorkoutConflict } from '@/features/workout/WorkoutConflict'
import type { SummaryState } from '@/features/workout/WorkoutSummaryScreen'
import { measuredMinutes, workoutElapsedS } from '@/domain/activeWorkout'
import { formatClock } from '@/domain/workoutClock'
import { summarizeSession } from '@/domain/workoutSummary'
import { REGISTRY_TO_LEGACY } from '@/data/library/legacyExerciseMap'
import { blockText, diaryKindOf, routineBlockTitle, sessionName, sessionSource, workoutPresetKey } from '@/features/plan/planText'
import { cn } from '@/lib/utils'
import { startWithCard } from '@/lib/workoutPrefs'
import './terra-planning.css'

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
 * Gespeichert wird in jeder Stufe, auch ohne Plus (Entscheidung 13.10.2026):
 * Tagebuch und Trainingslog bekommen die Einheit; nur die Auswertung im
 * Trainingslog bleibt eine Frage der Stufe. Danach die Zusammenfassung.
 */
const field = 'mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]'
const freeId = () => `free-${newId()}`
const off = () => planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off'

export function FreeCatalogScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { exercises, index, exerciseError, indexError } = useLibrary()
  const [planId, setPlanId] = useState<string | null>(null)
  const [week, setWeek] = useState(1)
  const weeks = usePlanWeeks(planId ?? undefined)
  const plan = index?.plans.find((p) => p.plan_id === planId) ?? null

  if (off()) return <EmptyState title={t('plan.title')} body={t('plan.off')} />
  if (!index || !exercises) return <p role="status" className="text-sm text-ink-secondary" data-testid="lib-loading">{t(indexError || exerciseError ? 'terraPlanning.plansUnavailable' : 'lib.loading')}</p>

  const start = (i: number) => {
    if (!plan || !weeks) return
    const session = librarySession(plan, weeks, week, i, index, exercises, freeId())
    if (session) navigate('/plan/frei', { state: { session } })
  }
  const sessions = weeks?.find((w) => w.week === week)?.sessions ?? []

  return (
    <div className="planning-layout" data-testid="free-catalog">
      <ScreenHeader eyebrow={t('start.title')} title={t('free.catalogTitle')} intro={t('free.catalogIntro')} />
      <UnreviewedBanner />
      {!plan ? (
        <ul className="panel divide-y divide-line px-4">
          {index.plans.map((p) => (
            <li key={p.plan_id}>
              <button type="button" onClick={() => { setPlanId(p.plan_id); setWeek(1) }} data-testid={`free-plan-${p.plan_id}`} className="flex min-h-16 w-full items-center gap-3 py-3 text-left">
                <Thumb src={goalImage(p.goal)} />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[16px] leading-tight font-bold">{p.title}</span>
                  <span className="mt-0.5 block text-[12px] text-ink-secondary">{t('prog.metaShort', { weeks: p.weeks, days: p.sessions_per_week })}</span>
                </span>
                <ChevronRight size={18} aria-hidden className="text-ink-muted" />
              </button>
            </li>
          ))}
        </ul>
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
            {weeks === null && <p role="status" className="mt-3 text-sm text-ink-secondary">{t('terraPlanning.plansUnavailable')}</p>}
            <ul className="mt-2 divide-y divide-line">
              {sessions.map((s, i) => (
                <li key={`${week}-${i}`} className="flex min-h-16 items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px]">{s.name}</span>
                    <span className="block text-[12px] text-ink-secondary">{t('free.items', { n: s.items.length })}</span>
                  </span>
                  <button type="button" onClick={() => start(i)} data-testid={`free-session-${i}`} className="min-h-11 rounded-pill bg-accent px-4 text-[13px] font-semibold text-accent-ink">{t('player.start')}</button>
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

export function FreeBuildScreen() {
  const { activeAthleteId } = useAppData()
  return <FreeBuilder key={activeAthleteId} />
}

function FreeBuilder() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { exercises, exerciseError } = useLibrary()
  const { activeAthleteId, routines, routineVersions, routineHistory, saveRoutine, removeRoutine } = useAppData()
  const locale = useLocale()
  const nav = useLocation()
  const seed = (nav.state as { routineDraft?: RoutineDraft } | null)?.routineDraft
  const [title, setTitle] = useState(() => seed?.title ?? t('free.defaultTitle'))
  const [blocks, setBlocks] = useState<RoutineBlockDraft[]>(() => seed?.blocks.length ? seed.blocks : [{ kind: 'strength', name: '', picks: [] }])
  const [selection, setSelection] = useState(0)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [announce, setAnnounce] = useState('')
  const [removedBlock, setRemovedBlock] = useState<{ index: number; block: RoutineBlockDraft } | null>(null)
  const [removedTemplate, setRemovedTemplate] = useState<RoutineTemplate | null>(null)
  const [importedDraft, setImportedDraft] = useState<RoutineDraft | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const fileRequest = useRef(0)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [removed, setRemoved] = useState<{ exercise: FreePick; index: number } | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const block = blocks[selection]
  const picks = block?.kind === 'strength' ? block.picks : []
  const patchBlock = (updated: RoutineBlockDraft) => setBlocks((current) => current.map((item, index) => index === selection ? updated : item))
  const setPicks = (update: FreePick[] | ((entries: FreePick[]) => FreePick[])) => {
    if (block?.kind === 'strength') patchBlock({ ...block, picks: typeof update === 'function' ? update(block.picks) : update })
  }
  const choose = (index: number) => {
    setSelection(index)
    setPickerOpen(false)
    setRemoved(null)
  }
  const addBlock = (format: string) => {
    if (blocks.length >= MAX_ROUTINE_BLOCKS) return
    const next: RoutineBlockDraft = format === 'run' ? { kind: 'run', name: '', targetM: null, targetMin: null }
      : format === 'strength' || format === 'group' ? { kind: 'strength', name: '', picks: [], group: format === 'group' }
      : ['warmup', 'mobility', 'technique', 'cooldown'].includes(format) ? { ...routineClockBlock('countdown'), name: t(`atmosphereWorkout.${format}`) }
      : isClockPreset(format) ? routineClockBlock(format) : routineClockBlock('intervals')
    if (blocks.length === 1 && block?.kind === 'strength' && !block.picks.length && !block.name) {
      patchBlock(next)
    } else {
      setBlocks([...blocks, next])
      choose(blocks.length)
    }
  }
  const moveBlock = (index: number, to: number) => {
    const next = [...blocks]
    next.splice(to, 0, ...next.splice(index, 1))
    setBlocks(next)
    choose(to)
  }
  const duplicateBlock = (index: number) => {
    if (blocks.length >= MAX_ROUTINE_BLOCKS) return
    const next = [...blocks]
    next.splice(index + 1, 0, blocks[index])
    setBlocks(next)
    choose(index + 1)
  }
  const removeBlock = (index: number) => {
    setRemovedBlock({ index, block: blocks[index] })
    const next = blocks.filter((_, n) => n !== index)
    setBlocks(next)
    choose(Math.max(0, Math.min(next.length - 1, index)))
  }
  const undoBlock = () => {
    if (!removedBlock || blocks.length >= MAX_ROUTINE_BLOCKS) return
    const next = [...blocks]
    const index = Math.min(removedBlock.index, next.length)
    next.splice(index, 0, removedBlock.block)
    setBlocks(next)
    setRemovedBlock(null)
    choose(index)
  }
  const edit = (template: RoutineDraft, id: string | null = null) => {
    setTitle(template.title)
    setBlocks(template.blocks)
    setSavedId(id)
    choose(0)
    setAnnounce('')
    setRemovedBlock(null)
  }
  const readRoutineFile = async (file: File | undefined) => {
    if (fileInput.current) fileInput.current.value = ''
    if (!file) return
    const request = ++fileRequest.current
    setImportedDraft(null)
    setAnnounce('')
    const candidate = file.size <= MAX_ROUTINE_FILE_SIZE ? importRoutine(await file.text().catch(() => '')) : null
    if (request !== fileRequest.current) return
    if (candidate) setImportedDraft(candidate)
    else setAnnounce(t('atmosphereWorkout.routineImportError'))
  }
  const duplicateTemplate = (template: RoutineTemplate) => {
    const saved = saveRoutine({ ...template, id: freeId(), title: t('atmosphereWorkout.copyName', { name: template.title }).slice(0, 60) })
    setAnnounce(t(saved ? 'atmosphereWorkout.saved' : 'atmosphereWorkout.templateError'))
  }
  const deleteTemplate = (template: RoutineTemplate) => {
    if (!removeRoutine(template.id)) return setAnnounce(t('atmosphereWorkout.templateError'))
    setRemovedTemplate(template)
    if (template.id === savedId) setSavedId(null)
  }
  const undoTemplate = () => {
    if (!removedTemplate) return
    if (!saveRoutine(removedTemplate)) return setAnnounce(t('atmosphereWorkout.templateError'))
    setRemovedTemplate(null)
    setAnnounce(t('atmosphereWorkout.saved'))
  }
  const extraIntervalTasks = blocks.some((item) => item.kind === 'clock' && item.spec.kind === 'emom'
    && item.intervalTasks?.slice(normalizeClock(item.spec).rounds).some((task) => task.trim()))
  const draft = { title, blocks: blocks.map((item) => {
    if (item.kind === 'clock') {
      const spec = normalizeClock(item.spec)
      return { ...item, spec, intervalTasks: item.intervalTasks?.slice(0, spec.rounds).map((task) => task.trim()) }
    }
    if (item.kind === 'run') return {
      ...item,
      targetM: item.targetM == null ? null : Math.min(100_000, Math.max(100, Math.round(item.targetM))),
      targetMin: item.targetMin == null ? null : Math.min(600, Math.max(1, Math.round(item.targetMin))),
    }
    return item
  }) }
  const estimate = draft.blocks.map(routineBlockSeconds)
  const allTimed = estimate.length > 0 && estimate.every((seconds) => seconds != null)
  const estimatedS = estimate.reduce<number>((total, seconds) => total + (seconds ?? 0), 0)
  const valid = !extraIntervalTasks && routineReady(draft)
  const persist = () => {
    const candidate = routineTemplateSchema.safeParse({ ...draft, id: savedId ?? freeId(), title: title.trim() })
    if (!candidate.success || !valid) return
    if (!saveRoutine(candidate.data)) {
      setAnnounce(t('atmosphereWorkout.templateError'))
      return
    }
    setSavedId(candidate.data.id)
    setAnnounce(t('atmosphereWorkout.saved'))
  }
  if (off()) return <EmptyState title={t('plan.title')} body={t('plan.off')} />

  const update = (i: number, patch: Partial<FreePick>) => setPicks((entries) => entries.map((p, j) => j === i ? { ...p, ...patch } : p))
  const move = (id: string, to: number) => setPicks((entries) => {
    const from = entries.findIndex((entry) => entry.exerciseId === id)
    if (from < 0 || from === to || to < 0 || to >= entries.length) return entries
    const next = [...entries]
    next.splice(to, 0, ...next.splice(from, 1))
    return next
  })
  const undo = () => {
    if (!removed || picks.length >= MAX_FREE_EXERCISES || picks.some((entry) => entry.exerciseId === removed.exercise.exerciseId)) return
    const next = [...picks]
    next.splice(removed.index, 0, removed.exercise)
    setPicks(next)
    setRemoved(null)
  }
  const start = (input: RoutineDraft, version?: RoutineVersion) => {
    if (!routineReady(input)) return
    const [first, second] = input.blocks
    const id = freeId()
    const simpleStrength = !second && first?.kind === 'strength' && !first.name && !first.group && first.picks.every((pick) => pick.weightKg == null && pick.restS == null)
    const session = simpleStrength && !version ? customSession(id, input.title, first.picks) : routineSession(id, input, activeAthleteId, version)
    navigate('/plan/frei', { state: { session } })
  }
  const startDraft = () => {
    const normalized = routineTemplateSchema.safeParse({ ...draft, id: savedId ?? 'draft', title: title.trim() })
    if (!normalized.success) return
    const latest = savedId ? latestRoutineVersion(routineVersions, savedId) : undefined
    start(normalized.data, latest && sameRoutineDraft(latest, normalized.data) ? latest : undefined)
  }

  return (
    <div className="planning-layout" data-testid="free-build">
      <ScreenHeader eyebrow={t('start.title')} title={t('atmosphereWorkout.title')} intro={t('atmosphereWorkout.intro')} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Link to="/plan/importieren" className="inline-flex min-h-11 items-center rounded-pill border border-line px-4 text-sm text-accent-text">{t('workoutBoard.open')}</Link>
        <input ref={fileInput} hidden type="file" accept=".json,application/json" data-testid="routine-file-input" onChange={(event) => void readRoutineFile(event.target.files?.[0])} />
        <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}><Upload size={15} aria-hidden />{t('atmosphereWorkout.routineImport')}</Button>
      </div>
      {importedDraft && <div className="panel mb-4 flex flex-wrap items-center gap-2 px-4 py-2" data-testid="routine-file-review">
        <span role="status" className="min-w-0 flex-1 text-sm font-semibold">{importedDraft.title} · {t('atmosphereWorkout.blocks')} {importedDraft.blocks.length}</span>
        <Button type="button" onClick={() => { edit(importedDraft); setImportedDraft(null) }}>{t('atmosphereWorkout.routineLoadVersion')}</Button>
        <Button type="button" variant="ghost" onClick={() => setImportedDraft(null)}>{t('actions.cancel')}</Button>
      </div>}
      {routineHistory.length > 0 && <details className="panel mb-4 px-4 py-3" data-testid="routine-history">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between font-semibold">
          {t('atmosphereWorkout.history')} <span className="readout text-sm text-ink-secondary">{routineHistory.length}</span>
        </summary>
        <ol className="divide-y divide-line">
          {[...routineHistory].reverse().map((entry) => <li key={entry.id} className="py-2">
            <RoutineResultCard entry={entry} version={entry.template && routineVersions.find((version) =>
              version.routineId === entry.template?.routineId && version.id === entry.template?.routineVersionId)} />
          </li>)}
        </ol>
      </details>}
      {(routines.length > 0 || removedTemplate) && <Panel className="mb-4" data-testid="routine-templates">
        <PanelHeader title={t('atmosphereWorkout.templates')} />
        <ul className="divide-y divide-line px-4 pb-4">
          {routines.map((item) => {
            const versions = routineVersions.filter((version) => version.routineId === item.id).sort((a, b) => b.ordinal - a.ordinal)
            const latest = versions[0]
            return <li key={item.id} className="py-2" data-testid="routine-template">
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{item.title}</p>
                  {latest && <p className="text-xs text-ink-secondary">{t('atmosphereWorkout.routineVersion', { version: latest.ordinal })}</p>}
                </div>
                <Button type="button" onClick={() => start(item, latest && sameRoutineDraft(latest, item) ? latest : undefined)}>{t('free.start')}</Button>
                <Button type="button" variant="ghost" onClick={() => edit(item, item.id)}>{t('atmosphereWorkout.edit')}</Button>
                <Button type="button" variant="ghost" aria-label={`${t('atmosphereWorkout.copyTemplate')}: ${item.title}`} onClick={() => duplicateTemplate(item)}><Copy size={16} aria-hidden /></Button>
                <Button type="button" variant="ghost" aria-label={`${t('atmosphereWorkout.routineExport')}: ${item.title}`} onClick={() => downloadFile('kydon-routine.json', exportRoutine(item), 'application/json')}><Download size={16} aria-hidden /></Button>
                <Button type="button" variant="ghost" aria-label={`${t('free.remove')} ${item.title}`} onClick={() => deleteTemplate(item)}><X size={16} aria-hidden /></Button>
              </div>
              {versions.length > 1 && <details className="mt-1 text-sm" data-testid="routine-version-history">
                <summary className="inline-flex min-h-11 cursor-pointer items-center text-accent-text">{t('atmosphereWorkout.routineVersions')}</summary>
                <ol className="divide-y divide-line border-t border-line">
                  {versions.slice(1).map((version) => <li key={version.id} className="flex flex-wrap items-center justify-between py-1">
                    <span>{t('atmosphereWorkout.routineVersion', { version: version.ordinal })} · {version.title}
                      {version.createdAt && ` · ${new Date(version.createdAt).toLocaleDateString(locale)}`}
                    </span>
                    <Button type="button" variant="ghost" onClick={() => edit(version, item.id)}>{t('atmosphereWorkout.routineLoadVersion')}</Button>
                  </li>)}
                </ol>
              </details>}
            </li>
          })}
        </ul>
        {removedTemplate && <div role="status" className="mx-4 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-raised px-3 text-sm">
          <span>{t('terraPlanning.removed', { exercise: removedTemplate.title })}</span>
          <Button type="button" variant="ghost" onClick={undoTemplate} data-testid="routine-template-undo">{t('terraPlanning.undo')}</Button>
        </div>}
      </Panel>}
      <Panel className="mb-4">
        <div className="space-y-3 px-4 py-4">
          <label className="block text-[13px]">
            <span className="label-tag">{t('free.name')}</span>
            <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} data-testid="free-name" className={field} />
          </label>
          <ol className="divide-y divide-line" aria-label={t('atmosphereWorkout.blocks')}>
            {blocks.map((item, index) => <li key={index} className="flex flex-wrap items-center gap-1 py-1">
              <button type="button" aria-current={index === selection ? 'true' : undefined} onClick={() => choose(index)} data-testid={`routine-block-${index}`} className={cn('min-h-11 flex-1 rounded-md px-2 text-left text-sm', index === selection && 'bg-accent-quiet font-semibold text-accent-text')}>
                {index + 1}. {routineBlockTitle(item, t)}
              </button>
              <Button type="button" variant="ghost" size="icon" aria-label={`${t('terraPlanning.moveUp')} ${index + 1}`} disabled={index === 0} onClick={() => moveBlock(index, index - 1)}><ArrowUp size={16} aria-hidden /></Button>
              <Button type="button" variant="ghost" size="icon" aria-label={`${t('terraPlanning.moveDown')} ${index + 1}`} disabled={index === blocks.length - 1} onClick={() => moveBlock(index, index + 1)}><ArrowDown size={16} aria-hidden /></Button>
              <Button type="button" variant="ghost" size="icon" aria-label={`${t('atmosphereWorkout.duplicate')} ${index + 1}`} disabled={blocks.length >= MAX_ROUTINE_BLOCKS} onClick={() => duplicateBlock(index)}><Copy size={16} aria-hidden /></Button>
              <Button type="button" variant="ghost" size="icon" aria-label={`${t('free.remove')} ${index + 1}`} onClick={() => removeBlock(index)}><X size={16} aria-hidden /></Button>
            </li>)}
          </ol>
          <select aria-label={t('atmosphereWorkout.addBlock')} data-testid="routine-add-block" value="" disabled={blocks.length >= MAX_ROUTINE_BLOCKS} onChange={(e) => addBlock(e.target.value)} className={field}>
            <option value="" disabled>{t('atmosphereWorkout.addBlock')}</option>
            {['strength', 'group', 'run', 'warmup', 'mobility', 'technique', 'cooldown'].map((kind) => <option key={kind} value={kind}>{t(`atmosphereWorkout.${kind}`)}</option>)}
            {(Object.keys(CLOCK_PRESETS) as ClockPreset[]).map((preset) => <option key={preset} value={preset}>{t(workoutPresetKey(preset))}</option>)}
          </select>
          {removedBlock && <div role="status" className="flex items-center justify-between gap-2 text-sm"><span>{t('terraPlanning.removed', { exercise: routineBlockTitle(removedBlock.block, t) })}</span><Button type="button" variant="ghost" onClick={undoBlock} disabled={blocks.length >= MAX_ROUTINE_BLOCKS}>{t('terraPlanning.undo')}</Button></div>}
          {extraIntervalTasks && <p role="alert" className="text-sm text-warning">{t('atmosphereWorkout.intervalOverflow')}</p>}
          {allTimed && <p className="text-sm text-ink-secondary">{t('atmosphereWorkout.estimate', { time: formatClock(estimatedS) })}</p>}
        </div>
      </Panel>
      {block && <Panel className="mb-4">
        <PanelHeader title={routineBlockTitle(block, t)} />
        <div className="space-y-3 px-4 pb-4">
          <label className="block text-[13px]">
            <span className="label-tag">{t('atmosphereWorkout.blockName')}</span>
            <input value={block.name} maxLength={80} data-testid="routine-block-name" onChange={(e) => patchBlock({ ...block, name: e.target.value })} className={field} />
          </label>
          {block.kind === 'strength' && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={block.group ?? false} onChange={(e) => patchBlock({ ...block, group: e.target.checked })} />{t('atmosphereWorkout.group')}</label>}
          {block.kind === 'run' && <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">{t('atmosphereWorkout.distanceM')}<input type="number" min={100} max={100000} className={field} value={block.targetM ?? ''} onChange={(e) => patchBlock({ ...block, targetM: e.target.value ? Number(e.target.value) : null })} /></label>
            <label className="text-sm">{t('player.minutes')}<input type="number" min={1} max={600} className={field} value={block.targetMin ?? ''} onChange={(e) => patchBlock({ ...block, targetMin: e.target.value ? Number(e.target.value) : null })} /></label>
          </div>}
          {block.kind === 'clock' && <div className="grid grid-cols-2 gap-3">
            {(['workS', 'restS', 'rounds', 'warnS', 'prepS'] as const).filter((key) => key !== 'restS' || (!oneClockRound(block.spec.kind) && block.spec.kind !== 'emom')).filter((key) => key !== 'rounds' || !oneClockRound(block.spec.kind)).map((key) => {
              const labels = { workS: block.spec.kind === 'fortime' ? 'atmosphereWorkout.capInput' : 'workout.clock.work', restS: 'workout.clock.rest', rounds: 'workout.clock.rounds', warnS: 'workout.clock.warn', prepS: 'workout.clock.prep' }
              const min = key === 'workS' && block.spec.kind === 'fortime' ? 0 : CLOCK_LIMITS[key].min
              return <label key={key} className="text-sm">{t(labels[key])}<input type="number" min={min} max={CLOCK_LIMITS[key].max} className={field} value={block.spec[key]} data-testid={`routine-clock-${key}`} onChange={(e) => patchBlock({ ...block, spec: { ...block.spec, [key]: Number(e.target.value) } })} /></label>
            })}
            <label className="col-span-2 text-sm">{t('atmosphereWorkout.tasks')}<textarea value={block.tasks ?? ''} maxLength={200} onChange={(e) => patchBlock({ ...block, tasks: e.target.value })} className={cn(field, 'py-2')} /></label>
            {block.spec.kind === 'emom' && <label className="col-span-2 text-sm">
              {t('atmosphereWorkout.intervalTasks')}
              <textarea data-testid="routine-interval-tasks" value={block.intervalTasks?.join('\n') ?? ''} maxLength={CLOCK_LIMITS.rounds.max * 121 - 1} rows={3}
                onChange={(e) => patchBlock({ ...block, intervalTasks: e.target.value.split('\n').slice(0, CLOCK_LIMITS.rounds.max).map((line) => line.slice(0, 120)) })}
                className={cn(field, 'py-2')} />
              <span className="mt-1 block text-ink-secondary">{t('atmosphereWorkout.intervalHelp')}</span>
            </label>}
          </div>}
        </div>
      </Panel>}
      {block?.kind === 'strength' && <>
        <Panel data-testid="free-picks" className="mb-4">
          <PanelHeader title={t('free.exercises')} />
          <div className="px-4 pb-4">
            <Button type="button" onClick={() => setPickerOpen(true)} disabled={picks.length >= MAX_FREE_EXERCISES} data-testid="free-open-picker" className="mb-3">
              <Plus size={16} aria-hidden />{t('routineExercisePicker.title')}
            </Button>
            {picks.length === 0 && <p className="text-[14px] text-ink-secondary">{t('free.empty')}</p>}
            <ul className="divide-y divide-line">
              {picks.map((p, i) => (
                <li key={p.exerciseId} className="planning-routine-item" data-testid={`free-pick-${p.exerciseId}`}
                  onDragOver={(e) => { if (dragging) e.preventDefault() }}
                  onDrop={(e) => { e.preventDefault(); if (dragging) move(dragging, i); setDragging(null) }}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span draggable={picks.length > 1} aria-hidden="true" className="grid min-h-11 w-7 shrink-0 cursor-grab place-items-center text-ink-muted"
                        onDragStart={(e) => { e.dataTransfer.setData('text/plain', p.exerciseId); setDragging(p.exerciseId) }}
                        onDragEnd={() => setDragging(null)}>
                        <GripVertical size={17} />
                      </span>
                      <p className="text-base font-semibold">{p.name}</p>
                    </div>
                    <button type="button" aria-label={`${t('free.remove')}: ${p.name}`} onClick={() => { setRemoved({ exercise: p, index: i }); setPicks((entries) => entries.filter((entry) => entry.exerciseId !== p.exerciseId)) }} className="inline-flex size-11 shrink-0 items-center justify-center text-ink-muted"><X size={16} aria-hidden /></button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {picks.length > 1 && <div className="flex">
                      <Button type="button" variant="ghost" size="icon" aria-label={`${t('terraPlanning.moveUp')}: ${p.name}`} disabled={i === 0} onClick={() => move(p.exerciseId, i - 1)}><ArrowUp size={16} aria-hidden /></Button>
                      <Button type="button" variant="ghost" size="icon" aria-label={`${t('terraPlanning.moveDown')}: ${p.name}`} disabled={i === picks.length - 1} onClick={() => move(p.exerciseId, i + 1)}><ArrowDown size={16} aria-hidden /></Button>
                    </div>}
                  <span className="flex items-center gap-1" role="group" aria-label={t('free.sets')}>
                    <button type="button" aria-label={t('free.fewer')} onClick={() => update(i, { sets: Math.max(1, p.sets - 1) })} className="inline-flex size-11 items-center justify-center rounded-pill border border-line"><Minus size={14} aria-hidden /></button>
                    <span className="readout w-14 text-center text-[13px]" data-testid={`free-sets-${i}`}>{t('free.setsN', { n: p.sets })}</span>
                    <button type="button" aria-label={t('free.more')} onClick={() => update(i, { sets: Math.min(20, p.sets + 1) })} className="inline-flex size-11 items-center justify-center rounded-pill border border-line"><Plus size={14} aria-hidden /></button>
                  </span>
                  <input value={p.reps ?? ''} maxLength={20} placeholder={t('free.reps')} aria-label={t('free.reps')} onChange={(e) => update(i, { reps: e.target.value || null })} data-testid={`free-reps-${i}`} className="min-h-11 w-24 rounded-md border border-line bg-surface px-3 text-[16px]" />
                  <input value={p.weightKg ?? ''} type="number" min={0} max={1000} step="any" inputMode="decimal" placeholder={t('atmosphereWorkout.weightKg')} aria-label={t('atmosphereWorkout.weightKg')} onChange={(e) => update(i, { weightKg: e.target.value === '' ? undefined : Math.min(1000, Math.max(0, Number(e.target.value))) })} className="min-h-11 w-24 rounded-md border border-line bg-surface px-3 text-[16px]" />
                  <input value={p.restS ?? ''} type="number" min={0} max={900} inputMode="numeric" placeholder={t('atmosphereWorkout.restS')} aria-label={t('atmosphereWorkout.restS')} onChange={(e) => update(i, { restS: e.target.value === '' ? undefined : Math.round(Math.min(900, Math.max(0, Number(e.target.value)))) })} className="min-h-11 w-24 rounded-md border border-line bg-surface px-3 text-[16px]" />
                  </div>
                </li>
              ))}
            </ul>
            {removed && !picks.some((entry) => entry.exerciseId === removed.exercise.exerciseId) && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-raised px-3 text-sm" role="status">
                <span>{t('terraPlanning.removed', { exercise: removed.exercise.name })}</span>
                <Button type="button" variant="ghost" disabled={picks.length >= MAX_FREE_EXERCISES} onClick={undo}>{t('terraPlanning.undo')}</Button>
              </div>
            )}
          </div>
        </Panel>
        {pickerOpen && <RoutineExercisePicker exercises={exercises} loadError={exerciseError} addedIds={picks.map((entry) => entry.exerciseId)} slots={MAX_FREE_EXERCISES - picks.length}
          onClose={() => setPickerOpen(false)} onAdd={(selected) => {
            setPicks((entries) => [...entries, ...selected.filter((item) => !entries.some((entry) => entry.exerciseId === item.id))
              .slice(0, MAX_FREE_EXERCISES - entries.length).map((item) => ({ exerciseId: item.id, name: item.name, sets: 3, reps: null }))])
            setPickerOpen(false)
          }} />}
      </>}
      <div className="planning-builder-actions panel">
        <p className="text-sm text-ink-secondary" role="status">{announce || t('atmosphereWorkout.blocks')} <span className="readout text-ink">{blocks.length}/{MAX_ROUTINE_BLOCKS}</span></p>
        <Button type="button" onClick={persist} disabled={!valid} data-testid="routine-save-template" variant="outline">{t('atmosphereWorkout.saveTemplate')}</Button>
        <Button type="button" onClick={startDraft} disabled={!valid} data-testid="free-build-start" variant="primary">{t('free.start')}</Button>
      </div>
    </div>
  )
}

export function FreePlayerScreen() {
  const { t } = useTranslation()
  const { activeAthleteId } = useAppData()
  const location = useLocation()
  const nav = location.state as { session?: ReturnType<typeof routineSession> } | null
  const active = readActiveWorkout()
  const resumed = active?.kind === 'free' ? (active.data as { session?: ReturnType<typeof routineSession> } | null)?.session : null
  const session = nav?.session ?? resumed
  if (session?.athleteId && session.athleteId !== activeAthleteId) return <EmptyState title={t('free.eyebrow')} body={t('atmosphereWorkout.routineOtherAthlete')} />
  if (session?.routine && !off()) return <RoutinePlayer key={session.id} session={session} />
  return <LegacyFreePlayerScreen />
}

function LegacyFreePlayerScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { trainingBlocks, logFreeSession, workouts } = useAppData()
  const navState = location.state as { session?: StoredPlannedSession; camera?: boolean } | null
  const fromNav = navState?.session ?? null
  const resumed = useMemo(() => {
    const raw = readActiveWorkout()
    const d = raw?.kind === 'free' ? (raw.data as { session?: StoredPlannedSession; logger?: SetLoggerState } | null) : null
    return d?.session && Array.isArray(d.session.blocks) && (!fromNav || fromNav.id === d.session.id) ? d : null
  }, [fromNav, location.key])
  const session = fromNav ?? resumed?.session ?? null
  const { exercises } = useLibrary(session != null)
  const [log, setLog] = useState<{ sets: SetLogEntry[]; swaps: Swap[] }>({ sets: [], swaps: [] })
  const [minutes, setMinutes] = useState<number | null>(null)
  const [rpe, setRpe] = useState<number | null>(null)
  const [saveError, setSaveError] = useState(false)
  const saving = useRef(false)
  const [card] = useState(startWithCard)
  const run = useWorkoutSession({ kind: 'free', title: session ? sessionName(session, t) : '', path: session ? '/plan/frei' : null, data: session ? { session } : undefined, instanceId: session?.id })

  if (off()) return <EmptyState title={t('plan.title')} body={t('plan.off')} />
  if (!session) return <EmptyState title={t('free.eyebrow')} body={t('free.lost')} action={<Link to="/plan/start" className="inline-flex min-h-11 items-center text-accent-text underline">{t('start.title')}</Link>} />

  const save = () => {
    if (rpe == null || run.conflict || !run.workout || saving.current) return
    saving.current = true
    const now = new Date()
    const today = now.toISOString().slice(0, 10)
    const durationMin = Math.min(600, Math.max(1, Math.round(minutes ?? measuredMinutes(run.workout, now.getTime()))))
    const summary = summarizeSession(log.sets, workouts, (id) => REGISTRY_TO_LEGACY[id])
    if (!logFreeSession({ day: today, title: sessionName(session, t), durationMin, rpe, kind: diaryKindOf(session.primaryIntent), sets: log.sets })) {
      setSaveError(true)
      saving.current = false
      return
    }
    run.clear()
    const state: SummaryState = { title: sessionName(session, t), kind: 'strength', durationMin, elapsedS: minutes == null ? workoutElapsedS(run.workout, now.getTime()) : undefined,
      manualDuration: minutes != null, rpe, hr: null, summary, distanceM: null, rounds: null, back: '/plan' }
    navigate('/plan/fertig', { state })
  }

  return (
    <div data-testid="free-player" className="scope-dark terra-workout-card -mx-4 -mt-5 min-h-dvh px-4 pb-8 sm:mx-0 sm:mt-0 sm:min-h-0 sm:rounded-2xl sm:px-6">
      <div className="terra-workout-card-top">
        <Link to="/plan/start" aria-label={t('look.player.close')} className="terra-stage-control">
          <X size={20} aria-hidden />
        </Link>
        {run.workout && <p className="readout text-[14px] text-ink-secondary" data-testid="player-elapsed">{t('workout.running', { time: formatClock(run.elapsedS) })}</p>}
      </div>
      <header className="mb-5">
        <span className="label-tag">{t('free.eyebrow')} · {sessionSource(session, t)}</span>
        <h1 className="mt-1 text-[clamp(1.75rem,5vw,2.4rem)] leading-tight font-bold">{sessionName(session, t)}</h1>
        <p className="mt-2 text-[12px] text-ink-secondary">{t('free.noSlot')}</p>
      </header>
      {run.conflict && <WorkoutConflict other={run.conflict} onReplace={() => run.replace({ session })} />}
      <Panel className="mb-4">
        <div className="px-4 py-4">
          {session.blocks.map((b, i) => (b.type === 'library_exercise' || b.type === 'strength' || b.type === 'exercise' ? null : <p key={i} className="text-[14px]">{blockText(b, t)}</p>))}
          {!run.conflict && <SetLogger
            key={session.id}
            elapsedS={run.workout ? run.elapsedS : null}
            session={session}
            exercises={exercises}
            planSubs={{}}
            blocks={trainingBlocks}
            canKeep={false}
            workouts={workouts}
            initial={resumed?.logger ?? null}
            autoCamera={navState?.camera === true && !resumed}
            // Training starten (A4): gleich im Vollbild, ausser mit «mit Karte starten» oder Kamera.
            startStage={!card && navState?.camera !== true}
            onChange={(next) => {
              setLog(next)
              // Sätze mit im Zwischenstand: gesichert, falls die Einheit vergessen wird (A8).
              run.setData({ session, logger: next.logger, sets: next.sets })
            }}
          />}
        </div>
      </Panel>
      <Panel data-testid="free-finish">
        <PanelHeader title={t('player.finish')} />
        <div className="mineral-surface space-y-3 px-4 pb-4">
          <label className="block text-[13px]">
            <span className="label-tag">{t('player.minutes')}</span>
            <input type="number" inputMode="numeric" min={1} max={600} value={minutes ?? ''} placeholder={run.workout ? String(measuredMinutes(run.workout, run.now)) : undefined} onChange={(e) => setMinutes(e.target.value === '' ? null : Number(e.target.value))} data-testid="free-minutes" className="mt-1.5 min-h-11 w-28 rounded-md border border-line bg-surface px-3 text-[16px]" />
          </label>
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
          {saveError && <p role="alert" data-testid="free-save-error" className="text-sm font-semibold text-warning">{t('atmosphereWorkout.saveError')}</p>}
          <button type="button" data-testid="free-save" disabled={rpe == null || !!run.conflict || !run.workout} onClick={save} className="terra-stage-primary">
            {t('free.save')}
          </button>
        </div>
      </Panel>
    </div>
  )
}
