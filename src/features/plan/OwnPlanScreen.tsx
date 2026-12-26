import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toAppLocale } from '@/i18n/locales'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { planMode } from '@/domain/planMode'
import { lockedPlan } from '@/domain/selfMadePlan'
import { PlanLockedPage } from '@/features/plan/PlanLockedPage'
import { familyOfDiscipline } from '@/domain/trainingPlan'
import { INTENTS, type Intent, type Phase } from '@/domain/trainingTypes'
import { addExercise, addOwnSession, copyWeek, createOwnBlock, deleteOwnSession, duplicateSession, removeExercise, setRotation, type EditResult, type ExerciseResult } from '@/domain/trainingBlock'
import { supersetGroups, toggleSupersetWithPrevious, type SupersetResult } from '@/domain/superset'
import { PairMethodNotes } from '@/features/plan/PairMethodNotes'
import { blockText, sessionName, sessionSource } from '@/features/plan/planText'
import { searchLibrary } from '@/domain/exerciseLibrary'
import { exerciseThumbUrl, pictureProps } from '@/data/exerciseImages'
import type { ImportReport } from '@/domain/planFile'
import { PlanExportButton, PlanImportButton, SaveTemplateButton } from '@/features/plan/PlanFileTools'
import { cn } from '@/lib/utils'
import { localDay } from '@/domain/diary'
import { weekPlanMethods } from '@/domain/builtInMethods'
import { BuiltInMethodNotes } from '@/features/shared/BuiltInMethodNotes'
import { SafetyNote, SafetyTags } from '@/features/library/SafetyNote'
import { safetyIdOfBlock } from '@/domain/exerciseCaution'
import { ArrowRight, PenLine } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { FieldCard, SelectFieldCard, TextFieldCard, fieldInput } from '@/components/ui/FieldCard'

/**
 * Eigener Plan (Trainingsbereich Etappe 4): Name, Länge, Phase, dann Einheiten
 * von Hand. Eigene Einheiten sind die Entscheidung des Menschen: sie tragen
 * keine Evidenzangabe, keine Dosis aus dem Register und stehen als «Eigene
 * Einheit» da. Kopieren und Woche kopieren sparen Tipparbeit.
 *
 * Supersatz: eine Übung lässt sich mit der davor verbinden (Buchstabe A–F).
 * Rotation: statt Wochentagen eine Reihe A, B, C … — die nächste Einheit ist
 * die nächste der Reihe, egal an welchem Tag trainiert wird (`trainingBlock.ts`).
 */
const PHASES: Phase[] = ['GPP', 'BUILD', 'SPECIFIC', 'TAPER', 'TRANSITION']
const field = 'mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]'

