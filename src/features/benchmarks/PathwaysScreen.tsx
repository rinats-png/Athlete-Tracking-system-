import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/Panel'
import { Sheet } from '@/components/ui/Sheet'
import { getTest } from '@/data/testCatalog'
import { coreSlugs, disciplineById } from '@/data/sportProfiles'
import type { ManualPathway } from '@/domain/competitionLab'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { useAppData } from '@/lib/store/AppDataProvider'
import { emptyCompetitionLab } from '@/lib/store/workoutBenchmarkSchema'
import { newId } from '@/lib/store/localStore'
import { formatDate } from '@/lib/format'
import { Field, fieldStyle, formatDay, textValue } from './fields'

export function PathwaysScreen() {
  const { activeAthleteId } = useAppData()
  return <PathwaysBody key={activeAthleteId} />
}

function PathwaysBody() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, competitionLab, saveCompetitionLab, trainingBlocks } = useAppData()
  const lab = competitionLab ?? emptyCompetitionLab()
  const discipline = disciplineById(data.profile.disciplineId)
  const [editor, setEditor] = useState<{ pathway: ManualPathway | null } | null>(null)
  const [feedback, setFeedback] = useState<'error' | 'saved' | null>(null)
  const editing = editor?.pathway
  const candidateSlugs = new Set(discipline ? coreSlugs(discipline) : [])
  if (editing?.nextTestSlug) candidateSlugs.add(editing.nextTestSlug)
  const candidates = [...candidateSlugs].flatMap((slug) => {
    const test = getTest(slug)
    return test ? [{ slug, name: pick(test.name, locale) }] : []
  })

  function persistPathway(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const pathway: ManualPathway = {
      id: editing?.id ?? newId(), title: textValue(values, 'title'),
      basisId: textValue(values, 'basisId') || null, linkedBlockId: textValue(values, 'linkedBlockId') || null,
      retestOn: textValue(values, 'retestOn') || null, nextTestSlug: textValue(values, 'nextTestSlug') || null,
      completionOn: textValue(values, 'completionOn') || null, retestedOn: textValue(values, 'retestedOn') || null,
    }
    const ok = saveCompetitionLab({
      ...lab, pathways: [...lab.pathways.filter((entry) => entry.id !== pathway.id), pathway],
    }, competitionLab)
    setFeedback(ok ? 'saved' : 'error')
    if (ok) setEditor(null)
  }

  return (
    <div data-testid="training-pathways" className="space-y-5">
      <ScreenHeader eyebrow={t('nav.athletePlan')} title={t('competitionLab.pathways')} intro={t('competitionLab.pathwayIntro')} />
      <p className="text-sm text-ink-secondary">{t('benchmarkTraining.deviceOnly')}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="primary" onClick={() => { setFeedback(null); setEditor({ pathway: null }) }}>
          <Plus aria-hidden size={18} /> {t('competitionLab.addPathway')}
        </Button>
        <Button asChild><Link to="/plan/waehlen">{t('competitionLab.planOptions')}</Link></Button>
        <Button asChild><Link to="/wettkampf">{t('benchmarkTraining.competition')}</Link></Button>
      </div>
      {feedback && !editor && <p role={feedback === 'error' ? 'alert' : 'status'}>{t(`benchmarkTraining.${feedback}`)}</p>}
      {lab.pathways.length === 0 && <Panel className="p-4">{t('competitionLab.noPathway')}</Panel>}
      <div className="grid gap-4 lg:grid-cols-2">
        {lab.pathways.map((pathway) => {
          const basis = lab.baselines.find((entry) => entry.id === pathway.basisId)
          const block = trainingBlocks.find((entry) => entry.id === pathway.linkedBlockId)
          const nextTest = pathway.nextTestSlug ? getTest(pathway.nextTestSlug) : undefined
          const evidence = nextTest && data.results.filter((result) => result.testSlug === nextTest.slug)
            .sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0]
          return <Panel className="grid gap-3 p-4" key={pathway.id} id={`pathway-${encodeURIComponent(pathway.id)}`}>
            <div className="flex items-start justify-between gap-2">
              <h2 className="break-words text-lg font-semibold">{pathway.title}</h2>
              <Button type="button" size="sm" onClick={() => { setFeedback(null); setEditor({ pathway }) }}>{t('benchmarkTraining.edit')}</Button>
            </div>
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-ink-secondary">{t('competitionLab.basis')}</dt><dd>{basis?.title ?? t('competitionLab.missing')}</dd></div>
              <div><dt className="text-ink-secondary">{t('competitionLab.block')}</dt><dd>{block ? `${block.name || formatDay(block.startDay, locale)} · ${t('competitionLab.loggedSessions', { count: block.completions.length })}` : t('competitionLab.missing')}</dd></div>
              <div><dt className="text-ink-secondary">{t('competitionLab.retestPlan')}</dt><dd>{pathway.retestOn ? formatDay(pathway.retestOn, locale) : t('competitionLab.missing')}</dd></div>
              <div><dt className="text-ink-secondary">{t('competitionLab.completion')}</dt><dd>{pathway.completionOn ? formatDay(pathway.completionOn, locale) : t('competitionLab.missing')}</dd></div>
              <div><dt className="text-ink-secondary">{t('competitionLab.retested')}</dt><dd>{pathway.retestedOn ? formatDay(pathway.retestedOn, locale) : t('competitionLab.missing')}</dd></div>
              {nextTest && <div><dt className="text-ink-secondary">{t('competitionLab.lastTest')}</dt><dd>{evidence ? formatDate(evidence.performedAt, locale) : t('competitionLab.missing')}</dd></div>}
            </dl>
            {nextTest && <Button asChild size="sm" className="w-fit"><Link to={`/tests/${nextTest.slug}/details`}>{pick(nextTest.name, locale)}</Link></Button>}
          </Panel>
        })}
      </div>
      <Sheet open={editor != null} title={t(editing ? 'competitionLab.editPathway' : 'competitionLab.addPathway')} onClose={() => setEditor(null)}>
        {editor && <form className="grid gap-4" onSubmit={persistPathway}>
          <Field label={t('benchmarkTraining.name')}><input name="title" className={fieldStyle} maxLength={80} defaultValue={editing?.title ?? ''} required /></Field>
          <Field label={t('competitionLab.basis')}><select name="basisId" className={fieldStyle} defaultValue={editing?.basisId ?? ''}>
            <option value="">{t('competitionLab.missing')}</option>
            {lab.baselines.map((entry) => <option value={entry.id} key={entry.id}>{entry.title} · {formatDay(entry.day, locale)}</option>)}
          </select></Field>
          <Field label={t('competitionLab.block')}><select name="linkedBlockId" className={fieldStyle} defaultValue={editing?.linkedBlockId ?? ''}>
            <option value="">{t('competitionLab.missing')}</option>
            {trainingBlocks.map((entry) => <option value={entry.id} key={entry.id}>{entry.name || formatDay(entry.startDay, locale)}</option>)}
          </select></Field>
          <Field label={t('competitionLab.nextTest')}><select name="nextTestSlug" className={fieldStyle} defaultValue={editing?.nextTestSlug ?? ''}>
            <option value="">{t('competitionLab.missing')}</option>
            {candidates.map((entry) => <option value={entry.slug} key={entry.slug}>{entry.name}</option>)}
          </select></Field>
          <Field label={t('competitionLab.retestPlan')}><input name="retestOn" className={fieldStyle} type="date" defaultValue={editing?.retestOn ?? ''} /></Field>
          <Field label={t('competitionLab.completion')}><input name="completionOn" className={fieldStyle} type="date" defaultValue={editing?.completionOn ?? ''} /></Field>
          <Field label={t('competitionLab.retested')}><input name="retestedOn" className={fieldStyle} type="date" defaultValue={editing?.retestedOn ?? ''} /></Field>
          {feedback === 'error' && <p role="alert">{t('benchmarkTraining.error')}</p>}
          <Button type="submit" variant="primary">{t('benchmarkTraining.save')}</Button>
        </form>}
      </Sheet>
    </div>
  )
}
