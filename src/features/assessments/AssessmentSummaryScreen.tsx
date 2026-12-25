import { unvaluedAxis } from '@/domain/uncounted'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { localDay } from '@/domain/diary'
import { ArrowLeft, FileText, TriangleAlert } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { nextAssessment } from '@/domain/insights'
import {
  assessmentProgress,
  coveredDimensions,
  missingDimensions,
  resultsForAssessment,
} from '@/domain/assessment'
import { assessQuality, isOutlier } from '@/domain/dataQuality'
import { getTest } from '@/data/testCatalog'
import { formatDate } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { lookupCandidate } from '@/domain/benchmark'
import { isModelPercentile, ratingContextOf } from '@/domain/referenceSelection'
import { RuleStatusNote } from '@/features/shared/RuleStatusNote'
import { rankShort } from '@/domain/rankDisplay'
import { cn } from '@/lib/utils'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import { LatestTrend } from '@/features/performance/LatestTrend'
import { ScrollRegion } from '@/components/ui/ScrollRegion'

/**
 * Abschluss einer Diagnostik.
 *
 * Nicht nur eine Ergebnisliste, sondern eine ehrliche Einordnung dessen, was
 * der Termin hergibt: was gemessen wurde, was fehlt, welche Werte belastbar
 * sind und welche mit Vorbehalt zu lesen sind. Ein Bericht, der Lücken
 * verschweigt, ist gefährlicher als gar keiner.
 */
