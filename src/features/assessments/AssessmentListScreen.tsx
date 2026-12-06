import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarPlus, ChevronRight, CircleDashed, CircleCheck, CirclePause } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAppData } from '@/lib/store/AppDataProvider'
import { assessmentProgress, resultsForAssessment } from '@/domain/assessment'
import { formatDate } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { Thumb } from '@/components/ui/PhotoCard'
import { AREA_IMAGES } from '@/data/visuals'
import { testImageUrl } from '@/data/testImages'

/**
 * Übersicht aller Diagnostiken.
 *
 * Bewusst nach Datum absteigend und ohne Filter: wer mehr als eine Handvoll
 * Termine hat, sucht nach dem letzten oder dem gleichen Zeitraum im Vorjahr —
 * beides steht mit einer Datumsliste sofort da.
 */
export function AssessmentListScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()

  const assessments = [...data.assessments].sort((a, b) =>
    b.performedOn.localeCompare(a.performedOn),
  )

  return (
    <>
      <ScreenHeader
        eyebrow={t('assessments.count', { count: assessments.length })}
        title={t('assessments.title')}
        intro={t('assessments.intro')}
        image={AREA_IMAGES.testDay}
        action={
          <Button asChild variant="primary" size="md">
            <Link to="/diagnostik/neu">
              <CalendarPlus size={15} aria-hidden />
              {t('assessments.new')}
            </Link>
          </Button>
        }
      />

      {assessments.length === 0 ? (
        <EmptyState
          title={t('assessments.emptyTitle')}
          body={t('assessments.emptyBody')}
          action={
            <Button asChild variant="primary" size="md">
              <Link to="/diagnostik/neu">{t('assessments.new')}</Link>
            </Button>
          }
        />
      ) : (
        <Panel className="mineral-surface">
          <PanelHeader title={t('assessments.all')} subtitle={t('assessments.count', { count: assessments.length })} />
          <ul>
            {assessments.map((assessment) => {
              const results = resultsForAssessment(data, assessment.id)
              const progress = assessmentProgress(assessment, results)
              return (
                <li key={assessment.id} className="border-t border-line first:border-t-0">
                  <Link
                    to={`/diagnostik/${assessment.id}`}
                    className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-sunken"
                  >
                    <Thumb src={testImageUrl(assessment.plannedTestSlugs[0] ?? results[0]?.testSlug ?? '') ?? AREA_IMAGES.testDay} />
                    <StatusIcon status={assessment.status} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">
                        {assessment.title ?? formatDate(assessment.performedOn, locale)}
                      </span>
                      <span className="mt-0.5 block text-[12px] text-ink-muted">
                        {t(`assessments.status.${assessment.status}`)} ·{' '}
                        {formatDate(assessment.performedOn, locale)} ·{' '}
                        {t('assessments.testsDone', {
                          done: progress.completed.length + progress.additional.length,
                          planned: progress.planned.length,
                        })}
                      </span>
                    </span>
                    <span className="readout shrink-0 text-[13px] tabular-nums">{progress.percent}%</span>
                    <ChevronRight size={16} className="shrink-0 text-ink-muted" aria-hidden />
                  </Link>
                </li>
              )
            })}
          </ul>
        </Panel>
      )}
    </>
  )
}

function StatusIcon({ status }: { status: 'planned' | 'in_progress' | 'completed' | 'abandoned' }) {
  const { t } = useTranslation()
  const Icon =
    status === 'completed' ? CircleCheck : status === 'abandoned' ? CirclePause : CircleDashed
  return (
    <Icon
      size={18}
      aria-label={t(`assessments.status.${status}`)}
      className={status === 'completed' ? 'shrink-0 text-accent-text' : 'shrink-0 text-ink-muted'}
    />
  )
}
