import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BookOpen } from 'lucide-react'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { disciplineById } from '@/data/sportProfiles'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import { FuelPlanned } from '@/features/fuel/FuelPlanned'
import { FuelHub } from '@/features/nutrition/FuelingPanels'
import { entryOn, localDay, rollingMean } from '@/domain/diary'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Fuel: Verpflegung, Flüssigkeit und Erholung nach Disziplin (docs/fuel.md).
 *
 * Eigener Bereich in der unteren Leiste. Die Mahlzeiten und der Tagesbedarf
 * bleiben in der Ernährung; von hier führt eine Karte dorthin und zurück.
 * Die Schranke (Pro) sitzt an der Route.
 */
export function FuelScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { diary, data } = useAppData()
  const sport = pick(disciplineById(data.profile.disciplineId)?.name, locale)
  const today = localDay()
  const weight = entryOn(diary, today)?.weightKg ?? rollingMean(diary, 'weightKg', today, 7).mean

  return (
    <>
      <ScreenHeader eyebrow={sport ? t('v17.tb.fuelEyebrow', { sport }) : t('fuel.eyebrow')} title={t('fuel.title')} intro={t('fuel.intro')} />
      <FuelPlanned day={today} />
      <FuelHub
        day={today}
        weightKg={weight ?? null}
        afterRule={
          <Link to="/ernaehrung" data-testid="fuel-to-nutrition" className="k-quiet mb-4 flex min-h-12 items-center justify-center gap-2.5 !rounded-pill px-4 py-2 text-center text-[14px] font-bold text-accent-text">
            {t('v17.tb.openNutrition')}
            <BookOpen size={17} aria-hidden />
          </Link>
        }
      />
    </>
  )
}
