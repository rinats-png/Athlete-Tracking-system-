import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Sheet } from '@/components/ui/Sheet'
import { getTest } from '@/data/testCatalog'
import { coreSlugs, disciplineById } from '@/data/sportProfiles'
import { axisLabel } from '@/data/profileAxes'
import { availableTrainingDays } from '@/domain/trainingContext'
import { pick } from '@/i18n/pick'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { emptyCompetitionLab } from '@/lib/store/workoutBenchmarkSchema'
import { formatDate, formatDuration, formatNumber } from '@/lib/format'
import { HYROX_SEGMENTS, SPLIT_SOURCES, baselineFromSimulation, hyroxSegmentLabelKey, observedRaceTotal, type RaceBaseline, type RaceSplit } from '@/domain/competitionLab'
import { HYROX_STATION_PATH } from '@/domain/activeWorkout'
import { Field, asNumber, fieldStyle, formatDay, textValue } from './fields'

export function CompetitionScreen() {
  const { activeAthleteId } = useAppData()
  return <CompetitionBody key={activeAthleteId} />
}

function CompetitionBody() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, competitionLab, saveCompetitionLab, trainingContext } = useAppData()
  const lab = competitionLab ?? emptyCompetitionLab()
  const [profileOpen, setProfileOpen] = useState(false)
  const [editor, setEditor] = useState<{ baseline: RaceBaseline | null } | null>(null)
  const [feedback, setFeedback] = useState<'error' | 'saved' | null>(null)
  const candidate = [...data.results].filter((result) => result.testSlug === 'hyrox_simulation' &&
    !lab.baselines.some((baseline) => baseline.resultId === result.id))
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0]
  const simulation = candidate && baselineFromSimulation(candidate, t('competitionLab.simulation'), lab)

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const next = {
      ...lab, season: textValue(values, 'season'), format: textValue(values, 'format'),
      division: textValue(values, 'division'), goalSeconds: asNumber(values, 'goalSeconds'),
    }
    const ok = saveCompetitionLab(next, competitionLab)
    setFeedback(ok ? 'saved' : 'error')
    if (ok) setProfileOpen(false)
  }

  function storeBaseline(baseline: RaceBaseline) {
    const ok = saveCompetitionLab({
      ...lab, baselines: [...lab.baselines.filter((entry) => entry.id !== baseline.id), baseline],
    }, competitionLab)
    setFeedback(ok ? 'saved' : 'error')
    if (ok) setEditor(null)
  }

  function saveBaseline(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const previous = editor?.baseline
    const splits: RaceSplit[] = HYROX_SEGMENTS.flatMap((segment) => {
      const seconds = asNumber(values, segment)
      const source = textValue(values, `${segment}Source`) as RaceSplit['source']
      if (seconds == null) return []
      return [{
        segment, seconds, source,
        distanceM: asNumber(values, `${segment}Distance`),
        loadKg: asNumber(values, `${segment}Load`),
        context: textValue(values, `${segment}Context`),
      }]
    })
    storeBaseline({
      id: previous?.id ?? newId(), title: textValue(values, 'title'), day: textValue(values, 'day'),
      season: previous?.season ?? lab.season, format: previous?.format ?? lab.format,
      division: previous?.division ?? lab.division, resultId: previous?.resultId ?? null, splits,
    })
  }

  const competition = data.profile.competition
  const discipline = disciplineById(data.profile.disciplineId)
  const tests = discipline ? coreSlugs(discipline).flatMap((slug) => getTest(slug) ?? []) : []
  const testGear = trainingContext?.testGear
  const testsWithResults = new Map(tests.map((test) => [test.slug, [...data.results]
    .filter((result) => result.testSlug === test.slug && result.score != null)
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0]]))
  const days = availableTrainingDays(trainingContext)
  const workoutTime = trainingContext?.minutes
  const editing = editor?.baseline
  const baselineEntries = [...lab.baselines].sort((a, b) => b.day.localeCompare(a.day))

  return (
    <div data-testid="competition-lab" className="space-y-5">
      <ScreenHeader eyebrow={t('nav.athletePlan')} title={t('benchmarkTraining.competition')} intro={t('competitionLab.intro')} />
      <p className="text-sm text-ink-secondary">{t('benchmarkTraining.deviceOnly')}</p>
      {feedback && !profileOpen && !editor && <p role={feedback === 'error' ? 'alert' : 'status'}>{t(`benchmarkTraining.${feedback}`)}</p>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel className="grid gap-3 p-4">
          <PanelHeader className="!p-0" title={t('competitionLab.profile')} />
          <p>{competition ? `${competition.name || t('benchmarkTraining.competition')} · ${formatDay(competition.on, locale)}` : t('competitionLab.noEvent')}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm"><Link to="/profil">{t('competitionLab.editEvent')}</Link></Button>
            <Button type="button" size="sm" onClick={() => { setFeedback(null); setProfileOpen(true) }}>{t('competitionLab.editProfile')}</Button>
          </div>
          <dl className="grid gap-1 text-sm">
            {days != null && <div className="flex flex-wrap gap-2"><dt className="text-ink-secondary">{t('atmosphere.context.days')}</dt><dd className="tabular">{days.length}</dd></div>}
            {workoutTime != null && <div className="flex flex-wrap gap-2"><dt className="text-ink-secondary">{t('atmosphere.context.minutes')}</dt><dd className="tabular">{workoutTime} min</dd></div>}
            {(['season', 'format', 'division'] as const).map((field) => lab[field] && <div key={field} className="flex flex-wrap gap-2"><dt className="text-ink-secondary">{t(`competitionLab.${field}`)}</dt><dd>{lab[field]}</dd></div>)}
            {lab.goalSeconds != null && <div className="flex flex-wrap gap-2"><dt className="text-ink-secondary">{t('competitionLab.goal')}</dt><dd className="tabular">{formatDuration(lab.goalSeconds)}</dd></div>}
          </dl>
        </Panel>
        <Panel className="grid gap-3 p-4" data-testid="competition-no-forecast">
          <PanelHeader className="!p-0" title={t('competitionLab.noForecast')} />
          <p className="text-sm text-ink-secondary">{t('competitionLab.forecastLimits')}</p>
          <Button asChild size="sm" className="w-fit"><Link to="/plan/pfade">{t('competitionLab.pathways')}</Link></Button>
        </Panel>
      </div>
      {discipline && <Panel className="grid gap-3 p-4">
        <PanelHeader className="!p-0" title={pick(discipline.name, locale)} subtitle={discipline.axisIds.map((id) => axisLabel(id, t, locale)).join(' · ')} />
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {tests.map((test) => {
            const result = testsWithResults.get(test.slug)
            const lacksGear = testGear != null && test.equipmentIds.some((group) => !group.some((id) => testGear.includes(id)))
            return <li key={test.slug} className="min-w-0 rounded-soft border border-line p-2 text-sm">
              <Link to={`/tests/${test.slug}/details`} className="flex min-h-11 items-center font-medium text-accent-text">{pick(test.name, locale)}</Link>
              <p className="text-ink-secondary">{result?.score != null ? `${formatNumber(result.score, locale)} ${test.primaryUnit} · ${formatDate(result.performedAt, locale)}` : t('competitionLab.missing')}</p>
              {lacksGear && <p className="mt-1 text-ink-secondary">{t('competitionLab.gearMissing')}</p>}
            </li>
          })}
        </ul>
      </Panel>}
      <section aria-labelledby="split-section-title" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="split-section-title" className="text-xl font-semibold">{t('competitionLab.hyrox')}</h2>
          <Button type="button" data-testid="competition-add-baseline" variant="primary" onClick={() => { setFeedback(null); setEditor({ baseline: null }) }}>
            <Plus aria-hidden size={18} /> {t('competitionLab.addBaseline')}
          </Button>
        </div>
        <p className="max-w-3xl text-sm text-ink-secondary">{t('competitionLab.splitHelp')}</p>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm"><Link to={HYROX_STATION_PATH} data-testid="competition-station-player">{t('competitionLab.stationPlayer.title')}</Link></Button>
          <Button asChild size="sm"><Link to="/tests/hyrox_simulation/details">{t('competitionLab.simulation')}</Link></Button>
          {simulation && <Button type="button" size="sm" onClick={() => storeBaseline({ ...simulation, id: newId() })}>
            {t('competitionLab.copySimulation')} · {formatDay(simulation.day, locale)}
          </Button>}
        </div>
        {baselineEntries.length === 0 && <Panel className="p-4">{t('competitionLab.empty')}</Panel>}
        {baselineEntries.map((baseline) => {
          const total = observedRaceTotal(baseline)
          return <Panel className="p-4" key={baseline.id} data-testid="competition-baseline">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="break-words text-lg font-semibold">{baseline.title}</h3>
                <p className="text-sm text-ink-secondary">{[formatDay(baseline.day, locale), baseline.season, baseline.format, baseline.division].filter(Boolean).join(' · ')}</p>
              </div>
              {baseline.resultId == null && <Button type="button" size="sm" onClick={() => { setFeedback(null); setEditor({ baseline }) }}>{t('benchmarkTraining.edit')}</Button>}
            </div>
            <p className="my-3" data-testid="competition-split-coverage">{t('competitionLab.coverage', { count: baseline.splits.length, total: HYROX_SEGMENTS.length })}</p>
            {total == null ? <p className="text-sm text-ink-secondary">{t('competitionLab.noTotal')}</p> : (
              <p className="tabular font-semibold">{t('competitionLab.observed')} · {formatDuration(Math.round(total))}</p>
            )}
            <details className="mt-3">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">{t('competitionLab.details')}</summary>
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {HYROX_SEGMENTS.map((segment) => {
                  const value = baseline.splits.find((split) => split.segment === segment)
                  return <div key={segment} className="rounded-soft border border-line p-2 text-sm">
                    <dt className="font-medium">{t(hyroxSegmentLabelKey(segment))}</dt>
                    <dd className="tabular text-ink-secondary">{value ? `${formatDuration(Math.round(value.seconds))} · ${t(`competitionLab.source.${value.source}`)}` : t('competitionLab.missing')}</dd>
                    {value && (value.loadKg != null || value.distanceM != null || value.context) && <dd className="break-words text-ink-secondary">{[value.distanceM == null ? '' : `${value.distanceM} m`, value.loadKg == null ? '' : `${value.loadKg} kg`, value.context].filter(Boolean).join(' · ')}</dd>}
                  </div>
                })}
              </dl>
            </details>
          </Panel>
        })}
      </section>
      <Sheet open={profileOpen} title={t('competitionLab.editProfile')} onClose={() => setProfileOpen(false)}>
        <form className="grid gap-4" onSubmit={saveSettings}>
          <Field label={t('competitionLab.season')}><input name="season" className={fieldStyle} maxLength={40} defaultValue={lab.season} /></Field>
          <Field label={t('competitionLab.format')}><input name="format" className={fieldStyle} maxLength={80} defaultValue={lab.format} /></Field>
          <Field label={t('competitionLab.division')}><input name="division" className={fieldStyle} maxLength={80} defaultValue={lab.division} /></Field>
          <Field label={t('competitionLab.goalSeconds')}><input name="goalSeconds" className={fieldStyle} type="number" min={1} max={86400} defaultValue={lab.goalSeconds ?? ''} /></Field>
          {feedback === 'error' && <p role="alert">{t('benchmarkTraining.error')}</p>}
          <Button type="submit" variant="primary">{t('benchmarkTraining.save')}</Button>
        </form>
      </Sheet>
      <Sheet open={editor != null} title={t(editing ? 'competitionLab.editBaseline' : 'competitionLab.addBaseline')} onClose={() => setEditor(null)}>
        {editor && <form className="grid gap-4" onSubmit={saveBaseline}>
          <Field label={t('benchmarkTraining.name')}><input name="title" className={fieldStyle} defaultValue={editing?.title} maxLength={80} required /></Field>
          <Field label={t('benchmarkTraining.date')}><input name="day" type="date" className={fieldStyle} defaultValue={editing?.day ?? new Date().toISOString().slice(0, 10)} required /></Field>
          <p className="text-sm text-ink-secondary">{t('competitionLab.splitHelp')}</p>
          {HYROX_SEGMENTS.map((segment) => {
            const value = editing?.splits.find((part) => part.segment === segment)
            return <fieldset key={segment} className="grid gap-2 rounded-soft border border-line p-3">
              <legend className="px-1 text-sm font-semibold">{t(hyroxSegmentLabelKey(segment))}</legend>
              <div className="grid grid-cols-2 gap-2">
                <Field label={t('benchmarkTraining.seconds')}><input name={segment} type="number" className={fieldStyle} min={1} max={86400} step="any" defaultValue={value?.seconds ?? ''} /></Field>
                <Field label={t('competitionLab.sourceLabel')}><select name={`${segment}Source`} className={fieldStyle} defaultValue={value?.source ?? ''}>
                  <option value="">{t('competitionLab.missing')}</option>
                  {SPLIT_SOURCES.map((source) => <option value={source} key={source}>{t(`competitionLab.source.${source}`)}</option>)}
                </select></Field>
              </div>
              <details className="group text-sm text-ink-secondary">
                <summary className="flex min-h-11 cursor-pointer items-center gap-2">
                  <ChevronDown size={16} aria-hidden className="group-open:rotate-180" />
                  {t('benchmarkTraining.standardConditions')}
                </summary>
                <div className="grid grid-cols-2 gap-2">
                  <Field label={t('benchmarkTraining.distance')}><input name={`${segment}Distance`} type="number" className={fieldStyle} min="0.1" max={250000} step="any" defaultValue={value?.distanceM ?? ''} /></Field>
                  <Field label={t('benchmarkTraining.load')}><input name={`${segment}Load`} type="number" className={fieldStyle} min={0} max={1000} step="any" defaultValue={value?.loadKg ?? ''} /></Field>
                </div>
                <Field label={t('benchmarkTraining.conditions')}><input className={fieldStyle} name={`${segment}Context`} maxLength={200} defaultValue={value?.context ?? ''} /></Field>
              </details>
            </fieldset>
          })}
          {feedback === 'error' && <p role="alert">{t('competitionLab.baselineError')}</p>}
          <Button type="submit" variant="primary">{t('benchmarkTraining.save')}</Button>
        </form>}
      </Sheet>
    </div>
  )
}
