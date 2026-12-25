import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, CircleCheck, Circle, Play, Trash2 } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ReadinessForm } from './ReadinessForm'
import { readinessScore } from '@/domain/readiness'
import { ageAt } from '@/domain/age'
import { ReadinessBreakdown } from './ReadinessBreakdown'
import { Button } from '@/components/ui/Button'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { motivFuer } from '@/data/motive'
import { disciplineById } from '@/data/sportProfiles'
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

  const sport = disciplineById(data.profile.disciplineId)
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

  const selbsteinschaetzung = (
    <div className="mb-4">
      {readinessOpen ? (
        <div className="mb-4">
          <ReadinessForm
            value={assessment.readiness}
            onSave={(readiness) => {
              saveAssessment({ ...assessment, readiness })
              setReadinessOpen(false)
            }}
            onSkip={() => setReadinessOpen(false)}
          />
        </div>
      ) : (
        <ReadinessSummary
          readiness={assessment.readiness}
          ageYears={ageAt(data.profile.birthDate, assessment.performedOn)}
          onOpen={() => setReadinessOpen(true)}
        />
      )}
    </div>
  )

  return (
    <>
      <header className="mb-3">
        <span className="eyebrow block">{t('assessments.dayEyebrow')} / {t(`assessments.status.${assessment.status}`)}</span>
        <h1 className="font-display text-[32px] leading-[1.12] font-bold hyphens-auto [overflow-wrap:anywhere] sm:text-[40px]">
          {assessment.title ?? formatDate(assessment.performedOn, locale)}
        </h1>
      </header>

      {/* Entwurf 009: Bildband, Stand, Auswertung. */}
      <PhotoHero short className="mb-3" motiv={motivFuer({ sport: data.profile.disciplineId, ansicht: 'held' })} chip={sport ? pick(sport.name, locale) : undefined} title={t('assessments.yourDay')} />

      <Panel className="mb-3 p-[18px]">
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[14px] font-semibold">
          {formatDate(assessment.performedOn, locale)}
          <span className="text-accent-text">
            {t('assessments.testsDone', {
              done: progress.completed.length + progress.additional.length,
              planned: progress.planned.length,
            })}
          </span>
        </p>
        <div
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('assessments.progress')}
          className="mt-3 h-2 w-full overflow-hidden rounded-pill bg-[var(--k-progress-track)]"
        >
          <div className="h-full rounded-pill bg-[var(--k-progress)] transition-[width]" style={{ width: `${progress.percent}%` }} />
        </div>
      </Panel>

      {assessment.status === 'completed' && (
        <Button asChild variant="primary" size="lg" className="mb-5 w-full">
          <Link to={`/diagnostik/${assessment.id}/abschluss`}>
            {t('assessments.showSummary')}
            <ArrowRight size={18} aria-hidden />
          </Link>
        </Button>
      )}

      {/* Selbsteinschätzung vor dem Testen: offen steht sie vor dem Testplan (danach nicht mehr ehrlich erhebbar), abgeschlossen dahinter. */}
      {assessment.status !== 'completed' && selbsteinschaetzung}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5 [&>*]:min-w-0">
        <Panel className="md:col-span-2 lg:col-span-3">
          <PanelHeader title={t('assessments.plan')} note={t('assessments.planHint')} />
          <ul>
            {rows.map((slug) => {
              const test = getTest(slug)
              const result = resultFor(slug)
              if (!test) return null
              return (
                <li key={slug} className="border-t border-line first:border-t-0">
                  <div className="flex min-h-16 items-center gap-3 px-[18px] py-3">
                    {result ? (
                      <CircleCheck size={18} className="shrink-0 text-good" aria-hidden />
                    ) : (
                      <Circle size={18} className="shrink-0 text-ink-muted" aria-hidden />
                    )}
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

        <div className="space-y-4 lg:col-span-2">
          <Panel>
            <PanelHeader title={t('assessments.coverage')} />
            <ul className="space-y-1.5 px-4 py-4">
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

          <Panel>
            <PanelHeader title={t('assessments.finishTitle')} />
            <div className="space-y-3 px-4 py-4">
              {assessment.status === 'completed' ? (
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
                  <Button
                    variant="primary"
                    size="md"
                    className="w-full"
                    disabled={results.length === 0}
                    aria-describedby={results.length === 0 ? 'abschluss-grund' : undefined}
                    onClick={finish}
                  >
                    <Check size={15} strokeWidth={2.5} aria-hidden />
                    {t('assessments.finish')}
                  </Button>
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
          {assessment.status === 'completed' && selbsteinschaetzung}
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
    <div className="panel mb-4 px-[18px] py-3" data-testid="readiness-summary">
      <div className="flex flex-wrap items-center gap-3">
        <span className="label-tag">{t('readiness.title')}</span>
        {score.score == null && <span className="text-[13px] text-ink-secondary">{t('readiness.notRecorded')}</span>}
        <Button variant="ghost" size="sm" className="ml-auto" onClick={onOpen}>
          {score.score == null ? t('readiness.record') : t('actions.edit')}
        </Button>
      </div>
      <ReadinessBreakdown readiness={readiness} ageYears={ageYears} className="mt-2" />
    </div>
  )
}
