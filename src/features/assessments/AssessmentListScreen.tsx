import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CircleDashed, CircleCheck, CirclePause } from 'lucide-react'
import { HERO_SECOND, HeroProgress, TrainingHero } from '@/features/plan/TrainingHero'
import { useAppData } from '@/lib/store/AppDataProvider'
import { assessmentProgress, resultsForAssessment } from '@/domain/assessment'
import { formatDate } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { Row, RowGroup } from '@/components/ui/Row'
import { TestThumb } from '@/features/shared/TestRows'
import { getTest } from '@/data/testCatalog'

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

  // Die jüngste offene Diagnostik geht vor: dort fehlen noch Messungen.
  const open = assessments.find((a) => a.status === 'in_progress')
  const openProgress = open ? assessmentProgress(open, resultsForAssessment(data, open.id)) : null

  return (
    <>
      <ScreenHeader
        eyebrow={t('assessments.count', { count: assessments.length })}
        title={t('assessments.title')}
        intro={t('assessments.intro')}
      />

      <div className="grid grid-cols-1 items-start gap-x-8 gap-y-6 lg:grid-cols-2 [&>*]:min-w-0">
        {open && openProgress ? (
          <TrainingHero
            chip={t('assessments.status.in_progress')}
            title={open.title ?? formatDate(open.performedOn, locale)}
            sub={t('assessments.testsDone', { done: openProgress.completed.length + openProgress.additional.length, planned: openProgress.planned.length })}
            to={`/diagnostik/${open.id}`}
            go={t('assessments.continue')}
            second={<Link to="/diagnostik/neu" className={HERO_SECOND}>{t('assessments.new')}</Link>}
          >
            <HeroProgress done={openProgress.percent} total={100} label={t('assessments.progress')} />
          </TrainingHero>
        ) : (
          <TrainingHero
            chip={t('assessments.plan')}
            title={assessments.length === 0 ? t('assessments.emptyTitle') : t('assessments.newTitle')}
            sub={assessments.length === 0 ? t('assessments.emptyBody') : undefined}
            to="/diagnostik/neu"
            go={t('assessments.new')}
          />
        )}

        {assessments.length > 0 && (
          <RowGroup title={t('assessments.all')}>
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
      </div>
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
