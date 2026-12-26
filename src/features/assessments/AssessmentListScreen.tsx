import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarCheck, CircleDashed, CirclePause, Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAppData } from '@/lib/store/AppDataProvider'
import { assessmentProgress, resultsForAssessment } from '@/domain/assessment'
import { formatDate } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { motivFuer } from '@/data/motive'
import { disciplineById } from '@/data/sportProfiles'
import { pick } from '@/i18n/pick'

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

  const sport = disciplineById(data.profile.disciplineId)
  const assessments = [...data.assessments].sort((a, b) =>
    b.performedOn.localeCompare(a.performedOn),
  )

  return (
    <>
      <ScreenHeader eyebrow={t('diag.eyebrow')} title={t('assessments.yourDates')} intro={t('assessments.intro')} className="!mb-4" />

      {/* Entwurf 004: Bildband, darunter die Hauptaktion. */}
      {assessments.length > 0 && (
        <div className="mb-5 flex flex-col gap-3">
          <PhotoHero short motiv={motivFuer({ sport: data.profile.disciplineId, ansicht: 'held' })} chip={sport ? pick(sport.name, locale) : undefined} title={t('assessments.planNext')} to="/diagnostik/neu" />
          <Button asChild variant="primary" size="lg" className="w-full">
            <Link to="/diagnostik/neu">
              {t('assessments.new')}
              <Plus size={18} aria-hidden />
            </Link>
          </Button>
        </div>
      )}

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
        <RowGroup title={t('assessments.all')} action={<span className="text-[13px] font-bold text-accent-text">{t('assessments.count', { count: assessments.length })}</span>}>
          {assessments.map((assessment) => {
            const results = resultsForAssessment(data, assessment.id)
            const progress = assessmentProgress(assessment, results)
            return (
              <Row
                key={assessment.id}
                to={`/diagnostik/${assessment.id}`}
                lead={<RowThumb><StatusIcon status={assessment.status} /></RowThumb>}
                title={assessment.title ?? formatDate(assessment.performedOn, locale)}
                sub={[sport ? pick(sport.name, locale) : null, t(`assessments.status.${assessment.status}`)].filter(Boolean).join(' · ')}
                value={
                  <span className="tabular-nums">
                    {assessment.status === 'completed'
                      ? t('assessments.testCount', { count: progress.completed.length + progress.additional.length })
                      : t('assessments.testsDone', { done: progress.completed.length + progress.additional.length, planned: progress.planned.length })}
                  </span>
                }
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
    status === 'completed' ? CalendarCheck : status === 'abandoned' ? CirclePause : CircleDashed
  return (
    <Icon
      size={20}
      aria-label={t(`assessments.status.${status}`)}
      className={status === 'completed' ? 'shrink-0 text-accent-text' : 'shrink-0 text-ink-muted'}
    />
  )
}
