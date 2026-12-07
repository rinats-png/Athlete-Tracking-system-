import { useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ClipboardCheck, Plus, Play, CalendarDays } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { formatDuration, formatNumber } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import {
  BENCHMARK_SCORES, BENCHMARK_STATUSES, BENCHMARK_VARIANTS, amendBenchmark,
  comparableAttempts, routineRetestProposal, scoreFor, type BenchmarkAttempt, type BenchmarkProtocol, type WorkoutBenchmark,
} from '@/domain/workoutBenchmarks'
import { Field, areaStyle, asNumber, fieldStyle, formatDay, textValue } from './fields'

export function WorkoutBenchmarksScreen() {
  const { activeAthleteId } = useAppData()
  return <WorkoutBenchmarksBody key={activeAthleteId} />
}

function WorkoutBenchmarksBody() {
  const { t } = useTranslation()
  const { benchmarks, data, saveBenchmark, deleteBenchmark, workouts, routines, routineHistory, routineVersions } = useAppData()
  const locale = useLocale()
  const [search] = useSearchParams()
  const [selectedId, setSelectedId] = useState<string | null>(search.get('benchmark'))
  const [protocolEditor, setProtocolEditor] = useState<{ existing: WorkoutBenchmark | null } | null>(null)
  const [attemptEditor, setAttemptEditor] = useState<{ attempt: BenchmarkAttempt | null } | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<WorkoutBenchmark | null>(null)
  const [feedback, setFeedback] = useState<'error' | 'saved' | null>(null)
  const [compareId, setCompareId] = useState<string | null>(search.get('attempt'))
  const [sourceId, setSourceId] = useState('')
  const [valuesCopied, setValuesCopied] = useState(false)
  const attemptForm = useRef<HTMLFormElement>(null)
  const copiedFields = useRef(new Map<string, { before: string; applied: string }>())

  const current = benchmarks.find((entry) => entry.id === selectedId) ?? benchmarks[0] ?? null
  const protocol = current?.protocols.at(-1)
  const attempts = [...(current?.attempts ?? [])].sort((a, b) =>
    b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt))
  const latest = attempts.find((entry) => entry.id === compareId) ?? attempts[0]
  const comparison = current && latest ? comparableAttempts(current, latest) : null
  const reference = current?.protocols.find((entry) => entry.version === latest?.protocolVersion)

  const describeScore = (method: BenchmarkProtocol, entry: Pick<BenchmarkAttempt, 'status' | 'durationSeconds' | 'reps' | 'rounds' | 'loadKg' | 'distanceM'>) => {
    const score = scoreFor(method, entry)
    if (!score) {
      return [
        t(`benchmarkTraining.status.${entry.status}`),
        entry.durationSeconds == null ? null : formatDuration(entry.durationSeconds),
        entry.rounds == null ? null : t('benchmarkTraining.roundCount', { count: entry.rounds }),
        entry.reps == null ? null : t('benchmarkTraining.repCount', { count: entry.reps }),
      ].filter(Boolean).join(' · ')
    }
    const display = formatNumber(score[0], locale, method.score === 'distance' || method.score === 'load' ? 1 : 0)
    if (method.score === 'time') return formatDuration(score[0])
    if (method.score === 'rounds') return t('benchmarkTraining.roundScore', { rounds: score[0], reps: score[1] })
    if (method.score === 'reps') return t('benchmarkTraining.repCount', { count: score[0] })
    return `${display} ${method.score === 'load' ? 'kg' : 'm'}`
  }

  const submitProtocol = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!protocolEditor) return
    const values = new FormData(event.currentTarget)
    const preferred = textValue(values, 'routine')
    const previous = protocolEditor.existing?.protocols.at(-1)
    const tools = preferred === '--confirmed' ? previous?.routine ?? null :
      routines.find((entry) => entry.id === preferred) ?? null
    const draft: Omit<BenchmarkProtocol, 'version'> = {
      procedure: textValue(values, 'procedure'), equipment: textValue(values, 'equipment'),
      conditions: textValue(values, 'conditions'), routine: tools,
      score: textValue(values, 'score') as BenchmarkProtocol['score'], capSeconds: asNumber(values, 'capSeconds'),
    }
    const title = textValue(values, 'title')
    const retestOn = textValue(values, 'retestOn') || null
    const now = new Date().toISOString()
    const old = protocolEditor.existing
    const record = old ? amendBenchmark(old, { title, retestOn, protocol: draft, now }) :
      { id: newId(), title, disciplineId: data.profile.disciplineId, retestOn, updatedAt: now, protocols: [{ ...draft, version: 1 }], attempts: [] }
    if (!saveBenchmark(record, old)) return setFeedback('error')
    setSelectedId(record.id)
    setProtocolEditor(null)
    setFeedback('saved')
  }

  const submitAttempt = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!current || !protocol || !attemptEditor) return
    const values = new FormData(event.currentTarget)
    const prev = attemptEditor.attempt
    const now = new Date().toISOString()
    const attempt: BenchmarkAttempt = {
      id: prev?.id ?? newId(), createdAt: prev?.createdAt ?? now,
      day: textValue(values, 'day'), protocolVersion: prev?.protocolVersion ?? protocol.version,
      conditions: textValue(values, 'conditions'), status: textValue(values, 'status') as BenchmarkAttempt['status'],
      variant: textValue(values, 'variant') as BenchmarkAttempt['variant'],
      durationSeconds: asNumber(values, 'durationSeconds'), reps: asNumber(values, 'reps'), rounds: asNumber(values, 'rounds'),
      loadKg: asNumber(values, 'loadKg'), distanceM: asNumber(values, 'distanceM'),
      workoutId: sourceId.startsWith('workout:') ? sourceId.slice('workout:'.length) : null,
      routineResultId: sourceId.startsWith('routine:') ? sourceId.slice('routine:'.length) : null,
    }
    const record = { ...current, updatedAt: now, attempts: [...current.attempts.filter((entry) => entry.id !== attempt.id), attempt] }
    if (!saveBenchmark(record, current)) return setFeedback('error')
    setCompareId(attempt.id)
    setAttemptEditor(null)
    setFeedback('saved')
  }

  const editorBenchmark = protocolEditor?.existing
  const editorProtocol = editorBenchmark?.protocols.at(-1)
  const editedAttempt = attemptEditor?.attempt
  const sourceRoutine = sourceId.startsWith('routine:') ? routineHistory.find((routine) => routine.id === sourceId.slice('routine:'.length)) : undefined
  const proposal = !editedAttempt && protocol && sourceRoutine ? routineRetestProposal(protocol, sourceRoutine, routineVersions) : null
  const chooseAttempt = (attempt: BenchmarkAttempt | null) => {
    setFeedback(null)
    setValuesCopied(false)
    copiedFields.current.clear()
    setSourceId(attempt?.workoutId ? `workout:${attempt.workoutId}` : attempt?.routineResultId ? `routine:${attempt.routineResultId}` : '')
    setAttemptEditor({ attempt })
  }

  function attemptField(name: string) {
    const field = attemptForm.current?.elements.namedItem(name)
    return field instanceof HTMLInputElement || field instanceof HTMLSelectElement ? field : null
  }

  function changeAttemptSource(source: string) {
    for (const [name, { before, applied }] of copiedFields.current) {
      const field = attemptField(name)
      if (field && field.value === applied) field.value = before
    }
    copiedFields.current.clear()
    setValuesCopied(false)
    setSourceId(source)
  }

  function useProposal() {
    if (!proposal) return
    for (const [name, value] of Object.entries(proposal.fields)) {
      if (value == null) continue
      const field = attemptField(name)
      if (!field) continue
      const copied = copiedFields.current.get(name)
      const before = copied?.applied === field.value ? copied.before : field.value
      field.value = String(value)
      copiedFields.current.set(name, { before, applied: field.value })
    }
    setValuesCopied(true)
  }

  return (
    <div data-testid="workout-benchmarks" className="space-y-5">
      <ScreenHeader eyebrow={t('nav.athletePlan')} title={t('benchmarkTraining.title')} intro={t('benchmarkTraining.intro')} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="primary" data-testid="benchmark-new" onClick={() => { setFeedback(null); setProtocolEditor({ existing: null }) }}>
          <Plus aria-hidden size={18} /> {t('benchmarkTraining.new')}
        </Button>
        <Button asChild><Link to="/wettkampf">{t('benchmarkTraining.competition')}</Link></Button>
      </div>
      {feedback && !protocolEditor && !attemptEditor && !deleteConfirm &&
        <p role={feedback === 'error' ? 'alert' : 'status'}>{t(`benchmarkTraining.${feedback}`)}</p>}
      <p className="max-w-3xl text-sm text-ink-secondary">{t('benchmarkTraining.deviceOnly')}</p>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(12rem,1fr)_minmax(0,2fr)]">
        {benchmarks.length > 0 && (
          <Panel className="p-3">
            <label className="grid gap-1 md:hidden">
              {t('benchmarkTraining.select')}
              <select className={fieldStyle} value={current?.id} onChange={(event) => { setSelectedId(event.target.value); setCompareId(null) }}>
                {benchmarks.map((record) => <option value={record.id} key={record.id}>{record.title}</option>)}
              </select>
            </label>
            <ul className="hidden divide-y divide-line md:block">
              {benchmarks.map((record) => (
                <li key={record.id}>
                  <Button type="button" variant={current?.id === record.id ? 'primary' : 'ghost'} className="my-1 w-full justify-start break-words text-left" aria-pressed={current?.id === record.id}
                    onClick={() => { setSelectedId(record.id); setCompareId(null) }}>{record.title}</Button>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {!current || !protocol ? <Panel className="p-4">{t('benchmarkTraining.empty')}</Panel> : (
          <div className="grid min-w-0 gap-4">
            <Panel className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="break-words text-2xl font-semibold">{current.title}</h2>
                  <p className="mt-1 text-sm text-ink-secondary">{t('benchmarkTraining.ownProtocol')} · {t('benchmarkTraining.version', { number: protocol.version })}</p>
                </div>
                <Button type="button" size="sm" onClick={() => { setFeedback(null); setProtocolEditor({ existing: current }) }}>{t('benchmarkTraining.edit')}</Button>
              </div>
              <p className="mt-3 whitespace-pre-wrap break-words">{protocol.procedure}</p>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div><dt className="font-semibold">{t('benchmarkTraining.standardConditions')}</dt><dd className="break-words">{protocol.conditions}</dd></div>
                {protocol.equipment && <div><dt className="font-semibold">{t('benchmarkTraining.equipment')}</dt><dd className="break-words">{protocol.equipment}</dd></div>}
                <div><dt className="font-semibold">{t('benchmarkTraining.score')}</dt><dd>{t(`benchmarkTraining.metric.${protocol.score}`)}{protocol.capSeconds != null && ` · ${t('benchmarkTraining.cap')} ${formatDuration(protocol.capSeconds)}`}</dd></div>
                {current.retestOn && <div><dt className="flex items-center gap-1 font-semibold"><CalendarDays size={15} aria-hidden />{t('benchmarkTraining.retest')}</dt><dd><time dateTime={current.retestOn}>{formatDay(current.retestOn, locale)}</time></dd></div>}
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild><Link to="/plan/frei/neu" state={{ routineDraft: protocol.routine ?? { title: current.title, blocks: [] } }}>
                  <Play size={16} aria-hidden /> {t('benchmarkTraining.repeat')}
                </Link></Button>
                <Button type="button" variant="primary" onClick={() => chooseAttempt(null)} data-testid="benchmark-new-attempt">
                  <ClipboardCheck size={17} aria-hidden /> {t('benchmarkTraining.attemptAdd')}
                </Button>
              </div>
            </Panel>
            <Panel className="mineral-surface p-4">
              <h2 className="mb-2 text-lg font-semibold">{t('benchmarkTraining.compare')}</h2>
              {latest && comparison && reference ? (
                <>
                  <p className="mb-2 text-sm text-ink-secondary">
                    {t('benchmarkTraining.version', { number: latest.protocolVersion })} · {t(`benchmarkTraining.variant.${latest.variant}`)} · {latest.conditions}
                  </p>
                  <dl className="grid gap-2 sm:grid-cols-2" data-testid="benchmark-comparison">
                    <div><dt>{t('benchmarkTraining.best')}</dt><dd className="readout text-xl" data-testid="benchmark-best">{comparison.best ? describeScore(reference, comparison.best) : '–'}</dd></div>
                    <div><dt>{t('benchmarkTraining.previous')}</dt><dd className="readout text-xl" data-testid="benchmark-previous">{comparison.previous ? describeScore(reference, comparison.previous) : '–'}</dd></div>
                  </dl>
                  <p className="mt-2 text-sm text-ink-secondary">{t('benchmarkTraining.compareRule')}</p>
                </>
              ) : <p>{t('benchmarkTraining.noAttempts')}</p>}
            </Panel>
            {attempts.length > 0 && <Panel>
              <PanelHeader title={t('benchmarkTraining.history')} />
              <ul className="divide-y divide-line px-4 pb-3" data-testid="benchmark-history">
                {attempts.map((entry) => {
                  const standard = current.protocols.find(({ version }) => entry.protocolVersion === version)
                  if (!standard) return null
                  return <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold"><time dateTime={entry.day}>{formatDay(entry.day, locale)}</time> · {describeScore(standard, entry)}</p>
                      <p className="break-words text-sm text-ink-secondary">{t('benchmarkTraining.version', { number: entry.protocolVersion })} · {t(`benchmarkTraining.variant.${entry.variant}`)} · {entry.conditions}</p>
                      <details className="mt-1 text-sm text-ink-secondary"><summary className="inline-flex min-h-11 items-center">{t('benchmarkTraining.procedure')}</summary><p className="whitespace-pre-wrap">{standard.procedure}</p></details>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Button type="button" size="sm" variant="ghost" aria-pressed={latest?.id === entry.id} onClick={() => setCompareId(entry.id)}>{t('benchmarkTraining.compare')}</Button>
                      <Button type="button" size="sm" onClick={() => chooseAttempt(entry)}>{t('benchmarkTraining.edit')}</Button>
                    </div>
                  </li>
                })}
              </ul>
            </Panel>}
            <Button type="button" variant="ghost" className="justify-self-start text-critical" onClick={() => { setFeedback(null); setDeleteConfirm(current) }}>{t('benchmarkTraining.delete')}</Button>
          </div>
        )}
      </div>

      <Sheet open={protocolEditor != null} onClose={() => setProtocolEditor(null)} title={t(editorBenchmark ? 'benchmarkTraining.edit' : 'benchmarkTraining.new')} testId="benchmark-protocol">
        <form className="grid gap-3" onSubmit={submitProtocol}>
          <Field label={t('benchmarkTraining.name')}><input name="title" className={fieldStyle} defaultValue={editorBenchmark?.title} maxLength={80} required /></Field>
          <Field label={t('benchmarkTraining.procedure')}><textarea name="procedure" className={areaStyle} defaultValue={editorProtocol?.procedure} maxLength={1200} required /></Field>
          <Field label={t('benchmarkTraining.equipment')}><input name="equipment" className={fieldStyle} defaultValue={editorProtocol?.equipment} maxLength={200} /></Field>
          <Field label={t('benchmarkTraining.standardConditions')}><input name="conditions" className={fieldStyle} defaultValue={editorProtocol?.conditions} maxLength={200} required /></Field>
          <Field label={t('benchmarkTraining.routine')}><select name="routine" className={fieldStyle} defaultValue={editorProtocol?.routine ? '--confirmed' : ''}>
            <option value="">{t('benchmarkTraining.noRoutine')}</option>
            {editorProtocol?.routine && <option value="--confirmed">{editorProtocol.routine.title} · {t('benchmarkTraining.version', { number: editorProtocol.version })}</option>}
            {routines.map((entry) => <option value={entry.id} key={entry.id}>{entry.title}</option>)}
          </select></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('benchmarkTraining.score')}><select className={fieldStyle} name="score" defaultValue={editorProtocol?.score ?? 'time'}>
              {BENCHMARK_SCORES.map((key) => <option key={key} value={key}>{t(`benchmarkTraining.metric.${key}`)}</option>)}
            </select></Field>
            <Field label={t('benchmarkTraining.cap')}><input name="capSeconds" type="number" className={fieldStyle} min={1} max={86400} step={1} defaultValue={editorProtocol?.capSeconds ?? ''} /></Field>
          </div>
          <Field label={t('benchmarkTraining.retest')}><input name="retestOn" type="date" className={fieldStyle} defaultValue={editorBenchmark?.retestOn ?? ''} /></Field>
          {editorBenchmark && <p className="text-sm text-ink-secondary">{t('benchmarkTraining.versionHint')}</p>}
          {feedback === 'error' && <p className="text-critical" role="alert">{t('benchmarkTraining.error')}</p>}
          <Button type="submit" variant="primary">{t('benchmarkTraining.save')}</Button>
        </form>
      </Sheet>

      <Sheet open={attemptEditor != null} onClose={() => setAttemptEditor(null)} title={t('benchmarkTraining.attemptAdd')} testId="benchmark-attempt">
        <form ref={attemptForm} className="grid gap-3" onSubmit={submitAttempt}>
          <Field label={t('benchmarkTraining.date')}><input name="day" type="date" className={fieldStyle} defaultValue={editedAttempt?.day ?? new Date().toISOString().slice(0, 10)} required /></Field>
          <Field label={t('benchmarkTraining.standardConditions')}><input name="conditions" className={fieldStyle} defaultValue={editedAttempt?.conditions ?? protocol?.conditions ?? ''} maxLength={200} required /></Field>
          <Field label={t('benchmarkTraining.variantLabel')}><select name="variant" className={fieldStyle} defaultValue={editedAttempt?.variant ?? 'standard'}>
            {BENCHMARK_VARIANTS.map((key) => <option key={key} value={key}>{t(`benchmarkTraining.variant.${key}`)}</option>)}
          </select></Field>
          <Field label={t('benchmarkTraining.statusLabel')}><select name="status" className={fieldStyle} defaultValue={editedAttempt?.status ?? 'complete'}>
            {BENCHMARK_STATUSES.map((key) => <option key={key} value={key}>{t(`benchmarkTraining.status.${key}`)}</option>)}
          </select></Field>
          <p className="text-sm text-ink-secondary">{t('benchmarkTraining.validationHint')}</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('benchmarkTraining.seconds')}><input name="durationSeconds" type="number" className={fieldStyle} min={1} max={86400} step={1} defaultValue={editedAttempt?.durationSeconds ?? ''} /></Field>
            <Field label={t('benchmarkTraining.metric.reps')}><input name="reps" type="number" className={fieldStyle} min={0} max={25000} step={1} defaultValue={editedAttempt?.reps ?? ''} /></Field>
            <Field label={t('benchmarkTraining.metric.rounds')}><input name="rounds" type="number" className={fieldStyle} min={0} max={1000} step={1} defaultValue={editedAttempt?.rounds ?? ''} /></Field>
            <Field label={t('benchmarkTraining.metric.load')}><input name="loadKg" type="number" className={fieldStyle} min={0} max={1000} step="any" defaultValue={editedAttempt?.loadKg ?? ''} /></Field>
            <Field label={t('benchmarkTraining.metric.distance')}><input name="distanceM" type="number" className={fieldStyle} min="0.01" max={250000} step="any" defaultValue={editedAttempt?.distanceM ?? ''} /></Field>
          </div>
          <Field label={t('benchmarkTraining.linkWorkout')}><select name="workoutId" className={fieldStyle} value={sourceId} onChange={(event) => changeAttemptSource(event.target.value)}>
            <option value="">{t('benchmarkTraining.manual')}</option>
            {editedAttempt?.workoutId && !workouts.some((entry) => entry.id === editedAttempt.workoutId) &&
              <option value={`workout:${editedAttempt.workoutId}`}>{t('competitionLab.missing')}</option>}
            {editedAttempt?.routineResultId && !routineHistory.some((entry) => entry.id === editedAttempt.routineResultId) &&
              <option value={`routine:${editedAttempt.routineResultId}`}>{t('competitionLab.missing')}</option>}
            {[...routineHistory].reverse().filter((entry) => !current?.attempts.some((attempt) => attempt.id !== editedAttempt?.id &&
              (attempt.routineResultId === entry.id || workouts.some((workout) => workout.id === attempt.workoutId && workout.diarySessionId === entry.diarySessionId))))
              .map((entry) => <option key={entry.id} value={`routine:${entry.id}`}>{entry.day} · {entry.title}</option>)}
            {[...workouts].reverse().filter((entry) => (!entry.diarySessionId || editedAttempt?.workoutId === entry.id ||
              !routineHistory.some((routine) => routine.diarySessionId === entry.diarySessionId)) &&
              !current?.attempts.some((attempt) => attempt.id !== editedAttempt?.id && attempt.workoutId === entry.id))
              .map((entry) => <option key={entry.id} value={`workout:${entry.id}`}>{entry.day} · {entry.title}</option>)}
          </select></Field>
          {sourceRoutine && sourceRoutine.timedBlocks.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm text-ink-secondary">
            {sourceRoutine.timedBlocks.map((block, index) => <li key={index}>{[
              block.title, formatDuration(block.seconds), block.timeCapReached ? t('benchmarkTraining.status.capped') : null,
              block.rounds == null ? null : t('benchmarkTraining.roundCount', { count: block.rounds }),
              block.reps == null ? null : t('benchmarkTraining.repCount', { count: block.reps }),
              block.distanceM == null ? null : `${formatNumber(block.distanceM, locale, 0)} m`,
            ].filter(Boolean).join(' · ')}</li>)}
          </ul>}
          {proposal && protocol && sourceRoutine && (
            <section className="space-y-2 rounded-soft border border-line p-3" data-testid="benchmark-retest-proposal">
              <p className="font-semibold">{t('benchmarkTraining.retestProposal', { version: proposal.routineVersion })}</p>
              <p className="text-sm text-ink-secondary">
                {formatDay(proposal.fields.day, locale)} · {describeScore(protocol, { ...proposal.fields, loadKg: null })} · {t(`benchmarkTraining.variant.${proposal.fields.variant}`)}
              </p>
              <p className="text-sm text-ink-secondary">{t('benchmarkTraining.retestProposalHint')}</p>
              <Button type="button" size="sm" onClick={useProposal}>{t('benchmarkTraining.retestProposalUse')}</Button>
              {valuesCopied && <p role="status" className="text-sm text-ink-secondary">{t('benchmarkTraining.retestProposalCopied')}</p>}
            </section>
          )}
          {feedback === 'error' && <p className="text-critical" role="alert">{t('benchmarkTraining.error')}</p>}
          <Button type="submit" variant="primary">{t('benchmarkTraining.save')}</Button>
        </form>
      </Sheet>

      <Sheet open={deleteConfirm != null} onClose={() => setDeleteConfirm(null)} title={t('benchmarkTraining.delete')}>
        <p>{t('benchmarkTraining.deleteWarning')}</p>
        {feedback === 'error' && <p className="text-critical" role="alert">{t('benchmarkTraining.error')}</p>}
        <Button type="button" className="mt-3 text-critical" onClick={() => {
          if (!deleteConfirm || !deleteBenchmark(deleteConfirm)) return setFeedback('error')
          setDeleteConfirm(null)
          setSelectedId(null)
          setFeedback('saved')
        }}>{t('benchmarkTraining.delete')}</Button>
      </Sheet>
    </div>
  )
}
