import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarPlus, CircleDashed, CircleCheck, CirclePause } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAppData } from '@/lib/store/AppDataProvider'
import { assessmentProgress, resultsForAssessment } from '@/domain/assessment'
import { formatDate } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { Row, RowGroup } from '@/components/ui/Row'
import { TestThumb } from '@/features/shared/TestRows'
import { getTest } from '@/data/testCatalog'
import { AREA_IMAGES } from '@/data/visuals'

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
        <RowGroup flat title={t('assessments.all')}>
          {assessments.map((assessment) => {
            const results = resultsForAssessment(data, assessment.id)
            const progress = assessmentProgress(assessment, results)
            const slug = assessment.plannedTestSlugs[0] ?? results[0]?.testSlug
            const test = slug ? getTest(slug) : null
            return (
              <Row
                key={assessment.id}
                to={`/diagnostik/${assessment.id}`}
                lead={<TestThumb slug={slug ?? ''} category={test?.category ?? 'conditioning'} />}
                title={assessment.title ?? formatDate(assessment.performedOn, locale)}
                sub={
                  <span className="flex items-start gap-1.5">
                    <StatusIcon status={assessment.status} />
                    <span>
                      {t(`assessments.status.${assessment.status}`)} ·{' '}
                      {formatDate(assessment.performedOn, locale)} ·{' '}
                      {t('assessments.testsDone', {
                        done: progress.completed.length + progress.additional.length,
                        planned: progress.planned.length,
                      })}
                    </span>
                  </span>
                }
                value={<span className="readout tabular-nums">{progress.percent}%</span>}
              />
            )
          })}
        </RowGroup>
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
      size={15}
      aria-label={t(`assessments.status.${status}`)}
      className={status === 'completed' ? 'mt-0.5 shrink-0 text-accent-text' : 'mt-0.5 shrink-0 text-ink-muted'}
    />
  )
}
