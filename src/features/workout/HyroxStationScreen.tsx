import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { Field, asNumber, fieldStyle, textValue } from '@/features/benchmarks/fields'
import { HYROX_TRAINING_SEGMENTS, advanceStation, readStationDraft, type HyroxStationDraft } from '@/domain/hyroxStationWorkout'
import { HYROX_STATION_PATH, workoutElapsedS } from '@/domain/activeWorkout'
import { hyroxSegmentLabelKey } from '@/domain/competitionLab'
import { localDay } from '@/domain/calendar'
import { formatClock } from '@/domain/workoutClock'
import { cueDone, unlockCues } from '@/lib/workoutCues'
import { readActiveWorkout } from '@/lib/activeWorkout'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { emptyCompetitionLab } from '@/lib/store/workoutBenchmarkSchema'
import { WorkoutConflict } from './WorkoutConflict'
import { useWorkoutSession } from './useWorkoutSession'

export function HyroxStationScreen() {
  const { activeAthleteId } = useAppData()
  return <StationWorkout key={activeAthleteId} />
}

function StationWorkout() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { activeAthleteId, competitionLab, saveCompetitionLab } = useAppData()
  const title = t('competitionLab.stationPlayer.title')
  const run = useWorkoutSession({ kind: 'clock', title, path: HYROX_STATION_PATH, autoStart: false, instanceId: activeAthleteId })
  const session = run.workout
  const draft = readStationDraft(session?.data)
  const segment = draft ? HYROX_TRAINING_SEGMENTS[draft.index] : null
  const segmentElapsed = draft ? Math.max(0, run.elapsedS - draft.previousElapsed) : 0
  const paused = session?.pausedAt != null
  const [review, setReview] = useState(false)
  const [discard, setDiscard] = useState(false)
  const [feedback, setFeedback] = useState<'saved' | 'error' | null>(null)

  function start(replace = false) {
    unlockCues(locale)
    setFeedback(null)
    const next: HyroxStationDraft = { id: newId(), session: { id: activeAthleteId }, index: 0, previousElapsed: 0, splits: [] }
    if (replace) run.replace(next)
    else run.start(next)
    if (readStationDraft(readActiveWorkout()?.data)?.id !== next.id) setFeedback('error')
  }

  function next(skipped: boolean) {
    const active = readActiveWorkout()
    const current = readStationDraft(active?.data)
    if (!active || active.path !== HYROX_STATION_PATH || active.pausedAt != null || !draft || current?.id !== draft.id || current.index !== draft.index) return
    const advanced = advanceStation(current, workoutElapsedS(active, Date.now()), skipped)
    if (advanced === current) return
    run.setData(advanced)
    if (readStationDraft(readActiveWorkout()?.data)?.index !== advanced.index) {
      setFeedback('error')
      return
    }
    if (!skipped) cueDone()
    if (advanced.index === HYROX_TRAINING_SEGMENTS.length) run.pause()
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || !session) return
    const values = new FormData(event.currentTarget)
    const lab = competitionLab ?? emptyCompetitionLab()
    const baseline = {
      id: draft.id,
      day: localDay(new Date(session.startedAt).toISOString()),
      title: textValue(values, 'title'),
      season: lab.season, format: lab.format, division: lab.division, resultId: null,
      splits: draft.splits.map((split) => ({
        ...split, seconds: asNumber(values, split.segment) ?? split.seconds,
        distanceM: asNumber(values, `${split.segment}Distance`), loadKg: asNumber(values, `${split.segment}Load`),
      })),
    }
    const saved = saveCompetitionLab({ ...lab, baselines: [...lab.baselines.filter((entry) => entry.id !== baseline.id), baseline] }, competitionLab)
    setFeedback(saved ? 'saved' : 'error')
    if (saved) {
      run.clear()
      setReview(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4" data-testid="hyrox-station-player">
      <ScreenHeader eyebrow={t('nav.athletePlan')} title={title} intro={t('competitionLab.stationPlayer.help')} />
      <Button asChild size="sm"><Link to="/wettkampf">{t('benchmarkTraining.competition')}</Link></Button>
      {run.conflict && <WorkoutConflict other={run.conflict} onReplace={() => start(true)} />}
      {feedback && <p role={feedback === 'error' ? 'alert' : 'status'}>{t(`benchmarkTraining.${feedback}`)}</p>}
      {!session && !run.conflict && <Button variant="primary" onClick={() => start()} data-testid="hyrox-clock-start">{t('workout.start')}</Button>}
      {session && draft && <>
        <Panel className="grid gap-4 p-4 sm:p-6">
          {segment && !review && <>
            <p className="text-sm text-ink-secondary">{draft.index + 1} / {HYROX_TRAINING_SEGMENTS.length}</p>
            <h2 className="text-2xl font-semibold" data-testid="hyrox-current">{t(hyroxSegmentLabelKey(segment))}</h2>
            <output className="readout text-5xl" aria-live="off" data-testid="hyrox-clock-time">{formatClock(segmentElapsed)}</output>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" disabled={paused || segmentElapsed < 1} onClick={() => next(false)} data-testid="hyrox-record">{t('competitionLab.stationPlayer.record')}</Button>
              <Button disabled={paused} onClick={() => next(true)} data-testid="hyrox-skip">{t('competitionLab.stationPlayer.skip')}</Button>
              <Button onClick={() => paused ? run.resume() : run.pause()} data-testid="hyrox-pause">{t(paused ? 'workout.resume' : 'workout.pause')}</Button>
            </div>
          </>}
          {draft.splits.length > 0 && !review && <Button className="w-fit" data-testid="hyrox-review" onClick={() => { run.pause(); setReview(true) }}>{t('competitionLab.stationPlayer.review')}</Button>}
          {!discard && <Button className="w-fit" variant="ghost" onClick={() => setDiscard(true)}>{t('workout.discard')}</Button>}
          {discard && <div className="flex flex-wrap gap-2">
            <Button onClick={() => { run.clear(); setDiscard(false); setReview(false); setFeedback(null) }}>{t('workout.discardConfirm')}</Button>
            <Button variant="ghost" onClick={() => setDiscard(false)}>{t('actions.cancel')}</Button>
          </div>}
        </Panel>
        {review && <Panel className="p-4 sm:p-6">
          <form onSubmit={save} className="grid gap-3" data-testid="hyrox-review-form">
            <h2 className="text-xl font-semibold">{t('competitionLab.stationPlayer.review')}</h2>
            <Field label={t('benchmarkTraining.name')}><input name="title" className={fieldStyle} defaultValue={title} required maxLength={80} /></Field>
            {draft.splits.map((split) => <fieldset key={split.segment} className="grid gap-2 rounded-soft border border-line p-3 sm:grid-cols-3">
              <legend className="px-1 text-sm font-medium">{t(hyroxSegmentLabelKey(split.segment))}</legend>
              <Field label={t('benchmarkTraining.seconds')}><input name={split.segment} type="number" className={fieldStyle} min={1} max={86400} step="any" defaultValue={split.seconds} required /></Field>
              <Field label={t('benchmarkTraining.distance')}><input name={`${split.segment}Distance`} type="number" className={fieldStyle} min="0.1" max={250000} step="any" /></Field>
              <Field label={t('benchmarkTraining.load')}><input name={`${split.segment}Load`} type="number" className={fieldStyle} min={0} max={1000} step="any" /></Field>
            </fieldset>)}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="primary" data-testid="hyrox-save">{t('benchmarkTraining.save')}</Button>
              <Button variant="ghost" onClick={() => setReview(false)}>{t('actions.cancel')}</Button>
            </div>
          </form>
        </Panel>}
      </>}
      {session && !draft && <Button onClick={run.clear}>{t('workout.discard')}</Button>}
    </div>
  )
}