export function AssessmentSummaryScreen() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, saveAssessment } = useAppData()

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
  // Ein nächster Termin, der schon vorbei ist, wird benannt.
  const nextDate = assessment.nextAssessmentOn ?? nextAssessment(data.assessments, data.results).date
  const nextIsPast = !!nextDate && nextDate < localDay()
  const missing = missingDimensions(results)
  const covered = coveredDimensions(results)

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to={`/diagnostik/${assessment.id}`}>
          <ArrowLeft size={14} aria-hidden />
          {t('assessments.backToAssessment')}
        </Link>
      </Button>

      <header className="mb-4">
        <span className="eyebrow block">{t('assessments.summary')} / {formatDate(assessment.performedOn, locale)}</span>
        <h1 className="font-display text-[32px] leading-[1.12] font-bold hyphens-auto [overflow-wrap:anywhere] sm:text-[40px]">
          {t('assessments.yourResults')}
        </h1>
        <p className="mt-1.5 text-[14px] text-ink-secondary">
          {assessment.title && `${assessment.title} · `}
          {t('assessments.testCount', { count: results.length })} ·{' '}
          {t('assessments.axisCount', { count: covered.length })}
        </p>
      </header>

      {/* Entwurf 010: Verlauf, darunter der Bericht. Verglichen wird nur mit dem, was bis zu diesem Termin gemessen war. */}
      {results.length > 0 && (
        <div className="mb-3">
          <LatestTrend results={data.results.filter((r) => results.some((x) => x.testSlug === r.testSlug && r.performedAt <= x.performedAt))} />
        </div>
      )}
      <Button asChild variant="primary" size="lg" className="mb-4 w-full">
        <Link to={`/bericht/${assessment.id}`}>
          {t('report.open')}
          <FileText size={18} aria-hidden />
        </Link>
      </Button>

      {missing.some((d) => unvaluedAxis(results, d)) && (
        <p className="mb-4 rounded-[var(--radius-card)] bg-[var(--k-tone-note)] px-[18px] py-3 text-[13px] leading-snug text-[color:var(--k-tone-note-ink)]">
          {t('analysis.unvaluedNote', { axes: missing.filter((d) => unvaluedAxis(results, d)).map((d) => t(`dimensions.${d}`)).join(', ') })}
        </p>
      )}

      {missing.some((d) => !unvaluedAxis(results, d)) && (
        <p className="mb-4 flex gap-2 rounded-[var(--radius-card)] bg-[var(--k-tone-note)] px-[18px] py-3 text-[13px] leading-snug text-[color:var(--k-tone-note-ink)]">
          <TriangleAlert size={15} className="mt-px shrink-0" aria-hidden />
          <span>
            {t('assessments.summaryGaps', {
              axes: missing.filter((d) => !unvaluedAxis(results, d)).map((d) => t(`dimensions.${d}`)).join(', '),
            })}
          </span>
        </p>
      )}

      <Panel>
        <PanelHeader title={t('assessments.results')} note={t('assessments.resultsHint')} />
        {results.length === 0 ? (
          <p className="px-4 py-6 text-[14px] text-ink-secondary">{t('assessments.noResults')}</p>
        ) : (
          <ScrollRegion label={t('assessments.results')}>
            <table role="table" className="w-full text-[13px] hyphens-auto max-sm:block">
              <thead role="rowgroup" className="max-sm:sr-only">
                <tr role="row" className="border-b border-line text-left text-ink-muted">
                  <th role="columnheader" scope="col" className="px-2 py-2 font-medium first:pl-[18px] last:pr-[18px]">{t('table.test')}</th>
                  <th role="columnheader" scope="col" className="px-2 py-2 font-medium first:pl-[18px] last:pr-[18px]">{t('table.value')}</th>
                  <th role="columnheader" scope="col" className="px-2 py-2 font-medium first:pl-[18px] last:pr-[18px]">{t('table.percentile')}</th>
                  <th role="columnheader" scope="col" className="px-2 py-2 font-medium first:pl-[18px] last:pr-[18px]">{t('table.quality')}</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="max-sm:block">
                {results.map((result) => {
                  const test = getTest(result.testSlug)
                  const quality = assessQuality(result, data.profile)
                  const outlier = isOutlier(result, data.results)
                  const candidate = test && result.score != null ? lookupCandidate(result, ratingContextOf(data.profile)) : null
                  return (
                    <tr role="row" key={result.id} className="border-b border-line last:border-b-0 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-3 max-sm:px-[18px] max-sm:py-3">
                      <th role="rowheader" scope="row" className="py-2.5 pr-2 pl-[18px] text-left font-normal max-sm:p-0 max-sm:text-[15px] max-sm:font-semibold">
                        {pick(test?.name, locale) ?? result.testSlug}
                        {result.attemptSelection && (
                          <span className="ml-1.5 text-[12px] text-ink-muted">
                            ({t(`assessments.attempt.${result.attemptSelection}`)})
                          </span>
                        )}
                      </th>
                      <td role="cell" className="readout px-2 py-2.5 whitespace-nowrap tabular-nums max-sm:p-0 max-sm:text-right max-sm:text-[15px]">
                        {formatResultValue(result, locale, data.profile.unitSystem)}
                        <OutdatedMark result={result} />
                      </td>
                      <td
                        role="cell"
                        // Ohne Einordnung steht in der Zeilenliste kein verlorener Strich.
                        className={cn('px-2 py-2.5 tabular-nums text-ink-secondary max-sm:col-span-2 max-sm:p-0 max-sm:pt-1', !candidate && 'max-sm:sr-only')}
                      >
                        {candidate?.comparison.percentile != null && rankShort(candidate.comparison) ? rankShort(candidate.comparison) : candidate?.level ? t(`rating.levels.${candidate.level}`) : '—'}
                        {candidate && (
                          <span className="block text-[12px] text-ink-muted">
                            {pick(candidate.comparison.entry.cohortLabel, locale)}
                            {isModelPercentile(candidate.comparison) && ` · ${t('result.modelPercentile')}`}
                          </span>
                        )}
                        {candidate && <RuleStatusNote result={result} context={ratingContextOf(data.profile)} />}
                      </td>
                      <td role="cell" className="py-2.5 pr-[18px] pl-2 max-sm:col-span-2 max-sm:p-0">
                        <span
                          className={cn(
                            'text-[12px]',
                            quality.status === 'valid' ? 'text-ink-secondary' : 'text-warning',
                          )}
                          title={quality.reasons.map((r) => t(r)).join(' · ')}
                        >
                          {t(`quality.status.${quality.status}`)}
                          {outlier && ` · ${t('quality.outlier')}`}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </ScrollRegion>
        )}
      </Panel>

      {/* §32: der nächste Termin wird festgelegt, nicht nur vorgeschlagen.
          Der Vorschlag der App ist eine Voreinstellung, die Planung des
          Athleten ist eine Entscheidung. */}
      <Panel className="mt-4">
        <PanelHeader title={t('insights.nextAssessment')} />
        <div className="flex flex-wrap items-end gap-3 px-4 py-4">
          <label className="block">
            <span className="label-tag block">{t('assessments.nextDate')}</span>
            <input
              type="date"
              min={localDay()}
              aria-invalid={nextIsPast || undefined}
              aria-describedby={nextIsPast ? 'termin-vergangen' : undefined}
              value={
                assessment.nextAssessmentOn ??
                nextAssessment(data.assessments, data.results).date ??
                ''
              }
              onChange={(e) =>
                saveAssessment({ ...assessment, nextAssessmentOn: e.target.value || null })
              }
              className="mt-1.5 block h-11 field-box rounded-[14px] border bg-surface-raised px-3 text-[16px]"
            />
          </label>
          <p className="max-w-[46ch] flex-1 text-[12px] leading-relaxed text-ink-muted">
            {assessment.nextAssessmentOn || nextAssessment(data.assessments, data.results).basis === 'planned'
              ? t('assessments.nextFixed')
              : t('assessments.nextSuggested')}
          </p>
          {nextIsPast && (
            <p id="termin-vergangen" role="alert" className="w-full text-[13px] text-critical">
              {t('assessments.nextPast')}
            </p>
          )}
        </div>
      </Panel>

      {progress.open.length > 0 && (
        <p className="mt-4 text-[13px] text-ink-muted">
          {t('assessments.stillOpen', {
            tests: progress.open.map((s) => pick(getTest(s)?.name, locale) ?? s).join(', '),
          })}
        </p>
      )}

      <p className="mt-6 max-w-[70ch] border-t border-line pt-4 text-[12px] leading-relaxed text-ink-muted">
        {t('assessments.disclaimer')}
      </p>
    </>
  )
}
