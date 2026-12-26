import { useTranslation } from 'react-i18next'
import { dayLabel } from '@/features/shared/DayStrip'
import { useLocale } from '@/features/shared/useLocale'
import { localDay } from '@/domain/diary'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { CheckInPanel } from './CheckInPanel'

/** Der Check-in als eigener Bildschirm — derselbe Baustein wie auf «Heute». */
export function CheckInScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const today = localDay()
  return (
    <div data-testid="checkin-screen">
      <ScreenHeader eyebrow={t('v17.tb.todayEyebrow', { date: dayLabel(today, locale, today, false) })} title={t('v17.tb.checkinTitle')} intro={t('checkin.intro')} />
      <div className="max-w-xl">
        <CheckInPanel autoOpen screen />
      </div>
    </div>
  )
}
