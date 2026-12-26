import { useTranslation } from 'react-i18next'
import { RotateCcw } from 'lucide-react'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { SportHero } from '@/components/ui/SportHero'
import { disciplineById } from '@/data/sportProfiles'
import { getTest } from '@/data/testCatalog'
import type { ActiveWorkout } from '@/domain/activeWorkout'
import type { DueTest } from '@/domain/reminders'
import { useOtherAthlete } from '@/features/workout/useOtherAthlete'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Läuft eine Einheit, ist sie die eine Hauptaktion auf «Heute» (K06): davor
 * steht nichts, was eine zweite beginnt. Eine fällige Wiederholung bleibt als
 * Nebenaktion darunter; entschieden wird nichts für den Athleten.
 */
export default function RunningCard({ workout, due }: { workout: ActiveWorkout; due: DueTest | null }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const owner = useOtherAthlete(workout)
  const discipline = disciplineById(data.profile.disciplineId)
  return (
    <div data-testid="today-running" className="space-y-3">
      <div onClickCapture={owner.open}>
        <SportHero
          testId="today-running-card"
          goTestId="today-running-go"
          disciplineId={discipline?.id ?? null}
          categoryId={discipline?.categoryId ?? null}
          chip={t('athleteToday.running.chip')}
          title={owner.title}
          sub={t('athleteToday.running.sub')}
          to={workout.path}
          go={t('workout.bar.back')}
        />
      </div>
      {due && (
        <RowGroup flat>
          <Row
            testId="today-running-alt"
            to={`/tests/${due.slug}`}
            lead={<RowThumb><RotateCcw aria-hidden /></RowThumb>}
            title={pick(getTest(due.slug)?.name, locale) ?? due.slug}
            sub={t('athleteToday.running.alt')}
          />
        </RowGroup>
      )}
    </div>
  )
}
