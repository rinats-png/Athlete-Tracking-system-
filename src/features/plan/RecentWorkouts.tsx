import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { exerciseByKey } from '@/data/exercises'
import { exerciseThumbImage } from '@/data/visuals'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { useAppData } from '@/lib/store/AppDataProvider'
import { cn } from '@/lib/utils'

/** «Zuletzt trainiert»: die letzten drei eingetragenen Einheiten, nur zum Lesen. Ohne Einheiten nichts. */
export function RecentWorkouts({ className, testId }: { className?: string; testId?: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { workouts } = useAppData()
  const recent = [...workouts].sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt)).slice(0, 3)
  if (recent.length === 0) return null
  return (
    <RowGroup flat className={cn('mt-6', className)} testId={testId} title={t('free.recent')} action={<Link to="/training" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-accent-text">{t('free.allLog')}</Link>}>
      {recent.map((w) => (
        <Row
          key={w.id}
          lead={<span className="grid w-[57px] shrink-0 place-items-center [--cutout-glow:radial-gradient(closest-side,light-dark(transparent,rgb(255_255_255/0.34)),light-dark(transparent,rgb(255_255_255/0.14))_72%,transparent)] min-[360px]:w-[66px]"><RowThumb image={w.exercises.map((x) => exerciseThumbImage(x.exerciseKey)).find(Boolean)} /></span>}
          title={w.title || w.exercises.slice(0, 2).map((e) => pick(exerciseByKey(e.exerciseKey)?.name, locale) ?? e.customName).filter(Boolean).join(' · ') || t('training.untitled')}
          sub={`${new Date(`${w.day}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' })} · ${t('free.count', { n: w.exercises.length })}`}
          value={w.durationMin && w.rpe ? `${w.durationMin * w.rpe} AU` : undefined}
        />
      ))}
    </RowGroup>
  )
}
