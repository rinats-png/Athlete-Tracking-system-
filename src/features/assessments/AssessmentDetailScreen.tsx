import { testThumbImage } from '@/data/testImages'
import { RowThumb } from '@/components/ui/Row'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Check, CircleCheck, Circle, Play, Trash2 } from 'lucide-react'
import { HeroProgress, TrainingHero } from '@/features/plan/TrainingHero'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ReadinessForm } from './ReadinessForm'
import { readinessScore } from '@/domain/readiness'
import { ageAt } from '@/domain/age'
import { ReadinessBreakdown } from './ReadinessBreakdown'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import {
  assessmentProgress,
  coveredDimensions,
  missingDimensions,
  resultsForAssessment,
} from '@/domain/assessment'
import { getTest } from '@/data/testCatalog'
import { formatDate } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { cn } from '@/lib/utils'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'

/**
 * Laufende Diagnostik.
 *
 * Ein Termin ist eine Liste offener Messungen, kein Formular. Der Screen zeigt
 * durchgehend, was noch fehlt, und lässt jeden Test einzeln starten — eine
 * Diagnostik zieht sich über Stunden oder zwei Tage, und die App muss den
 * Zwischenstand aushalten, ohne dass etwas verloren geht.
 */
export function AssessmentDetailScreen() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { data, saveAssessment, deleteAssessment } = useAppData()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [readinessOpen, setReadinessOpen] = useState(false)

  const assessment = data.assessments.find((a) => a.id === id)
  if (!assessment) {
    return (
      <Panel className="p-6">
        <h1 className="section-title">{t('assessments.notFound')}</h1>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to="/diagnostik">{t('assessments.back')}</Link>
        </Button>
      </Panel>
    )
  }

  const results = resultsForAssessment(data, assessment.id)
  const progress = assessmentProgress(assessment, results)
  const covered = coveredDimensions(results)
  const missing = missingDimensions(results)
  const resultFor = (slug: string) => results.find((r) => r.testSlug === slug)

  const finish = () => {
    saveAssessment({
      ...assessment,
      status: 'completed',
      completedAt: new Date().toISOString(),
    })
    navigate(`/diagnostik/${assessment.id}/abschluss`)
  }

  const reopen = () =>
    saveAssessment({ ...assessment, status: 'in_progress', completedAt: null })

  const rows = [...progress.planned, ...progress.additional]
  const completed = assessment.status === 'completed'
  const next = completed ? undefined : progress.open.map(getTest).find((test) => test != null)
  const doneText = t('assessments.testsDone', {
    done: progress.completed.length + progress.additional.length,
    planned: progress.planned.length,
  })
  // Eine Hauptaktion: nächste Messung, sonst abschliessen, danach die Auswertung.
  const action = completed
    ? { to: `/diagnostik/${assessment.id}/abschluss`, go: t('assessments.showSummary') }
    : next
      ? { to: `/tests/${next.slug}?diagnostik=${assessment.id}`, go: t('assessments.measure') }
      : results.length > 0
        ? { onGo: finish, go: t('assessments.finish') }
        : { to: `/tests?diagnostik=${assessment.id}`, go: t('assessments.addTest') }
  const finishInHero = !completed && !next && results.length > 0

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/diagnostik">
          <ArrowLeft size={14} aria-hidden />
          {t('assessments.back')}
        </Link>
      </Button>

      <header className="mb-4">
        <span className="eyebrow block">{t(`assessments.status.${assessment.status}`)}</span>
        <h1 className="font-display text-[32px] leading-[1.12] font-bold hyphens-auto [overflow-wrap:anywhere] sm:text-[40px]">
          {assessment.title ?? formatDate(assessment.performedOn, locale)}
        </h1>
      </header>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-5 lg:items-start">
        <div className="contents lg:col-span-3 lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
          <div className="order-1 min-w-0">
            <TrainingHero
              testId="assessment-hero"
              chip={formatDate(assessment.performedOn, locale)}
              title={doneText}
              sub={next ? pick(next.name, locale) : undefined}
              {...action}
            >
              <HeroProgress done={progress.percent} total={100} label={t('assessments.progress')} />
            </TrainingHero>
          </div>

          <Panel className="order-3">
            <PanelHeader title={t('assessments.plan')} note={t('assessments.planHint')} />
          <ul>
            {rows.map((slug) => {
              const test = getTest(slug)
              const result = resultFor(slug)
              if (!test) return null
              return (
                <li key={slug} className="border-t border-line first:border-t-0">
                  <div className="flex min-h-16 items-center gap-3 px-[18px] py-3">
                    <span className="relative flex shrink-0" aria-hidden>
                      <RowThumb image={testThumbImage(slug)} />
                      {result ? (
                        <CircleCheck size={18} className="absolute -right-1 -bottom-1 rounded-full bg-surface text-good" />
                      ) : (
                        <Circle size={18} className="absolute -right-1 -bottom-1 rounded-full bg-surface text-ink-muted" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] leading-snug font-semibold hyphens-auto [overflow-wrap:anywhere]">{pick(test.name, locale)}</span>
                      <span className="block text-[12px] text-ink-muted">
                        {t(`dimensions.${test.dimension}`)}
                        {progress.additional.includes(slug) && ` · ${t('assessments.unplanned')}`}
                      </span>
                      {result && <OutdatedMark result={result} />}
                    </span>
                    {result ? (
                      <span className="readout shrink-0 text-[14px] tabular-nums">
                        {formatResultValue(result, locale, data.profile.unitSystem)}
                      </span>
                    ) : (
                      <Button asChild variant="outline" size="sm" className="shrink-0">
                        <Link to={`/tests/${slug}?diagnostik=${assessment.id}`}>
                          <Play size={13} aria-hidden />
                          {t('assessments.measure')}
                        </Link>
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="border-t border-line px-4 py-3">
            <Button asChild variant="ghost" size="sm">
              <Link to={`/tests?diagnostik=${assessment.id}`}>{t('assessments.addTest')}</Link>
            </Button>
          </div>
        </Panel>
        </div>

        <div className="contents lg:col-span-2 lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
      {/* Selbsteinschätzung vor dem Testen. Sie steht vor dem Testplan,
          weil sie danach nicht mehr ehrlich erhebbar ist — wer schon
          gemessen hat, weiss, wie der Tag gelaufen ist. */}
          <div className="order-2 min-w-0">
            {readinessOpen ? (
              <ReadinessForm
                value={assessment.readiness}
                onSave={(readiness) => {
                  saveAssessment({ ...assessment, readiness })
                  setReadinessOpen(false)
                }}
                onSkip={() => setReadinessOpen(false)}
              />
            ) : (
              <ReadinessSummary
                readiness={assessment.readiness}
                ageYears={ageAt(data.profile.birthDate, assessment.performedOn)}
                onOpen={() => setReadinessOpen(true)}
              />
            )}
          </div>

          <Panel className="order-4">
            <PanelHeader title={t('assessments.coverage')} />
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-3 gap-y-1.5 px-4 pt-1 pb-4">
              {[...covered, ...missing].map((dimension) => (
                <li key={dimension} className="flex items-center gap-2 text-[13px]">
                  <span
                    aria-hidden
                    className={cn(
                      'inline-block h-2 w-2 shrink-0 rounded-full',
                      covered.includes(dimension) ? 'bg-[var(--k-green)]' : 'bg-[var(--k-track)]',
                    )}
                  />
                  <span className={covered.includes(dimension) ? '' : 'text-ink-muted'}>
                    {t(`dimensions.${dimension}`)}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel className="order-5">
            <PanelHeader title={t('assessments.finishTitle')} />
            <div className="space-y-3 px-4 py-4">
              {completed ? (
                <>
                  <p className="text-[13px] text-ink-secondary">{t('assessments.finishedHint')}</p>
                  <Button variant="ghost" size="sm" className="w-full" onClick={reopen}>
                    {t('assessments.reopen')}
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-[13px] text-ink-secondary">
                    {progress.open.length > 0
                      ? t('assessments.finishEarly', { count: progress.open.length })
                      : t('assessments.finishReady')}
                  </p>
                  {/* Vorzeitig abschliessen bleibt möglich, als leise Taste. */}
                  {!finishInHero && (
                    <Button
                      variant="outline"
                      size="md"
                      className="w-full"
                      disabled={results.length === 0}
                      aria-describedby={results.length === 0 ? 'abschluss-grund' : undefined}
                      onClick={finish}
                    >
                      <Check size={15} strokeWidth={2.5} aria-hidden />
                      {t('assessments.finish')}
                    </Button>
                  )}
                  {results.length === 0 && (
                    <p id="abschluss-grund" className="text-[13px] text-ink-secondary">
                      {t('assessments.finishNeedsResult')}
                    </p>
                  )}
                </>
              )}

              {confirmDelete ? (
                <div className="rounded-[var(--radius-md)] bg-critical/10 px-4 py-3">
                  <p className="text-[12px] leading-snug text-ink-secondary">
                    {t('assessments.deleteHint')}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        deleteAssessment(assessment.id)
                        navigate('/diagnostik')
                      }}
                    >
                      {t('assessments.deleteConfirm')}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                      {t('actions.cancel')}
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="ghost" size="sm" className="w-full" onClick={() => setConfirmDelete(true)}>
                  <Trash2 size={13} aria-hidden />
                  {t('assessments.delete')}
                </Button>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}

/**
 * Die Selbsteinschätzung, solange das Formular zu ist.
 *
 * Zuerst die einzelnen Angaben, die Zusammenfassung darunter und immer mit
 * der Zahl der Angaben: 82 % aus einer Antwort und 82 % aus sechs sind nicht
 * dieselbe Aussage — und welche Angabe den Wert drückt, sieht man nur an den
 * Komponenten.
 */
function ReadinessSummary({
  readiness,
  onOpen,
  ageYears,
}: {
  ageYears: number | null
  readiness: import('@/lib/store/localStore').StoredAssessment['readiness']
  onOpen: () => void
}) {
  const { t } = useTranslation()
  const score = readinessScore(readiness)

  return (
    <div className="panel px-[18px] py-3" data-testid="readiness-summary">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <span className="label-tag block">{t('readiness.title')}</span>
          {score.score == null && <span className="block text-[13px] text-ink-secondary">{t('readiness.notRecorded')}</span>}
        </div>
        <Button variant="ghost" size="sm" className="shrink-0" onClick={onOpen}>
          {score.score == null ? t('readiness.record') : t('actions.edit')}
        </Button>
      </div>
      <ReadinessBreakdown readiness={readiness} ageYears={ageYears} className="mt-2" />
    </div>
  )
}
