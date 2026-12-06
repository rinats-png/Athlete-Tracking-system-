import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Check, CircleCheck, Circle, Play, Trash2 } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ReadinessForm } from './ReadinessForm'
import { readinessScore } from '@/domain/readiness'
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
        <p className="text-ink-secondary">{t('assessments.notFound')}</p>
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

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/diagnostik">
          <ArrowLeft size={14} aria-hidden />
          {t('assessments.back')}
        </Link>
      </Button>

      <header className="mineral-surface mb-4 rounded-[var(--radius)] border border-line bg-surface p-5 sm:p-6">
        <span className="label-tag">{t(`assessments.status.${assessment.status}`)}</span>
        <h1 className="mt-1 text-[32px] leading-[1.08] font-semibold tracking-[-0.045em] sm:text-[42px]">
          {assessment.title ?? formatDate(assessment.performedOn, locale)}
        </h1>
        <p className="mt-1.5 text-[14px] text-ink-secondary">
          {formatDate(assessment.performedOn, locale)} ·{' '}
          {t('assessments.testsDone', {
            done: progress.completed.length + progress.additional.length,
            planned: progress.planned.length,
          })}
        </p>
      </header>

      {/* Fortschritt als Balken: die einzige Zahl, die während des Termins
          laufend gebraucht wird. */}
      <div
        role="progressbar"
        aria-valuenow={progress.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t('assessments.progress')}
        className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-line"
      >
        <div className="h-full bg-accent transition-[width]" style={{ width: `${progress.percent}%` }} />
      </div>

      {/* Selbsteinschätzung vor dem Testen. Sie steht vor dem Testplan,
          weil sie danach nicht mehr ehrlich erhebbar ist — wer schon
          gemessen hat, weiss, wie der Tag gelaufen ist. */}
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
          onOpen={() => setReadinessOpen(true)}
        />
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Panel className="mineral-surface md:col-span-2 lg:col-span-3">
          <PanelHeader title={t('assessments.plan')} note={t('assessments.planHint')} />
          <ul>
            {rows.map((slug) => {
              const test = getTest(slug)
              const result = resultFor(slug)
              if (!test) return null
              return (
                <li key={slug} className="border-t border-line first:border-t-0">
                  <div className="flex min-h-16 items-center gap-3 px-4 py-3">
                    {result ? (
                      <CircleCheck size={18} className="shrink-0 text-accent-text" aria-hidden />
                    ) : (
                      <Circle size={18} className="shrink-0 text-ink-muted" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{pick(test.name, locale)}</span>
                      <span className="block text-[11px] text-ink-muted">
                        {t(`dimensions.${test.dimension}`)}
                        {progress.additional.includes(slug) && ` · ${t('assessments.unplanned')}`}
                      </span>
                      <Link to={`/tests/${slug}/details?diagnostik=${encodeURIComponent(assessment.id)}`}
                        className="inline-flex min-h-11 items-center text-xs text-accent-text underline underline-offset-4">
                        {t('testDetail.open')}
                      </Link>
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
                      covered.includes(dimension) ? 'bg-accent' : 'bg-line',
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
                  <Button asChild variant="primary" size="md" className="w-full">
                    <Link to={`/diagnostik/${assessment.id}/abschluss`}>
                      {t('assessments.showSummary')}
                    </Link>
                  </Button>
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
                    onClick={finish}
                  >
                    <Check size={15} strokeWidth={2.5} aria-hidden />
                    {t('assessments.finish')}
                  </Button>
                </>
              )}

              {confirmDelete ? (
                <div className="border-l-2 border-critical bg-critical/10 px-3 py-2">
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
}: {
  readiness: import('@/lib/store/localStore').StoredAssessment['readiness']
  onOpen: () => void
}) {
  const { t } = useTranslation()
  const score = readinessScore(readiness)

  return (
    <div className="mb-4 border border-line px-3 py-2.5" data-testid="readiness-summary">
      <div className="flex flex-wrap items-center gap-3">
        <span className="label-tag">{t('readiness.title')}</span>
        {score.score == null && <span className="text-[13px] text-ink-secondary">{t('readiness.notRecorded')}</span>}
        <Button variant="ghost" size="sm" className="ml-auto" onClick={onOpen}>
          {score.score == null ? t('readiness.record') : t('actions.edit')}
        </Button>
      </div>
      <ReadinessBreakdown readiness={readiness} className="mt-2" />
    </div>
  )
}