/** Übungen einer eigenen Einheit: Suche im Katalog oder freier Name, Sätze, Wiederholungen, Last als Text. */
function Exercises({ block, session, onResult }: { block: import('@/lib/store/localStore').StoredTrainingBlock; session: import('@/lib/store/localStore').StoredPlannedSession; onResult: (r: ExerciseResult | SupersetResult) => void }) {
  const { t, i18n } = useTranslation()
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<{ key: string | null; name: string } | null>(null)
  const [sets, setSets] = useState<number | null>(3)
  const [reps, setReps] = useState<number | null>(null)
  const [load, setLoad] = useState('')
  const { customExercises } = useAppData()
  const hits = query.trim() ? searchLibrary(query, customExercises, null, toAppLocale(i18n.language), 5) : []
  const now = () => new Date().toISOString()
  const groups = supersetGroups(session.blocks)
  const linkable = (i: number) => i > 0 && ['exercise', 'library_exercise'].includes(session.blocks[i].type) && ['exercise', 'library_exercise'].includes(session.blocks[i - 1].type)
  return (
    <div className="mt-2 border-t border-line pt-2" data-testid={`own-ex-${session.id}`}>
      <SafetyNote ids={session.blocks.map(safetyIdOfBlock)} className="mb-2" />
      {session.blocks.map((b, i) => (
        <div key={i} className="flex flex-wrap items-center justify-between gap-x-2 text-[14px]">
          <span>
            {groups.get(i) && <span className="mr-2 rounded-pill bg-accent-quiet px-2 text-[12px] text-accent-text" data-testid={`own-superset-${session.id}-${i}`}>{t('setlog.superset', { letter: groups.get(i) })}</span>}
            {blockText(b, t as never)} <SafetyTags id={safetyIdOfBlock(b)} />
          </span>
          <span className="flex items-center">
            {linkable(i) && (
              <button type="button" data-testid={`own-link-${session.id}-${i}`} onClick={() => onResult(toggleSupersetWithPrevious(block, session.id, i, now()))} className="min-h-11 px-2 text-[12px] text-accent-text underline underline-offset-2">
                {groups.get(i) && groups.get(i) === groups.get(i - 1) ? t('own.unlink') : t('own.link')}
              </button>
            )}
            {b.type === 'exercise' && <button type="button" data-testid={`own-ex-del-${session.id}-${i}`} onClick={() => onResult(removeExercise(block, session.id, i, now()))} className="min-h-11 px-2 text-[12px] text-accent-text underline underline-offset-2">{t('own.delete')}</button>}
          </span>
        </div>
      ))}
      {groups.size > 0 && <PairMethodNotes testId={`own-pair-notes-${session.id}`} className="mb-3" />}
      <label className="block text-[13px]">
        <span className="label-tag">{t('own.ex.search')}</span>
        <input value={picked ? picked.name : query} onChange={(e) => { setPicked(null); setQuery(e.target.value) }} data-testid={`own-ex-search-${session.id}`} className={field} />
      </label>
      {!picked && hits.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-2">
          {hits.map((h) => {
            const img = exerciseThumbUrl(h.key)
            return (
              <li key={h.key ?? h.customId}>
                <button type="button" data-testid={`own-ex-hit-${h.key ?? h.customId}`} onClick={() => setPicked({ key: h.key, name: h.name })} className="flex min-h-11 items-center gap-2 rounded-pill border border-line px-3 text-[13px]">
                  {img && <img {...pictureProps(img, 24)} alt="" width={24} height={24} className="h-6 w-6 rounded object-cover" />}
                  <span className="text-left">{h.name} <SafetyTags id={h.key} /></span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {!picked && query.trim() && (
        <button type="button" data-testid={`own-ex-custom-${session.id}`} onClick={() => setPicked({ key: null, name: query.trim() })} className="mt-1.5 min-h-11 text-[13px] text-accent-text underline underline-offset-2">{t('own.ex.custom', { name: query.trim() })}</button>
      )}
      {picked && (
        <div className="mt-2 grid grid-cols-3 gap-3">
          <label className="block text-[13px]"><span className="label-tag">{t('own.ex.sets')}</span><CheckedNumberInput whole required min={1} max={20} value={sets} onValue={setSets} data-testid={`own-ex-sets-${session.id}`} className={field} /></label>
          <label className="block text-[13px]"><span className="label-tag">{t('own.ex.reps')}</span><CheckedNumberInput whole min={1} max={100} value={reps} onValue={setReps} data-testid={`own-ex-reps-${session.id}`} className={field} /></label>
          <label className="block text-[13px]"><span className="label-tag">{t('own.ex.load')}</span><input value={load} maxLength={30} onChange={(e) => setLoad(e.target.value)} data-testid={`own-ex-load-${session.id}`} className={field} /></label>
          <button type="button" data-testid={`own-ex-add-${session.id}`} onClick={() => { onResult(addExercise(block, session.id, { exerciseKey: picked.key, name: picked.name, sets: sets ?? 0, reps, load }, now())); setPicked(null); setQuery(''); setReps(null); setLoad('') }} className="k-action col-span-3 min-h-11 px-5 text-[13px] font-semibold">{t('own.ex.add')}</button>
        </div>
      )}
    </div>
  )
}

const today = () => localDay()
const isWhole = (v: number | null): v is number => Number.isInteger(v)

export function OwnPlanScreen() {
  const { t } = useTranslation()
  const { data, trainingBlocks, saveTrainingBlock } = useAppData()
  const block = trainingBlocks.find((b) => b.status === 'active') ?? null
  const [name, setName] = useState('')
  const [weeks, setWeeks] = useState<number | null>(6)
  const [phase, setPhase] = useState<Phase>('BUILD')
  const [start, setStart] = useState(today())
  const [intent, setIntent] = useState<string>('MAX_STRENGTH')
  const [title, setTitle] = useState('')
  const [day, setDay] = useState(1)
  const [from, setFrom] = useState<number | null>(1)
  const [to, setTo] = useState<number | null>(null)
  const [minutes, setMinutes] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [copyFrom, setCopyFrom] = useState<number | null>(1)
  const [copyTo, setCopyTo] = useState<number | null>(2)
  const [message, setMessage] = useState<string | null>(null)
  const [imported, setImported] = useState<ImportReport | null>(null)

  const mode = planMode(import.meta.env?.VITE_TRAINING_PLAN)
  const locked = lockedPlan(block, mode)
  if (locked) return <PlanLockedPage title={t('own.title')} block={locked} onPause={() => saveTrainingBlock({ ...locked, status: 'paused' })} />

  const apply = (r: EditResult | ExerciseResult | SupersetResult) => {
    if (!r.ok) return setMessage(t(`own.err.${r.error}`))
    saveTrainingBlock(r.block)
    setMessage(null)
  }

  if (!block) {
    const stepper = 'inline-grid size-11 shrink-0 place-items-center rounded-full text-[20px] text-ink disabled:opacity-40'
    return (
      <div data-testid="own-create" className="lg:max-w-[640px]">
        <ScreenHeader eyebrow={t('tr17.planEyebrow')} title={t('tr17.ownTitle')} intro={t('own.intro')} />
        <div className="space-y-3">
          <TextFieldCard label={t('tr17.nameLabel')} placeholder={t('tr17.namePh')} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} data-testid="own-name" after={<PenLine size={17} aria-hidden className="shrink-0 text-ink-secondary" />} />
          <div className="grid grid-cols-2 gap-3 max-[359px]:grid-cols-1">
            <FieldCard label={t('tr17.weeks')} htmlFor="own-weeks"
              before={<button type="button" className={stepper} aria-label={t('tr17.fewer')} disabled={!isWhole(weeks) || weeks <= 1} onClick={() => isWhole(weeks) && setWeeks(weeks - 1)}>−</button>}
              after={<button type="button" className={stepper} aria-label={t('tr17.more')} disabled={!isWhole(weeks) || weeks >= 26} onClick={() => isWhole(weeks) && setWeeks(weeks + 1)}>+</button>}>
              <CheckedNumberInput id="own-weeks" whole required min={1} max={26} value={weeks} onValue={setWeeks} data-testid="own-weeks" className={cn(fieldInput, 'text-center')} />
            </FieldCard>
            <TextFieldCard label={t('tr17.start')} type="date" value={start} onChange={(e) => setStart(e.target.value)} data-testid="own-start" />
          </div>
          <SelectFieldCard label={t('plan.phase.label')} value={phase} onChange={(e) => setPhase(e.target.value as Phase)} data-testid="own-phase">
            {PHASES.map((p) => <option key={p} value={p}>{t(`plan.phase.${p}`)}</option>)}
          </SelectFieldCard>
          <Button type="button" variant="primary" size="lg" className="w-full" data-testid="own-create-button" disabled={!name.trim() || !isWhole(weeks)} onClick={() => isWhole(weeks) && saveTrainingBlock(createOwnBlock({ id: newId(), name, family: familyOfDiscipline(data.profile.disciplineId), disciplineId: data.profile.disciplineId, phase, weeks, startDay: start, now: new Date().toISOString() }))}>
            {t('own.create')}<ArrowRight size={18} aria-hidden />
          </Button>
        </div>
        <Panel className="mt-4">
          <div className="px-4 py-4"><PlanImportButton onImported={setImported} /></div>
        </Panel>
      </div>
    )
  }

  const now = () => new Date().toISOString()
  /** Wochentag oder, in der Rotation, Stelle in der Reihe (A, B, C …). */
  const slot = (n: number) => (block.rotation ? t('own.slot', { letter: String.fromCharCode(64 + n) }) : t(`plan.day.${n}`))
  const sorted = [...block.sessions].filter((s) => !s.removed).sort((a, b) => a.day - b.day || a.weekFrom - b.weekFrom)
  return (
    <div data-testid="own-plan">
      <ScreenHeader eyebrow={t('planHub.eyebrow')} title={block.name || t('own.title')} intro={t('own.note')} />
      {imported && <p className="mb-3 rounded-md border border-line bg-accent-quiet px-3 py-2 text-[13px]" data-testid="plan-import-report">{t('file.report', { ...imported })}</p>}
      {message && <p role="alert" className="mb-3 rounded-md border border-line bg-accent-quiet px-3 py-2 text-[13px]" data-testid="own-message">{message}</p>}

      <Panel className="mb-4" data-testid="own-rotation-panel">
        <label className="flex min-h-11 items-center gap-3 px-4 py-3 text-[14px]">
          <input type="checkbox" checked={Boolean(block.rotation)} onChange={(e) => saveTrainingBlock(setRotation(block, e.target.checked, now()))} data-testid="own-rotation" className="size-5" />
          <span>
            <span className="block font-medium">{t('own.rotation')}</span>
            <span className="block text-[12px] text-ink-secondary">{t('own.rotationWhy')}</span>
          </span>
        </label>
      </Panel>

      <Panel className="mb-4" data-testid="own-add">
        <PanelHeader title={t('own.addTitle')} />
        <div className="space-y-3 px-4 pb-4">
          <label className="block text-[13px]"><span className="label-tag">{t('own.intent')}</span>
            <select value={intent} onChange={(e) => setIntent(e.target.value)} data-testid="own-intent" className={field}>{INTENTS.map((i) => <option key={i} value={i}>{t(`plan.intent.${i}`)}</option>)}</select>
          </label>
          <label className="block text-[13px]"><span className="label-tag">{t('own.sessionTitle')}</span><input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} data-testid="own-title" className={field} /></label>
          <div className="grid grid-cols-3 gap-3">
            <label className="block text-[13px]"><span className="label-tag">{block.rotation ? t('own.slotLabel') : t('own.day')}</span>
              <select value={day} onChange={(e) => setDay(Number(e.target.value))} data-testid="own-day" className={field}>{[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{slot(n)}</option>)}</select>
            </label>
            <label className="block text-[13px]"><span className="label-tag">{t('own.fromWeek')}</span><CheckedNumberInput whole required min={1} max={block.weeks} value={from} onValue={setFrom} data-testid="own-from" className={field} /></label>
            <label className="block text-[13px]"><span className="label-tag">{t('own.toWeek')}</span><CheckedNumberInput whole min={1} max={block.weeks} value={to} placeholder={String(block.weeks)} onValue={setTo} data-testid="own-to" className={field} /></label>
          </div>
          <label className="block text-[13px]"><span className="label-tag">{t('own.minutes')}</span><CheckedNumberInput whole min={1} max={600} value={minutes} onValue={setMinutes} data-testid="own-minutes" className={field} /></label>
          <label className="block text-[13px]"><span className="label-tag">{t('own.noteLabel')}</span><input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} data-testid="own-note" className={field} /></label>
          <button type="button" data-testid="own-add-button" disabled={[from ?? 1, to ?? 1, minutes ?? 1].some((v) => !isWhole(v))} onClick={() => apply(addOwnSession(block, { id: newId(), day, intent, title, note, minutes, weekFrom: from ?? 0, weekTo: to, highIntensity: false }, now()))} className="k-action min-h-11 px-5 text-[13px] font-semibold">
            {t('own.add')}
          </button>
        </div>
      </Panel>

      <Panel className="mb-4" data-testid="own-list">
        <PanelHeader title={t('own.listTitle')} />
        {sorted.length === 0 ? (
          <p className="px-4 pb-4 text-[14px] text-ink-secondary">{t('own.none')}</p>
        ) : (
          <ul>
            {sorted.map((s) => (
              <li key={s.id} className="border-t border-line px-4 py-3 first:border-t-0" data-testid={`own-session-${s.id}`}>
                <p className="font-display text-[15px] font-semibold">{slot(s.day)} · {sessionName(s, t)}</p>
                <p className="text-[12px] text-ink-secondary">
                  {sessionSource(s, t)}
                  {s.plannedDurationMin != null && ` · ${t('cal.minutes', { n: s.plannedDurationMin })}`}
                  {(s.weekFrom !== 1 || s.weekTo != null) && ` · ${s.weekFrom}–${s.weekTo ?? block.weeks}`}
                </p>
                {s.note && <p className="mt-1 text-[13px]">{s.note}</p>}
                {s.kind === 'own' && <Exercises block={block} session={s} onResult={apply} />}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <label className="text-[12px]">
                    <span className="sr-only">{t('own.duplicateTo')}</span>
                    <select data-testid={`own-dup-${s.id}`} value="" onChange={(e) => e.target.value && apply(duplicateSession(block, s.id, Number(e.target.value), newId(), now()))} className="min-h-11 rounded-md border border-line bg-surface px-2 text-[14px]">
                      <option value="">{t('own.duplicateTo')}</option>
                      {[1, 2, 3, 4, 5, 6, 7].filter((n) => n !== s.day).map((n) => <option key={n} value={n}>{slot(n)}</option>)}
                    </select>
                  </label>
                  {s.kind === 'own' && <button type="button" data-testid={`own-del-${s.id}`} onClick={() => apply(deleteOwnSession(block, s.id, now()))} className="min-h-11 px-3 text-[13px] text-accent-text underline underline-offset-2">{t('own.delete')}</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {/* Einordnung einmal unter der Liste, nicht je Einheit (Nr. 31, 34, 46). */}
        <BuiltInMethodNotes ids={weekPlanMethods(sorted.map((s) => s.primaryIntent as Intent))} testId="own-method" className="border-t border-line px-4 py-3 empty:hidden" />
      </Panel>

      <Panel className="mb-4" data-testid="own-copyweek">
        <PanelHeader title={t('own.copyWeek')} />
        <div className="flex flex-wrap items-end gap-3 px-4 pb-4">
          <label className="text-[13px]"><span className="label-tag">{t('own.copyFrom')}</span><CheckedNumberInput whole required min={1} max={block.weeks} value={copyFrom} onValue={setCopyFrom} data-testid="own-copy-from" className={cn(field, 'w-24')} /></label>
          <label className="text-[13px]"><span className="label-tag">{t('own.copyTo')}</span><CheckedNumberInput whole required min={1} max={block.weeks} value={copyTo} onValue={setCopyTo} data-testid="own-copy-to" className={cn(field, 'w-24')} /></label>
          <button type="button" data-testid="own-copy-button" disabled={!isWhole(copyFrom) || !isWhole(copyTo) || copyFrom === copyTo || copyFrom < 1 || copyTo < 1 || copyFrom > block.weeks || copyTo > block.weeks} onClick={() => { if (!isWhole(copyFrom) || !isWhole(copyTo)) return; const r = copyWeek(block, copyFrom, copyTo, newId, now()); if (r.copied > 0) saveTrainingBlock(r.block); setMessage(t('own.copied', { copied: r.copied, skipped: r.skipped })) }} className="min-h-11 rounded-pill border border-accent px-5 text-[13px] font-semibold text-accent-text disabled:opacity-45">
            {t('own.copy')}
          </button>
        </div>
      </Panel>
      <div className="flex flex-wrap items-center gap-4">
        <Link to="/plan/kalender" className="inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">{t('cal.link')}</Link>
        <PlanExportButton block={block} />
        {mode !== 'off' && <SaveTemplateButton block={block} />}
      </div>
    </div>
  )
}
